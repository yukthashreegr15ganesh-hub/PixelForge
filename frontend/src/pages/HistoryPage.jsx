import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, ExternalLink, FileArchive, RefreshCw } from 'lucide-react';
import { api, resolveApiUrl } from '../api/client';
import { formatBytes, formatDateTime, formatPercent } from '../utils/formatters';

export default function HistoryPage() {
  const [jobs, setJobs] = useState([]);
  const [filterType, setFilterType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadJobs = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listJobs(50);
      setJobs(data);
    } catch (err) {
      setError(err.message || 'Failed to load job history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const handleDelete = async (jobId) => {
    try {
      await api.deleteJob(jobId);
      setJobs((prev) => prev.filter((j) => j.job_id !== jobId));
    } catch (err) {
      setError(err.message || 'Failed to delete job.');
    }
  };

  const filtered = filterType === 'all' ? jobs : jobs.filter((j) => j.job_type === filterType);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Processing History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Inspect past jobs, download ZIP archives, or clean up temporary job files.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            aria-label="Filter jobs by type"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold bg-white"
          >
            <option value="all">All Operations</option>
            <option value="resize">Resize</option>
            <option value="compress">Compress</option>
            <option value="convert">Convert</option>
            <option value="batch">Batch</option>
          </select>

          <button
            type="button"
            onClick={loadJobs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500 shadow-sm">
          No jobs found. Process images in Resize, Compress, Convert, or Batch Studio to create history records.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="px-5 py-3 font-semibold">Operation</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Files</th>
                  <th className="px-5 py-3 font-semibold">Original → Processed</th>
                  <th className="px-5 py-3 font-semibold">Savings</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((job) => (
                  <tr key={job.job_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-bold text-slate-900 capitalize">{job.job_type}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          job.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : job.status === 'partial'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {job.succeeded_files}/{job.total_files}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {formatBytes(job.total_original_bytes)} → {formatBytes(job.total_processed_bytes)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-emerald-700">
                      {formatBytes(job.total_bytes_saved)} ({formatPercent(job.average_compression_percentage)})
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{formatDateTime(job.created_at)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/results/${job.job_id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Results
                        </Link>
                        {job.succeeded_files > 0 && (
                          <a
                            href={resolveApiUrl(`/api/v1/jobs/${job.job_id}/download-zip`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 text-violet-700 font-semibold hover:bg-violet-100"
                          >
                            <FileArchive className="w-3 h-3" />
                            ZIP
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(job.job_id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete job & temporary files"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
