import { useEffect, useState } from 'react';

import type { CardAbility } from '@cockatrice/sockatrice';

import { useCardSupportQuery } from '../../ui/GameBoardCell/useCardSupportCommands';

/**
 * Fetches `Response_CardSupport.abilities` for a card (falling back to `faceName` for multi-face cards)
 * and keeps the list scoped to the queried `name`. Returns `null` while inactive or not yet resolved.
 */
export function useCardSupportAbilities(
  gameId: number | undefined,
  enabled: boolean,
  name: string,
): readonly CardAbility[] | null {
  const queryCardSupport = useCardSupportQuery();
  const [listed, setListed] = useState<{ key: string; abilities: CardAbility[] } | null>(null);

  const active = enabled && !!queryCardSupport && gameId != null && name !== '';

  useEffect(() => {
    if (!active || !queryCardSupport || gameId == null) {
      return;
    }
    let live = true;
    void (async () => {
      let support = await queryCardSupport(gameId, { cardName: name });
      // A multi-face card needs the face; the zone entry name is the face showing.
      if (support && support.abilities.length === 0 && support.faceNames.length > 1) {
        support = await queryCardSupport(gameId, { cardName: name, faceName: name });
      }
      if (live) {
        setListed({ key: name, abilities: support?.abilities ?? [] });
      }
    })();
    return () => {
      live = false;
    };
  }, [active, queryCardSupport, gameId, name]);

  if (!active || !listed || listed.key !== name) {
    return null;
  }
  return listed.abilities;
}
