"""Cloudflare room redesign and Gemini budget/furniture generation services."""

import base64
import io
import json
import logging
import os
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from PIL import Image, ImageOps

logger = logging.getLogger(__name__)

# Cloudflare Workers AI image-to-image model
CLOUDFLARE_DEFAULT_MODEL = "@cf/black-forest-labs/flux-2-klein-4b"
CLOUDFLARE_API_URL = "https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{model}"

# Google Gemini API Endpoint (Configurable model for fast structured text reasoning)
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
GEMINI_API_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"

# Maps budget_range DB values to human-readable INR labels
BUDGET_LABELS = {
    "5000-10000":    "\u20b95,000 \u2013 \u20b910,000",
    "10000-20000":   "\u20b910,000 \u2013 \u20b920,000",
    "20000-30000":   "\u20b920,000 \u2013 \u20b930,000",
    "30000-50000":   "\u20b930,000 \u2013 \u20b950,000",
    "50000-100000":  "\u20b950,000 \u2013 \u20b91,00,000",
    "100000-200000": "\u20b91,00,000 \u2013 \u20b92,00,000",
    "above-200000":  "Above \u20b92,00,000",
}

# Budget numeric ranges for cost estimates (INR)
BUDGET_RANGES_INR = {
    "5000-10000":    (5000, 10000),
    "10000-20000":   (10000, 20000),
    "20000-30000":   (20000, 30000),
    "30000-50000":   (30000, 50000),
    "50000-100000":  (50000, 100000),
    "100000-200000": (100000, 200000),
    "above-200000":  (200000, 400000),
}

# Contextual guidance injected into prompts based on selected budget
BUDGET_PROMPT_CONTEXT = {
    "5000-10000": (
        "very tight budget of \u20b95,000\u2013\u20b910,000 INR. Use the most affordable options: "
        "flat-pack budget furniture (IKEA-style), basic LED lighting strips, "
        "simple vinyl or laminate flooring, inexpensive solid colour wall paint, "
        "budget polyester curtains, and minimal decorative accents."
    ),
    "10000-20000": (
        "entry-level budget of \u20b910,000\u2013\u20b920,000 INR. Use affordable furniture from "
        "stores like @home or Pepperfry's economy range, basic ceiling lights with "
        "one accent lamp, laminate or engineered wood flooring, two-tone wall paint, "
        "simple cotton curtains, and a few inexpensive decorative items."
    ),
    "20000-30000": (
        "moderate budget of \u20b920,000\u2013\u20b930,000 INR. Use mid-range furniture with "
        "clean lines, layered lighting (overhead plus table/floor lamps), good-quality "
        "laminate or cork flooring, textured feature wall paint or wallpaper border, "
        "linen or cotton-blend curtains, area rug, and tasteful d\u00e9cor accessories."
    ),
    "30000-50000": (
        "comfortable mid-range budget of \u20b930,000\u2013\u20b950,000 INR. Include quality wooden "
        "or upholstered furniture, recessed or track lighting with accent pendants, "
        "engineered hardwood or premium tiles, designer wallpaper on a feature wall, "
        "blockout linen curtains, decorative rugs, plants, and curated wall art."
    ),
    "50000-100000": (
        "upper-mid budget of \u20b950,000\u2013\u20b91,00,000 INR. Feature solid wood or premium "
        "upholstered furniture, smart LED lighting with dimmers and pendants, "
        "hardwood or large-format tile flooring, full-wall textured wallpaper or "
        "venetian plaster, motorised or sheer + blackout layered curtains, statement "
        "rugs, indoor plants, gallery wall art, and quality decorative accessories."
    ),
    "100000-200000": (
        "high-end budget of \u20b91,00,000\u2013\u20b92,00,000 INR. Use premium designer furniture, "
        "architectural lighting (concealed cove, crystal pendant, LED strips), "
        "Italian marble or exotic hardwood flooring, hand-painted wall murals or "
        "premium wallcovering, bespoke curtains with custom hardware, designer rugs, "
        "high-quality indoor plants and statement sculptures, and luxury accessories."
    ),
    "above-200000": (
        "luxury premium budget above \u20b92,00,000 INR. Use bespoke designer furniture, "
        "imported marble and onyx surfaces, architectural statement lighting, "
        "wide-plank solid hardwood flooring, full-height custom millwork and built-ins, "
        "motorised smart curtains, hand-knotted silk rugs, rare art pieces, "
        "high-end indoor landscaping, and premium branded accessories throughout."
    ),
}

