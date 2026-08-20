import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Mock qrcode module
vi.mock('qrcode', () => ({
  default: {
    toCanvas: vi.fn((_canvas, _text, _options, callback) => {
      if (typeof callback === 'function') {
        callback(null);
      }
      return Promise.resolve();
    }),
  },
}));


