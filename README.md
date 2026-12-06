# PixelForge – Intelligent Image Resizer & Compressor

PixelForge is a full-stack batch image processing application built with **FastAPI**, **Pillow**, **OpenCV**, **NumPy**, **React**, **Vite**, and **Tailwind CSS**. It processes real image files end-to-end with strict security validation, aspect-ratio protection, alpha-transparency handling, interactive before/after comparison, and live SQLite analytics.

## Live Deployment

- **Frontend (Firebase Hosting – Spark Plan):** https://pixelforge-image-cv.web.app
- **Backend API (Render Free – Docker):** https://pixelforge-api-yiix.onrender.com
- **API Docs (Swagger UI):** https://pixelforge-api-yiix.onrender.com/docs
- **Health Check:** https://pixelforge-api-yiix.onrender.com/health

> **Note on Render Free Cold Starts:** If the backend has been idle for 15 minutes, the first request may take ~30–60 seconds while the free container wakes up. All uploaded files, outputs, ZIPs, and analytics on Render Free are ephemeral.

---

## Screenshots

| Landing Page | Upload Studio |
|---|---|
| ![Landing Page](docs/screenshots/landing-page.png) | ![Upload Studio](docs/screenshots/upload-studio.png) |

| Comparison Studio | Analytics Dashboard |
|---|---|
| ![Comparison Studio](docs/screenshots/comparison-studio.png) | ![Analytics Dashboard](docs/screenshots/analytics-dashboard.png) |

---

## Key Features

- **Precision Image Resizing** (`OpenCV` `INTER_AREA` downscaling / `INTER_LANCZOS4` upscaling)
  - Custom width & height, percentage scaling, and social/web dimension presets.
  - `fit` (contain), `fill` (center-crop cover), `pad` (letterbox), and `exact` modes.
  - Automatic aspect-ratio lock and accidental-distortion guard.
- **Intelligent Compression & Fidelity Analysis**
  - JPEG quality (1–100, optimize, progressive encoding).
  - PNG zlib compression level (0–9) + optional 256-color smart palette quantization (`FASTOCTREE`).
  - WEBP quality (1–100) + lossless toggle (`method=6`).
  - Real post-encoding byte savings, percentage saved, **PSNR**, and **SSIM** calculations.
- **Smart Format Conversion**
  - Convert across `JPEG`, `PNG`, and `WEBP` (accepting `JPEG`, `PNG`, `WEBP`, `BMP`, `TIFF`, `GIF` inputs).
  - Detects alpha transparency and composites onto a user-selected matte color (`#FFFFFF`, `#000000`, `#2563EB`, or custom hex) when targeting `JPEG`.
- **Hardened Validation & Temp File Security**
  - Magic-byte inspection (never trusts filename extension or declared MIME type alone).
  - Pillow `verify()` + full pixel decode + OpenCV buffer verification.
  - Decompression bomb & dimension guards (`MAX_IMAGE_PIXELS`, `MAX_FILE_SIZE_MB`).
  - EXIF orientation normalization (`ImageOps.exif_transpose`) while preserving original uploads untouched.
  - UUID-isolated directories, path traversal checks, sanitized & deduplicated ZIP archive entries, and TTL cleanup.
- **10-Page Light-Themed React UI**
  - Landing Page, Analytics Dashboard (Recharts), Upload Studio, Image Resizer, Compressor, Format Converter, Batch Processing, Processing Results + Interactive Before/After Split-Slider Comparison, History, and Settings.

---

## Architecture Overview

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full system diagram, directory layout, and processing pipeline.

---

## Installation & Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm

### 1. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive OpenAPI docs are available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173` in your browser. Vite proxies `/api` and `/health` requests directly to the FastAPI backend on port `8000`.

### 3. Generate Sample Test Dataset (Optional)

```powershell
cd backend
.\.venv\Scripts\python.exe scripts\generate_samples.py
```

Generates real test images in `sample_data/` (landscape JPEG, EXIF-rotated portrait JPEG, transparent RGBA PNG, UI PNG, WEBP artwork, plus invalid/corrupted negative samples).

---

## Usage Workflow

1. Navigate to **Upload Studio** (`/upload`) and drag-and-drop one or multiple images.
2. Inspect detected format, upright dimensions, transparency badge, and any EXIF/MIME alerts.
3. Open **Image Resizer**, **Compressor**, **Format Converter**, or **Batch Processing** (`/batch`).
4. Run processing and inspect the **Before / After Comparison** slider, byte savings, SSIM/PSNR metrics, and download individual files or the complete **ZIP archive**.
5. View real aggregated savings and format breakdown on the **Analytics Dashboard** (`/dashboard`), or manage/delete past jobs in **History** (`/history`).

---

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Testing Guide & Results](docs/TESTING.md)
- [Deployment Assessment](docs/DEPLOYMENT.md)
- [Project Progress](PROJECT_PROGRESS.md)

---

## Known Limitations & Free-Tier Deployment Notes

- **Render Free Ephemeral Storage**: When deployed on Render's Free Web Service, uploaded files, processed outputs, ZIP archives, and `pixelforge.db` live on an ephemeral container filesystem (`/tmp/pixelforge_storage`). Restarts, redeploys, or Render's 15-minute idle spin-down reset all stored files and analytics history.
- **Cold Starts & Memory Limits**: Free containers spin down after 15 minutes of inactivity (~30–60s cold start) and have 512 MB RAM; `render.yaml` configures 1 Uvicorn worker, 15 MB max file size, and 25 MB max pixels to remain stable on free resources.
- **Animated Images**: Animated GIF/TIFF inputs process the first frame cleanly into static `JPEG`, `PNG`, or `WEBP` outputs (multi-frame animation export is outside scope).

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full Render Free + Firebase Hosting Spark deployment steps.
