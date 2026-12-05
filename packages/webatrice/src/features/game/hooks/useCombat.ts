import { useMemo } from 'react';

import { games, Phase } from '@cockatrice/datatrice';
import type { ServerInfo_Combat, ServerInfo_Combat_Attack } from '@cockatrice/sockatrice/generated';
import { useAppSelector } from '@app/store';

import { useCombatCommands } from '../components/ui/GameBoardCell/useCombatCommands';
import { useGameId } from '../components/ui/GameIdContext';
import { useGameReadOnly } from '../components/ui/GameReadOnlyContext';

export interface CombatOpponent {
  id: number;
  name: string;
}

export interface CombatApi {
  /** Combat tracking applies: automated card effects, started game, not a replay or spectator. */
  enabled: boolean;
  /** The local player may declare attackers right now (their declare attackers step, not yet confirmed). */
  canDeclare: boolean;
  combat: ServerInfo_Combat | undefined;
  opponents: CombatOpponent[];
  attackOf(cardId: number): ServerInfo_Combat_Attack | undefined;
  declare(cardId: number, defenderPlayerId: number, defenderCardId?: number, force?: boolean): void;
  remove(cardId: number): void;
  confirmAttackers(unconfirm?: boolean): void;
}

export interface UseCombatOptions {
  /** Defaults to the GameIdContext value; pass it where the hook runs above the provider. */
  gameId?: number;
  /** Defaults to the GameReadOnlyContext value. */
  readOnly?: boolean;
}

export function useCombat(options: UseCombatOptions = {}): CombatApi {
  const contextGameId = useGameId();
  const contextReadOnly = useGameReadOnly();
  const gameId = options.gameId ?? contextGameId;
  const readOnly = options.readOnly ?? contextReadOnly;
  const commands = useCombatCommands(gameId);

  const game = useAppSelector((state) => (gameId != null ? games.Selectors.getGame(state, gameId) : undefined));
  const automate = game?.info.automateCardEffects ?? false;
  const started = game?.started ?? false;
  const phase = game?.activePhase;
  const activePlayerId = game?.activePlayerId;
  const combat = game?.combat;
  const players = game?.players;
  const localPlayerId = game?.localPlayerId;
  const isSpectator = game?.spectator ?? false;

  const enabled = gameId != null && automate && started && !readOnly && !isSpectator && localPlayerId != null;
  const canDeclare = enabled
    && phase === Phase.DeclareAttackers
    && activePlayerId === localPlayerId
    && !combat?.attackersConfirmed;

  const opponents = useMemo<CombatOpponent[]>(() => {
    if (!players) {
      return [];
    }
    return Object.values(players)
      .filter((p) => p.properties.playerId !== localPlayerId && !p.properties.conceded && !p.properties.spectator)
      .map((p) => ({ id: p.properties.playerId, name: p.properties.userInfo?.name ?? `#${p.properties.playerId}` }));
  }, [players, localPlayerId]);

  return useMemo<CombatApi>(() => ({
    enabled,
    canDeclare,
    combat,
    opponents,
    attackOf: (cardId) =>
      combat?.attack.find((a) => a.attackerPlayerId === localPlayerId && a.attackerCardId === cardId),
    declare: (cardId, defenderPlayerId, defenderCardId = -1, force = false) =>
      commands?.declareAttacker(cardId, defenderPlayerId, defenderCardId, force),
    remove: (cardId) => commands?.removeAttacker(cardId),
    confirmAttackers: (unconfirm = false) => commands?.confirmAttackers(unconfirm),
  }), [enabled, canDeclare, combat, opponents, localPlayerId, commands]);
}
