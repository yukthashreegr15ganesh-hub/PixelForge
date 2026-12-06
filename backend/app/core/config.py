"""Application configuration, limits, and dimension presets."""

from __future__ import annotations

from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or defaults."""

    model_config = SettingsConfigDict(
        env_prefix="PIXELFORGE_",
        env_file=".env",
        extra="ignore",
    )

    app_name: str = "PixelForge"
    env: str = "development"
    host: str = "127.0.0.1"
    port: int = 8000

    storage_dir: Path = Field(default=BASE_DIR / "storage")
    max_file_size_mb: int = 25
    max_batch_files: int = 50
    max_image_pixels: int = 40_000_000
    max_dimension: int = 16_000
    temp_ttl_hours: int = 24
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    cors_origin_regex: str = ""

    @property
    def max_file_size_bytes(self) -> int:
        return self.max_file_size_mb * 1024 * 1024

    @property
    def uploads_dir(self) -> Path:
        return self.storage_dir / "uploads"

    @property
    def jobs_dir(self) -> Path:
        return self.storage_dir / "jobs"

    @property
    def db_path(self) -> Path:
        return self.storage_dir / "pixelforge.db"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]


SUPPORTED_INPUT_FORMATS: set[str] = {"JPEG", "PNG", "WEBP", "BMP", "TIFF", "GIF"}
SUPPORTED_OUTPUT_FORMATS: set[str] = {"JPEG", "PNG", "WEBP"}

FORMAT_EXTENSIONS: dict[str, str] = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}

FORMAT_MIME_TYPES: dict[str, str] = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
    "BMP": "image/bmp",
    "TIFF": "image/tiff",
    "GIF": "image/gif",
}

RESIZE_PRESETS: dict[str, dict[str, int | str]] = {
    "instagram_square": {"label": "Instagram Square", "width": 1080, "height": 1080},
    "instagram_story": {"label": "Instagram Story / Reel", "width": 1080, "height": 1920},
    "youtube_thumbnail": {"label": "YouTube Thumbnail", "width": 1280, "height": 720},
    "hd_1080p": {"label": "Full HD (1080p)", "width": 1920, "height": 1080},
    "uhd_4k": {"label": "4K UHD", "width": 3840, "height": 2160},
    "social_banner": {"label": "Social Link Banner", "width": 1200, "height": 628},
    "ecommerce_product": {"label": "E-Commerce Product", "width": 1000, "height": 1000},
    "avatar_512": {"label": "Profile Avatar", "width": 512, "height": 512},
}

settings = Settings()
