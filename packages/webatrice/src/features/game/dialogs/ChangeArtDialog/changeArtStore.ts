import { useSyncExternalStore } from 'react';

/** The card whose art the player is choosing: one of their own, in one of their own zones. */
export interface ChangeArtRequest {
  gameId: number;
  zone: string;
  cardId: number;
  cardName: string;
  /** The printing the card shows now; empty when it's drawn by name. */
  providerId: string;
}

let current: ChangeArtRequest | null = null;
const listeners = new Set<() => void>();

function set(next: ChangeArtRequest | null): void {
  current = next;
  listeners.forEach((listener) => listener());
}

export const changeArtStore = {
  open: (request: ChangeArtRequest) => set(request),
  close: () => set(null),
  get: () => current,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useChangeArtRequest(): ChangeArtRequest | null {
  return useSyncExternalStore(changeArtStore.subscribe, changeArtStore.get);
}
