"""Real compression metrics and OpenCV/NumPy visual quality measurements (PSNR & SSIM)."""

from __future__ import annotations

import cv2
import numpy as np
from PIL import Image


def calculate_compression_stats(original_bytes: int, processed_bytes: int) -> tuple[int, float]:
    """Return (bytes_saved, compression_percentage) from actual byte counts."""
    if original_bytes <= 0:
        return 0, 0.0
    bytes_saved = original_bytes - processed_bytes
    percentage = round((bytes_saved / original_bytes) * 100.0, 2)
    return bytes_saved, percentage


def _to_rgb_array(img: Image.Image) -> np.ndarray:
    """Convert a PIL image to an RGB uint8 NumPy array for consistent metric calculation."""
    if img.mode == "RGBA":
        bg = Image.new("RGB", img.size, (255, 255, 255))
        bg.paste(img, mask=img.getchannel("A"))
        return np.asarray(bg, dtype=np.uint8)
    if img.mode != "RGB":
        return np.asarray(img.convert("RGB"), dtype=np.uint8)
    return np.asarray(img, dtype=np.uint8)


def compute_visual_quality(original_img: Image.Image, processed_img: Image.Image) -> dict[str, float | None]:
    """Compute PSNR and SSIM between original and processed images using OpenCV/NumPy."""
    orig_arr = _to_rgb_array(original_img)
    proc_arr = _to_rgb_array(processed_img)

    # Align dimensions if resized so fidelity can still be estimated cleanly
    if orig_arr.shape[:2] != proc_arr.shape[:2]:
        h, w = orig_arr.shape[:2]
        proc_arr = cv2.resize(proc_arr, (w, h), interpolation=cv2.INTER_AREA)

    orig_f = orig_arr.astype(np.float64)
    proc_f = proc_arr.astype(np.float64)

    mse = float(np.mean((orig_f - proc_f) ** 2))
    if mse == 0.0:
        psnr = 100.0
    else:
        psnr = round(float(10.0 * np.log10((255.0 ** 2) / mse)), 2)

    # Compute grayscale luminance SSIM using OpenCV Gaussian window
    orig_y = cv2.cvtColor(orig_arr, cv2.COLOR_RGB2GRAY).astype(np.float64)
    proc_y = cv2.cvtColor(proc_arr, cv2.COLOR_RGB2GRAY).astype(np.float64)

    c1 = (0.01 * 255.0) ** 2
    c2 = (0.03 * 255.0) ** 2

    if min(orig_y.shape) < 11:
        ssim_val = 1.0 if mse == 0.0 else max(0.0, min(1.0, 1.0 - mse / (255.0 ** 2)))
        return {"psnr": psnr, "ssim": round(float(ssim_val), 4)}

    mu1 = cv2.GaussianBlur(orig_y, (11, 11), 1.5)
    mu2 = cv2.GaussianBlur(proc_y, (11, 11), 1.5)
    mu1_sq = mu1 * mu1
    mu2_sq = mu2 * mu2
    mu1_mu2 = mu1 * mu2

    sigma1_sq = cv2.GaussianBlur(orig_y * orig_y, (11, 11), 1.5) - mu1_sq
    sigma2_sq = cv2.GaussianBlur(proc_y * proc_y, (11, 11), 1.5) - mu2_sq
    sigma12 = cv2.GaussianBlur(orig_y * proc_y, (11, 11), 1.5) - mu1_mu2

    numerator = (2.0 * mu1_mu2 + c1) * (2.0 * sigma12 + c2)
    denominator = (mu1_sq + mu2_sq + c1) * (sigma1_sq + sigma2_sq + c2)
    ssim_map = numerator / np.where(denominator == 0, 1e-12, denominator)
    ssim_val = round(float(np.clip(np.mean(ssim_map), 0.0, 1.0)), 4)

    return {"psnr": psnr, "ssim": ssim_val}
