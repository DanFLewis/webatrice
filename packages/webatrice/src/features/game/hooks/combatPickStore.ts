/** The defender the local player armed for click-to-declare attackers. */
export interface ArmedDefender {
  playerId: number;
  /** A permanent the attack is aimed at; absent for the player. */
  cardId?: number;
  /** The player who armed it; their own battlefield cards are the ones that toggle. */
  owner: number;
}

/** An attack the local defender picked in the block panel; their next click on a creature blocks it. */
export interface BlockPick {
  attackerPlayerId: number;
  attackerCardId: number;
  owner: number;
}

const blockPickByGame = new Map<number, BlockPick>();
const armedByGame = new Map<number, ArmedDefender>();
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

export function getArmedDefender(gameId: number | undefined): ArmedDefender | null {
  return gameId != null ? armedByGame.get(gameId) ?? null : null;
}

export function setArmedDefender(gameId: number | undefined, next: ArmedDefender | null): void {
  if (gameId == null) {
    return;
  }
  const current = armedByGame.get(gameId);
  if (current === next || (current && next && current.playerId === next.playerId
    && current.cardId === next.cardId && current.owner === next.owner)) {
    return;
  }
  if (next) {
    armedByGame.set(gameId, next);
  } else {
    armedByGame.delete(gameId);
  }
  notify();
}

export function subscribeArmedDefender(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getBlockPick(gameId: number | undefined): BlockPick | null {
  return gameId != null ? blockPickByGame.get(gameId) ?? null : null;
}

export function setBlockPick(gameId: number | undefined, next: BlockPick | null): void {
  if (gameId == null) {
    return;
  }
  const current = blockPickByGame.get(gameId);
  if (current && next && current.attackerPlayerId === next.attackerPlayerId
    && current.attackerCardId === next.attackerCardId && current.owner === next.owner) {
    return;
  }
  if (!current && !next) {
    return;
  }
  if (next) {
    blockPickByGame.set(gameId, next);
  } else {
    blockPickByGame.delete(gameId);
  }
  notify();
}
