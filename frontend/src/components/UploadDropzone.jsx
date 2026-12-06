import React, { useRef, useState } from 'react';
import { UploadCloud, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

export default function UploadDropzone({ multiple = true, onUploaded, compact = false }) {
  const inputRef = useRef(null);
  const { addUploadedImages } = useApp();
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [rejectedFiles, setRejectedFiles] = useState([]);
  const [successCount, setSuccessCount] = useState(0);

  const handleFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    setRejectedFiles([]);
    setSuccessCount(0);

    try {
      const response = await api.uploadImages(fileList);
      addUploadedImages(response.uploaded);
      setSuccessCount(response.total_uploaded);
      if (response.rejected?.length) {
        setRejectedFiles(response.rejected);
      }
      if (onUploaded) {
        onUploaded(response.uploaded);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Upload failed.');
      if (err.details?.detail?.rejected) {
        setRejectedFiles(err.details.detail.rejected);
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
        className={`cursor-pointer rounded-2xl border-2 border-dashed transition-all text-center ${
          compact ? 'p-5' : 'p-10'
        } ${
          dragging
            ? 'border-blue-500 bg-blue-50/70'
            : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          accept="image/*"
          className="hidden"
          data-testid="image-file-input"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="flex flex-col items-center gap-2.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-50 to-violet-100 text-blue-600 flex items-center justify-center">
            {uploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <UploadCloud className="w-6 h-6" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">
              {uploading ? 'Validating & storing images...' : 'Drop images here or click to browse'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Supports JPEG, PNG, WEBP, BMP, TIFF, GIF · Magic-byte verified · Up to 25 MB each
            </p>
          </div>
        </div>
      </div>

      {successCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>
            Successfully validated and uploaded <strong>{successCount}</strong> image{successCount > 1 ? 's' : ''}.
          </span>
        </div>
      )}

      {(errorMsg || rejectedFiles.length > 0) && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg || 'Some files failed validation:'}</span>
          </div>
          {rejectedFiles.length > 0 && (
            <ul className="list-disc list-inside text-xs text-rose-700 space-y-0.5 pl-1">
              {rejectedFiles.map((item, idx) => (
                <li key={`${item.filename}-${idx}`}>
                  <strong>{item.filename}</strong>: {item.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
