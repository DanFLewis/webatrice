import { useSyncExternalStore } from 'react';

// Hover link between an ability on the stack and the permanent it came from. The ability's
// SeatCard publishes its source here while hovered; the source's seat reads it to ring that card.
// A tiny external store (not React context) so only the source's seat re-renders on hover.
export interface AbilitySourceRef {
  /** The seat whose battlefield holds the source (the seat the ability sits on the stack for). */
  playerId: number;
  cardId: number;
}

let current: AbilitySourceRef | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setHoveredAbilitySource(next: AbilitySourceRef | null): void {
  if (current?.playerId === next?.playerId && current?.cardId === next?.cardId) {
    return;
  }
  current = next;
  emit();
}

/** The card id on `playerId`'s battlefield to highlight, or null; changes only while an ability is hovered. */
export function useHighlightedAbilitySource(playerId: number): number | null {
  return useSyncExternalStore(
    subscribe,
    () => (current && current.playerId === playerId ? current.cardId : null),
    () => null,
  );
}
