import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, Loader2, AlertCircle, CheckSquare, Square, FileArchive, Download } from 'lucide-react';
import UploadDropzone from '../components/UploadDropzone';
import { useApp } from '../context/AppContext';
import { api, resolveApiUrl } from '../api/client';
import { formatBytes, formatPercent } from '../utils/formatters';

export default function BatchPage() {
  const navigate = useNavigate();
  const { uploadedImages, preferences, presets, setLatestJob } = useApp();

  const [selectedIds, setSelectedIds] = useState([]);
  const [enableResize, setEnableResize] = useState(false);
  const [resizeMode, setResizeMode] = useState(preferences.defaultResizeMode || 'fit');
  const [width, setWidth] = useState(1200);
  const [height, setHeight] = useState(1200);
  const [scalePercent, setScalePercent] = useState(50);
  const [preset, setPreset] = useState('');
  const [maintainAspectRatio, setMaintainAspectRatio] = useState(true);

  const [jpegQuality, setJpegQuality] = useState(preferences.defaultJpegQuality);
  const [pngCompressLevel, setPngCompressLevel] = useState(preferences.defaultPngCompressLevel);
  const [webpQuality, setWebpQuality] = useState(preferences.defaultWebpQuality);
  const [targetFormat, setTargetFormat] = useState('');
  const [backgroundColor, setBackgroundColor] = useState(preferences.defaultBackgroundColor);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [batchJob, setBatchJob] = useState(null);

  useEffect(() => {
    if (uploadedImages.length > 0 && selectedIds.length === 0) {
      setSelectedIds(uploadedImages.map((img) => img.image_id));
    }
  }, [uploadedImages]);

  const toggleId = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === uploadedImages.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(uploadedImages.map((i) => i.image_id));
    }
  };

  const handleRunBatch = async (e) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setError('Select at least one image to batch process.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const job = await api.batchProcess({
        image_ids: selectedIds,
        enable_resize: enableResize,
        resize: {
          mode: resizeMode,
          width: resizeMode === 'percentage' ? null : Number(width),
          height: resizeMode === 'percentage' ? null : Number(height),
          scale_percent: resizeMode === 'percentage' ? Number(scalePercent) : null,
          preset: preset || null,
          maintain_aspect_ratio: maintainAspectRatio,
        },
        compression: {
          jpeg_quality: Number(jpegQuality),
          png_compress_level: Number(pngCompressLevel),
          webp_quality: Number(webpQuality),
        },
        conversion: {
          target_format: targetFormat || null,
          background_color: backgroundColor,
        },
      });
      setBatchJob(job);
      setLatestJob(job);
    } catch (err) {
      setError(err.message || 'Batch processing failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Batch Processing Pipeline</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Apply unified resize, compression, and format conversion across multiple images and export as a ZIP.
        </p>
      </div>

      <UploadDropzone
        compact
        multiple
        onUploaded={(newImgs) => {
          setSelectedIds((prev) => Array.from(new Set([...prev, ...newImgs.map((i) => i.image_id)])));
        }}
      />

      {uploadedImages.length > 0 && (
        <form onSubmit={handleRunBatch} className="space-y-6">
          {/* File Selection */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Select Images ({selectedIds.length}/{uploadedImages.length})
              </h2>
              <button
                type="button"
                onClick={toggleAll}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                {selectedIds.length === uploadedImages.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {uploadedImages.map((img) => {
                const checked = selectedIds.includes(img.image_id);
                return (
                  <button
                    key={img.image_id}
                    type="button"
                    onClick={() => toggleId(img.image_id)}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition ${
                      checked ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-blue-600 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <img
                      src={resolveApiUrl(img.preview_url)}
                      alt={img.original_filename}
                      className="w-9 h-9 rounded-lg object-cover checkerboard-bg border border-slate-200"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{img.original_filename}</div>
                      <div className="text-[11px] text-slate-500">
                        {img.width}×{img.height} · {formatBytes(img.file_size_bytes)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified Settings */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Batch Pipeline Configuration</h2>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableResize}
                  onChange={(e) => setEnableResize(e.target.checked)}
                  className="rounded accent-blue-600"
                />
                Enable Batch Resizing
              </label>
            </div>

            {enableResize && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mode</label>
                  <select
                    value={resizeMode}
                    onChange={(e) => setResizeMode(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="fit">Fit (Preserve Ratio)</option>
                    <option value="fill">Fill (Center Crop)</option>
                    <option value="percentage">Percentage (%)</option>
                  </select>
                </div>

                {resizeMode === 'percentage' ? (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Scale ({scalePercent}%)
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={200}
                      value={scalePercent}
                      onChange={(e) => setScalePercent(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Max Width</label>
                      <input
                        type="number"
                        value={width}
                        onChange={(e) => setWidth(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Max Height</label>
                      <input
                        type="number"
                        value={height}
                        onChange={(e) => setHeight(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Preset</label>
                  <select
                    value={preset}
                    onChange={(e) => {
                      const k = e.target.value;
                      setPreset(k);
                      if (presets[k]) {
                        setWidth(presets[k].width);
                        setHeight(presets[k].height);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="">Custom</option>
                    {Object.entries(presets).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Output Format
                </label>
                <select
                  value={targetFormat}
                  onChange={(e) => setTargetFormat(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50"
                >
                  <option value="">Keep Each Original</option>
                  <option value="WEBP">Convert All → WEBP</option>
                  <option value="JPEG">Convert All → JPEG</option>
                  <option value="PNG">Convert All → PNG</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>JPEG Quality</span>
                  <span>{jpegQuality}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={jpegQuality}
                  onChange={(e) => setJpegQuality(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>WEBP Quality</span>
                  <span>{webpQuality}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={webpQuality}
                  onChange={(e) => setWebpQuality(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  JPEG Alpha Fill
                </label>
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value.toUpperCase())}
                  className="w-full h-9 rounded-xl border border-slate-200 p-0.5 cursor-pointer"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading || selectedIds.length === 0}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                {loading ? 'Processing Batch...' : `Process ${selectedIds.length} Image${selectedIds.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>
        </form>
      )}

      {batchJob && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Batch Complete ({batchJob.succeeded_files}/{batchJob.total_files} succeeded)
              </h2>
              <p className="text-xs text-slate-500">
                Saved {formatBytes(batchJob.total_bytes_saved)} ({formatPercent(batchJob.average_compression_percentage)} avg)
              </p>
            </div>

            <div className="flex items-center gap-2">
              {batchJob.zip_download_url && (
                <a
                  href={resolveApiUrl(batchJob.zip_download_url)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold shadow-sm"
                >
                  <FileArchive className="w-4 h-4" />
                  Download All as ZIP
                </a>
              )}
              <button
                type="button"
                onClick={() => navigate(`/results/${batchJob.job_id}`)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition"
              >
                Open Comparison Studio
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {batchJob.items.map((item) => (
              <div key={item.result_id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs bg-white">
                <div>
                  <div className="font-semibold text-slate-900">{item.original_filename}</div>
                  {item.status === 'completed' ? (
                    <div className="text-slate-500">
                      {item.original_width}×{item.original_height} → {item.new_width}×{item.new_height} ·{' '}
                      {formatBytes(item.original_size_bytes)} → {formatBytes(item.processed_size_bytes)} (
                      {formatPercent(item.compression_percentage)})
                    </div>
                  ) : (
                    <div className="text-rose-600">{item.error}</div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      item.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {item.status}
                  </span>
                  {item.download_url && (
                    <a
                      href={resolveApiUrl(item.download_url)}
                      download={item.output_filename || undefined}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
