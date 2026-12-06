"""Image format conversion and alpha-transparency compositing service."""

from __future__ import annotations

from PIL import Image

from app.core.config import SUPPORTED_OUTPUT_FORMATS


def normalize_output_format(fmt: str | None, fallback_format: str) -> str:
    """Normalize format aliases (e.g., JPG -> JPEG) and validate output format support."""
    candidate = (fmt or fallback_format).upper().strip()
    if candidate == "JPG":
        candidate = "JPEG"
    if candidate not in SUPPORTED_OUTPUT_FORMATS:
        # Map non-web input formats (BMP, TIFF, GIF) to PNG by default when no target given
        if fmt is None:
            return "PNG"
        raise ValueError(f"Unsupported output format: {candidate}. Choose JPEG, PNG, or WEBP.")
    return candidate


def _parse_hex_color(hex_color: str) -> tuple[int, int, int]:
    cleaned = hex_color.lstrip("#")
    if len(cleaned) != 6:
        raise ValueError("Background color must be a 6-digit hex string such as #FFFFFF.")
    return (int(cleaned[0:2], 16), int(cleaned[2:4], 16), int(cleaned[4:6], 16))


def prepare_for_format(
    img: Image.Image,
    target_format: str,
    background_color: str = "#FFFFFF",
) -> Image.Image:
    """Convert image color mode safely for the target format, compositing alpha when needed."""
    fmt = normalize_output_format(target_format, target_format)

    if fmt == "JPEG":
        if img.mode in ("RGBA", "LA", "PA") or "transparency" in img.info:
            rgba = img.convert("RGBA")
            rgb_bg = _parse_hex_color(background_color)
            background = Image.new("RGBA", rgba.size, (*rgb_bg, 255))
            composited = Image.alpha_composite(background, rgba)
            return composited.convert("RGB")
        if img.mode != "RGB":
            return img.convert("RGB")
        return img.copy()

    # PNG and WEBP support full RGBA transparency
    if img.mode in ("RGBA", "LA", "PA") or "transparency" in img.info:
        return img.convert("RGBA")
    if img.mode not in ("RGB", "L"):
        return img.convert("RGB")
    return img.copy()
