"""
Custom Django Storage backend for private Supabase Storage buckets.

Stores permanent relative object paths in PostgreSQL (e.g. 'rooms/originals/foo.jpg')
and generates short-lived temporary signed URLs on demand via Supabase Storage REST API.
Never stores signed URLs in the database and never exposes service credentials.
"""

import io
import mimetypes
import threading
import time
import uuid
from pathlib import PurePosixPath
from typing import Dict, Optional, Tuple
from urllib.parse import quote

import requests
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured, SuspiciousFileOperation
from django.core.files.base import ContentFile, File
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible


@deconstructible
class SupabaseStorage(Storage):
    """Django Storage backend backed by a private Supabase Storage bucket."""

    def __init__(
        self,
        supabase_url: Optional[str] = None,
        secret_key: Optional[str] = None,
        bucket_name: Optional[str] = None,
        signed_url_expiry: Optional[int] = None,
    ) -> None:
        self.supabase_url = (supabase_url or getattr(settings, "SUPABASE_URL", "")).strip().rstrip("/")
        self.secret_key = (secret_key or getattr(settings, "SUPABASE_SECRET_KEY", "")).strip()
        self.bucket_name = (
            bucket_name or getattr(settings, "SUPABASE_STORAGE_BUCKET", "room-images")
        ).strip()
        self.signed_url_expiry = int(
            signed_url_expiry or getattr(settings, "SUPABASE_SIGNED_URL_EXPIRY", 3600)
        )

        if not self.supabase_url or not self.secret_key or not self.bucket_name:
            raise ImproperlyConfigured(
                "SupabaseStorage requires SUPABASE_URL, SUPABASE_SECRET_KEY, and SUPABASE_STORAGE_BUCKET."
            )

        self._session = requests.Session()
        self._url_cache: Dict[str, Tuple[str, float]] = {}
        self._cache_lock = threading.Lock()

    def _headers(self, extra: Optional[Dict[str, str]] = None) -> Dict[str, str]:
        headers = {
            "apikey": self.secret_key,
            "Authorization": f"Bearer {self.secret_key}",
        }
        if extra:
            headers.update(extra)
        return headers

    def _normalize_name(self, name: str) -> str:
        clean = str(name).replace("\\", "/").lstrip("/")
        parts = PurePosixPath(clean).parts
        if not clean or ".." in parts:
            raise SuspiciousFileOperation(f"Invalid storage path: {name}")
        return "/".join(parts)

    def _quoted_object_path(self, name: str) -> str:
        normalized = self._normalize_name(name)
        return quote(normalized, safe="/")

    def _object_url(self, name: str, authenticated: bool = True) -> str:
        quoted = self._quoted_object_path(name)
        prefix = "object/authenticated" if authenticated else "object"
        return f"{self.supabase_url}/storage/v1/{prefix}/{self.bucket_name}/{quoted}"

    def _open(self, name: str, mode: str = "rb") -> File:
        normalized = self._normalize_name(name)
        resp = self._session.get(
            self._object_url(normalized, authenticated=True),
            headers=self._headers(),
            timeout=(10, 30),
        )
        if resp.status_code == 404 or resp.status_code == 400:
            raise FileNotFoundError(f"Object not found in Supabase Storage: {normalized}")
        resp.raise_for_status()
        return ContentFile(resp.content, name=normalized)

    def _save(self, name: str, content: File) -> str:
        normalized = self._normalize_name(name)
        if hasattr(content, "seek"):
            content.seek(0)
        raw_bytes = content.read()
        if isinstance(raw_bytes, str):
            raw_bytes = raw_bytes.encode("utf-8")

        content_type, _ = mimetypes.guess_type(normalized)
        if not content_type:
            content_type = getattr(content, "content_type", None) or "application/octet-stream"

        resp = self._session.post(
            self._object_url(normalized, authenticated=False),
            headers=self._headers(
                {
                    "Content-Type": content_type,
                    "x-upsert": "false",
                }
            ),
            data=raw_bytes,
            timeout=(10, 60),
        )
        if resp.status_code not in (200, 201):
            raise RuntimeError(
                f"Supabase Storage upload failed for '{normalized}' (HTTP {resp.status_code}): {resp.text[:200]}"
            )
        return normalized

    def get_available_name(self, name: str, max_length: Optional[int] = None) -> str:
        normalized = self._normalize_name(name)
        if not self.exists(normalized):
            return self._truncate_name(normalized, max_length)

        path_obj = PurePosixPath(normalized)
        stem = path_obj.stem
        suffix = path_obj.suffix
        parent = str(path_obj.parent)

        for _ in range(10):
            candidate_name = f"{stem}_{uuid.uuid4().hex[:8]}{suffix}"
            candidate = candidate_name if parent == "." else f"{parent}/{candidate_name}"
            candidate = self._truncate_name(candidate, max_length)
            if not self.exists(candidate):
                return candidate

        raise RuntimeError(f"Could not find unique storage name for {normalized}")

    @staticmethod
    def _truncate_name(name: str, max_length: Optional[int]) -> str:
        if not max_length or len(name) <= max_length:
            return name
        path_obj = PurePosixPath(name)
        parent = "" if str(path_obj.parent) == "." else f"{path_obj.parent}/"
        suffix = path_obj.suffix
        allowed_stem = max(1, max_length - len(parent) - len(suffix))
        return f"{parent}{path_obj.stem[:allowed_stem]}{suffix}"

    def exists(self, name: str) -> bool:
        normalized = self._normalize_name(name)
        resp = self._session.head(
            self._object_url(normalized, authenticated=True),
            headers=self._headers(),
            timeout=(10, 15),
        )
        if resp.status_code == 200:
            return True
        if resp.status_code in (400, 404):
            return False
        resp.raise_for_status()
        return False

    def size(self, name: str) -> int:
        normalized = self._normalize_name(name)
        resp = self._session.head(
            self._object_url(normalized, authenticated=True),
            headers=self._headers(),
            timeout=(10, 15),
        )
        if resp.status_code in (400, 404):
            raise FileNotFoundError(f"Object not found in Supabase Storage: {normalized}")
        resp.raise_for_status()
        return int(resp.headers.get("Content-Length", 0))

    def delete(self, name: str) -> None:
        normalized = self._normalize_name(name)
        resp = self._session.delete(
            self._object_url(normalized, authenticated=False),
            headers=self._headers(),
            timeout=(10, 20),
        )
        if resp.status_code not in (200, 204, 400, 404):
            resp.raise_for_status()
        with self._cache_lock:
            self._url_cache.pop(normalized, None)

    def url(self, name: str) -> str:
        """Return a short-lived signed URL for private bucket access."""
        normalized = self._normalize_name(name)
        now = time.time()
        cache_ttl = min(300, max(30, self.signed_url_expiry // 2))

        with self._cache_lock:
            cached = self._url_cache.get(normalized)
            if cached and cached[1] > now:
                return cached[0]

        signed_url = self.create_signed_url(normalized, expires_in=self.signed_url_expiry)
        with self._cache_lock:
            self._url_cache[normalized] = (signed_url, now + cache_ttl)
        return signed_url

    def create_signed_url(self, name: str, expires_in: Optional[int] = None) -> str:
        normalized = self._normalize_name(name)
        quoted = self._quoted_object_path(normalized)
        ttl = int(expires_in or self.signed_url_expiry)
        endpoint = f"{self.supabase_url}/storage/v1/object/sign/{self.bucket_name}/{quoted}"

        resp = self._session.post(
            endpoint,
            headers=self._headers({"Content-Type": "application/json"}),
            json={"expiresIn": ttl},
            timeout=(10, 15),
        )
        if resp.status_code != 200:
            raise RuntimeError(
                f"Failed to generate signed URL for '{normalized}' (HTTP {resp.status_code}): {resp.text[:200]}"
            )
        data = resp.json()
        signed_path = data.get("signedURL") or data.get("signedUrl") or ""
        if not signed_path:
            raise RuntimeError(f"Supabase signed URL missing in response for '{normalized}'.")
        if signed_path.startswith("http://") or signed_path.startswith("https://"):
            return signed_path
        if not signed_path.startswith("/storage/v1"):
            signed_path = f"/storage/v1{signed_path if signed_path.startswith('/') else '/' + signed_path}"
        return f"{self.supabase_url}{signed_path}"

    def verify_bucket_exists(self) -> Dict[str, object]:
        """Verify bucket exists and check its privacy configuration."""
        endpoint = f"{self.supabase_url}/storage/v1/bucket/{self.bucket_name}"
        resp = self._session.get(endpoint, headers=self._headers(), timeout=(10, 15))
        if resp.status_code != 200:
            raise RuntimeError(
                f"Supabase bucket '{self.bucket_name}' check failed (HTTP {resp.status_code}): {resp.text[:200]}"
            )
        return resp.json()
