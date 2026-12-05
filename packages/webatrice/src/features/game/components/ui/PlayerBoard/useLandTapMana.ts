import { useCallback, useState } from 'react';
import {
  resolveTapManaProduction,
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
  amount: number;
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
        const prod = resolveTapManaProduction(card, meta, landManaContext);
        if (!prod || prod.amount <= 0) {
          continue;
        }
        const options = prod.options.filter((color) => manaCounters[color] != null);
        if (options.length === 0) {
          continue;
        }

        if (prod.mode === 'all') {
          for (const color of options) {
            immediate.set(color, (immediate.get(color) ?? 0) + prod.amount);
          }
        } else if (options.length === 1) {
          const only = options[0];
          immediate.set(only, (immediate.get(only) ?? 0) + prod.amount);
        } else {
          choices.push({ cardId: card.id, cardName: card.name, options, amount: prod.amount });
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

  const activeChoice = queue[0] ?? null;

  const chooseManaColor = useCallback(
    (color: ManaColorCode) => {
      const counter = manaCounters?.[color];
      if (activeChoice && counter) {
        counterCommands.increment(counter.id, activeChoice.amount);
      }
      setQueue((prev) => prev.slice(1));
    },
    [activeChoice, manaCounters, counterCommands],
  );

  const dismissManaChoice = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  const dismissAllManaChoices = useCallback(() => {
    setQueue([]);
  }, []);

  return {
    onTapCards,
    activeManaChoice: activeChoice,
    pendingManaChoiceCount: queue.length,
    chooseManaColor,
    dismissManaChoice,
    dismissAllManaChoices,
  };
}
