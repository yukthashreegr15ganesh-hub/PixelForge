import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from '../context/AppContext';
import UploadDropzone from '../components/UploadDropzone';
import BeforeAfterComparison from '../components/BeforeAfterComparison';
import ResizerPage from '../pages/ResizerPage';
import CompressorPage from '../pages/CompressorPage';
import ResultsPage from '../pages/ResultsPage';
import { api, resolveApiUrl } from '../api/client';

vi.mock('../api/client', async () => {
  const actual = await vi.importActual('../api/client');
  return {
    ...actual,
    api: {
      health: vi.fn(),
      getPresets: vi.fn().mockResolvedValue({
        presets: {
          instagram_square: { label: 'Instagram Square', width: 1080, height: 1080 },
        },
        limits: { max_file_size_mb: 25, max_batch_files: 50, max_dimension: 16000, temp_ttl_hours: 24 },
      }),
      getStats: vi.fn().mockResolvedValue({
        total_images_processed: 0,
        total_bytes_saved: 0,
        total_original_bytes: 0,
        total_processed_bytes: 0,
        average_compression_percentage: 0,
        total_batch_jobs: 0,
        format_distribution: [],
        recent_activity: [],
      }),
      listJobs: vi.fn().mockResolvedValue([]),
      getJob: vi.fn(),
      deleteJob: vi.fn(),
      cleanupTemp: vi.fn(),
      uploadImages: vi.fn(),
      resizeImage: vi.fn(),
      compressImage: vi.fn(),
      convertImage: vi.fn(),
      batchProcess: vi.fn(),
    },
  };
});

const SAMPLE_UPLOADED = {
  image_id: 'img-101',
  original_filename: 'hero_banner.jpg',
  safe_filename: 'hero_banner.jpg',
  detected_format: 'JPEG',
  mime_type: 'image/jpeg',
  width: 1600,
  height: 800,
  file_size_bytes: 204800,
  color_mode: 'RGB',
  has_transparency: false,
  preview_url: '/api/v1/images/img-101/preview',
};

const SAMPLE_RESULT_ITEM = {
  image_id: 'img-101',
  result_id: 'res-202',
  original_filename: 'hero_banner.jpg',
  output_filename: 'hero_banner_optimized.webp',
  status: 'completed',
  original_format: 'JPEG',
  output_format: 'WEBP',
  original_width: 1600,
  original_height: 800,
  new_width: 800,
  new_height: 400,
  original_size_bytes: 204800,
  processed_size_bytes: 51200,
  bytes_saved: 153600,
  compression_percentage: 75.0,
  psnr: 39.4,
  ssim: 0.972,
  had_transparency: false,
  original_preview_url: '/api/v1/images/img-101/preview',
  processed_preview_url: '/api/v1/images/res-202/download?inline=true',
  download_url: '/api/v1/images/res-202/download',
};

const SAMPLE_JOB = {
  job_id: 'job-999',
  job_type: 'batch',
  status: 'completed',
  created_at: '2026-12-06T12:00:00Z',
  total_files: 1,
  succeeded_files: 1,
  failed_files: 0,
  total_original_bytes: 204800,
  total_processed_bytes: 51200,
  total_bytes_saved: 153600,
  average_compression_percentage: 75.0,
  zip_download_url: '/api/v1/jobs/job-999/download-zip',
  settings_summary: {},
  items: [SAMPLE_RESULT_ITEM],
};

function renderWithProviders(ui) {
  return render(
    <AppProvider>
      <MemoryRouter>{ui}</MemoryRouter>
    </AppProvider>
  );
}

