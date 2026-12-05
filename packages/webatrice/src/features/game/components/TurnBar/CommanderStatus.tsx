import { useTranslation } from 'react-i18next';

import { games } from '@cockatrice/datatrice';
import { Command_SetDesignation_Designation } from '@cockatrice/sockatrice/generated';
import { useAppDispatch, useAppSelector } from '@app/store';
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
  'flex h-7 shrink-0 items-center rounded-ui-sm border border-accent/50 bg-bg-elevated px-1.5',
  'text-[11.5px] font-medium text-text-primary hover:border-accent board-motion transition-colors',
  GAME_FOCUS_RING,
);

/**
 * Commander-rules status in the turn bar: who holds the monarch and the initiative, a way to
 * claim either, and the offer to return a commander that just left the battlefield to the
 * command zone. Renders nothing outside Commander-rules games.
 */
export default function CommanderStatus() {
  const { t } = useTranslation();
  const gameId = useGameId();
  const readOnly = useGameReadOnly();
  const { localPlayerId, isSpectator } = useLocalIdentity();
  const commands = useCommanderCommands(localPlayerId);
  const dispatch = useAppDispatch();
  const commanderRules = useAppSelector((state) =>
    gameId != null ? games.Selectors.getGame(state, gameId)?.info.commanderRules ?? false : false,
  );
  const seated = useAppSelector((state) =>
    gameId != null ? games.Selectors.getSeatedPlayers(state, gameId) : undefined,
  );
  const returns = useAppSelector((state) =>
    gameId != null ? games.Selectors.getCommanderReturns(state, gameId) : [],
  );

  if (gameId == null || !commanderRules) {
    return null;
  }
  const canAct = !readOnly && !isSpectator && commands != null;
  const nameOf = (playerId: number) => {
    const player = seated?.find((p) => p.properties.playerId === playerId);
    return player?.properties.userInfo?.name ?? t('GameLog.player.number', { id: playerId });
  };
  const monarch = seated?.find((p) => p.properties.monarch)?.properties.playerId;
  const initiative = seated?.find((p) => p.properties.initiative)?.properties.playerId;

  const designations = [
    {
      key: 'monarch',
      holder: monarch,
      designation: Command_SetDesignation_Designation.MONARCH,
      name: t('CommanderStatus.monarch'),
      claim: t('CommanderStatus.claim.monarch'),
      claimTitle: t('CommanderStatus.claimTitle.monarch'),
    },
    {
      key: 'initiative',
      holder: initiative,
      designation: Command_SetDesignation_Designation.INITIATIVE,
      name: t('CommanderStatus.initiative'),
      claim: t('CommanderStatus.claim.initiative'),
      claimTitle: t('CommanderStatus.claimTitle.initiative'),
    },
  ];

  return (
    <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label={t('CommanderStatus.label')}>
      {designations.map(({ key, holder, designation, name, claim, claimTitle }) => (
        <span key={key} className="flex shrink-0 items-center gap-1">
          {holder != null && (
            <span className={chipClass} data-testid={`commander-status-${key}`}>
              <span className="text-text-muted">{name}</span>
              {nameOf(holder)}
            </span>
          )}
          {canAct && holder !== localPlayerId && (
            <button
              type="button"
              className={actionClass}
              onClick={() => commands!.claim(designation)}
              title={claimTitle}
              data-testid={`commander-status-claim-${key}`}
            >
              {claim}
            </button>
          )}
        </span>
      ))}
      {canAct && returns.map((offer) => (
        <span key={`${offer.zoneName}:${offer.cardId}`} className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className={actionClass}
            data-testid="commander-return"
            onClick={() => commands!.returnCommander(offer)}
          >
            {t('CommanderStatus.return', { card: offer.cardName })}
          </button>
          <button
            type="button"
            className={cx(actionClass, 'px-1 text-text-muted')}
            aria-label={t('CommanderStatus.dismiss', { card: offer.cardName })}
            title={t('CommanderStatus.dismiss', { card: offer.cardName })}
            onClick={() => dispatch(games.Actions.commanderReturnDismissed({
              gameId, zoneName: offer.zoneName, cardId: offer.cardId,
            }))}
          >
            ×
          </button>
        </span>
      ))}
    </div>
  );
}

