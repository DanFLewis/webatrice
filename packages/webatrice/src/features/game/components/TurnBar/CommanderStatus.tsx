import { Compass, Crown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { games } from '@cockatrice/datatrice';
import { Command_SetDesignation_Designation } from '@cockatrice/sockatrice/generated';
import { useAppSelector } from '@app/store';
import { cx } from '@app/utils';

import { useLocalIdentity } from '../../hooks/useLocalIdentity';
import { useGameId } from '../ui/GameIdContext';
import { useGameReadOnly } from '../ui/GameReadOnlyContext';
import { useCommanderCommands } from '../ui/GameBoardCell/useCommanderCommands';
import { GAME_FOCUS_RING } from '../ui/focusRing';

const chipClass = cx(
  'flex h-7 shrink-0 items-center gap-1 rounded-ui-sm border border-border-subtle bg-bg-elevated px-1.5',
  'text-[11.5px] text-text-primary',
);
const actionClass = cx(
  'flex h-7 shrink-0 items-center gap-1 rounded-ui-sm border border-accent/50 bg-bg-elevated px-1.5',
  'text-[11.5px] font-medium text-text-primary hover:border-accent board-motion transition-colors',
  GAME_FOCUS_RING,
);
const clearChipButtonClass = cx(
  'ml-0.5 flex h-4 w-4 items-center justify-center rounded-ui-sm text-text-muted',
  'hover:bg-bg-sunken hover:text-text-primary',
  GAME_FOCUS_RING,
);

/**
 * Commander-rules status in the turn bar: compact icon chips showing who holds the monarch and
 * the initiative, with one-click claim or clear actions. Return-to-command-zone offers render in
 * CommanderReturnBanner over the board so they don't crowd the phase track.
 */
export default function CommanderStatus() {
  const { t } = useTranslation();
  const gameId = useGameId();
  const readOnly = useGameReadOnly();
  const { localPlayerId, isSpectator } = useLocalIdentity();
  const commands = useCommanderCommands(localPlayerId);
  const commanderRules = useAppSelector((state) =>
    gameId != null ? games.Selectors.getGame(state, gameId)?.info.commanderRules ?? false : false,
  );
  const started = useAppSelector((state) =>
    gameId != null ? games.Selectors.getGame(state, gameId)?.started ?? false : false,
  );
  const seated = useAppSelector((state) =>
    gameId != null ? games.Selectors.getSeatedPlayers(state, gameId) : undefined,
  );
  const localConceded = useAppSelector((state) =>
    gameId != null && localPlayerId != null
      ? games.Selectors.getPlayer(state, gameId, localPlayerId)?.properties.conceded ?? false
      : false,
  );

  if (gameId == null || !commanderRules) {
    return null;
  }
  const canAct = !readOnly && !isSpectator && started && !localConceded && commands != null;
  const nameOf = (playerId: number) => {
    const player = seated?.find((p) => p.properties.playerId === playerId);
    return player?.properties.userInfo?.name ?? t('GameLog.player.number', { id: playerId });
  };
  const monarch = seated?.find((p) => p.properties.monarch)?.properties.playerId;
  const initiative = seated?.find((p) => p.properties.initiative)?.properties.playerId;

  const designations = [
    {
      key: 'monarch',
      Icon: Crown,
      holder: monarch,
      designation: Command_SetDesignation_Designation.MONARCH,
      name: t('CommanderStatus.monarch'),
      claimLabel: t('CommanderStatus.claim.monarch'),
      claimTitle: t('CommanderStatus.claimTitle.monarch'),
      clearLabel: t('CommanderStatus.clear.monarch'),
    },
    {
      key: 'initiative',
      Icon: Compass,
      holder: initiative,
      designation: Command_SetDesignation_Designation.INITIATIVE,
      name: t('CommanderStatus.initiative'),
      claimLabel: t('CommanderStatus.claim.initiative'),
      claimTitle: t('CommanderStatus.claimTitle.initiative'),
      clearLabel: t('CommanderStatus.clear.initiative'),
    },
  ];

  return (
    <div
      className="flex min-w-0 shrink-0 items-center gap-1.5"
      role="group"
      aria-label={t('CommanderStatus.label')}
    >
      {designations.map(({ key, Icon, holder, designation, name, claimLabel, claimTitle, clearLabel }) => (
        <span key={key} className="flex shrink-0 items-center gap-1">
          {holder != null && (
            <span
              className={chipClass}
              title={`${name}: ${nameOf(holder)}`}
              data-testid={`commander-status-${key}`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span className="sr-only">{`${name} `}</span>
              <span className="max-w-[76px] truncate font-medium">{nameOf(holder)}</span>
              {canAct && (
                <button
                  type="button"
                  className={clearChipButtonClass}
                  aria-label={clearLabel}
                  title={clearLabel}
                  data-testid={`commander-status-clear-${key}`}
                  onClick={() => commands.clear(designation)}
                >
                  ×
                </button>
              )}
            </span>
          )}
          {canAct && holder !== localPlayerId && (
            <button
              type="button"
              className={actionClass}
              onClick={() => commands.claim(designation)}
              aria-label={claimLabel}
              title={claimTitle}
              data-testid={`commander-status-claim-${key}`}
            >
              {holder == null && <Icon className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />}
              <span>{holder != null ? t('CommanderStatus.claimShort') : name}</span>
            </button>
          )}
        </span>
      ))}
    </div>
  );
}