STYLE_PROMPT_CONTEXT = {
    "modern": (
        "Use clean-lined contemporary furniture, restrained black or brushed-metal accents, "
        "a balanced neutral base with one confident accent colour, and layered architectural lighting."
    ),
    "minimalist": (
        "Use only essential, low-profile furniture, uncluttered surfaces, warm whites and soft greys, "
        "natural materials, and discreet indirect lighting."
    ),
    "luxury": (
        "Use refined statement furniture, rich but controlled jewel or earth tones, premium-looking "
        "textures, elegant metallic details, and warm layered feature lighting."
    ),
    "scandinavian": (
        "Use pale natural wood, soft whites, muted earthy colours, comfortable simple furniture, "
        "tactile textiles, greenery, and bright diffuse natural light."
    ),
    "traditional": (
        "Use classic well-proportioned furniture, warm timber, layered heritage-inspired patterns, "
        "rich earthy colours, crafted details, and warm ambient lighting."
    ),
}

ROOM_PROMPT_CONTEXT = {
    "living_room": "Prioritize comfortable seating, a practical coffee table, and coordinated media or display storage.",
    "bedroom": "Prioritize a comfortable bed, suitable bedside tables, soft bedding, and practical storage.",
    "kitchen": "Prioritize practical cabinetry, usable counter space, organized storage, and clear task lighting.",
    "bathroom": "Prioritize a coordinated vanity, mirror, towel storage, and moisture-appropriate finishes and lighting.",
    "office": "Prioritize a functional desk, ergonomic chair, organized storage, and focused task lighting.",
    "dining_room": "Prioritize a correctly scaled dining table, comfortable chairs, and warm table-centred lighting.",
    "other": "Choose furniture and decorations that suit the visible room's actual function and proportions.",
}

STYLE_LABELS = {
    "modern": "Modern",
    "minimalist": "Minimalist",
    "luxury": "Luxury",
    "scandinavian": "Scandinavian",
    "traditional": "Traditional",
}

ROOM_TYPE_LABELS = {
    "living_room": "Living Room",
    "bedroom": "Bedroom",
    "kitchen": "Kitchen",
    "bathroom": "Bathroom",
    "office": "Home Office",
    "dining_room": "Dining Room",
    "other": "Other",
}


class CloudflareGenerationError(RuntimeError):
    """A safe, user-displayable image generation error."""


def _get_gemini_key() -> str:
    """Retrieve and sanitize the Gemini API key from settings or environment."""
    key = getattr(settings, "GEMINI_API_KEY", "") or os.getenv("GEMINI_API_KEY", "")
    return key.strip().strip("'\"")


def _read_image_bytes(image_source: Any) -> bytes:
    """Read uploaded bytes, Django image fields, in-memory uploads, or local paths."""
    if isinstance(image_source, (str, Path)):
        try:
            return Path(image_source).read_bytes()
        except OSError as exc:
            raise ValueError("The uploaded room image could not be read.") from exc
    if hasattr(image_source, "open"):
        try:
            with image_source.open("rb") as img_file:
                return img_file.read()
        except (OSError, ValueError, Image.DecompressionBombError) as exc:
            raise ValueError("The uploaded room image could not be read.") from exc
    if isinstance(image_source, tuple) and len(image_source) == 2:
        try:
            return bytes(image_source[1])
        except (TypeError, ValueError) as exc:
            raise ValueError("The uploaded room image is invalid.") from exc
    if isinstance(image_source, (bytes, bytearray)):
        return bytes(image_source)
    if hasattr(image_source, "read"):
        try:
            if hasattr(image_source, "seek"):
                image_source.seek(0)
            return image_source.read()
        except (OSError, ValueError) as exc:
            raise ValueError("The uploaded room image could not be read.") from exc
    raise ValueError("Unsupported uploaded room image.")


def _prepare_cloudflare_image(image_source: Any) -> Tuple[bytes, int, int]:
    """Apply the tested Workers AI image preprocessing and output dimensions."""
    raw_bytes = _read_image_bytes(image_source)
    if not raw_bytes:
        raise ValueError("The uploaded room image is empty.")
    try:
        with Image.open(io.BytesIO(raw_bytes)) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
    except (OSError, ValueError) as exc:
        raise ValueError("The uploaded file is not a supported image.") from exc

    image.thumbnail((496, 496), Image.Resampling.LANCZOS)
    image_buffer = io.BytesIO()
    image.save(image_buffer, "JPEG", quality=94)

    scale = 768 / max(image.size)
    width, height = [
        max(256, round(dimension * scale / 16) * 16)
        for dimension in image.size
    ]
    return image_buffer.getvalue(), width, height


