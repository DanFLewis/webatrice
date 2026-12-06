/** The defender the local player armed for click-to-declare attackers. */
export interface ArmedDefender {
  playerId: number;
  /** A permanent the attack is aimed at; absent for the player. */
  cardId?: number;
  /** The player who armed it; their own battlefield cards are the ones that toggle. */
  owner: number;
}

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
