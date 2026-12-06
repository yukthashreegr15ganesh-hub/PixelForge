# PixelForge – System Architecture

## 1. Overview

PixelForge is an intelligent batch image resizing, compression, and format conversion platform built with a **FastAPI** backend powered by **Pillow (PIL)**, **OpenCV**, and **NumPy**, paired with a **React + Vite + Tailwind CSS** single-page frontend.

Every operation executes against real image binaries stored inside UUID-isolated temporary directories, preserves original uploads immutably, validates file magic bytes and image headers, handles EXIF orientation and alpha transparency, and persists real processing analytics in SQLite.

## 2. High-Level Architecture

```mermaid
flowchart LR
    UI["React + Vite Frontend<br/>(10 Pages, Recharts, Slider)"] -->|REST / Multipart| API["FastAPI Backend<br/>(/api/v1/*)"]
    API --> VAL["Validation & Security<br/>(Magic Bytes, EXIF, Safe Names)"]
    VAL --> ENG["Image Processing Engine<br/>(OpenCV + Pillow + NumPy)"]
    ENG --> RES["Resizer<br/>(Fit, Fill, Exact, %)"]
    ENG --> CMP["Compressor<br/>(JPEG, PNG, WEBP + SSIM)"]
    ENG --> CNV["Format Converter<br/>(Alpha Compositing)"]
    API --> BATCH["Batch Orchestrator<br/>(Per-item isolation + ZIP)"]
    API --> STORE["UUID Storage & SQLite Stats"]
```

## 3. Directory Structure

```text
PixelForge/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (health, images, jobs, stats)
│   │   ├── core/           # Configuration, constants, security helpers
│   │   ├── models/         # Pydantic request/response schemas
│   │   ├── services/       # Validation, resizing, compression, conversion, batch, stats DB
│   │   ├── utils/          # UUID file manager, safe filenames, ZIP builder, metrics
│   │   └── main.py         # FastAPI application entrypoint
│   ├── scripts/            # Sample dataset generator
│   ├── tests/              # Pytest automated test suite
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/            # Axios/Fetch API client
│   │   ├── components/     # Reusable UI, UploadDropzone, ComparisonSlider, Charts
│   │   ├── context/        # Workspace & Settings state context
│   │   ├── pages/          # 10 application pages
│   │   └── test/           # Vitest + React Testing Library specs
│   └── package.json
├── docs/                   # Architecture, API, Testing, Deployment docs
├── sample_data/            # Generated sample dataset for testing & QA
└── README.md
```

## 4. Processing Pipeline

1. **Upload & Validation**:
   - Inspects file size against `PIXELFORGE_MAX_FILE_SIZE_MB` (default 25 MB).
   - Validates raw magic bytes (JPEG, PNG, WEBP, BMP, TIFF, GIF) regardless of filename extension or client-reported MIME type.
   - Verifies integrity using `PIL.Image.verify()` and decodes pixel buffers safely within `MAX_IMAGE_PIXELS` bounds to prevent decompression bombs.
   - Normalizes EXIF orientation (`ImageOps.exif_transpose`) during preprocessing while keeping the original uploaded file untouched.
   - Assigns UUID `image_id` and resolves safe sanitized filenames in `storage/uploads/{image_id}/`.

2. **Image Processing Engine**:
   - **Resizer**: Supports custom width/height, percentage scaling, social/web presets, aspect-ratio locking, and `fit` (contain), `fill` (center-crop cover), `pad` (letterbox), and `exact` modes. Uses OpenCV `INTER_AREA` for downscaling and `INTER_LANCZOS4` for upscaling.
   - **Compressor**: Encodes JPEG (quality 1–100, optimize, progressive), PNG (zlib compression level 0–9, optional color palette optimization), and WEBP (quality 1–100, lossless toggle, method 6). Computes SSIM/PSNR visual fidelity metrics via NumPy/OpenCV.
   - **Converter**: Converts across JPEG, PNG, and WEBP. Detects alpha transparency (`RGBA`, `LA`, `PA`, transparent `P`) and composites onto user-selected background colors (`#FFFFFF`, `#000000`, or custom hex) when targeting JPEG.

3. **Batch & Analytics**:
   - Isolates each image in a batch job (`storage/jobs/{job_id}/`).
   - Continues processing remaining files if an individual file fails, recording per-file status and errors.
   - Builds secure deflated ZIP archives with deduplicated safe filenames and no path traversal segments.
   - Records real metrics (bytes before/after, percentage saved, format counts, timestamps) in SQLite (`storage/pixelforge.db`).
