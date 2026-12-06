"""Pydantic request and response models for PixelForge."""

from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator
import re


OutputFormat = Literal["JPEG", "JPG", "PNG", "WEBP"]
ResizeMode = Literal["fit", "fill", "pad", "exact", "percentage"]
InterpolationMethod = Literal["auto", "area", "lanczos", "bicubic", "bilinear"]


class ImageMetadata(BaseModel):
    image_id: str
    original_filename: str
    safe_filename: str
    detected_format: str
    mime_type: str
    declared_mime_type: Optional[str] = None
    mime_mismatch: bool = False
    width: int
    height: int
    file_size_bytes: int
    color_mode: str
    has_transparency: bool
    exif_orientation: Optional[int] = None
    uploaded_at: datetime
    preview_url: str


class UploadRejectedFile(BaseModel):
    filename: str
    error: str


class UploadResponse(BaseModel):
    uploaded: list[ImageMetadata]
    rejected: list[UploadRejectedFile] = Field(default_factory=list)
    total_uploaded: int
    total_rejected: int


class ResizeOptions(BaseModel):
    width: Optional[int] = Field(default=None, ge=1, le=16000)
    height: Optional[int] = Field(default=None, ge=1, le=16000)
    scale_percent: Optional[float] = Field(default=None, ge=1.0, le=400.0)
    preset: Optional[str] = None
    mode: ResizeMode = "fit"
    maintain_aspect_ratio: bool = True
    prevent_upscale: bool = False
    interpolation: InterpolationMethod = "auto"
    pad_color: str = "#FFFFFF"

    @field_validator("pad_color")
    @classmethod
    def validate_hex_color(cls, value: str) -> str:
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", value.strip()):
            raise ValueError("Color must be a 6-digit hex code like #FFFFFF")
        return value.strip().upper()


class CompressionOptions(BaseModel):
    jpeg_quality: int = Field(default=82, ge=1, le=100)
    jpeg_progressive: bool = True
    png_compress_level: int = Field(default=9, ge=0, le=9)
    png_quantize: bool = False
    webp_quality: int = Field(default=82, ge=1, le=100)
    webp_lossless: bool = False


class ConversionOptions(BaseModel):
    target_format: Optional[OutputFormat] = None
    background_color: str = "#FFFFFF"

    @field_validator("background_color")
    @classmethod
    def validate_bg_color(cls, value: str) -> str:
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", value.strip()):
            raise ValueError("Background color must be a 6-digit hex code like #FFFFFF")
        return value.strip().upper()


class ResizeRequest(BaseModel):
    image_id: str
    resize: ResizeOptions
    output_format: Optional[OutputFormat] = None
    quality: int = Field(default=90, ge=1, le=100)
    background_color: str = "#FFFFFF"


class CompressRequest(BaseModel):
    image_id: str
    compression: CompressionOptions = Field(default_factory=CompressionOptions)
    output_format: Optional[OutputFormat] = None
    background_color: str = "#FFFFFF"


class ConvertRequest(BaseModel):
    image_id: str
    target_format: OutputFormat
    background_color: str = "#FFFFFF"
    quality: int = Field(default=90, ge=1, le=100)

    @field_validator("background_color")
    @classmethod
    def validate_bg(cls, value: str) -> str:
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", value.strip()):
            raise ValueError("Background color must be a 6-digit hex code like #FFFFFF")
        return value.strip().upper()


class BatchProcessRequest(BaseModel):
    image_ids: list[str] = Field(min_length=1, max_length=50)
    enable_resize: bool = False
    resize: ResizeOptions = Field(default_factory=ResizeOptions)
    compression: CompressionOptions = Field(default_factory=CompressionOptions)
    conversion: ConversionOptions = Field(default_factory=ConversionOptions)


class ProcessedImageResult(BaseModel):
    image_id: str
    result_id: str
    original_filename: str
    output_filename: Optional[str] = None
    status: Literal["pending", "processing", "completed", "failed"]
    error: Optional[str] = None
    original_format: str
    output_format: Optional[str] = None
    original_width: int
    original_height: int
    new_width: Optional[int] = None
    new_height: Optional[int] = None
    original_size_bytes: int
    processed_size_bytes: Optional[int] = None
    bytes_saved: Optional[int] = None
    compression_percentage: Optional[float] = None
    psnr: Optional[float] = None
    ssim: Optional[float] = None
    had_transparency: bool = False
    original_preview_url: str
    processed_preview_url: Optional[str] = None
    download_url: Optional[str] = None


class JobResponse(BaseModel):
    job_id: str
    job_type: Literal["resize", "compress", "convert", "batch"]
    status: Literal["completed", "partial", "failed"]
    created_at: datetime
    total_files: int
    succeeded_files: int
    failed_files: int
    total_original_bytes: int
    total_processed_bytes: int
    total_bytes_saved: int
    average_compression_percentage: float
    zip_download_url: Optional[str] = None
    settings_summary: dict
    items: list[ProcessedImageResult]


class FormatStat(BaseModel):
    format: str
    count: int
    bytes_saved: int


class RecentJobSummary(BaseModel):
    job_id: str
    job_type: str
    status: str
    created_at: datetime
    total_files: int
    succeeded_files: int
    failed_files: int
    total_original_bytes: int
    total_processed_bytes: int
    total_bytes_saved: int
    average_compression_percentage: float


class AnalyticsStatsResponse(BaseModel):
    total_images_processed: int
    total_bytes_saved: int
    total_original_bytes: int
    total_processed_bytes: int
    average_compression_percentage: float
    total_batch_jobs: int
    format_distribution: list[FormatStat]
    recent_activity: list[RecentJobSummary]
