# PixelForge – REST API Documentation

Base URL (development): `http://127.0.0.1:8000`
Interactive Swagger UI: `/docs` · ReDoc: `/redoc`

---

## 1. System & Presets

### `GET /health`
Returns service health status, version, limits, and dimension presets.
- **Response (`200 OK`)**:
  ```json
  {
    "status": "ok",
    "app": "PixelForge",
    "version": "1.0.0",
    "limits": {
      "max_file_size_mb": 25,
      "max_batch_files": 50,
      "max_image_pixels": 40000000,
      "max_dimension": 16000
    },
    "presets": { "instagram_square": { "label": "Instagram Square", "width": 1080, "height": 1080 } }
  }
  ```

### `GET /api/v1/presets`
Returns resize dimension presets and runtime limits.

### `POST /api/v1/cleanup`
Triggers immediate removal of expired upload/job directories older than `PIXELFORGE_TEMP_TTL_HOURS`.

---

## 2. Image Upload

### `POST /api/v1/images/upload`
Multipart upload (`files`: one or more image files). Validates magic bytes, size, dimensions, pixel limits, EXIF orientation, and OpenCV decodability.
- **Responses**:
  - `201 Created`: `{ "uploaded": [...], "rejected": [...], "total_uploaded": 2, "total_rejected": 0 }`
  - `400 Bad Request`: When no files pass validation or batch count exceeds limit.

---

## 3. Image Processing

### `POST /api/v1/images/resize`
Resizes an uploaded image (`image_id`) using `fit`, `fill`, `pad`, `percentage`, or `exact` mode.
- **Body**:
  ```json
  {
    "image_id": "<uuid>",
    "resize": {
      "width": 1080,
      "height": 1080,
      "mode": "fit",
      "maintain_aspect_ratio": true,
      "prevent_upscale": false,
      "interpolation": "auto",
      "pad_color": "#FFFFFF"
    },
    "output_format": "WEBP",
    "quality": 90,
    "background_color": "#FFFFFF"
  }
  ```
- **Responses**: `200 OK` (`JobResponse`), `404 Not Found` if `image_id` missing, `400 Bad Request` on validation error.

### `POST /api/v1/images/compress`
Compresses an uploaded image with format-specific optimization and returns PSNR/SSIM metrics.
- **Body**:
  ```json
  {
    "image_id": "<uuid>",
    "compression": {
      "jpeg_quality": 82,
      "jpeg_progressive": true,
      "png_compress_level": 9,
      "png_quantize": false,
      "webp_quality": 82,
      "webp_lossless": false
    },
    "output_format": null,
    "background_color": "#FFFFFF"
  }
  ```

### `POST /api/v1/images/convert`
Converts an uploaded image to `JPEG`, `PNG`, or `WEBP`. Alpha channels are preserved for `PNG`/`WEBP` and composited onto `background_color` when converting to `JPEG`.
- **Body**:
  ```json
  {
    "image_id": "<uuid>",
    "target_format": "JPEG",
    "background_color": "#2563EB",
    "quality": 90
  }
  ```

### `POST /api/v1/images/batch-process`
Processes up to 50 `image_ids` with unified resize, compression, and format settings. Individual failures are isolated and reported in `items` without halting remaining files.
- **Body**:
  ```json
  {
    "image_ids": ["<uuid-1>", "<uuid-2>"],
    "enable_resize": true,
    "resize": { "width": 1200, "mode": "fit", "maintain_aspect_ratio": true },
    "compression": { "webp_quality": 82 },
    "conversion": { "target_format": "WEBP", "background_color": "#FFFFFF" }
  }
  ```

---

## 4. Jobs, Downloads & Analytics

- `GET /api/v1/jobs` — List recent jobs (`?limit=25`).
- `GET /api/v1/jobs/{job_id}` — Fetch full job status, per-image metrics, and download URLs.
- `GET /api/v1/images/{image_id}/preview` — Inline preview of the untouched original upload.
- `GET /api/v1/images/{image_id}/download` — Download processed file (supports `result_id` or `image_id`; add `?inline=true` for preview rendering).
- `GET /api/v1/jobs/{job_id}/download-zip` — Download all completed outputs of a job as a secure deflated ZIP archive.
- `DELETE /api/v1/jobs/{job_id}` — Delete job record and permanently remove its temporary files and ZIP archive.
- `GET /api/v1/stats` — Return real aggregated statistics (`total_images_processed`, `total_bytes_saved`, `average_compression_percentage`, `total_batch_jobs`, `format_distribution`, `recent_activity`).
