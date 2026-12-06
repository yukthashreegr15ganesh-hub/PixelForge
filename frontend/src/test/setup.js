import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Provide a deterministic ResizeObserver for Recharts in jsdom
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock fetch cleanly so tests can override per-spec
if (!global.fetch) {
  global.fetch = vi.fn();
}
