"""Strict image validation, magic-byte inspection, EXIF orientation, and metadata extraction."""

from __future__ import annotations

import io
import warnings
from dataclasses import dataclass
from typing import Optional

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import (
    FORMAT_MIME_TYPES,
    SUPPORTED_INPUT_FORMATS,
    settings,
)


class ImageValidationError(ValueError):
    """Raised when an uploaded file fails security, format, or integrity checks."""


@dataclass
class ValidatedImageInfo:
    detected_format: str
    mime_type: str
    declared_mime_type: Optional[str]
    mime_mismatch: bool
    width: int
    height: int
    file_size_bytes: int
    color_mode: str
    has_transparency: bool
    exif_orientation: Optional[int]


def detect_format_from_bytes(data: bytes) -> Optional[str]:
    """Inspect magic bytes regardless of filename extension or client MIME header."""
    if len(data) < 12:
        return None
    if data.startswith(b"\xff\xd8\xff"):
        return "JPEG"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "PNG"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "WEBP"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "GIF"
    if data[:2] == b"BM":
        return "BMP"
    if data[:4] in (b"II*\x00", b"MM\x00*"):
        return "TIFF"
    return None


def image_has_transparency(img: Image.Image) -> bool:
    """Return True when the image carries an alpha channel or transparency table."""
    if img.mode in ("RGBA", "LA", "PA"):
        return True
    if "transparency" in img.info:
        return True
    return False


def load_preprocessed_image(file_bytes: bytes) -> tuple[Image.Image, Optional[int], bool]:
    """Decode validated bytes, normalize EXIF orientation, and preserve alpha if present."""
    Image.MAX_IMAGE_PIXELS = settings.max_image_pixels
    with Image.open(io.BytesIO(file_bytes)) as raw_img:
        raw_img.load()
        exif = raw_img.getexif()
        orientation = exif.get(274) if exif else None
        has_alpha = image_has_transparency(raw_img)

        # For multi-frame GIF/TIFF take first frame safely
        if getattr(raw_img, "is_animated", False):
            raw_img.seek(0)

        upright = ImageOps.exif_transpose(raw_img)
        if has_alpha and upright.mode != "RGBA":
            upright = upright.convert("RGBA")
        elif not has_alpha and upright.mode not in ("RGB", "L"):
            upright = upright.convert("RGB")
        else:
            upright = upright.copy()

    return upright, orientation, has_alpha


def validate_image_bytes(
    data: bytes,
    declared_mime_type: Optional[str] = None,
    max_size_bytes: Optional[int] = None,
) -> ValidatedImageInfo:
    """Validate uploaded bytes against magic bytes, Pillow verify/load, pixel limits, and OpenCV."""
    limit = max_size_bytes or settings.max_file_size_bytes

    if not data:
        raise ImageValidationError("Uploaded file is empty.")

    if len(data) > limit:
        max_mb = round(limit / (1024 * 1024), 2)
        raise ImageValidationError(f"File exceeds maximum allowed size of {max_mb} MB.")

    magic_format = detect_format_from_bytes(data)
    if magic_format is None or magic_format not in SUPPORTED_INPUT_FORMATS:
        raise ImageValidationError(
            "Unsupported or invalid image file signature. Allowed formats: JPEG, PNG, WEBP, BMP, TIFF, GIF."
        )

    Image.MAX_IMAGE_PIXELS = settings.max_image_pixels

    # Step 1: Structural verify() pass
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as img_verify:
                detected_format = (img_verify.format or "").upper()
                if detected_format not in SUPPORTED_INPUT_FORMATS:
                    raise ImageValidationError(f"Unsupported image format: {detected_format or 'unknown'}")
                img_verify.verify()
    except Image.DecompressionBombError as exc:
        raise ImageValidationError("Image exceeds maximum safe pixel count (decompression bomb guard).") from exc
    except Image.DecompressionBombWarning as exc:
        raise ImageValidationError("Image exceeds maximum safe pixel count.") from exc
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise ImageValidationError(f"Corrupted or unreadable image file: {exc}") from exc

    # Step 2: Full pixel decode + EXIF orientation check
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as img:
                img.load()
                if getattr(img, "is_animated", False):
                    img.seek(0)

                raw_mode = img.mode
                has_alpha = image_has_transparency(img)
                exif = img.getexif()
                orientation = int(exif.get(274)) if exif and exif.get(274) is not None else None

                upright = ImageOps.exif_transpose(img)
                width, height = upright.size

                if width <= 0 or height <= 0:
                    raise ImageValidationError("Image has invalid zero dimensions.")

                if width > settings.max_dimension or height > settings.max_dimension:
                    raise ImageValidationError(
                        f"Image dimensions ({width}x{height}) exceed maximum limit of {settings.max_dimension}px."
                    )

                if width * height > settings.max_image_pixels:
                    raise ImageValidationError("Image total pixel count exceeds safe limit.")

                # Step 3: OpenCV sanity check on decoded buffer (for non-GIF/TIFF or universal RGB buffer)
                arr = np.asarray(upright.convert("RGB"))
                if arr.size == 0:
                    raise ImageValidationError("Image decoded to an empty pixel buffer.")
                # Verify OpenCV can convert/process the matrix cleanly
                _ = cv2.cvtColor(arr[: min(8, height), : min(8, width)], cv2.COLOR_RGB2BGR)
    except ImageValidationError:
        raise
    except (Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise ImageValidationError("Image exceeds safe pixel limits.") from exc
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise ImageValidationError(f"Corrupted image payload: {exc}") from exc

    actual_mime = FORMAT_MIME_TYPES.get(detected_format, "application/octet-stream")
    normalized_declared = declared_mime_type.lower().strip() if declared_mime_type else None
    if normalized_declared == "image/jpg":
        normalized_declared = "image/jpeg"
    mime_mismatch = bool(normalized_declared and normalized_declared != actual_mime)

    return ValidatedImageInfo(
        detected_format=detected_format,
        mime_type=actual_mime,
        declared_mime_type=declared_mime_type,
        mime_mismatch=mime_mismatch,
        width=width,
        height=height,
        file_size_bytes=len(data),
        color_mode=raw_mode,
        has_transparency=has_alpha,
        exif_orientation=orientation,
    )
