import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';

import type { CardAbility } from '@cockatrice/sockatrice';
import { usePushToast } from '@app/components';

import { useActivateAbilityCommands } from '../../ui/GameBoardCell/useActivateAbilityCommands';
import { useCardSupportQuery } from '../../ui/GameBoardCell/useCardSupportCommands';
import type { ContextMenuItem } from '../ContextMenu/ContextMenu';

export interface ActivateTarget {
  /** Numeric card id on the battlefield. */
  cardId: number;
  name: string;
  faceDown: boolean;
}

/** An ability the server can run as an ability token: not a mana ability (those stay on tap for mana). */
export function activatableAbilities(abilities: readonly CardAbility[]): CardAbility[] {
  return abilities.filter((a) => !a.isManaAbility && !a.isCycling && a.automated);
}

/**
 * Generic "Activate: <ability text>" entries for a permanent, built from the server's own ability
 * list (Response_CardSupport.abilities), never from card names. Offered only in games with automated
 * card effects, on the player's own face-up permanents. Nothing here gates tapping, moving or
 * resolving by hand; a refusal arrives as the server's notice (and a toast here when no notice does).
 */
export function useActivateEntries({
  gameId,
  enabled,
  target,
  onDone,
}: {
  gameId: number | undefined;
  /** Own seat, automation on, not read-only. */
  enabled: boolean;
  target: ActivateTarget | undefined;
  onDone: () => void;
}): ContextMenuItem[] {
  const { t } = useTranslation();
  const pushToast = usePushToast();
  const queryCardSupport = useCardSupportQuery();
  const commands = useActivateAbilityCommands(gameId);
  const [listed, setListed] = useState<{ key: string; abilities: CardAbility[] } | null>(null);

  const name = target && !target.faceDown && Number.isFinite(target.cardId) ? target.name : '';
  const active = enabled && !!queryCardSupport && gameId != null && name !== '';

  useEffect(() => {
    if (!active || !queryCardSupport || gameId == null) {
      return;
    }
    let live = true;
    void (async () => {
      let support = await queryCardSupport(gameId, { cardName: name });
      // A multi-face card needs the face; the battlefield name is the face showing.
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

  const activate = useCallback(
    (cardId: number, ability: CardAbility) => {
      commands?.activateAbility({ cardId, abilityIndex: ability.index }, (result) => {
        if (result.status === 'activated') {
          return;
        }
        // The server's RESOLVE_REFUSED notice says why for a refusal; a transport failure or a server
        // that cannot run it has sent none.
        if (result.status === 'unsupported' || result.failure !== undefined) {
          pushToast(t('CardMenu.activateFailed', { card: name }), {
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
    if (!active || !target || !listed || listed.key !== name) {
      return [];
    }
    return activatableAbilities(listed.abilities).map((ability) => ({
      label: t('CardMenu.activateAbility', { text: ability.text || ability.cost || String(ability.index) }),
      onClick: () => activate(target.cardId, ability),
    }));
  }, [active, target, listed, name, activate, t]);
}
