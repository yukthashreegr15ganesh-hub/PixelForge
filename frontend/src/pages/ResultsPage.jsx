import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, FileArchive, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import BeforeAfterComparison from '../components/BeforeAfterComparison';
import { useApp } from '../context/AppContext';
import { api, resolveApiUrl } from '../api/client';
import { formatBytes, formatDateTime, formatPercent } from '../utils/formatters';

export default function ResultsPage() {
  const { jobId } = useParams();
  const { latestJob } = useApp();

  const [job, setJob] = useState(latestJob);
  const [selectedResultId, setSelectedResultId] = useState(null);
  const [loading, setLoading] = useState(Boolean(jobId));
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!jobId) {
      setJob(latestJob);
      const firstOk = latestJob?.items?.find((i) => i.status === 'completed');
      setSelectedResultId(firstOk?.result_id || null);
      return;
    }

    setLoading(true);
    setError(null);
    api
      .getJob(jobId)
      .then((data) => {
        setJob(data);
        const firstOk = data.items?.find((i) => i.status === 'completed');
        setSelectedResultId(firstOk?.result_id || null);
      })
      .catch((err) => setError(err.message || 'Could not load job results.'))
      .finally(() => setLoading(false));
  }, [jobId, latestJob]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        Loading job results...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-sm text-rose-800">
        {error}
      </div>
    );
  }

  if (!job) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Processing Results</h1>
        <p className="text-sm text-slate-500">
          No active job selected yet. Process an image or open a completed job from History.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to="/upload"
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
          >
            Upload Images
          </Link>
          <Link
            to="/history"
            className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
          >
            View History
          </Link>
        </div>
      </div>
    );
  }

  const activeItem =
    job.items?.find((i) => i.result_id === selectedResultId && i.status === 'completed') ||
    job.items?.find((i) => i.status === 'completed');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 capitalize">{job.job_type} Results</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Job ID: <span className="font-mono">{job.job_id}</span> · {formatDateTime(job.created_at)}
          </p>
        </div>

        {job.zip_download_url && (
          <a
            href={resolveApiUrl(job.zip_download_url)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold shadow-sm hover:opacity-95"
          >
            <FileArchive className="w-4 h-4" />
            Download All as ZIP
          </a>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <span className="text-xs text-slate-500">Processed Files</span>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {job.succeeded_files} / {job.total_files}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <span className="text-xs text-slate-500">Total Original Size</span>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {formatBytes(job.total_original_bytes)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <span className="text-xs text-slate-500">Total Output Size</span>
          <div className="text-xl font-bold text-blue-700 mt-1">
            {formatBytes(job.total_processed_bytes)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <span className="text-xs text-slate-500">Average Savings</span>
          <div className="text-xl font-bold text-emerald-600 mt-1">
            {formatPercent(job.average_compression_percentage)}
          </div>
        </div>
      </div>

      {/* Item List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-700">
          Processed Items (Click an item to inspect Before/After comparison)
        </div>
        <div className="divide-y divide-slate-100">
          {job.items.map((item) => {
            const isSelected = item.result_id === activeItem?.result_id;
            return (
              <div
                key={item.result_id}
                onClick={() => item.status === 'completed' && setSelectedResultId(item.result_id)}
                className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs transition ${
                  item.status === 'completed' ? 'cursor-pointer hover:bg-slate-50' : ''
                } ${isSelected ? 'bg-blue-50/50' : ''}`}
              >
                <div className="flex items-center gap-3">
                  {item.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-900">{item.original_filename}</div>
                    {item.status === 'completed' ? (
                      <div className="text-slate-500">
                        {item.original_width}×{item.original_height} → {item.new_width}×{item.new_height} ·{' '}
                        {item.output_format} · {formatBytes(item.original_size_bytes)} →{' '}
                        {formatBytes(item.processed_size_bytes)} ({formatPercent(item.compression_percentage)})
                      </div>
                    ) : (
                      <div className="text-rose-600">{item.error}</div>
                    )}
                  </div>
                </div>

                {item.download_url && (
                  <a
                    href={resolveApiUrl(item.download_url)}
                    download={item.output_filename || undefined}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600" />
                    Download
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {activeItem && <BeforeAfterComparison item={activeItem} />}
    </div>
  );
}
