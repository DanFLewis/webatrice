import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';

import type { CardAbility } from '@cockatrice/sockatrice';
import { usePushToast } from '@app/components';

import { useActivateAbilityCommands } from '../../ui/GameBoardCell/useActivateAbilityCommands';
import { useCardSupportQuery } from '../../ui/GameBoardCell/useCardSupportCommands';
import type { ContextMenuItem } from '../ContextMenu/ContextMenu';

/** The hand keyword abilities (Cycling, TypeCycling) the server lists for a card. */
export function cyclingAbilities(abilities: readonly CardAbility[]): CardAbility[] {
  return abilities.filter((a) => a.isCycling && a.automated);
}

/**
 * "Cycle" entries for a card in the player's own hand (Command_ActivateAbility with zone hand and `cycle`), one
 * per hand cycling ability the server lists (Response_CardSupport.abilities with is_cycling). Offered only in
 * games with automated card effects, and only when the server reports the ability: an old server or a game
 * without automation lists nothing, so there is no entry. Optional: moving the card by hand is always
 * available; a refusal arrives as the server's notice (and a toast here when no notice does).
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
  target: { cardId: number; name: string } | undefined;
  onDone: () => void;
}): ContextMenuItem[] {
  const { t } = useTranslation();
  const pushToast = usePushToast();
  const queryCardSupport = useCardSupportQuery();
  const commands = useActivateAbilityCommands(gameId);
  const [listed, setListed] = useState<{ key: string; abilities: CardAbility[] } | null>(null);

  const cardId = target?.cardId;
  const name = target?.name ?? '';
  const active = enabled && !!queryCardSupport && gameId != null && name !== '' && cardId != null && Number.isFinite(cardId);

  useEffect(() => {
    if (!active || !queryCardSupport || gameId == null) {
      return;
    }
    let live = true;
    void (async () => {
      let support = await queryCardSupport(gameId, { cardName: name });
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

  const cycle = useCallback(
    (id: number, ability: CardAbility) => {
      commands?.activateAbility({ cardId: id, abilityIndex: ability.index, cycle: true, payCost: true }, (result) => {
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
    },
    [commands, name, onDone, pushToast, t],
  );

  return useMemo(() => {
    if (!active || !commands || cardId == null || !listed || listed.key !== name) {
      return [];
    }
    return cyclingAbilities(listed.abilities).map((ability) => ({
      // Plain Cycling is index 0; TypeCycling lines carry the server's label ("Plainscycling {1}").
      label: ability.index === 0 ? t('CardMenu.cycle') : ability.text || t('CardMenu.cycle'),
      onClick: () => cycle(cardId, ability),
    }));
  }, [active, commands, cardId, listed, name, cycle, t]);
}
