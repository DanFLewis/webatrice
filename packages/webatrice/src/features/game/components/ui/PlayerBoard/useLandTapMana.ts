import { useCallback, useState } from 'react';
import {
  resolveLandTapSideEffect,
  resolveTapManaEntries,
  type LandManaContext,
  type LandTapSideEffect,
  type ManaColorCode,
} from '../SeatCard/manaIndicators';
import type {
  BattlefieldCardViewModel,
  ManaSymbol,
  PlayerCounterCommands,
  PlayerCounterViewModel,
} from './playerBoard.types';

export interface ManaChoiceRequest {
  cardId: string;
  cardName: string;
  options: readonly ManaColorCode[];
  amount: number;
  sideEffect?: LandTapSideEffect;
}

export interface UseLandTapManaArgs {
  isSelf: boolean;
  manaCounters: Partial<Record<ManaSymbol, { id: number; count: number }>> | undefined;
  lifeCounter?: PlayerCounterViewModel['life'];
  counterCommands: PlayerCounterCommands;
  landManaContext: LandManaContext;
  onSay?: (message: string) => void;
}

export function useLandTapMana({
  isSelf,
  manaCounters,
  lifeCounter,
  counterCommands,
  landManaContext,
  onSay,
}: UseLandTapManaArgs) {
  const [queue, setQueue] = useState<ManaChoiceRequest[]>([]);

  const onTapCards = useCallback(
    (tappedCards: readonly BattlefieldCardViewModel[]) => {
      if (!isSelf || !manaCounters || tappedCards.length === 0) {
        return;
      }

      const immediate = new Map<ManaColorCode, number>();
      const choices: ManaChoiceRequest[] = [];
      let totalLifeLoss = 0;

      for (const card of tappedCards) {
        if (card.faceDown) {
          continue;
        }
        const meta = landManaContext.cardMetaByName.get(card.name);
        const sideEffect = resolveLandTapSideEffect(card.name, meta);
        if (sideEffect?.lifeLossOn === 'any' && sideEffect.lifeLossAmount) {
          totalLifeLoss += sideEffect.lifeLossAmount;
        }

        const entries = resolveTapManaEntries(card, meta, landManaContext);
        if (entries.length === 0) {
          continue;
        }

        for (const entry of entries) {
          const prod = entry.production;
          if (prod.amount <= 0) {
            continue;
          }
          const options = prod.options.filter((color) => manaCounters[color] != null);
          if (options.length === 0) {
            continue;
          }
          const entrySideEffect = entry.isBonus ? null : sideEffect;

          if (prod.mode === 'all') {
            for (const color of options) {
              immediate.set(color, (immediate.get(color) ?? 0) + prod.amount);
            }
            if (entrySideEffect?.lifeLossOn === 'colored' && entrySideEffect.lifeLossAmount && options.some((c) => c !== 'C')) {
              totalLifeLoss += entrySideEffect.lifeLossAmount;
            }
            if (entrySideEffect?.chatNote) {
              onSay?.(entrySideEffect.chatNote);
            }
          } else if (options.length === 1) {
            const only = options[0];
            immediate.set(only, (immediate.get(only) ?? 0) + prod.amount);
            if (entrySideEffect?.lifeLossOn === 'colored' && entrySideEffect.lifeLossAmount && only !== 'C') {
              totalLifeLoss += entrySideEffect.lifeLossAmount;
            }
            if (entrySideEffect?.chatNote) {
              onSay?.(entrySideEffect.chatNote);
            }
          } else {
            choices.push({
              cardId: card.id,
              cardName: entry.sourceName,
              options,
              amount: prod.amount,
              ...(entrySideEffect ? { sideEffect: entrySideEffect } : {}),
            });
          }
        }
      }

      for (const [color, delta] of immediate.entries()) {
        const counter = manaCounters[color];
        if (counter) {
          counterCommands.increment(counter.id, delta);
        }
      }

      if (totalLifeLoss > 0 && lifeCounter) {
        counterCommands.increment(lifeCounter.id, -totalLifeLoss);
      }

      if (choices.length > 0) {
        setQueue((prev) => prev.concat(choices));
      }
    },
    [isSelf, manaCounters, lifeCounter, counterCommands, landManaContext, onSay],
  );

  const activeChoice = queue[0] ?? null;

  const chooseManaColor = useCallback(
    (color: ManaColorCode) => {
      const counter = manaCounters?.[color];
      if (activeChoice && counter) {
        counterCommands.increment(counter.id, activeChoice.amount);
        const eff = activeChoice.sideEffect;
        if (eff?.lifeLossOn === 'colored' && eff.lifeLossAmount && color !== 'C' && lifeCounter) {
          counterCommands.increment(lifeCounter.id, -eff.lifeLossAmount);
        }
        if (eff?.chatNote) {
          onSay?.(eff.chatNote);
        }
      }
      setQueue((prev) => prev.slice(1));
    },
    [activeChoice, manaCounters, lifeCounter, counterCommands, onSay],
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
