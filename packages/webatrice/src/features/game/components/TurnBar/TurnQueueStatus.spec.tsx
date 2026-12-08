import { screen } from '@testing-library/react';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState, type SeatGameSpec } from '../../__test-utils__/seatFixtures';
import { GameIdProvider } from '../ui/GameIdContext';
import TurnQueueStatus, { countPlayerIds } from './TurnQueueStatus';

const SPEC: SeatGameSpec = {
  localPlayerId: 1,
  seats: [
    { playerId: 1, name: 'Alice' },
    { playerId: 2, name: 'Bob' },
  ],
};

function renderQueue(extra?: number[], skip?: number[]) {
  const preloadedState = buildSeatGameState(SPEC);
  const game = preloadedState.games.games[1];
  game.extraTurnPlayers = extra;
  game.skipTurnPlayers = skip;
  return renderWithProviders(
    <GameIdProvider value={1}>
      <TurnQueueStatus />
    </GameIdProvider>,
    { preloadedState, webClient: createMockWebClient() },
  );
}

describe('TurnQueueStatus', () => {
  it('renders nothing while both queues are empty', () => {
    renderQueue(undefined, undefined);
    expect(screen.queryByRole('group', { name: 'Turn queue' })).not.toBeInTheDocument();
  });

  it('lists the extra turns in order, next first, and shows no skip chip', () => {
    renderQueue([2, 1]);
    expect(screen.getByTestId('turn-queue-extra')).toHaveTextContent('Bob, Alice');
    expect(screen.queryByTestId('turn-queue-skip')).not.toBeInTheDocument();
  });

  it('shows the skipped turns, folding repeats into a count', () => {
    renderQueue(undefined, [2, 2, 1]);
    expect(screen.getByTestId('turn-queue-skip')).toHaveTextContent('Bob x2, Alice');
    expect(screen.queryByTestId('turn-queue-extra')).not.toBeInTheDocument();
  });

  it('falls back to a player number for an unseated id', () => {
    renderQueue([9]);
    expect(screen.getByTestId('turn-queue-extra')).toHaveTextContent('9');
  });

  it('countPlayerIds keeps first-seen order', () => {
    expect(countPlayerIds([3, 1, 3])).toEqual([[3, 2], [1, 1]]);
  });
});
