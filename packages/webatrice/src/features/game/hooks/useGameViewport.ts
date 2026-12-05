import { useEffect, useState } from 'react';

export type GameViewport = 'mobile' | 'tablet' | 'desktop';

export const MOBILE_MAX_WIDTH_PX = 767;
export const TABLET_MAX_WIDTH_PX = 1023;

const MOBILE_QUERY = `(max-width: ${MOBILE_MAX_WIDTH_PX}px)`;
const TABLET_QUERY = `(min-width: ${MOBILE_MAX_WIDTH_PX + 1}px) and (max-width: ${TABLET_MAX_WIDTH_PX}px)`;
const COARSE_POINTER_QUERY = '(pointer: coarse)';

export interface GameViewportInfo {
  viewport: GameViewport;
  isMobile: boolean;
  isTablet: boolean;
  isCompact: boolean;
  isCoarsePointer: boolean;
}

function matchesQuery(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

export function readGameViewport(): GameViewportInfo {
  const isMobile = matchesQuery(MOBILE_QUERY);
  const isTablet = !isMobile && matchesQuery(TABLET_QUERY);
  const viewport: GameViewport = isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop';
  const isCoarsePointer = matchesQuery(COARSE_POINTER_QUERY);
  return {
    viewport,
    isMobile,
    isTablet,
    isCompact: isMobile || isTablet,
    isCoarsePointer,
  };
}

function addMediaListener(mql: MediaQueryList, listener: () => void): () => void {
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', listener);
    return () => mql.removeEventListener('change', listener);
  }
  if (typeof mql.addListener === 'function') {
    mql.addListener(listener);
    return () => mql.removeListener(listener);
  }
  return () => {};
}

export function useGameViewport(): GameViewportInfo {
  const [info, setInfo] = useState<GameViewportInfo>(readGameViewport);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mobileMql = window.matchMedia(MOBILE_QUERY);
    const tabletMql = window.matchMedia(TABLET_QUERY);
    const pointerMql = window.matchMedia(COARSE_POINTER_QUERY);

    const update = () => {
      const next = readGameViewport();
      setInfo((prev) => (
        prev.viewport === next.viewport && prev.isCoarsePointer === next.isCoarsePointer
          ? prev
          : next
      ));
    };

    update();
    const offMobile = addMediaListener(mobileMql, update);
    const offTablet = addMediaListener(tabletMql, update);
    const offPointer = addMediaListener(pointerMql, update);
    return () => {
      offMobile();
      offTablet();
      offPointer();
    };
  }, []);

  return info;
}