def _save_generated_image(relative_path: str, image_bytes: bytes) -> str:
    """Save generated image bytes via Django's configured storage backend (cloud or local)."""
    saved_name = default_storage.save(relative_path, ContentFile(image_bytes))
    return saved_name.replace("\\", "/")


# ─────────────────────────────────────────────
# Cloudflare Workers AI Image-to-Image
# ─────────────────────────────────────────────

def _normalize_generated_image(image_bytes: bytes) -> bytes:
    if not isinstance(image_bytes, (bytes, bytearray)) or not image_bytes:
        raise CloudflareGenerationError("Cloudflare returned an empty image.")
    try:
        with Image.open(io.BytesIO(bytes(image_bytes))) as generated:
            generated.load()
            image = generated.convert("RGB")
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        raise CloudflareGenerationError("Cloudflare returned invalid image data.") from exc

    output = io.BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def _call_cloudflare(image_source: Any, full_prompt: str) -> bytes:
    """Send exactly one image-to-image request using the tested Workers AI format."""
    account_id = getattr(settings, "CLOUDFLARE_ACCOUNT_ID", "") or os.getenv("CLOUDFLARE_ACCOUNT_ID", "")
    api_token = getattr(settings, "CLOUDFLARE_API_TOKEN", "") or os.getenv("CLOUDFLARE_API_TOKEN", "")
    model = getattr(settings, "CLOUDFLARE_MODEL", "") or os.getenv(
        "CLOUDFLARE_MODEL", CLOUDFLARE_DEFAULT_MODEL
    )
    account_id = account_id.strip()
    api_token = api_token.strip()
    model = model.strip() or CLOUDFLARE_DEFAULT_MODEL

    if not re.fullmatch(r"[a-fA-F0-9]{32}", account_id):
        raise CloudflareGenerationError("Cloudflare account configuration is invalid.")
    if not api_token or "PASTE_YOUR" in api_token:
        raise CloudflareGenerationError("Cloudflare API credentials are not configured.")
    if not model:
        raise CloudflareGenerationError("Cloudflare model configuration is invalid.")

    jpeg_bytes, width, height = _prepare_cloudflare_image(image_source)
    endpoint = CLOUDFLARE_API_URL.format(account_id=account_id, model=model)

    try:
        response = requests.post(
            endpoint,
            headers={"Authorization": "Bearer " + api_token},
            files={"input_image_0": ("room.jpg", io.BytesIO(jpeg_bytes), "image/jpeg")},
            data={
                "prompt": full_prompt,
                "width": str(width),
                "height": str(height),
            },
            timeout=(10, 150),
            allow_redirects=False,
        )
    except requests.exceptions.Timeout as exc:
        logger.warning("Cloudflare image generation timed out.")
        raise CloudflareGenerationError(
            "Cloudflare image generation timed out. The request was not retried."
        ) from exc
    except requests.exceptions.RequestException as exc:
        logger.warning("Cloudflare image request failed (%s).", type(exc).__name__)
        raise CloudflareGenerationError(
            "Could not connect to Cloudflare image generation. The request was not retried."
        ) from exc

    status_code = response.status_code
    content_type = (getattr(response, "headers", {}) or {}).get("Content-Type", "")
    if status_code == 200 and isinstance(content_type, str) and content_type.startswith("image/"):
        return _normalize_generated_image(response.content)

    try:
        response_data = response.json()
    except ValueError:
        response_data = {}
    if not isinstance(response_data, dict):
        response_data = {}

    if status_code in (401, 403):
        raise CloudflareGenerationError("Cloudflare authentication failed. Check the configured account and API token.")
    if status_code == 429:
        raise CloudflareGenerationError("Cloudflare image generation is rate-limited or the daily usage quota is exhausted.")
    if status_code == 400:
        raise CloudflareGenerationError("Cloudflare could not process this image or request. Upload a valid room photo.")
    if status_code != 200 or response_data.get("success") is False:
        logger.warning("Cloudflare image generation returned HTTP %d.", status_code)
        raise CloudflareGenerationError("Cloudflare image generation is unavailable. Please try again later.")

    result = response_data.get("result") or response_data
    encoded_image = result.get("image") if isinstance(result, dict) else None
    if not isinstance(encoded_image, (str, bytes)) or not encoded_image:
        raise CloudflareGenerationError("Cloudflare returned an empty image response.")
    try:
        image_bytes = base64.b64decode(encoded_image.split(b"," if isinstance(encoded_image, bytes) else ",")[-1], validate=True)
    except (ValueError, TypeError) as exc:
        raise CloudflareGenerationError("Cloudflare returned invalid image data.") from exc
    return _normalize_generated_image(image_bytes)


