import { describe, it, expect } from 'vitest';
import { encodeLayoutToHash, decodeHashToLayout } from './useShareLink';
import type { Layout } from '@/types';

function makeLayout(overrides: Partial<Layout> = {}): Layout {
  return {
    id: 'test-layout-1',
    name: 'Test Layout',
    settings: {
      crewSize: 4,
      missionDays: 30,
      shape: 'rectangle',
      width: 10,
      height: 10,
    },
    grid: Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => null)),
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('useShareLink', () => {
  describe('encodeLayoutToHash', () => {
    it('produces a string with the hlc- prefix', () => {
      const layout = makeLayout();
      const hash = encodeLayoutToHash(layout);
      expect(hash).toMatch(/^hlc-/);
    });

    it('produces different hashes for different layouts', () => {
      const layout1 = makeLayout();
      const layout2 = makeLayout({
        grid: Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => 'sleep')) as Layout['grid'],
      });
      expect(encodeLayoutToHash(layout1)).not.toBe(encodeLayoutToHash(layout2));
    });

    it('includes rulesConfig when present', () => {
      const layout = makeLayout({
        settings: {
          crewSize: 4,
          missionDays: 30,
          shape: 'rectangle',
          width: 10,
          height: 10,
          rulesConfig: { volume: { minVolumePerPerson: { short: 5, medium: 10, long: 15 } } },
        },
      });
      const hash = encodeLayoutToHash(layout);
      const decoded = decodeHashToLayout(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.settings.rulesConfig?.volume?.minVolumePerPerson?.short).toBe(5);
    });
  });

  describe('decodeHashToLayout', () => {
    it('round-trips a layout through encode/decode', () => {
      const layout = makeLayout({ name: 'Round Trip' });
      const hash = encodeLayoutToHash(layout);
      const decoded = decodeHashToLayout(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.name).toBe('Shared Layout');
      expect(decoded!.settings.crewSize).toBe(layout.settings.crewSize);
      expect(decoded!.settings.missionDays).toBe(layout.settings.missionDays);
      expect(decoded!.settings.shape).toBe(layout.settings.shape);
      expect(decoded!.settings.width).toBe(layout.settings.width);
      expect(decoded!.settings.height).toBe(layout.settings.height);
      expect(decoded!.grid).toEqual(layout.grid);
    });

    it('returns null for invalid hash prefix', () => {
      expect(decodeHashToLayout('not-a-hash')).toBeNull();
      expect(decodeHashToLayout('')).toBeNull();
    });

    it('returns null for garbage base64', () => {
      expect(decodeHashToLayout('hlc-!!!invalid!!!')).toBeNull();
    });

    it('returns null for oversized hash', () => {
      const longString = 'x'.repeat(3000);
      expect(decodeHashToLayout(`hlc-${longString}`)).toBeNull();
    });

    it('handles layouts without rulesConfig', () => {
      const layout = makeLayout({
        settings: {
          crewSize: 2,
          missionDays: 7,
          shape: 'circle',
          width: 10,
          height: 10,
        },
      });
      const hash = encodeLayoutToHash(layout);
      const decoded = decodeHashToLayout(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.settings.rulesConfig).toBeUndefined();
    });

    it('handles two-module shape', () => {
      const layout = makeLayout({
        settings: {
          crewSize: 2,
          missionDays: 10,
          shape: 'two-module',
          width: 20,
          height: 20,
        },
      });
      const hash = encodeLayoutToHash(layout);
      const decoded = decodeHashToLayout(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.settings.shape).toBe('two-module');
    });
  });
});