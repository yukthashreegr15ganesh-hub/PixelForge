"""OpenCV-powered high-quality image resizing engine with aspect-ratio protection."""

from __future__ import annotations

import cv2
import numpy as np
from PIL import Image

from app.core.config import RESIZE_PRESETS, settings
from app.models.schemas import InterpolationMethod, ResizeOptions


_INTERPOLATION_MAP: dict[str, int] = {
    "area": cv2.INTER_AREA,
    "lanczos": cv2.INTER_LANCZOS4,
    "bicubic": cv2.INTER_CUBIC,
    "bilinear": cv2.INTER_LINEAR,
}


def _parse_hex_rgb(hex_color: str) -> tuple[int, int, int]:
    cleaned = hex_color.lstrip("#")
    return (int(cleaned[0:2], 16), int(cleaned[2:4], 16), int(cleaned[4:6], 16))


def _select_interpolation(
    method: InterpolationMethod,
    src_w: int,
    src_h: int,
    dst_w: int,
    dst_h: int,
) -> int:
    if method != "auto":
        return _INTERPOLATION_MAP[method]
    # INTER_AREA eliminates moire when downscaling; LANCZOS4 preserves crispness when upscaling
    if dst_w < src_w or dst_h < src_h:
        return cv2.INTER_AREA
    return cv2.INTER_LANCZOS4


def _cv_resize_pil(img: Image.Image, target_w: int, target_h: int, method: InterpolationMethod) -> Image.Image:
    src_w, src_h = img.size
    if (src_w, src_h) == (target_w, target_h):
        return img.copy()

    interp = _select_interpolation(method, src_w, src_h, target_w, target_h)
    arr = np.asarray(img)
    resized = cv2.resize(arr, (target_w, target_h), interpolation=interp)
    return Image.fromarray(resized, mode=img.mode)


def resolve_target_dimensions(orig_w: int, orig_h: int, options: ResizeOptions) -> tuple[int, int, str]:
    """Compute safe (target_w, target_h, effective_mode) preventing accidental distortion."""
    mode = options.mode
    req_w = options.width
    req_h = options.height

    if options.preset:
        preset = RESIZE_PRESETS.get(options.preset)
        if not preset:
            raise ValueError(f"Unknown resize preset: {options.preset}")
        req_w = int(preset["width"])
        req_h = int(preset["height"])

    if mode == "percentage" or (options.scale_percent is not None and req_w is None and req_h is None):
        pct = options.scale_percent or 100.0
        target_w = max(1, round(orig_w * (pct / 100.0)))
        target_h = max(1, round(orig_h * (pct / 100.0)))
        effective_mode = "fit"
    else:
        if req_w is None and req_h is None:
            return orig_w, orig_h, "fit"

        if options.maintain_aspect_ratio:
            if req_w is not None and req_h is None:
                target_w = req_w
                target_h = max(1, round(req_w * (orig_h / orig_w)))
            elif req_h is not None and req_w is None:
                target_h = req_h
                target_w = max(1, round(req_h * (orig_w / orig_h)))
            else:
                target_w = int(req_w)
                target_h = int(req_h)

            # Prevent accidental stretching when aspect ratio protection is enabled
            effective_mode = "fit" if mode == "exact" else mode
        else:
            target_w = int(req_w or orig_w)
            target_h = int(req_h or orig_h)
            effective_mode = mode

    if options.prevent_upscale:
        scale_limit = min(1.0, target_w / orig_w, target_h / orig_h)
        if target_w > orig_w or target_h > orig_h:
            target_w = max(1, min(target_w, round(orig_w * scale_limit)))
            target_h = max(1, min(target_h, round(orig_h * scale_limit)))

    if target_w > settings.max_dimension or target_h > settings.max_dimension:
        raise ValueError(f"Target dimensions ({target_w}x{target_h}) exceed max limit of {settings.max_dimension}px.")
    if target_w * target_h > settings.max_image_pixels:
        raise ValueError("Target pixel area exceeds maximum allowed limit.")

    return target_w, target_h, effective_mode


def resize_image(img: Image.Image, options: ResizeOptions) -> Image.Image:
    """Resize a PIL image using OpenCV high-quality interpolation and distortion guards."""
    orig_w, orig_h = img.size
    target_w, target_h, effective_mode = resolve_target_dimensions(orig_w, orig_h, options)

    if effective_mode == "exact":
        return _cv_resize_pil(img, target_w, target_h, options.interpolation)

    if effective_mode == "fit":
        scale = min(target_w / orig_w, target_h / orig_h)
        if options.prevent_upscale:
            scale = min(scale, 1.0)
        fit_w = max(1, round(orig_w * scale))
        fit_h = max(1, round(orig_h * scale))
        return _cv_resize_pil(img, fit_w, fit_h, options.interpolation)

    if effective_mode == "fill":
        scale = max(target_w / orig_w, target_h / orig_h)
        if options.prevent_upscale and scale > 1.0:
            scale = 1.0
        scaled_w = max(target_w if not options.prevent_upscale else 1, round(orig_w * scale))
        scaled_h = max(target_h if not options.prevent_upscale else 1, round(orig_h * scale))
        resized = _cv_resize_pil(img, scaled_w, scaled_h, options.interpolation)
        left = max(0, (resized.width - target_w) // 2)
        top = max(0, (resized.height - target_h) // 2)
        right = min(resized.width, left + target_w)
        bottom = min(resized.height, top + target_h)
        return resized.crop((left, top, right, bottom))

    if effective_mode == "pad":
        scale = min(target_w / orig_w, target_h / orig_h)
        if options.prevent_upscale:
            scale = min(scale, 1.0)
        fit_w = max(1, round(orig_w * scale))
        fit_h = max(1, round(orig_h * scale))
        resized = _cv_resize_pil(img, fit_w, fit_h, options.interpolation)

        r, g, b = _parse_hex_rgb(options.pad_color)
        if resized.mode == "RGBA":
            canvas = Image.new("RGBA", (target_w, target_h), (r, g, b, 255))
            offset = ((target_w - fit_w) // 2, (target_h - fit_h) // 2)
            canvas.paste(resized, offset, mask=resized.getchannel("A"))
            return canvas
        rgb_resized = resized.convert("RGB")
        canvas = Image.new("RGB", (target_w, target_h), (r, g, b))
        offset = ((target_w - fit_w) // 2, (target_h - fit_h) // 2)
        canvas.paste(rgb_resized, offset)
        return canvas

    return _cv_resize_pil(img, target_w, target_h, options.interpolation)