def build_room_redesign_prompt(
    style: str,
    budget_range: str,
    user_ideas: str,
    room_type: str,
) -> str:
    """Build a room-, style-, budget-, and preference-aware image-editing prompt."""
    style_key = (style or "").strip().lower()
    room_key = (room_type or "").strip().lower()
    style_label = STYLE_LABELS.get(style_key, style_key.replace("_", " ").title() or "Modern")
    room_label = ROOM_TYPE_LABELS.get(room_key, room_key.replace("_", " ").title() or "Other")
    style_direction = STYLE_PROMPT_CONTEXT.get(style_key, STYLE_PROMPT_CONTEXT["modern"])
    room_direction = ROOM_PROMPT_CONTEXT.get(room_key, ROOM_PROMPT_CONTEXT["other"])
    budget_label = BUDGET_LABELS.get(budget_range, budget_range or "not specified")
    budget_context = BUDGET_PROMPT_CONTEXT.get(budget_range, "")
    budget_direction = budget_context or "Keep every furniture and finish choice proportional to the stated budget."
    custom_ideas = user_ideas.strip() if user_ideas and user_ideas.strip() else "No additional preferences supplied."

    return (
        "Edit the supplied original room photograph; do not replace it with an unrelated room. "
        f"Room type: {room_label}. Selected interior design style: {style_label}. "
        f"Selected total renovation budget: {budget_label} INR. "
        f"Style direction: {style_direction} "
        f"Budget direction: {budget_direction} "
        f"Furniture direction: {room_direction} "
        "Use appropriate realistic furniture and interior decorations. Respect any user-stated "
        "lighting preferences; otherwise use balanced natural light with practical layered ambient "
        "and task lighting. Use a cohesive colour combination appropriate to the selected style "
        "and budget. Preserve the room's original dimensions, camera position and perspective, "
        "walls, windows, doors, floor plan, and architectural structure exactly. Improve only "
        "furniture, finishes, lighting, colours, and decorations; avoid unnecessary structural "
        "changes. Make the result photorealistic and naturally lit. Do not add people, text, logos, "
        f"or watermarks. User's custom ideas: {custom_ideas}"
    )


def _generate_room_redesign(
    image_source: Any,
    style: str,
    user_ideas: str,
    budget_range: str,
    room_type: str,
    storage_directory: str,
) -> Tuple[str, Dict[str, Any]]:
    full_prompt = build_room_redesign_prompt(style, budget_range, user_ideas, room_type)
    image_bytes = _call_cloudflare(image_source, full_prompt)
    relative_path = _save_generated_image(
        f"{storage_directory}/redesign_{uuid.uuid4().hex}.png",
        image_bytes,
    )
    model = (
        getattr(settings, "CLOUDFLARE_MODEL", "")
        or os.getenv("CLOUDFLARE_MODEL", "")
        or CLOUDFLARE_DEFAULT_MODEL
    ).strip()
    metadata = {
        "engine": f"Cloudflare Workers AI ({model})",
        "model": model,
        "style": style,
        "room_type": room_type,
        "budget_range": budget_range,
        "budget_label": BUDGET_LABELS.get(budget_range, ""),
        "variation_num": 1,
        "prompt": full_prompt,
    }
    return relative_path, metadata


# ─────────────────────────────────────────────
# Single room design generation
# ─────────────────────────────────────────────

def generate_room_redesign(
    image_path: Any,
    prompt: str,
    style: str,
    user_ideas: str,
    budget_range: str = "",
    room_type: str = "",
) -> Tuple[str, Dict[str, Any]]:
    """Generate one design for the legacy Django view using the shared Cloudflare service."""
    del prompt
    return _generate_room_redesign(
        image_path, style, user_ideas, budget_range, room_type, "rooms/redesigned"
    )


