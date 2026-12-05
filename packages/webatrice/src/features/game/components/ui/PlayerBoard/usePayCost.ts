import { useCallback, useState } from 'react';
import type { GameCommands } from '@cockatrice/sockatrice';
import type { PayCostError } from './PayCostDialog';

/** Pay-cost command port (games with automated card effects). */
export interface PayCostCommands {
  payCost(params: GameCommands.PayCostParams, onResult: (result: GameCommands.PayCostResult) => void): void;
}

export interface PayCostOffer {
  cardId: number;
  cardName: string;
  plan: GameCommands.PayCostPlan | null;
  error: PayCostError | null;
  /** The cost has X (the dialog shows an X input); stays true once seen, even after the server priced it. */
  hasX: boolean;
  /** The X the caster chose; null until they choose one. */
  x: number | null;
}

/** Does this plan's cost contain X, or did the server say it cannot price one? */
export function planHasX(plan: GameCommands.PayCostPlan): boolean {
  return /X/i.test(plan.baseCost) || /X/i.test(plan.cost) || plan.reasons.includes('cost:X');
}

/**
 * Drives the optional PayCost dialog. `offer` asks the server for a preview (nothing changes) and opens
 * the dialog with its answer; `confirm` sends the chosen payment. Nothing here blocks play: the dialog
 * is only ever opened by an explicit request, and closing it leaves the spell untouched.
 */
export function usePayCost(commands: PayCostCommands | undefined) {
  const [active, setActive] = useState<PayCostOffer | null>(null);

  const answer = useCallback(
    (
      cardId: number,
      cardName: string,
      prev: { hasX: boolean; x: number | null },
      result: GameCommands.PayCostResult,
    ): PayCostOffer => {
      if (result.status === 'plan') {
        return {
          cardId,
          cardName,
          plan: result.plan,
          error: null,
          hasX: prev.hasX || planHasX(result.plan),
          x: prev.x,
        };
      }
      return {
        cardId,
        cardName,
        plan: null,
        error: result.status === 'unsupported' ? 'unsupportedCommand' : 'refused',
        hasX: prev.hasX,
        x: prev.x,
      };
    },
    [],
  );

  const offer = useCallback(
    (cardId: number, cardName: string) => {
      if (!commands) {
        return;
      }
      commands.payCost({ cardId, preview: true }, (result) => {
        setActive(answer(cardId, cardName, { hasX: false, x: null }, result));
      });
    },
    [commands, answer],
  );

  /** Re-asks the server for a plan priced at this X (nothing changes). */
  const chooseX = useCallback(
    (x: number) => {
      if (!commands || !active) {
        return;
      }
      const { cardId, cardName, hasX } = active;
      setActive({ ...active, x });
      commands.payCost({ cardId, preview: true, x }, (result) => {
        setActive(answer(cardId, cardName, { hasX, x }, result));
      });
    },
    [commands, active, answer],
  );

  const confirm = useCallback(
    (payment: GameCommands.PayCostPlan['pool'], life: number) => {
      if (!commands || !active) {
        return;
      }
      const { cardId, cardName, hasX, x } = active;
      commands.payCost(
        { cardId, payment, ...(life > 0 ? { life } : {}), ...(hasX && x !== null ? { x } : {}) },
        (result) => {
          if (result.status === 'plan' && result.plan.paid) {
            setActive(null);
          } else {
            setActive(answer(cardId, cardName, { hasX, x }, result));
          }
        },
      );
    },
    [commands, active, answer],
  );

  const dismiss = useCallback(() => setActive(null), []);

  return { active, offer, chooseX, confirm, dismiss };
}