describe('PixelForge Frontend Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getPresets.mockResolvedValue({
      presets: {
        instagram_square: { label: 'Instagram Square', width: 1080, height: 1080 },
      },
      limits: { max_file_size_mb: 25, max_batch_files: 50, max_dimension: 16000, temp_ttl_hours: 24 },
    });
  });

  it('uploads valid files and handles validation error alerts', async () => {
    api.uploadImages.mockResolvedValueOnce({
      uploaded: [SAMPLE_UPLOADED],
      rejected: [],
      total_uploaded: 1,
      total_rejected: 0,
    });

    const onUploaded = vi.fn();
    renderWithProviders(<UploadDropzone onUploaded={onUploaded} />);

    const input = screen.getByTestId('image-file-input');
    const file = new File(['fake-jpg-bytes'], 'hero_banner.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(api.uploadImages).toHaveBeenCalledTimes(1);
      expect(onUploaded).toHaveBeenCalledWith([SAMPLE_UPLOADED]);
    });
    expect(screen.getByText(/Successfully validated and uploaded/i)).toBeInTheDocument();

    // Error handling when backend rejects invalid file
    api.uploadImages.mockRejectedValueOnce(new Error('Unsupported or invalid image file signature.'));
    const badFile = new File(['not-an-image'], 'fake.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [badFile] } });

    await waitFor(() => {
      expect(screen.getByText(/Unsupported or invalid image file signature/i)).toBeInTheDocument();
    });
  });

  it('renders BeforeAfterComparison with metrics, split/side-by-side toggle, and download link', () => {
    renderWithProviders(<BeforeAfterComparison item={SAMPLE_RESULT_ITEM} />);

    expect(screen.getByText('Before / After Comparison')).toBeInTheDocument();
    expect(screen.getByText(/1600×800/)).toBeInTheDocument();
    expect(screen.getByText(/800×400/)).toBeInTheDocument();
    expect(screen.getByText(/75.0% saved/i)).toBeInTheDocument();
    expect(screen.getByText(/JPEG → WEBP/)).toBeInTheDocument();

    const dlLink = screen.getByRole('link', { name: /Download Result/i });
    expect(dlLink).toHaveAttribute('href', expect.stringContaining('/api/v1/images/res-202/download'));

    // Toggle to side-by-side mode
    fireEvent.click(screen.getByRole('button', { name: /Side by Side/i }));
    expect(screen.getByText(/Original · JPEG/i)).toBeInTheDocument();
    expect(screen.getByText(/Processed · WEBP/i)).toBeInTheDocument();
  });

  it('executes resize controls with aspect ratio calculation', async () => {
    api.uploadImages.mockResolvedValueOnce({
      uploaded: [SAMPLE_UPLOADED],
      rejected: [],
      total_uploaded: 1,
      total_rejected: 0,
    });
    api.resizeImage.mockResolvedValueOnce({
      ...SAMPLE_JOB,
      job_type: 'resize',
    });

    renderWithProviders(<ResizerPage />);

    // Upload via embedded selector
    const input = screen.getByTestId('image-file-input');
    const file = new File(['bytes'], 'hero_banner.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [file] } });

    const widthInput = await screen.findByLabelText(/Target Width/i);
    const heightInput = screen.getByLabelText(/Target Height/i);

    fireEvent.change(widthInput, { target: { value: '1000' } });
    // Original is 1600x800 (2:1) so height auto-updates to 500
    expect(heightInput.value).toBe('500');

    fireEvent.click(screen.getByRole('button', { name: /Apply Resize/i }));

    await waitFor(() => {
      expect(api.resizeImage).toHaveBeenCalledWith(
        expect.objectContaining({
          image_id: 'img-101',
          resize: expect.objectContaining({
            width: 1000,
            height: 500,
            maintain_aspect_ratio: true,
          }),
        })
      );
    });
  });

  it('executes compression controls and handles API errors gracefully', async () => {
    api.uploadImages.mockResolvedValueOnce({
      uploaded: [SAMPLE_UPLOADED],
      rejected: [],
      total_uploaded: 1,
      total_rejected: 0,
    });
    api.compressImage.mockRejectedValueOnce(new Error('Compression engine error'));

    renderWithProviders(<CompressorPage />);

    const input = screen.getByTestId('image-file-input');
    fireEvent.change(input, {
      target: { files: [new File(['bytes'], 'hero_banner.jpg', { type: 'image/jpeg' })] },
    });

    const jpegSlider = await screen.findByLabelText(/JPEG quality/i);
    fireEvent.change(jpegSlider, { target: { value: '65' } });
    fireEvent.click(screen.getByRole('button', { name: /Compress Image/i }));

    await waitFor(() => {
      expect(api.compressImage).toHaveBeenCalledWith(
        expect.objectContaining({
          image_id: 'img-101',
          compression: expect.objectContaining({ jpeg_quality: 65 }),
        })
      );
      expect(screen.getByText('Compression engine error')).toBeInTheDocument();
    });
  });

  it('displays processing results, individual download, and ZIP download button', async () => {
    api.getJob.mockResolvedValueOnce(SAMPLE_JOB);

    render(
      <AppProvider>
        <MemoryRouter initialEntries={['/results/job-999']}>
          <Routes>
            <Route path="/results/:jobId" element={<ResultsPage />} />
          </Routes>
        </MemoryRouter>
      </AppProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/batch Results/i)).toBeInTheDocument();
    });

    const zipLink = screen.getByRole('link', { name: /Download All as ZIP/i });
    expect(zipLink).toHaveAttribute('href', expect.stringContaining('/api/v1/jobs/job-999/download-zip'));

    const itemDownloadLink = screen.getByRole('link', { name: /^Download$/i });
    expect(itemDownloadLink).toHaveAttribute('href', expect.stringContaining('/api/v1/images/res-202/download'));
  });

  it('resolves relative API URLs without duplicate slashes', () => {
    expect(resolveApiUrl('/api/v1/stats')).toMatch(/\/api\/v1\/stats$/);
    expect(resolveApiUrl('https://pixelforge-api.onrender.com/health')).toBe(
      'https://pixelforge-api.onrender.com/health'
    );
  });
});