def generate_room_design(
    image_source: Any,
    style: str,
    budget_range: str,
    user_ideas: str,
    room_type: str = "",
) -> Tuple[str, str, Dict[str, Any]]:
    """Generate and store exactly one new design, numbered variation 1 for compatibility."""
    relative_path, metadata = _generate_room_redesign(
        image_source, style, user_ideas, budget_range, room_type, "rooms/variations"
    )
    return relative_path, "AI-Powered Redesign", metadata


# ─────────────────────────────────────────────
# Gemini Calling with Header-based Auth & Error Handling
# ─────────────────────────────────────────────

def _call_gemini_text(prompt: str) -> Optional[str]:
    """
    Execute structured text generation request against Google Gemini API.
    Uses header-based key transmission (x-goog-api-key) so key is never exposed in URLs.
    Handles 401, 403, 429, timeouts, and connection errors cleanly with fallback.
    """
    api_key = _get_gemini_key()
    if not api_key:
        logger.info("GEMINI_API_KEY is not set in .env. Using system fallback engine.")
        return None

    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }

    payload = {
        "contents": [{
            "parts": [{"text": prompt}]
        }],
        "generationConfig": {
            "temperature": 0.2,
            "topP": 0.8,
            "maxOutputTokens": 2048,
        }
    }

    try:
        res = requests.post(GEMINI_API_URL, headers=headers, json=payload, timeout=14)
        if res.status_code == 200:
            data = res.json()
            candidates = data.get("candidates", [])
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts:
                    return "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
        elif res.status_code == 401:
            logger.warning("Gemini API error 401: Invalid API key. Using fallback.")
        elif res.status_code == 403:
            logger.warning("Gemini API error 403: Permission denied. Using fallback.")
        elif res.status_code == 429:
            logger.warning("Gemini API error 429: Rate limit exceeded. Using fallback.")
        else:
            logger.warning("Gemini API returned status %d. Using fallback.", res.status_code)
    except requests.exceptions.Timeout:
        logger.warning("Gemini API call timed out. Using fallback.")
    except Exception as exc:
        logger.warning("Gemini API call error (%s). Using fallback.", str(exc))

    return None


def _clean_json_text(text: str) -> str:
    """Clean markdown code fences from LLM JSON strings."""
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if len(lines) >= 2 and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


# ─────────────────────────────────────────────
# 3. AI Budget Breakdown (Validation + Fallback)
# ─────────────────────────────────────────────

def validate_budget_breakdown_items(items: Any) -> Optional[List[Dict[str, Any]]]:
    """Validate that Gemini's response matches budget breakdown schema."""
    if not isinstance(items, list) or len(items) == 0:
        logger.warning("Budget breakdown validation failed: expected non-empty list.")
        return None

    validated = []
    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            logger.warning("Budget item %d is not a dict.", idx)
            return None

        category = str(item.get("category", "")).strip()
        recommendation = str(item.get("recommendation", "")).strip()
        explanation = str(item.get("explanation", "")).strip()

        if not category:
            logger.warning("Budget item %d missing category.", idx)
            return None

        try:
            min_cost = int(round(float(item.get("min_cost", 0))))
            max_cost = int(round(float(item.get("max_cost", 0))))
        except (ValueError, TypeError):
            logger.warning("Budget item %d has non-numeric cost values.", idx)
            return None

        if min_cost < 0 or max_cost < min_cost:
            logger.warning("Budget item %d has invalid range: %d to %d.", idx, min_cost, max_cost)
            return None

        validated.append({
            "category": category,
            "recommendation": recommendation or "Quality materials matching selected style",
            "min_cost": min_cost,
            "max_cost": max_cost,
            "explanation": explanation or "Estimated renovation cost.",
        })

    return validated


