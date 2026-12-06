import React, { useState } from 'react';
import { Download, Columns2, SlidersHorizontal, ArrowRight, Sparkles } from 'lucide-react';
import { resolveApiUrl } from '../api/client';
import { formatBytes, formatPercent } from '../utils/formatters';

export default function BeforeAfterComparison({ item }) {
  const [viewMode, setViewMode] = useState('slider');
  const [sliderPos, setSliderPos] = useState(50);

  if (!item) return null;

  const originalUrl = resolveApiUrl(item.original_preview_url);
  const processedUrl = resolveApiUrl(item.processed_preview_url);
  const downloadUrl = resolveApiUrl(item.download_url);

  const savedPositive = (item.bytes_saved ?? 0) >= 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">Before / After Comparison</h3>
          <p className="text-xs text-slate-500">{item.original_filename}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('slider')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'slider'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Split Slider
            </button>
            <button
              type="button"
              onClick={() => setViewMode('side-by-side')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'side-by-side'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              Side by Side
            </button>
          </div>

          {downloadUrl && (
            <a
              href={downloadUrl}
              download={item.output_filename || undefined}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold hover:opacity-95 transition shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Download Result
            </a>
          )}
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 px-6 py-4 bg-slate-50/70 border-b border-slate-200 text-xs">
        <div className="bg-white rounded-xl border border-slate-200/80 p-3">
          <span className="text-slate-500 block">Dimensions</span>
          <div className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1 flex-wrap">
            <span>
              {item.original_width}×{item.original_height}
            </span>
            <ArrowRight className="w-3 h-3 text-slate-400" />
            <span className="text-blue-700">
              {item.new_width}×{item.new_height}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-3">
          <span className="text-slate-500 block">Original Size</span>
          <span className="font-semibold text-slate-900 mt-0.5 block">
            {formatBytes(item.original_size_bytes)}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-3">
          <span className="text-slate-500 block">Processed Size</span>
          <span className="font-semibold text-blue-700 mt-0.5 block">
            {formatBytes(item.processed_size_bytes)}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-3">
          <span className="text-slate-500 block">Savings</span>
          <span
            className={`font-bold mt-0.5 block ${
              savedPositive ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            {savedPositive ? `${formatPercent(item.compression_percentage)} saved` : `${formatPercent(item.compression_percentage)}`}
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-3">
          <span className="text-slate-500 block">Output Format</span>
          <div className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 text-[11px]">
              {item.original_format} → {item.output_format}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Comparison Canvas */}
      <div className="p-6">
        {viewMode === 'slider' && processedUrl ? (
          <div className="space-y-4">
            <div className="relative w-full h-80 sm:h-96 rounded-2xl overflow-hidden border border-slate-200 checkerboard-bg select-none">
              {/* Processed (full layer underneath) */}
              <img
                src={processedUrl}
                alt={`Processed ${item.output_filename || item.original_filename}`}
                className="w-full h-full object-contain pointer-events-none"
              />

              {/* Original clipped by sliderPos */}
              <div
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
              >
                <img
                  src={originalUrl}
                  alt={`Original ${item.original_filename}`}
                  className="w-full h-full object-contain checkerboard-bg"
                />
              </div>

              {/* Divider Line */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-blue-600 shadow"
                style={{ left: `${sliderPos}%` }}
              >
                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white border-2 border-blue-600 shadow-md flex items-center justify-center text-blue-600 text-[10px] font-bold">
                  ⇄
                </div>
              </div>

              {/* Corner Labels */}
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-xs font-medium">
                Original ({formatBytes(item.original_size_bytes)})
              </span>
              <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-blue-600/90 text-white text-xs font-medium">
                Processed ({formatBytes(item.processed_size_bytes)})
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-500">Original</span>
              <input
                type="range"
                min={0}
                max={100}
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                aria-label="Comparison split slider"
                className="flex-1 accent-blue-600"
              />
              <span className="text-xs font-medium text-slate-500">Processed</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex justify-between text-xs font-semibold text-slate-700">
                <span>Original · {item.original_format}</span>
                <span>
                  {item.original_width}×{item.original_height} · {formatBytes(item.original_size_bytes)}
                </span>
              </div>
              <div className="h-72 checkerboard-bg flex items-center justify-center p-3">
                <img
                  src={originalUrl}
                  alt={`Original ${item.original_filename}`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>

            <div className="rounded-xl border border-blue-200 overflow-hidden">
              <div className="px-3.5 py-2 bg-blue-50/60 border-b border-blue-200 flex justify-between text-xs font-semibold text-blue-800">
                <span>Processed · {item.output_format}</span>
                <span>
                  {item.new_width}×{item.new_height} · {formatBytes(item.processed_size_bytes)}
                </span>
              </div>
              <div className="h-72 checkerboard-bg flex items-center justify-center p-3">
                {processedUrl ? (
                  <img
                    src={processedUrl}
                    alt={`Processed ${item.output_filename || item.original_filename}`}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-500">No preview available</span>
                )}
              </div>
            </div>
          </div>
        )}

        {(item.ssim !== null || item.psnr !== null) && (
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600 bg-slate-50 rounded-xl px-4 py-2.5 border border-slate-200/80">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
              <Sparkles className="w-3.5 h-3.5 text-violet-600" />
              Visual Fidelity Metrics:
            </span>
            {item.ssim !== null && (
              <span>
                SSIM: <strong>{item.ssim}</strong> (1.0 = identical structure)
              </span>
            )}
            {item.psnr !== null && (
              <span>
                PSNR: <strong>{item.psnr} dB</strong>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
