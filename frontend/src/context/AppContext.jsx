import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const DEFAULT_PREFERENCES = {
  defaultJpegQuality: 82,
  defaultWebpQuality: 82,
  defaultPngCompressLevel: 9,
  defaultMaintainAspectRatio: true,
  defaultResizeMode: 'fit',
  defaultBackgroundColor: '#FFFFFF',
  preventUpscaleByDefault: false,
};

const STORAGE_KEY = 'pixelforge_preferences_v1';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [uploadedImages, setUploadedImages] = useState([]);
  const [selectedImageId, setSelectedImageId] = useState(null);
  const [latestJob, setLatestJob] = useState(null);
  const [presets, setPresets] = useState({});
  const [limits, setLimits] = useState(null);
  const [preferences, setPreferences] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_PREFERENCES, ...JSON.parse(saved) } : DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });

  useEffect(() => {
    api
      .getPresets()
      .then((data) => {
        if (data?.presets) setPresets(data.presets);
        if (data?.limits) setLimits(data.limits);
      })
      .catch(() => {
        // Keep running gracefully if backend is starting up
      });
  }, []);

  const updatePreferences = useCallback((patch) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const addUploadedImages = useCallback((newImages) => {
    if (!newImages?.length) return;
    setUploadedImages((prev) => {
      const existingIds = new Set(prev.map((i) => i.image_id));
      const deduped = newImages.filter((i) => !existingIds.has(i.image_id));
      return [...deduped, ...prev];
    });
    setSelectedImageId((prev) => prev || newImages[0].image_id);
  }, []);

  const removeUploadedImage = useCallback((imageId) => {
    setUploadedImages((prev) => prev.filter((i) => i.image_id !== imageId));
    setSelectedImageId((prev) => (prev === imageId ? null : prev));
  }, []);

  const clearUploadedImages = useCallback(() => {
    setUploadedImages([]);
    setSelectedImageId(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        uploadedImages,
        selectedImageId,
        setSelectedImageId,
        addUploadedImages,
        removeUploadedImage,
        clearUploadedImages,
        latestJob,
        setLatestJob,
        presets,
        limits,
        preferences,
        updatePreferences,
        resetPreferences,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
