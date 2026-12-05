import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readGameViewport, useGameViewport } from './useGameViewport';

describe('useGameViewport', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  function mockQueries(matched: readonly string[]) {
    window.matchMedia = vi.fn((query: string) => ({
      matches: matched.includes(query),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
  }

  it('classifies mobile (<768px), tablet (768–1023px), and desktop (>=1024px) viewports', () => {
    mockQueries(['(max-width: 767px)', '(pointer: coarse)']);
    expect(readGameViewport()).toEqual({
      viewport: 'mobile',
      isMobile: true,
      isTablet: false,
      isCompact: true,
      isCoarsePointer: true,
    });

    mockQueries(['(min-width: 768px) and (max-width: 1023px)']);
    expect(readGameViewport()).toEqual({
      viewport: 'tablet',
      isMobile: false,
      isTablet: true,
      isCompact: true,
      isCoarsePointer: false,
    });

    mockQueries([]);
    const { result } = renderHook(() => useGameViewport());
    expect(result.current).toEqual({
      viewport: 'desktop',
      isMobile: false,
      isTablet: false,
      isCompact: false,
      isCoarsePointer: false,
    });
  });
});
