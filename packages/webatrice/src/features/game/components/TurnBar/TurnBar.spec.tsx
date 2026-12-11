import { fireEvent, screen } from '@testing-library/react';
import { Phase } from '@cockatrice/datatrice';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState } from '../../__test-utils__/seatFixtures';
import TurnBar from './TurnBar';

function renderTurnBar({
  activePlayerId = 1,
  activePhase = Phase.FirstMain,
  extraPhases = [] as number[],
  turnNumber,
}: { activePlayerId?: number; activePhase?: Phase; extraPhases?: number[]; turnNumber?: number } = {}) {
  const preloadedState = buildSeatGameState({
    localPlayerId: 1,
    activePlayerId,
    seats: [{ playerId: 1, name: 'Alice' }, { playerId: 2, name: 'Bob' }],
  });
  const game = preloadedState.games!.games![1]!;
  game.activePhase = activePhase;
  game.turnNumber = turnNumber;
  if (extraPhases.length > 0) {
    game.extraPhases = extraPhases;
  }
  const webClient = createMockWebClient();
  renderWithProviders(<TurnBar />, { preloadedState, webClient });
  return webClient.request.game;
}

describe('TurnBar Next phase button', () => {
  it('advances to the next phase when clicked on the local player turn', () => {
    const game = renderTurnBar({ activePlayerId: 1, activePhase: Phase.FirstMain });
    const nextBtn = screen.getByTestId('next-phase-button');
    expect(nextBtn).toBeEnabled();
    fireEvent.click(nextBtn);
    expect(game.setActivePhase).toHaveBeenCalledWith(1, { phase: Phase.BeginCombat }, expect.anything());
  });

  it('notes queued extra phases in its tooltip and disables when another player holds priority', () => {
    renderTurnBar({ activePlayerId: 1, activePhase: Phase.FirstMain, extraPhases: [Phase.BeginCombat] });
    expect(screen.getByTestId('next-phase-button')).toHaveAttribute(
      'title',
      'Advance to the next phase (1 extra phase queued)',
    );

    renderTurnBar({ activePlayerId: 2, activePhase: Phase.FirstMain });
    const buttons = screen.getAllByTestId('next-phase-button');
    expect(buttons[buttons.length - 1]).toBeDisabled();
  });
});

describe('TurnBar turn counter', () => {
  it('shows the turn number once the server sends one', () => {
    renderTurnBar({ turnNumber: 5 });
    expect(screen.getByTestId('turn-number')).toHaveTextContent('Turn 5');
  });

  it('shows nothing from a server that does not count turns', () => {
    renderTurnBar();
    expect(screen.queryByTestId('turn-number')).toBeNull();
  });
});
