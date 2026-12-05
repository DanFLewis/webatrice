export type LibraryViewMove = 'top' | 'bottom' | 'graveyard' | 'exile' | 'hand';

export interface LibraryReposition {
  cardId: number;
  /** `top` puts the card at position 0; `bottom` puts it last. */
  to: 'top' | 'bottom';
}

/**
 * Sequence of single-card moves that leaves `positions` (deck positions in the player's chosen order, first
 * chosen = nearest the top of the chosen group) in that order at the top or the bottom of the library. Each
 * move shifts the positions of the cards it passes, so later ids are recomputed from the earlier moves.
 */
export function planLibraryReposition(positions: readonly number[], to: 'top' | 'bottom'): LibraryReposition[] {
  // Bottom: the card moved last ends lowest, so go in chosen order. Top: the card moved last ends on top, so reverse.
  const order = to === 'bottom' ? [...positions] : [...positions].reverse();
  const current = [...order];
  return order.map((_, i) => {
    const position = current[i];
    for (let j = i + 1; j < current.length; j++) {
      if (to === 'bottom' && current[j] > position) {
        current[j] -= 1;
      } else if (to === 'top' && current[j] < position) {
        current[j] += 1;
      }
    }
    return { cardId: position, to };
  });
}
