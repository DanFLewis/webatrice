import { getArtPacks, type ArtPackIndex } from '@app/services';

import { createSharedStore, useSharedStore } from './useSharedStore';

/** ART-PACKS: the deployment's art packs, loaded once per page (see services/artPacks). */
export const artPackStore = createSharedStore<ArtPackIndex>(() => getArtPacks());

/** Starts loading the packs at boot, so they are in before a game draws its first card. */
export function preloadArtPacks(): void {
  artPackStore.whenReady().catch(() => undefined);
}

/** The loaded packs, or undefined while they load; a component re-renders when they arrive. */
export function useArtPacks(): ArtPackIndex | undefined {
  return useSharedStore(artPackStore).value;
}
