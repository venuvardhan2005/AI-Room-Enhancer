"""
Image upload validation utilities.
Verifies actual image content, allowed formats, file size, and minimum dimensions.
"""

from typing import Tuple
from PIL import Image, UnidentifiedImageError

MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
MIN_IMAGE_DIMENSION = 64
MAX_IMAGE_PIXELS = 25_000_000


def validate_uploaded_image(uploaded_file) -> Tuple[int, int, str]:
    """
    Validate an uploaded Django file as a real JPEG, PNG, or WebP image.
    Returns (width, height, format_name) or raises ValueError with a user-safe message.
    """
    if uploaded_file is None:
        raise ValueError("An image file is required.")

    file_size = getattr(uploaded_file, "size", None)
    if file_size is not None and file_size > MAX_IMAGE_SIZE_BYTES:
        raise ValueError("Image file is too large. Maximum allowed size is 10 MB.")
    if file_size == 0:
        raise ValueError("Uploaded image file is empty.")

    try:
        if hasattr(uploaded_file, "seek"):
            uploaded_file.seek(0)
        with Image.open(uploaded_file) as img:
            img.verify()

        if hasattr(uploaded_file, "seek"):
            uploaded_file.seek(0)
        with Image.open(uploaded_file) as img:
            fmt = (img.format or "").upper()
            width, height = img.size
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValueError("Invalid or corrupted image file. Please upload a valid JPG, PNG, or WebP image.") from exc
    finally:
        if hasattr(uploaded_file, "seek"):
            uploaded_file.seek(0)

    if fmt not in ALLOWED_IMAGE_FORMATS:
        raise ValueError("Unsupported image format. Please upload a JPG, PNG, or WebP image.")

    if width < MIN_IMAGE_DIMENSION or height < MIN_IMAGE_DIMENSION:
        raise ValueError(
            f"Image dimensions ({width}x{height}) are too small. Minimum size is {MIN_IMAGE_DIMENSION}x{MIN_IMAGE_DIMENSION} pixels."
        )

    if width * height > MAX_IMAGE_PIXELS:
        raise ValueError("Image resolution is too large. Please upload a smaller image.")

    return width, height, fmt
