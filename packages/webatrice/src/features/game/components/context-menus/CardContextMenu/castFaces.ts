import type { LookupCardFace } from '../../../../../services/cards/catalog/types';

/** Layouts whose faces can each be cast or played from hand. Transform cards only cast the front face. */
const CASTABLE_FACE_LAYOUTS = new Set(['modal_dfc', 'adventure', 'split', 'omen', 'prepare']);

export interface CastFaceMeta {
  layout?: string;
  faces?: readonly LookupCardFace[];
}

/** Names of the faces a player can choose between when casting, or [] for a one-face card. */
export function castableFaceNames(meta: CastFaceMeta | undefined): string[] {
  if (!meta?.layout || !CASTABLE_FACE_LAYOUTS.has(meta.layout)) {
    return [];
  }
  const names = (meta.faces ?? []).map((f) => f.name).filter((n) => !!n);
  return names.length >= 2 ? names : [];
}

/** The face to display for a card on the stack or battlefield: the server's active face, else the card's name. */
export function shownFaceName(card: { name: string; activeFace?: string; faceDown?: boolean }): string {
  return !card.faceDown && card.activeFace ? card.activeFace : card.name;
}