def _gemini_budget_breakdown(style: str, budget_range: str, room_type: str) -> Optional[List[Dict[str, Any]]]:
    """Request budget breakdown from Gemini and validate schema."""
    budget_label = BUDGET_LABELS.get(budget_range, budget_range)
    prompt = f"""You are an expert Indian interior designer.
Provide a realistic renovation cost breakdown for a {room_type or 'room'} in {style} style with a total budget of {budget_label} INR.

Return ONLY valid JSON (no markdown fences, no conversational text) in this exact format:
[
  {{
    "category": "Furniture",
    "recommendation": "Essential wooden and upholstered furniture",
    "min_cost": 5000,
    "max_cost": 8000,
    "explanation": "Primary furniture components matching the style"
  }},
  {{
    "category": "Wall Painting",
    "recommendation": "Washable acrylic emulsion and primer",
    "min_cost": 1500,
    "max_cost": 2500,
    "explanation": "Wall prep and paint application"
  }},
  {{
    "category": "Lighting",
    "recommendation": "LED fixtures and accent lamps",
    "min_cost": 2000,
    "max_cost": 3000,
    "explanation": "Layered lighting setup"
  }},
  {{
    "category": "Flooring",
    "recommendation": "Laminate or floor tile refinishing",
    "min_cost": 3000,
    "max_cost": 4500,
    "explanation": "Base flooring works"
  }},
  {{
    "category": "Curtains",
    "recommendation": "Custom fabric drapes and tracks",
    "min_cost": 1200,
    "max_cost": 2000,
    "explanation": "Window treatments"
  }},
  {{
    "category": "Decorations",
    "recommendation": "Wall art, mirrors, and greenery",
    "min_cost": 1500,
    "max_cost": 2500,
    "explanation": "Styling accents"
  }},
  {{
    "category": "Other Accessories",
    "recommendation": "Hardware, rug, and cushions",
    "min_cost": 800,
    "max_cost": 1500,
    "explanation": "Finishing touches"
  }}
]

Make sure total costs fit closely within {budget_label} INR. All costs in Indian Rupees (integers)."""

    raw_text = _call_gemini_text(prompt)
    if not raw_text:
        return None

    try:
        clean = _clean_json_text(raw_text)
        parsed = json.loads(clean)
        return validate_budget_breakdown_items(parsed)
    except Exception as exc:
        logger.warning("Failed to parse Gemini budget breakdown JSON: %s", exc)
        return None


def _deterministic_budget_breakdown(budget_range: str) -> List[Dict[str, Any]]:
    """Proportional Indian market rate fallback calculation."""
    min_total, max_total = BUDGET_RANGES_INR.get(budget_range, (20000, 30000))
    proportions = {
        "Furniture":        (0.35, "Quality furniture appropriate for the selected design style"),
        "Wall Painting":    (0.10, "Wall paint, primer coats, and labour"),
        "Lighting":         (0.12, "Ambient ceiling lights, lamps, and accent lighting"),
        "Flooring":         (0.20, "Flooring material, underlayment, and installation"),
        "Curtains":         (0.08, "Window treatments and mounting hardware"),
        "Decorations":      (0.10, "Curated wall art, indoor plants, and decorative pieces"),
        "Other Accessories":(0.05, "Area rugs, accent cushions, and styling accessories"),
    }
    explanations = {
        "Furniture": "The foundational investment of any renovation; covers primary seating, storage, and tables.",
        "Wall Painting": "Fresh coats of emulsion dramatically shift the mood and spaciousness of the room.",
        "Lighting": "Layered lighting (ambient + task + accent) creates depth and functional zones.",
        "Flooring": "Provides visual grounding and texture; durable surface matching aesthetic requirements.",
        "Curtains": "Controls natural light, ensures privacy, and softens acoustic reflections in the room.",
        "Decorations": "Ties the interior theme together with cohesive colours and personal touches.",
        "Other Accessories": "Tactile elements like rugs and cushions elevate comfort and final finish.",
    }
    result = []
    for cat, (pct, rec) in proportions.items():
        result.append({
            "category": cat,
            "recommendation": rec,
            "min_cost": int(min_total * pct),
            "max_cost": int(max_total * pct),
            "explanation": explanations[cat],
        })
    return result


def generate_budget_breakdown(style: str, budget_range: str, room_type: str = "") -> Dict[str, Any]:
    """Generate estimated renovation cost breakdown with transparent source identification."""
    items = _gemini_budget_breakdown(style, budget_range, room_type)
    if items:
        source = "AI-generated estimates (Google Gemini)"
    else:
        items = _deterministic_budget_breakdown(budget_range)
        source = "Calculated estimates based on typical Indian market rates (System Fallback)"

    total_min = sum(i.get("min_cost", 0) for i in items)
    total_max = sum(i.get("max_cost", 0) for i in items)
    return {
        "items": items,
        "total_min": total_min,
        "total_max": total_max,
        "source": source,
    }


# ─────────────────────────────────────────────
# 4. AI Furniture Recommendations (Validation + Fallback)
# ─────────────────────────────────────────────

