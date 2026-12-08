import { ScryfallImageSize } from '@cockatrice/datatrice';

import { cardImageUrlByIdOrExactName } from '@app/services';

import type { SeatDeckCard } from './playerBoard.types';

export function deckCardImageUrl(card: Pick<SeatDeckCard, 'scryfallId' | 'name'>, artPacks?: ReadonlyMap<string, string>): string {
  return cardImageUrlByIdOrExactName(card, ScryfallImageSize.Large, artPacks);
}
