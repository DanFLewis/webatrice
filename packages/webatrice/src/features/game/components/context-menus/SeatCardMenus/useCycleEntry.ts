import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';

import { usePushToast } from '@app/components';

import { useActivateAbilityCommands } from '../../ui/GameBoardCell/useActivateAbilityCommands';
import type { ContextMenuItem } from '../ContextMenu/ContextMenu';

/**
 * True when the card's rules text has a plain `Cycling` line (`Cycling {2}`, `Cycling—Pay 2 life`). TypeCycling
 * lines (`Plainscycling {1}`) do not match: the server leaves those to the player.
 */
export function hasPlainCycling(text: string | undefined): boolean {
  return !!text && /(^|\n)\s*Cycling\b/i.test(text);
}

/**
 * A "Cycle" entry for a card in the player's own hand (Command_ActivateAbility with zone hand and `cycle`).
 * Offered only in games with automated card effects. Optional: moving the card by hand is always available;
 * a refusal arrives as the server's notice (and a toast here when no notice does).
 */
export function useCycleEntry({
  gameId,
  enabled,
  target,
  onDone,
}: {
  gameId: number | undefined;
  /** Own hand, automation on, not read-only. */
  enabled: boolean;
  target: { cardId: number; name: string; text: string | undefined } | undefined;
  onDone: () => void;
}): ContextMenuItem | undefined {
  const { t } = useTranslation();
  const pushToast = usePushToast();
  const commands = useActivateAbilityCommands(gameId);

  const cardId = target?.cardId;
  const name = target?.name ?? '';
  const cycle = useCallback(() => {
    if (cardId == null || !Number.isFinite(cardId)) {
      return;
    }
    commands?.activateAbility({ cardId, abilityIndex: 0, cycle: true, payCost: true }, (result) => {
      if (result.status === 'activated') {
        return;
      }
      if (result.status === 'unsupported' || result.failure !== undefined) {
        pushToast(t('CardMenu.cycleFailed', { card: name }), {
          severity: 'warning',
          icon: AlertTriangle,
          sessionScoped: true,
        });
      }
    });
    onDone();
  }, [cardId, commands, name, onDone, pushToast, t]);

  const text = target?.text;
  return useMemo(() => {
    if (!enabled || !commands || cardId == null || !Number.isFinite(cardId) || !hasPlainCycling(text)) {
      return undefined;
    }
    return { label: t('CardMenu.cycle'), onClick: cycle };
  }, [enabled, commands, cardId, text, cycle, t]);
}
