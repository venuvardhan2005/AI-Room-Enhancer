"""
Management command to safely migrate existing local MEDIA_ROOT images referenced
in PostgreSQL into the private Supabase Storage bucket without modifying DB
records or deleting local files.
"""

import os
from collections import defaultdict
from pathlib import Path
from typing import Dict, List

import requests
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError

from accounts.models import UserProfile
from redesign.models import GeneratedDesign, RedesignResult, RoomUpload
from redesign.storage import SupabaseStorage


class Command(BaseCommand):
    help = "Migrate existing local MEDIA_ROOT images referenced in PostgreSQL to private Supabase Storage."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Scan DB and local files and report actions without uploading anything.",
        )
        parser.add_argument(
            "--verify-only",
            action="store_true",
            help="Verify all DB-referenced images exist in Supabase Storage and match local sizes.",
        )

    def handle(self, *args, **options) -> None:
        dry_run: bool = options["dry_run"]
        verify_only: bool = options["verify_only"]

        supabase_url = getattr(settings, "SUPABASE_URL", "").strip()
        secret_key = getattr(settings, "SUPABASE_SECRET_KEY", "").strip()
        bucket_name = getattr(settings, "SUPABASE_STORAGE_BUCKET", "room-images").strip()

        if not supabase_url or not secret_key:
            raise CommandError(
                "Missing SUPABASE_URL or SUPABASE_SECRET_KEY in environment/.env. "
                "Cannot connect to Supabase Storage."
            )

        storage = SupabaseStorage(
            supabase_url=supabase_url,
            secret_key=secret_key,
            bucket_name=bucket_name,
        )

        # Verify bucket exists and is private
        bucket_info = storage.verify_bucket_exists()
        is_public = bool(bucket_info.get("public", True))
        if is_public:
            raise CommandError(
                f"Supabase bucket '{bucket_name}' is PUBLIC. "
                "Please set the bucket to PRIVATE in Supabase Dashboard before migrating private images."
            )
        self.stdout.write(
            self.style.SUCCESS(f"Verified private Supabase Storage bucket '{bucket_name}'.")
        )

        # Scan all ImageField references across all models
        refs: Dict[str, List[str]] = defaultdict(list)

        for u in UserProfile.objects.exclude(avatar="").exclude(avatar__isnull=True):
            refs[u.avatar.name.replace("\\", "/")].append(f"UserProfile#{u.pk}")

        for ru in RoomUpload.objects.exclude(original_image="").exclude(original_image__isnull=True):
            refs[ru.original_image.name.replace("\\", "/")].append(f"RoomUpload#{ru.pk}")

        for rr in RedesignResult.objects.exclude(redesigned_image="").exclude(redesigned_image__isnull=True):
            refs[rr.redesigned_image.name.replace("\\", "/")].append(f"RedesignResult#{rr.pk}")

        for gd in GeneratedDesign.objects.exclude(generated_image="").exclude(generated_image__isnull=True):
            refs[gd.generated_image.name.replace("\\", "/")].append(f"GeneratedDesign#{gd.pk}")

        total_refs = sum(len(v) for v in refs.values())
        unique_paths = sorted(refs.keys())

        self.stdout.write(
            f"Found {total_refs} database image references across {len(unique_paths)} unique object paths."
        )

        media_root = Path(settings.MEDIA_ROOT)
        uploaded = 0
        already_synced = 0
        missing_local = 0
        conflicts = 0
        failed = 0
        verified = 0

        for rel_path in unique_paths:
            local_path = media_root / Path(rel_path)
            local_exists = local_path.is_file()
            local_size = local_path.stat().st_size if local_exists else None

            try:
                cloud_exists = storage.exists(rel_path)
            except Exception as exc:
                self.stderr.write(self.style.ERROR(f"[ERROR] {rel_path}: cloud check failed ({exc})"))
                failed += 1
                continue

            if cloud_exists:
                try:
                    cloud_size = storage.size(rel_path)
                except Exception as exc:
                    self.stderr.write(self.style.ERROR(f"[ERROR] {rel_path}: cloud size check failed ({exc})"))
                    failed += 1
                    continue

                if local_exists and cloud_size != local_size:
                    self.stderr.write(
                        self.style.WARNING(
                            f"[CONFLICT] {rel_path}: cloud size ({cloud_size}) != local size ({local_size}); skipping overwrite."
                        )
                    )
                    conflicts += 1
                    continue

                # Verify signed URL works
                if self._verify_signed_url(storage, rel_path, cloud_size):
                    verified += 1
                else:
                    failed += 1
                    continue

                already_synced += 1
                self.stdout.write(f"[SKIP - ALREADY IN CLOUD] {rel_path} ({cloud_size} bytes)")
                continue

            if not local_exists:
                self.stderr.write(
                    self.style.WARNING(
                        f"[MISSING LOCAL] {rel_path} (referenced by {', '.join(refs[rel_path])})"
                    )
                )
                missing_local += 1
                continue

            if verify_only:
                self.stderr.write(self.style.WARNING(f"[NOT IN CLOUD] {rel_path}"))
                failed += 1
                continue

            if dry_run:
                self.stdout.write(f"[DRY-RUN UPLOAD] {rel_path} ({local_size} bytes)")
                continue

            try:
                raw_bytes = local_path.read_bytes()
                storage._save(rel_path, ContentFile(raw_bytes, name=rel_path))
                cloud_size = storage.size(rel_path)
                if cloud_size != local_size:
                    raise RuntimeError(
                        f"Integrity mismatch after upload: local={local_size} bytes, cloud={cloud_size} bytes"
                    )
                if not self._verify_signed_url(storage, rel_path, local_size):
                    raise RuntimeError("Signed URL verification failed after upload.")
                uploaded += 1
                verified += 1
                self.stdout.write(self.style.SUCCESS(f"[UPLOADED & VERIFIED] {rel_path} ({local_size} bytes)"))
            except Exception as exc:
                self.stderr.write(self.style.ERROR(f"[FAILED] {rel_path}: {exc}"))
                failed += 1

        self.stdout.write("\n=== IMAGE MIGRATION SUMMARY ===")
        self.stdout.write(f"Total DB references : {total_refs}")
        self.stdout.write(f"Unique object paths : {len(unique_paths)}")
        self.stdout.write(f"Uploaded            : {uploaded}")
        self.stdout.write(f"Already in cloud    : {already_synced}")
        self.stdout.write(f"Verified accessible : {verified}")
        self.stdout.write(f"Missing local files : {missing_local}")
        self.stdout.write(f"Size conflicts      : {conflicts}")
        self.stdout.write(f"Failed              : {failed}")

        if failed > 0 or conflicts > 0 or (verify_only and missing_local > 0):
            raise CommandError("Image migration completed with failures or conflicts.")

    def _verify_signed_url(self, storage: SupabaseStorage, rel_path: str, expected_size: int) -> bool:
        try:
            signed_url = storage.create_signed_url(rel_path, expires_in=120)
            resp = requests.get(signed_url, timeout=(10, 20))
            if resp.status_code != 200:
                self.stderr.write(
                    self.style.ERROR(f"[VERIFY FAILED] {rel_path}: signed URL HTTP {resp.status_code}")
                )
                return False
            if len(resp.content) != expected_size:
                self.stderr.write(
                    self.style.ERROR(
                        f"[VERIFY FAILED] {rel_path}: downloaded {len(resp.content)} != {expected_size} bytes"
                    )
                )
                return False
            return True
        except Exception as exc:
            self.stderr.write(self.style.ERROR(f"[VERIFY FAILED] {rel_path}: {exc}"))
            return False
