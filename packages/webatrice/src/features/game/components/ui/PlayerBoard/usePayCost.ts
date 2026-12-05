import { useCallback, useState } from 'react';
import type { GameCommands } from '@cockatrice/sockatrice';
import type { PayCostError } from './PayCostDialog';
import { kickerParams, NO_KICKER_CHOICE, type KickerChoice, type KickerOptions } from './kickerOptions';

/** Pay-cost command port (games with automated card effects). */
export interface PayCostCommands {
  payCost(params: GameCommands.PayCostParams, onResult: (result: GameCommands.PayCostResult) => void): void;
}

export interface PayCostOffer {
  cardId: number;
  cardName: string;
  plan: GameCommands.PayCostPlan | null;
  error: PayCostError | null;
  /** Kicker, multikicker and buyback the card offers; null when it has none. */
  kickerOptions: KickerOptions | null;
  kickerChoice: KickerChoice;
}

/**
 * Drives the optional PayCost dialog. `offer` asks the server for a preview (nothing changes) and opens
 * the dialog with its answer; `confirm` sends the chosen payment. Nothing here blocks play: the dialog
 * is only ever opened by an explicit request, and closing it leaves the spell untouched.
 */
export function usePayCost(commands: PayCostCommands | undefined) {
  const [active, setActive] = useState<PayCostOffer | null>(null);

  const offer = useCallback(
    (cardId: number, cardName: string, kickerOptions: KickerOptions | null = null) => {
      if (!commands) {
        return;
      }
      commands.payCost({ cardId, preview: true }, (result) => {
        if (result.status === 'plan') {
          setActive({ cardId, cardName, plan: result.plan, error: null, kickerOptions, kickerChoice: NO_KICKER_CHOICE });
        } else {
          setActive({
            cardId,
            cardName,
            plan: null,
            error: result.status === 'unsupported' ? 'unsupportedCommand' : 'refused',
            kickerOptions,
            kickerChoice: NO_KICKER_CHOICE,
          });
        }
      });
    },
    [commands],
  );

  const chooseKicker = useCallback(
    (choice: KickerChoice) => {
      if (!commands || !active) {
        return;
      }
      const { cardId } = active;
      setActive((prev) => (prev ? { ...prev, kickerChoice: choice } : prev));
      commands.payCost({ cardId, preview: true, ...kickerParams(choice) }, (result) => {
        if (result.status === 'plan') {
          setActive((prev) => (prev && prev.cardId === cardId ? { ...prev, plan: result.plan, error: null } : prev));
        }
      });
    },
    [commands, active],
  );

  const confirm = useCallback(
    (payment: GameCommands.PayCostPlan['pool'], life: number) => {
      if (!commands || !active) {
        return;
      }
      const { cardId, cardName, kickerOptions, kickerChoice } = active;
      commands.payCost({ cardId, payment, ...(life > 0 ? { life } : {}), ...kickerParams(kickerChoice) }, (result) => {
        if (result.status === 'plan' && result.plan.paid) {
          setActive(null);
        } else if (result.status === 'plan') {
          setActive({ cardId, cardName, plan: result.plan, error: null, kickerOptions, kickerChoice });
        } else {
          setActive({
            cardId,
            cardName,
            plan: null,
            error: result.status === 'unsupported' ? 'unsupportedCommand' : 'refused',
            kickerOptions,
            kickerChoice,
          });
        }
      });
    },
    [commands, active],
  );

  const dismiss = useCallback(() => setActive(null), []);

  return { active, offer, chooseKicker, confirm, dismiss };
}
