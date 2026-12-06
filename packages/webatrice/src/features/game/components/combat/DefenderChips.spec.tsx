import { screen } from '@testing-library/react';
import { Phase } from '@cockatrice/datatrice';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState, type SeatGameSpec } from '../../__test-utils__/seatFixtures';
import { GameIdProvider } from '../ui/GameIdContext';
import DefenderChips from './DefenderChips';

const SPEC: SeatGameSpec = {
  localPlayerId: 1,
  seats: [
    { playerId: 1, name: 'Alice' },
    { playerId: 2, name: 'Bob' },
    { playerId: 3, name: 'Cy' },
  ],
};

function renderChips(options: { automate?: boolean; activePlayerId?: number; phase?: number } = {}) {
  const { automate = true, activePlayerId = 1, phase = Phase.DeclareAttackers } = options;
  const preloadedState = buildSeatGameState(SPEC);
  const game = preloadedState.games.games[1];
  game.started = true;
  game.info.automateCardEffects = automate;
  game.activePlayerId = activePlayerId;
  game.activePhase = phase;
  return renderWithProviders(
    <GameIdProvider value={1}><DefenderChips /></GameIdProvider>,
    { preloadedState, webClient: createMockWebClient() },
  );
}

describe('DefenderChips', () => {
  it('shows one chip per opponent during the local declare attackers step', () => {
    renderChips();
    expect(screen.getByRole('button', { name: 'Attack Bob' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Attack Cy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Attack Alice' })).not.toBeInTheDocument();
  });

  it('renders nothing outside the local declare attackers step or without automation', () => {
    const a = renderChips({ activePlayerId: 2 });
    expect(screen.queryByTestId('defender-chips')).not.toBeInTheDocument();
    a.unmount();
    const b = renderChips({ phase: Phase.FirstMain });
    expect(screen.queryByTestId('defender-chips')).not.toBeInTheDocument();
    b.unmount();
    renderChips({ automate: false });
    expect(screen.queryByTestId('defender-chips')).not.toBeInTheDocument();
  });
});
