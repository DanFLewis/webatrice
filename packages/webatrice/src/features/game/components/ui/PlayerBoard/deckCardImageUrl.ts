import { ScryfallImageSize } from '@cockatrice/datatrice';

import { cardImageUrlByIdOrExactName, type ArtPackIndex } from '@app/services';

import type { SeatDeckCard } from './playerBoard.types';

export function deckCardImageUrl(card: Pick<SeatDeckCard, 'scryfallId' | 'name'>, artPacks?: ArtPackIndex): string {
  return cardImageUrlByIdOrExactName(card, ScryfallImageSize.Large, artPacks);
}
