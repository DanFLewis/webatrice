// FREEFORM battlefield (#142): cards placed anywhere instead of in grid slots. The server keeps each card's
// position as thousandths (0-1000) of the battlefield's free area, so every freeform viewer sees the same
// arrangement at any size. The free area is the battlefield minus one card, so 0 and 1000 keep the card
// fully on the board. Y counts from the owner's side like the grid rows, so a mirrored seat flips it.

export const FREE_SCALE = 1000;

/** A freeform position on the wire: thousandths of the free area. */
export interface FreePosition {
  x: number;
  y: number;
}

export interface FreeformArea {
  /** Battlefield content size in px. */
  width: number;
  height: number;
  cardWidth: number;
  cardHeight: number;
  mirrored: boolean;
}

const clamp = (value: number) => Math.min(FREE_SCALE, Math.max(0, Math.round(value)));

export function hasFreePosition(card: { freeX?: number; freeY?: number }): boolean {
  return (card.freeX ?? -1) >= 0 && (card.freeY ?? -1) >= 0;
}

/**
 * Whether a player's battlefield is drawn freeform. Freeform is each player's own setting: the local player's
 * is their preference. The protocol carries no per-player freeform flag, so for anyone else the only signal
 * is their cards: a field with a card at a free position was arranged in freeform by its owner.
 */
export function isFieldFreeform(
  isSelf: boolean,
  ownPreference: boolean,
  cards: readonly { freeX?: number; freeY?: number }[],
): boolean {
  return isSelf ? ownPreference : cards.some(hasFreePosition);
}

/** Top-left px of a card at a freeform position. */
export function freeToPx(pos: FreePosition, area: FreeformArea): { x: number; y: number } {
  const spanX = Math.max(0, area.width - area.cardWidth);
  const spanY = Math.max(0, area.height - area.cardHeight);
  const y = area.mirrored ? FREE_SCALE - pos.y : pos.y;
  return { x: (pos.x / FREE_SCALE) * spanX, y: (y / FREE_SCALE) * spanY };
}

/** Freeform position of a card whose top-left is at px (relative to the battlefield content). */
export function pxToFree(px: { x: number; y: number }, area: FreeformArea): FreePosition {
  const spanX = Math.max(1, area.width - area.cardWidth);
  const spanY = Math.max(1, area.height - area.cardHeight);
  const y = clamp((px.y / spanY) * FREE_SCALE);
  return { x: clamp((px.x / spanX) * FREE_SCALE), y: area.mirrored ? FREE_SCALE - y : y };
}

/**
 * Moves grid-laid-out positions to freeform: each top-level card with a free position goes there, and the
 * cards attached to it keep their offset from it. Cards without one stay where the grid puts them.
 */
export function applyFreeform(
  gridPositions: ReadonlyMap<string, { x: number; y: number }>,
  cards: readonly { id: string; freeX?: number; freeY?: number; attachTargetCardId?: number; attachTargetPlayerId?: number }[],
  playerId: number,
  area: FreeformArea,
): Map<string, { x: number; y: number }> {
  const result = new Map(gridPositions);
  const deltas = new Map<string, { x: number; y: number }>();
  const isAttachedHere = (c: (typeof cards)[number]) =>
    c.attachTargetCardId != null && c.attachTargetCardId >= 0 && c.attachTargetPlayerId === playerId;
  for (const card of cards) {
    const grid = gridPositions.get(card.id);
    if (!grid || isAttachedHere(card) || !hasFreePosition(card)) {
      continue;
    }
    const free = freeToPx({ x: card.freeX!, y: card.freeY! }, area);
    result.set(card.id, free);
    deltas.set(card.id, { x: free.x - grid.x, y: free.y - grid.y });
  }
  for (const card of cards) {
    const grid = gridPositions.get(card.id);
    const delta = isAttachedHere(card) ? deltas.get(String(card.attachTargetCardId)) : undefined;
    if (grid && delta) {
      result.set(card.id, { x: grid.x + delta.x, y: grid.y + delta.y });
    }
  }
  return result;
}
