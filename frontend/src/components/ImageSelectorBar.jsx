import React from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveApiUrl } from '../api/client';
import { formatBytes } from '../utils/formatters';
import UploadDropzone from './UploadDropzone';

export default function ImageSelectorBar({ title = 'Select Active Image' }) {
  const { uploadedImages, selectedImageId, setSelectedImageId } = useApp();

  if (uploadedImages.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <ImageIcon className="w-4 h-4 text-blue-600" />
          <span>Upload an image to get started</span>
        </div>
        <UploadDropzone
          compact
          multiple={false}
          onUploaded={(imgs) => {
            if (imgs?.[0]) setSelectedImageId(imgs[0].image_id);
          }}
        />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</span>
        <span className="text-xs text-slate-500">{uploadedImages.length} in queue</span>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {uploadedImages.map((img) => {
          const active = img.image_id === selectedImageId;
          return (
            <button
              key={img.image_id}
              type="button"
              onClick={() => setSelectedImageId(img.image_id)}
              className={`flex items-center gap-3 p-2.5 rounded-xl border text-left shrink-0 transition-all ${
                active
                  ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20'
                  : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100'
              }`}
            >
              <img
                src={resolveApiUrl(img.preview_url)}
                alt={img.original_filename}
                className="w-11 h-11 rounded-lg object-cover checkerboard-bg border border-slate-200"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate max-w-[140px]">
                  {img.original_filename}
                </div>
                <div className="text-[11px] text-slate-500">
                  {img.width}×{img.height} · {img.detected_format} · {formatBytes(img.file_size_bytes)}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
