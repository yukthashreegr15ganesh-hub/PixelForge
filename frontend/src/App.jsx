import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import UploadPage from './pages/UploadPage';
import ResizerPage from './pages/ResizerPage';
import CompressorPage from './pages/CompressorPage';
import ConverterPage from './pages/ConverterPage';
import BatchPage from './pages/BatchPage';
import ResultsPage from './pages/ResultsPage';
import HistoryPage from './pages/HistoryPage';
import SettingsPage from './pages/SettingsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/dashboard"
        element={
          <Layout>
            <DashboardPage />
          </Layout>
        }
      />
      <Route
        path="/upload"
        element={
          <Layout>
            <UploadPage />
          </Layout>
        }
      />
      <Route
        path="/resizer"
        element={
          <Layout>
            <ResizerPage />
          </Layout>
        }
      />
      <Route
        path="/compressor"
        element={
          <Layout>
            <CompressorPage />
          </Layout>
        }
      />
      <Route
        path="/converter"
        element={
          <Layout>
            <ConverterPage />
          </Layout>
        }
      />
      <Route
        path="/batch"
        element={
          <Layout>
            <BatchPage />
          </Layout>
        }
      />
      <Route
        path="/results"
        element={
          <Layout>
            <ResultsPage />
          </Layout>
        }
      />
      <Route
        path="/results/:jobId"
        element={
          <Layout>
            <ResultsPage />
          </Layout>
        }
      />
      <Route
        path="/history"
        element={
          <Layout>
            <HistoryPage />
          </Layout>
        }
      />
      <Route
        path="/settings"
        element={
          <Layout>
            <SettingsPage />
          </Layout>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
