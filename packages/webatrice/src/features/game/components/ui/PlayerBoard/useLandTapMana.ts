import { useCallback, useState } from 'react';
import {
  resolveLandTapOptions,
  type LandManaContext,
  type ManaColorCode,
} from '../SeatCard/manaIndicators';
import type {
  BattlefieldCardViewModel,
  ManaSymbol,
  PlayerCounterCommands,
} from './playerBoard.types';

export interface ManaChoiceRequest {
  cardId: string;
  cardName: string;
  options: readonly ManaColorCode[];
}

export interface UseLandTapManaArgs {
  isSelf: boolean;
  manaCounters: Partial<Record<ManaSymbol, { id: number; count: number }>> | undefined;
  counterCommands: PlayerCounterCommands;
  landManaContext: LandManaContext;
}

export function useLandTapMana({
  isSelf,
  manaCounters,
  counterCommands,
  landManaContext,
}: UseLandTapManaArgs) {
  const [queue, setQueue] = useState<ManaChoiceRequest[]>([]);

  const onTapCards = useCallback(
    (tappedCards: readonly BattlefieldCardViewModel[]) => {
      if (!isSelf || !manaCounters || tappedCards.length === 0) {
        return;
      }

      const immediate = new Map<ManaColorCode, number>();
      const choices: ManaChoiceRequest[] = [];

      for (const card of tappedCards) {
        const meta = landManaContext.cardMetaByName.get(card.name);
        const options = resolveLandTapOptions(card, meta, landManaContext)
          .filter((color) => manaCounters[color] != null);

        if (options.length === 1) {
          const only = options[0];
          immediate.set(only, (immediate.get(only) ?? 0) + 1);
        } else if (options.length > 1) {
          choices.push({ cardId: card.id, cardName: card.name, options });
        }
      }

      for (const [color, delta] of immediate.entries()) {
        const counter = manaCounters[color];
        if (counter) {
          counterCommands.increment(counter.id, delta);
        }
      }

      if (choices.length > 0) {
        setQueue((prev) => prev.concat(choices));
      }
    },
    [isSelf, manaCounters, counterCommands, landManaContext],
  );

  const chooseManaColor = useCallback(
    (color: ManaColorCode) => {
      const counter = manaCounters?.[color];
      if (counter) {
        counterCommands.increment(counter.id, 1);
      }
      setQueue((prev) => prev.slice(1));
    },
    [manaCounters, counterCommands],
  );

  const dismissManaChoice = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  const dismissAllManaChoices = useCallback(() => {
    setQueue([]);
  }, []);

  return {
    onTapCards,
    activeManaChoice: queue[0] ?? null,
    pendingManaChoiceCount: queue.length,
    chooseManaColor,
    dismissManaChoice,
    dismissAllManaChoices,
  };
}
