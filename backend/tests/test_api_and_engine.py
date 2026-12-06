"""Comprehensive backend unit and API integration tests for PixelForge."""

from __future__ import annotations

import io
import os
import time
import zipfile
from pathlib import Path

from PIL import Image

from app.utils.file_security import cleanup_expired_directories, sanitize_filename


def _upload_file(client, file_path: Path, filename: str | None = None, mime: str = "application/octet-stream"):
    with file_path.open("rb") as f:
        return client.post(
            "/api/v1/images/upload",
            files={"files": (filename or file_path.name, f, mime)},
        )


def test_health_and_initial_stats(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["app"] == "PixelForge"
    assert "instagram_square" in body["presets"]

    stats = client.get("/api/v1/stats")
    assert stats.status_code == 200
    assert stats.json()["total_images_processed"] == 0
    assert stats.json()["total_batch_jobs"] == 0


def test_upload_valid_and_exif_orientation_and_mime_mismatch(client, sample_dir):
    # EXIF rotated JPEG uploaded with intentionally wrong MIME type & unsafe path prefix
    exif_path = sample_dir / "sample_portrait_exif.jpg"
    res = _upload_file(client, exif_path, filename="../../evil/my portrait?.jpg", mime="image/png")
    assert res.status_code == 201
    data = res.json()
    assert data["total_uploaded"] == 1
    meta = data["uploaded"][0]
    assert meta["detected_format"] == "JPEG"
    assert meta["mime_type"] == "image/jpeg"
    assert meta["mime_mismatch"] is True
    assert meta["exif_orientation"] == 6
    # Raw stored pixels are 1200x800, upright EXIF orientation=6 is 800x1200
    assert meta["width"] == 800
    assert meta["height"] == 1200
    assert ".." not in meta["safe_filename"]
    assert "/" not in meta["safe_filename"]


def test_invalid_and_corrupted_images_rejected(client, sample_dir):
    fake_res = _upload_file(client, sample_dir / "sample_invalid_fake.jpg", mime="image/jpeg")
    assert fake_res.status_code == 400

    corrupt_res = _upload_file(client, sample_dir / "sample_corrupted.png", mime="image/png")
    assert corrupt_res.status_code == 400

    empty_res = client.post(
        "/api/v1/images/upload",
        files={"files": ("empty.png", io.BytesIO(b""), "image/png")},
    )
    assert empty_res.status_code == 400


def test_mixed_upload_accepts_valid_and_reports_rejected(client, sample_dir):
    files = [
        ("files", ("good.png", (sample_dir / "sample_transparent_logo.png").read_bytes(), "image/png")),
        ("files", ("bad.jpg", (sample_dir / "sample_invalid_fake.jpg").read_bytes(), "image/jpeg")),
    ]
    res = client.post("/api/v1/images/upload", files=files)
    assert res.status_code == 201
    body = res.json()
    assert body["total_uploaded"] == 1
    assert body["total_rejected"] == 1
    assert body["rejected"][0]["filename"] == "bad.jpg"


def test_resize_accuracy_and_aspect_ratio_preservation(client, sample_dir):
    # 1600x1067 landscape image (~3:2)
    up = _upload_file(client, sample_dir / "sample_landscape_photo.jpg", mime="image/jpeg").json()
    image_id = up["uploaded"][0]["image_id"]

    # Resize by width only -> aspect ratio preserved
    res_fit = client.post(
        "/api/v1/images/resize",
        json={
            "image_id": image_id,
            "resize": {"width": 800, "mode": "fit", "maintain_aspect_ratio": True},
        },
    )
    assert res_fit.status_code == 200
    item = res_fit.json()["items"][0]
    assert item["new_width"] == 800
    assert item["new_height"] == 534

    # Attempt "exact" with maintain_aspect_ratio=True -> protection prevents distortion (falls back to fit)
    res_guard = client.post(
        "/api/v1/images/resize",
        json={
            "image_id": image_id,
            "resize": {"width": 400, "height": 400, "mode": "exact", "maintain_aspect_ratio": True},
        },
    )
    assert res_guard.status_code == 200
    guarded = res_guard.json()["items"][0]
    assert guarded["new_width"] == 400
    assert guarded["new_height"] < 400  # Not stretched into square

    # Fill (center-crop) to exact 600x600 without distortion
    res_fill = client.post(
        "/api/v1/images/resize",
        json={
            "image_id": image_id,
            "resize": {"width": 600, "height": 600, "mode": "fill", "maintain_aspect_ratio": True},
        },
    )
    assert res_fill.status_code == 200
    filled = res_fill.json()["items"][0]
    assert filled["new_width"] == 600
    assert filled["new_height"] == 600

    # Percentage resize (50%)
    res_pct = client.post(
        "/api/v1/images/resize",
        json={
            "image_id": image_id,
            "resize": {"scale_percent": 50, "mode": "percentage"},
        },
    )
    assert res_pct.status_code == 200
    pct_item = res_pct.json()["items"][0]
    assert pct_item["new_width"] == 800
    assert pct_item["new_height"] == 534


def test_compression_reduces_size_and_computes_quality_metrics(client, sample_dir):
    up = _upload_file(client, sample_dir / "sample_landscape_photo.jpg", mime="image/jpeg").json()
    image_id = up["uploaded"][0]["image_id"]
    orig_size = up["uploaded"][0]["file_size_bytes"]

    res = client.post(
        "/api/v1/images/compress",
        json={
            "image_id": image_id,
            "compression": {"jpeg_quality": 55, "jpeg_progressive": True},
        },
    )
    assert res.status_code == 200
    item = res.json()["items"][0]
    assert item["processed_size_bytes"] < orig_size
    assert item["bytes_saved"] > 0
    assert item["compression_percentage"] > 0
    assert item["psnr"] is not None and item["psnr"] > 20
    assert item["ssim"] is not None and 0 < item["ssim"] <= 1.0


def test_format_conversion_and_transparency_handling(client, sample_dir):
    logo_up = _upload_file(client, sample_dir / "sample_transparent_logo.png", mime="image/png").json()
    logo_id = logo_up["uploaded"][0]["image_id"]
    assert logo_up["uploaded"][0]["has_transparency"] is True

    # PNG (RGBA) -> JPEG with custom background color (#2563EB)
    to_jpg = client.post(
        "/api/v1/images/convert",
        json={
            "image_id": logo_id,
            "target_format": "JPEG",
            "background_color": "#2563EB",
            "quality": 90,
        },
    )
    assert to_jpg.status_code == 200
    jpg_item = to_jpg.json()["items"][0]
    assert jpg_item["output_format"] == "JPEG"
    dl_jpg = client.get(jpg_item["download_url"])
    assert dl_jpg.status_code == 200
    with Image.open(io.BytesIO(dl_jpg.content)) as im:
        assert im.format == "JPEG"
        # Top-left corner was transparent in logo -> should now match #2563EB (~37, 99, 235)
        r, g, b = im.getpixel((5, 5))
        assert abs(r - 37) < 10 and abs(g - 99) < 10 and abs(b - 235) < 10

    # PNG (RGBA) -> WEBP preserving alpha channel
    to_webp = client.post(
        "/api/v1/images/convert",
        json={"image_id": logo_id, "target_format": "WEBP", "quality": 85},
    )
    assert to_webp.status_code == 200
    dl_webp = client.get(to_webp.json()["items"][0]["download_url"])
    with Image.open(io.BytesIO(dl_webp.content)) as im_w:
        assert im_w.format == "WEBP"
        assert "A" in im_w.getbands()

    # WEBP -> PNG
    webp_up = _upload_file(client, sample_dir / "sample_webp_artwork.webp", mime="image/webp").json()
    webp_id = webp_up["uploaded"][0]["image_id"]
    to_png = client.post(
        "/api/v1/images/convert",
        json={"image_id": webp_id, "target_format": "PNG"},
    )
    assert to_png.status_code == 200
    assert to_png.json()["items"][0]["output_format"] == "PNG"


def test_batch_processing_duplicate_filenames_zip_and_cleanup(client, sample_dir, test_settings):
    # Upload two images with the exact same filename to test duplicate handling in ZIP
    png_bytes = (sample_dir / "sample_ui_card.png").read_bytes()
    jpg_bytes = (sample_dir / "sample_landscape_photo.jpg").read_bytes()

    up = client.post(
        "/api/v1/images/upload",
        files=[
            ("files", ("asset.png", png_bytes, "image/png")),
            ("files", ("asset.png", png_bytes, "image/png")),
            ("files", ("photo.jpg", jpg_bytes, "image/jpeg")),
        ],
    )
    assert up.status_code == 201
    ids = [item["image_id"] for item in up.json()["uploaded"]]

    # Include one nonexistent ID to confirm partial failure isolation
    batch_res = client.post(
        "/api/v1/images/batch-process",
        json={
            "image_ids": ids + ["missing-uuid-999"],
            "enable_resize": True,
            "resize": {"width": 640, "mode": "fit", "maintain_aspect_ratio": True},
            "compression": {"webp_quality": 80},
            "conversion": {"target_format": "WEBP"},
        },
    )
    assert batch_res.status_code == 200
    job = batch_res.json()
    assert job["status"] == "partial"
    assert job["total_files"] == 4
    assert job["succeeded_files"] == 3
    assert job["failed_files"] == 1
    assert job["zip_download_url"] is not None

    # Original files must remain untouched
    for img_id in ids:
        orig_dl = client.get(f"/api/v1/images/{img_id}/preview")
        assert orig_dl.status_code == 200

    # Verify ZIP archive contents & deduplicated names
    zip_res = client.get(job["zip_download_url"])
    assert zip_res.status_code == 200
    with zipfile.ZipFile(io.BytesIO(zip_res.content)) as zf:
        names = zf.namelist()
        assert len(names) == 3
        assert len(set(names)) == 3
        for n in names:
            assert n.endswith(".webp")
            assert ".." not in n

    # Verify analytics reflect real processed images
    stats = client.get("/api/v1/stats").json()
    assert stats["total_images_processed"] == 3
    assert stats["total_batch_jobs"] == 1
    assert any(f["format"] == "WEBP" and f["count"] == 3 for f in stats["format_distribution"])

    # Delete job and verify temporary job directory & ZIP are removed
    job_dir = test_settings.jobs_dir / job["job_id"]
    assert job_dir.exists()
    del_res = client.delete(f"/api/v1/jobs/{job['job_id']}")
    assert del_res.status_code == 200
    assert not job_dir.exists()

    get_deleted = client.get(f"/api/v1/jobs/{job['job_id']}")
    assert get_deleted.status_code == 404


def test_security_filename_and_expired_cleanup(tmp_path):
    assert sanitize_filename("../../etc/passwd") == "passwd"
    assert sanitize_filename("..\\..\\secret\\file name?.png") == "file_name_.png"

    old_dir = tmp_path / "old_job"
    old_dir.mkdir()
    (old_dir / "temp.jpg").write_bytes(b"123")
    stale_time = time.time() - (48 * 3600)
    os.utime(old_dir, (stale_time, stale_time))

    removed = cleanup_expired_directories(tmp_path, ttl_hours=24)
    assert removed == 1
    assert not old_dir.exists()


def test_production_cors_inline_preview_and_cleanup_endpoint(tmp_path: Path):
    from fastapi.testclient import TestClient
    from app.core.config import Settings
    from app.main import create_app
    from scripts.generate_samples import generate_all

    s_dir = tmp_path / "samples"
    generate_all(s_dir)

    prod_settings = Settings(
        env="production",
        storage_dir=tmp_path / "prod_storage",
        cors_origins="https://pixelforge-app.web.app/,https://pixelforge-app.firebaseapp.com",
    )
    app = create_app(prod_settings)

    with TestClient(app) as tc:
        # Preflight CORS check for Firebase Hosting origin
        preflight = tc.options(
            "/api/v1/images/upload",
            headers={
                "Origin": "https://pixelforge-app.web.app",
                "Access-Control-Request-Method": "POST",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == "https://pixelforge-app.web.app"

        # Upload -> Convert -> Preview -> Inline/Attachment Download
        up = _upload_file(tc, s_dir / "sample_transparent_logo.png", mime="image/png")
        assert up.status_code == 201
        image_id = up.json()["uploaded"][0]["image_id"]

        preview_res = tc.get(f"/api/v1/images/{image_id}/preview")
        assert preview_res.status_code == 200
        assert preview_res.headers.get("content-type") == "image/png"

        conv = tc.post(
            "/api/v1/images/convert",
            json={"image_id": image_id, "target_format": "WEBP", "quality": 85},
        )
        assert conv.status_code == 200
        item = conv.json()["items"][0]

        inline_res = tc.get(item["processed_preview_url"])
        assert inline_res.status_code == 200
        assert inline_res.headers.get("content-disposition", "").startswith("inline;")

        attach_res = tc.get(
            item["download_url"],
            headers={"Origin": "https://pixelforge-app.web.app"},
        )
        assert attach_res.status_code == 200
        assert attach_res.headers.get("content-disposition", "").startswith("attachment;")
        assert "Content-Disposition" in attach_res.headers.get("access-control-expose-headers", "")

        # Manual cleanup endpoint
        clean_res = tc.post("/api/v1/cleanup")
        assert clean_res.status_code == 200
        assert clean_res.json()["status"] == "ok"