def validate_furniture_recommendation_items(items: Any) -> Optional[List[Dict[str, Any]]]:
    """Validate that Gemini's furniture recommendations conform to expected schema."""
    if not isinstance(items, list) or len(items) < 3:
        logger.warning("Furniture validation failed: expected at least 3 items.")
        return None

    validated = []
    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            logger.warning("Furniture item %d is not a dict.", idx)
            return None

        name = str(item.get("name", "")).strip()
        category = str(item.get("category", "")).strip()
        description = str(item.get("description", "")).strip()
        why_it_fits = str(item.get("why_it_fits", "")).strip()
        alternative = str(item.get("alternative", "")).strip()
        placement = str(item.get("placement", "")).strip()

        if not name or not category:
            logger.warning("Furniture item %d missing name or category.", idx)
            return None

        try:
            estimated_price = int(round(float(item.get("estimated_price", 0))))
        except (ValueError, TypeError):
            logger.warning("Furniture item %d has invalid estimated_price.", idx)
            return None

        if estimated_price < 0:
            estimated_price = 0

        validated.append({
            "name": name,
            "category": category,
            "description": description or f"{name} suitable for {category}",
            "why_it_fits": why_it_fits or "Complements room proportion and selected design style.",
            "estimated_price": estimated_price,
            "alternative": alternative or "Budget-friendly option available at local furniture stores.",
            "placement": placement or "Position in appropriate room functional area.",
        })

    return validated


def _gemini_furniture_recommendations(style: str, budget_range: str, room_type: str) -> Optional[List[Dict[str, Any]]]:
    """Request furniture recommendations from Gemini and validate output."""
    budget_label = BUDGET_LABELS.get(budget_range, budget_range)
    prompt = f"""You are an expert Indian interior designer specializing in furniture recommendations.
Recommend 7-8 furniture items or accessories for a {room_type or 'room'} in {style} style within total renovation budget {budget_label} INR.

Return ONLY valid JSON (no markdown fences, no conversational text) in this exact format:
[
  {{
    "name": "Mid-Century Modern Sofa",
    "category": "Beds & Sofas",
    "description": "3-seater tapered wooden leg fabric sofa",
    "why_it_fits": "Anchor piece providing comfort and clean geometric profile",
    "estimated_price": 14000,
    "alternative": "Compact 2-seater loveseat from economy range",
    "placement": "Centre of seating zone facing accent wall"
  }}
]

Categories must be from: Beds & Sofas, Tables & Chairs, Wardrobes & Storage, Lighting, Curtains, Wall Decorations, Floor Decorations.
Prices in Indian Rupees (integers). Reflect {budget_label} budget reality."""

    raw_text = _call_gemini_text(prompt)
    if not raw_text:
        return None

    try:
        clean = _clean_json_text(raw_text)
        parsed = json.loads(clean)
        return validate_furniture_recommendation_items(parsed)
    except Exception as exc:
        logger.warning("Failed to parse Gemini furniture JSON: %s", exc)
        return None


