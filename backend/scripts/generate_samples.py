"""Generate a diverse real image sample dataset for testing and QA."""

from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont


SAMPLE_DIR = Path(__file__).resolve().parents[2] / "sample_data"


def create_landscape_photo(path: Path) -> None:
    """Create a rich 1600x1067 RGB JPEG with gradients and textures."""
    width, height = 1600, 1067
    x = np.linspace(0, 1, width, dtype=np.float32)
    y = np.linspace(0, 1, height, dtype=np.float32)
    xv, yv = np.meshgrid(x, y)

    r = (np.sin(xv * 3.14) * 180 + 50).clip(0, 255)
    g = ((1 - yv) * 160 + np.cos(yv * 4.0) * 40 + 40).clip(0, 255)
    b = (yv * 200 + 45).clip(0, 255)

    arr = np.stack([r, g, b], axis=-1).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB")
    draw = ImageDraw.Draw(img)
    draw.ellipse([180, 140, 420, 380], fill=(255, 215, 90))
    draw.polygon([(0, 900), (450, 520), (920, 860), (1300, 480), (1600, 820), (1600, 1067), (0, 1067)], fill=(42, 68, 92))
    img.save(path, format="JPEG", quality=95)


def create_exif_rotated_portrait(path: Path) -> None:
    """Create a JPEG with EXIF Orientation=6 (90 deg CW rotation needed)."""
    # Store 1200x800 landscape pixels with EXIF tag 274 = 6 so upright is 800x1200
    img = Image.new("RGB", (1200, 800), color=(240, 245, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([40, 40, 1160, 760], outline=(37, 99, 235), width=16)
    draw.rectangle([120, 120, 480, 680], fill=(124, 58, 237))
    exif = img.getexif()
    exif[274] = 6  # Orientation: Rotate 90 CW
    img.save(path, format="JPEG", quality=92, exif=exif)


def create_transparent_logo(path: Path) -> None:
    """Create an 800x800 RGBA PNG with true alpha transparency."""
    img = Image.new("RGBA", (800, 800), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([80, 80, 720, 720], radius=140, fill=(37, 99, 235, 235))
    draw.ellipse([200, 200, 600, 600], fill=(124, 58, 237, 220))
    draw.polygon([(400, 220), (560, 540), (240, 540)], fill=(255, 255, 255, 255))
    img.save(path, format="PNG")


def create_ui_card_png(path: Path) -> None:
    """Create a 1440x900 RGB PNG simulating crisp UI panels for PNG optimization."""
    img = Image.new("RGB", (1440, 900), (248, 250, 252))
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, 1440, 80], fill=(255, 255, 255))
    draw.rounded_rectangle([60, 130, 460, 430], radius=20, fill=(255, 255, 255), outline=(226, 232, 240), width=3)
    draw.rounded_rectangle([520, 130, 920, 430], radius=20, fill=(255, 255, 255), outline=(226, 232, 240), width=3)
    draw.rounded_rectangle([980, 130, 1380, 430], radius=20, fill=(255, 255, 255), outline=(226, 232, 240), width=3)
    draw.rounded_rectangle([60, 480, 1380, 840], radius=24, fill=(37, 99, 235))
    img.save(path, format="PNG", compress_level=1)


def create_webp_artwork(path: Path) -> None:
    """Create a 1024x768 RGBA WEBP image."""
    img = Image.new("RGBA", (1024, 768), (245, 243, 255, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([64, 64, 960, 704], radius=64, fill=(124, 58, 237, 210))
    draw.ellipse([260, 140, 760, 640], fill=(59, 130, 246, 235))
    img.save(path, format="WEBP", quality=92)


def create_invalid_and_corrupted(sample_dir: Path) -> None:
    """Create non-image and corrupted sample files for negative validation tests."""
    (sample_dir / "sample_invalid_fake.jpg").write_text(
        "This is plain text pretending to be a JPEG file.", encoding="utf-8"
    )
    # Truncated PNG header + incomplete IHDR chunk
    (sample_dir / "sample_corrupted.png").write_bytes(
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x01\x00"
    )


def generate_all(output_dir: Path | None = None) -> list[Path]:
    """Generate the complete sample dataset and return created file paths."""
    target = output_dir or SAMPLE_DIR
    target.mkdir(parents=True, exist_ok=True)

    paths = [
        target / "sample_landscape_photo.jpg",
        target / "sample_portrait_exif.jpg",
        target / "sample_transparent_logo.png",
        target / "sample_ui_card.png",
        target / "sample_webp_artwork.webp",
    ]
    create_landscape_photo(paths[0])
    create_exif_rotated_portrait(paths[1])
    create_transparent_logo(paths[2])
    create_ui_card_png(paths[3])
    create_webp_artwork(paths[4])
    create_invalid_and_corrupted(target)
    paths.extend([target / "sample_invalid_fake.jpg", target / "sample_corrupted.png"])
    return paths


if __name__ == "__main__":
    created = generate_all()
    for p in created:
        print(f"Generated: {p} ({p.stat().st_size} bytes)")
