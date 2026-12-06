# PixelForge – Testing Strategy & Results

## 1. Backend Test Suite (`Pytest`)

Location: `backend/tests/test_api_and_engine.py`

### Covered Scenarios
1. **Health & Initial Analytics (`test_health_and_initial_stats`)**: Verifies `/health`, preset loading, and clean zeroed initial stats in SQLite.
2. **Upload, EXIF Orientation & MIME Mismatch (`test_upload_valid_and_exif_orientation_and_mime_mismatch`)**: Verifies EXIF Orientation=6 (`1200x800` stored -> `800x1200` upright), magic-byte JPEG detection despite `image/png` MIME header, and path traversal sanitization.
3. **Invalid & Corrupted Image Rejection (`test_invalid_and_corrupted_images_rejected`)**: Rejects text disguised as `.jpg`, truncated `.png` files, and empty uploads with HTTP `400`.
4. **Mixed Batch Upload (`test_mixed_upload_accepts_valid_and_reports_rejected`)**: Accepts valid files and reports rejected items without crashing.
5. **Resizing & Aspect Ratio Protection (`test_resize_accuracy_and_aspect_ratio_preservation`)**: Verifies width-only proportional scaling, `exact` distortion fallback when locked, `fill` center-crop, and `percentage` scaling.
6. **Compression & Visual Fidelity (`test_compression_reduces_size_and_computes_quality_metrics`)**: Verifies real byte savings, compression percentage, PSNR, and SSIM calculation.
7. **Format Conversion & Transparency (`test_format_conversion_and_transparency_handling`)**: Verifies RGBA PNG → JPEG matte compositing (`#2563EB`), RGBA PNG → WEBP alpha preservation, and WEBP → PNG conversion.
8. **Batch Processing, Deduplicated ZIP & Cleanup (`test_batch_processing_duplicate_filenames_zip_and_cleanup`)**: Verifies partial failure isolation, untouched originals, collision-free ZIP archive entries, real `/api/v1/stats` aggregation, and job directory deletion via `DELETE /api/v1/jobs/{job_id}`.
9. **Filename Sanitization & TTL Cleanup (`test_security_filename_and_expired_cleanup`)**: Verifies traversal string stripping and expired directory cleanup.
10. **Production CORS, Preview & Cleanup (`test_production_cors_inline_preview_and_cleanup_endpoint`)**: Verifies Firebase origin CORS preflight, `inline` vs `attachment` `Content-Disposition` headers, `Content-Disposition` CORS exposure, and `POST /api/v1/cleanup`.

### Run Command
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v tests
```

---

## 2. Frontend Test Suite (`Vitest + React Testing Library`)

Location: `frontend/src/test/PixelForge.test.jsx`

### Covered Scenarios
1. **Upload Component & Validation Errors**: Verifies file selection, `api.uploadImages` invocation, success banner, and error alert rendering on rejected files.
2. **Before / After Comparison**: Verifies dimension/size/savings/format display, download link href, and Split Slider ↔ Side-by-Side mode toggle.
3. **Resize Controls**: Verifies aspect-ratio auto-calculation (`1600x800` -> `1000x500`) and resize API payload submission.
4. **Compression Controls & Error Handling**: Verifies JPEG quality slider update, API submission, and error message display on failure.
5. **Processing Results & ZIP Download**: Verifies job loading on `/results/:jobId`, individual download links, and "Download All as ZIP" link.
6. **Production URL Normalization**: Verifies `resolveApiUrl` produces clean URLs without duplicate slashes.

### Run Command
```powershell
cd frontend
npm test
```
