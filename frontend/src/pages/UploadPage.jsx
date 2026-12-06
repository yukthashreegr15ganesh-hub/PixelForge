import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Maximize2, Minimize2, RefreshCw, Layers, AlertTriangle } from 'lucide-react';
import UploadDropzone from '../components/UploadDropzone';
import { useApp } from '../context/AppContext';
import { resolveApiUrl } from '../api/client';
import { formatBytes } from '../utils/formatters';

export default function UploadPage() {
  const {
    uploadedImages,
    removeUploadedImage,
    clearUploadedImages,
    setSelectedImageId,
  } = useApp();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Image Upload Studio</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Upload single or multiple images. Originals are validated, EXIF-inspected, and stored safely.
          </p>
        </div>

        {uploadedImages.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/batch"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
            >
              <Layers className="w-3.5 h-3.5" />
              Batch Process ({uploadedImages.length})
            </Link>
            <button
              type="button"
              onClick={clearUploadedImages}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Queue
            </button>
          </div>
        )}
      </div>

      <UploadDropzone multiple />

      {/* Uploaded Queue */}
      {uploadedImages.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Uploaded Queue ({uploadedImages.length})
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {uploadedImages.map((img) => (
              <div
                key={img.image_id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col"
              >
                <div className="h-44 checkerboard-bg relative flex items-center justify-center p-3 border-b border-slate-200">
                  <img
                    src={resolveApiUrl(img.preview_url)}
                    alt={img.original_filename}
                    className="max-h-full max-w-full object-contain"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[11px] font-semibold">
                    {img.detected_format}
                  </span>
                  {img.has_transparency && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-violet-600/90 text-white text-[11px] font-semibold">
                      Alpha
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 truncate" title={img.original_filename}>
                        {img.original_filename}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeUploadedImage(img.image_id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Remove from queue"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 space-y-0.5">
                      <div>
                        Dimensions: <strong className="text-slate-700">{img.width} × {img.height}</strong>
                      </div>
                      <div>
                        Size: <strong className="text-slate-700">{formatBytes(img.file_size_bytes)}</strong> · Mode: {img.color_mode}
                      </div>
                      {img.exif_orientation && img.exif_orientation !== 1 && (
                        <div className="text-blue-600 font-medium">
                          EXIF Orientation #{img.exif_orientation} normalized
                        </div>
                      )}
                      {img.mime_mismatch && (
                        <div className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          MIME mismatch detected ({img.declared_mime_type} → {img.detected_format})
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                    <Link
                      to="/resizer"
                      onClick={() => setSelectedImageId(img.image_id)}
                      className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition"
                    >
                      <Maximize2 className="w-3 h-3" />
                      Resize
                    </Link>
                    <Link
                      to="/compressor"
                      onClick={() => setSelectedImageId(img.image_id)}
                      className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-violet-50 text-violet-700 text-xs font-semibold hover:bg-violet-100 transition"
                    >
                      <Minimize2 className="w-3 h-3" />
                      Compress
                    </Link>
                    <Link
                      to="/converter"
                      onClick={() => setSelectedImageId(img.image_id)}
                      className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Convert
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
