"""Image compression engine for JPEG, PNG, and WEBP with visual quality analysis."""

from __future__ import annotations

import io
from dataclasses import dataclass
from PIL import Image

from app.models.schemas import CompressionOptions
from app.services.converter import normalize_output_format, prepare_for_format
from app.utils.quality_metrics import calculate_compression_stats, compute_visual_quality


@dataclass
class EncodedOutput:
    data: bytes
    output_format: str
    width: int
    height: int
    processed_size_bytes: int
    bytes_saved: int
    compression_percentage: float
    psnr: float | None
    ssim: float | None


def encode_and_compress(
    img: Image.Image,
    target_format: str,
    compression: CompressionOptions,
    original_img_for_metrics: Image.Image,
    original_size_bytes: int,
    background_color: str = "#FFFFFF",
) -> EncodedOutput:
    """Encode a PIL image to the target format with compression and measure real metrics."""
    fmt = normalize_output_format(target_format, target_format)
    prepared = prepare_for_format(img, fmt, background_color=background_color)

    buf = io.BytesIO()
    if fmt == "JPEG":
        prepared.save(
            buf,
            format="JPEG",
            quality=compression.jpeg_quality,
            optimize=True,
            progressive=compression.jpeg_progressive,
            subsampling=0 if compression.jpeg_quality >= 92 else 2,
        )
    elif fmt == "PNG":
        to_save = prepared
        if compression.png_quantize:
            # FASTOCTREE (method=2) supports RGBA palette quantization cleanly
            method = Image.Quantize.FASTOCTREE if prepared.mode == "RGBA" else Image.Quantize.MEDIANCUT
            to_save = prepared.quantize(colors=256, method=method)
        to_save.save(
            buf,
            format="PNG",
            optimize=True,
            compress_level=compression.png_compress_level,
        )
    elif fmt == "WEBP":
        prepared.save(
            buf,
            format="WEBP",
            quality=compression.webp_quality,
            lossless=compression.webp_lossless,
            method=6,
        )

    encoded_bytes = buf.getvalue()
    processed_size = len(encoded_bytes)
    bytes_saved, compression_pct = calculate_compression_stats(original_size_bytes, processed_size)

    # Decode compressed bytes to measure true post-encoding visual fidelity (PSNR / SSIM)
    with Image.open(io.BytesIO(encoded_bytes)) as decoded_proc:
        decoded_proc.load()
        quality_metrics = compute_visual_quality(original_img_for_metrics, decoded_proc)

    return EncodedOutput(
        data=encoded_bytes,
        output_format=fmt,
        width=prepared.width,
        height=prepared.height,
        processed_size_bytes=processed_size,
        bytes_saved=bytes_saved,
        compression_percentage=compression_pct,
        psnr=quality_metrics["psnr"],
        ssim=quality_metrics["ssim"],
    )