def _deterministic_furniture_recommendations(style: str, budget_range: str, room_type: str) -> List[Dict[str, Any]]:
    """Deterministic furniture recommendations matching style and budget."""
    min_b, max_b = BUDGET_RANGES_INR.get(budget_range, (20000, 30000))
    is_luxury = max_b >= 100000

    if room_type in ("bedroom", ""):
        recs = [
            {
                "name": "King Upholstered Bed" if is_luxury else "Queen Bed Frame with Headboard",
                "category": "Beds & Sofas",
                "description": "Premium velvet upholstered king bed" if is_luxury else "Solid engineered wood queen bed frame with minimalist headboard",
                "why_it_fits": f"The centrepiece of the bedroom, styled to match {style} aesthetics.",
                "estimated_price": int(min_b * 0.32),
                "alternative": "Platform divan base with ergonomic mattress",
                "placement": "Centre of room against the primary accent wall",
            },
            {
                "name": "Custom Sliding Wardrobe" if is_luxury else "2-Door Modern Wardrobe",
                "category": "Wardrobes & Storage",
                "description": "Floor-to-ceiling sliding wardrobe with mirrored shutter" if is_luxury else "Spacious 2-door wardrobe with internal drawer organisers",
                "why_it_fits": "Essential storage keeping the room clutter-free and visually open.",
                "estimated_price": int(min_b * 0.22),
                "alternative": "Modular open garment rack with canvas cubbies",
                "placement": "Along the longest perpendicular wall opposite the window",
            },
        ]
    else:
        recs = [
            {
                "name": "Premium Sectional Sofa" if is_luxury else "3-Seater Comfort Fabric Sofa",
                "category": "Beds & Sofas",
                "description": "L-shaped Italian leather sectional sofa" if is_luxury else "Durable woven fabric 3-seater sofa with high-density foam cushions",
                "why_it_fits": f"Defines the conversational core of the room in authentic {style} style.",
                "estimated_price": int(min_b * 0.32),
                "alternative": "2-seater compact loveseat with accent armchairs",
                "placement": "Central living area facing the entertainment console",
            },
            {
                "name": "Marble-Top Centre Table" if is_luxury else "Wooden Scandinavian Coffee Table",
                "category": "Tables & Chairs",
                "description": "Natural marble top coffee table with metallic brass base" if is_luxury else "Clean solid wood coffee table with under-shelf storage",
                "why_it_fits": "Functional focal point tying the seating arrangement together.",
                "estimated_price": int(min_b * 0.12),
                "alternative": "Set of 2 nesting round side tables for flexible arrangement",
                "placement": "Directly in front of the sofa at 18 inches clearance",
            },
        ]

    recs += [
        {
            "name": "Architectural Pendant Chandelier" if is_luxury else "Ceiling Fan with Integrated LED",
            "category": "Lighting",
            "description": "Multi-tier designer pendant fixture" if is_luxury else "BLDC energy-efficient ceiling fan with warm white LED light",
            "why_it_fits": "Provides functional illumination while serving as an eye-level design highlight.",
            "estimated_price": int(min_b * 0.08),
            "alternative": "Surface mounted slim LED panel light",
            "placement": "Ceiling geometric centre",
        },
        {
            "name": "Motorised Dual Layer Sheer + Blackout Drapes" if is_luxury else "Pleated Cotton Eyelet Curtains",
            "category": "Curtains",
            "description": "Custom floor-to-ceiling sheer and blackout layered curtains" if is_luxury else "Breathable cotton linen-blend curtains with metal eyelets",
            "why_it_fits": "Controls natural light and introduces soft tactile warmth to the walls.",
            "estimated_price": int(min_b * 0.07),
            "alternative": "Faux-wood venetian window blinds",
            "placement": "Full window wall mounted 6 inches above window frame",
        },
        {
            "name": "Framed Abstract Gallery Wall Set" if is_luxury else "Large Canvas Landscape Art",
            "category": "Wall Decorations",
            "description": "Curated set of 3 museum-grade framed art prints" if is_luxury else "Stretched canvas print with textured brushstroke finish",
            "why_it_fits": f"Adds color harmony and visual character aligned with {style} design.",
            "estimated_price": int(min_b * 0.06),
            "alternative": "Framed botanical posters or personal photo gallery",
            "placement": "Eye level on the main focal wall (57 inches on centre)",
        },
        {
            "name": "Hand-Tufted Wool Area Rug" if is_luxury else "Printed Flat-Weave Dhurrie",
            "category": "Floor Decorations",
            "description": "High-density plush wool rug (6x9 ft)" if is_luxury else "Geometric patterned cotton flat-weave dhurrie rug (5x7 ft)",
            "why_it_fits": "Anchors furniture, cushions footfall, and introduces rich textural depth.",
            "estimated_price": int(min_b * 0.08),
            "alternative": "Jute round accent rug",
            "placement": "Front feet of all seating placed on the rug",
        },
        {
            "name": "Indoor Architectural Planter Trio",
            "category": "Floor Decorations",
            "description": "Set of 3 ceramic planters with Snake Plant, Fiddle Leaf Fig, and ZZ Plant",
            "why_it_fits": "Biophilic element bringing freshness, air quality, and organic form.",
            "estimated_price": int(min_b * 0.05),
            "alternative": "UV-resistant faux botanical arrangements",
            "placement": "Corner near window light and bedside or media unit",
        },
    ]
    return recs


def generate_furniture_recommendations(style: str, budget_range: str, room_type: str = "") -> Dict[str, Any]:
    """Generate furniture recommendations with transparent source identification."""
    items = _gemini_furniture_recommendations(style, budget_range, room_type)
    if items:
        source = "AI-generated recommendations (Google Gemini)"
    else:
        items = _deterministic_furniture_recommendations(style, budget_range, room_type)
        source = "Curated recommendations based on style and budget (System Fallback)"

    return {
        "items": items,
        "source": source,
    }
