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
}

/**
 * Drives the optional PayCost dialog. `offer` asks the server for a preview (nothing changes) and opens
 * the dialog with its answer; `confirm` sends the chosen payment. Nothing here blocks play: the dialog
 * is only ever opened by an explicit request, and closing it leaves the spell untouched.
 */
export function usePayCost(commands: PayCostCommands | undefined) {
  const [active, setActive] = useState<PayCostOffer | null>(null);

  const offer = useCallback(
    (cardId: number, cardName: string) => {
      if (!commands) {
        return;
      }
      commands.payCost({ cardId, preview: true }, (result) => {
        if (result.status === 'plan') {
          setActive({ cardId, cardName, plan: result.plan, error: null });
        } else {
          setActive({
            cardId,
            cardName,
            plan: null,
            error: result.status === 'unsupported' ? 'unsupportedCommand' : 'refused',
          });
        }
      });
    },
    [commands],
  );

  const confirm = useCallback(
    (payment: GameCommands.PayCostPlan['pool'], life: number) => {
      if (!commands || !active) {
        return;
      }
      const { cardId, cardName } = active;
      commands.payCost({ cardId, payment, ...(life > 0 ? { life } : {}) }, (result) => {
        if (result.status === 'plan' && result.plan.paid) {
          setActive(null);
        } else if (result.status === 'plan') {
          setActive({ cardId, cardName, plan: result.plan, error: null });
        } else {
          setActive({
            cardId,
            cardName,
            plan: null,
            error: result.status === 'unsupported' ? 'unsupportedCommand' : 'refused',
          });
        }
      });
    },
    [commands, active],
  );

  const dismiss = useCallback(() => setActive(null), []);

  return { active, offer, confirm, dismiss };
}
