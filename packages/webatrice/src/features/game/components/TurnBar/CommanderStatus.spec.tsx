import { fireEvent, screen } from '@testing-library/react';
import { games } from '@cockatrice/datatrice';
import { Command_SetDesignation_Designation } from '@cockatrice/sockatrice/generated';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState, type SeatGameSpec } from '../../__test-utils__/seatFixtures';
import { GameIdProvider } from '../ui/GameIdContext';
import CommanderStatus from './CommanderStatus';
import CommanderReturnBanner from './CommanderReturnBanner';

const SPEC: SeatGameSpec = {
  localPlayerId: 1,
  seats: [
    { playerId: 1, name: 'Alice' },
    { playerId: 2, name: 'Bob' },
  ],
};

function renderStatus(
  { commanderRules = true, started = true, localConceded = false }: {
    commanderRules?: boolean;
    started?: boolean;
    localConceded?: boolean;
  } = {},
) {
  const preloadedState = buildSeatGameState(SPEC);
  const game = preloadedState.games.games[1];
  game.started = started;
  game.info.commanderRules = commanderRules;
  game.players[1].properties.conceded = localConceded;
  game.players[2].properties.monarch = true;
  game.commanderReturns = [
    { zoneName: 'grave', cardId: 7, position: 0, cardName: 'Atraxa' },
    { zoneName: 'deck', cardId: 12, position: 3, cardName: 'Tymna' },
  ];
  const webClient = createMockWebClient();
  const utils = renderWithProviders(
    <GameIdProvider value={1}>
      <CommanderStatus />
      <CommanderReturnBanner />
    </GameIdProvider>,
    { preloadedState, webClient },
  );
  return { ...utils, game: webClient.request.game };
}

describe('CommanderStatus', () => {
  it('renders nothing outside Commander-rules games', () => {
    renderStatus({ commanderRules: false });
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.queryByTestId('commander-return')).not.toBeInTheDocument();
  });

  it('shows the monarch and lets the local player claim or clear it', () => {
    const { game } = renderStatus();
    expect(screen.getByTestId('commander-status-monarch')).toHaveTextContent('Bob');
    expect(screen.queryByTestId('commander-status-initiative')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('commander-status-menu'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Become monarch' }));
    expect(game.setDesignation).toHaveBeenCalledWith(1, {
      designation: Command_SetDesignation_Designation.MONARCH, playerId: 1,
    });
    fireEvent.click(screen.getByTestId('commander-status-menu'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Clear monarch' }));
    expect(game.setDesignation).toHaveBeenCalledWith(1, {
      designation: Command_SetDesignation_Designation.MONARCH, playerId: -1,
    });
  });

  it('collapses claim and clear for every designation into one menu', () => {
    renderStatus();
    fireEvent.click(screen.getByTestId('commander-status-menu'));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Become monarch',
      'Clear monarch',
      'Take initiative',
    ]);
  });

  it('hides claim, clear and return controls before game start or after local concede', () => {
    const { unmount } = renderStatus({ started: false });
    expect(screen.getByTestId('commander-status-monarch')).toBeInTheDocument();
    expect(screen.queryByTestId('commander-status-menu')).not.toBeInTheDocument();
    expect(screen.queryByTestId('commander-return')).not.toBeInTheDocument();
    unmount();

    renderStatus({ localConceded: true });
    expect(screen.queryByTestId('commander-status-menu')).not.toBeInTheDocument();
    expect(screen.queryByTestId('commander-return')).not.toBeInTheDocument();
  });

  it('returns a commander by card id, or by position from the library', () => {
    const { game } = renderStatus();
    const [fromGrave, fromDeck] = screen.getAllByTestId('commander-return');
    fireEvent.click(fromGrave);
    fireEvent.click(fromDeck);
    expect(vi.mocked(game.moveCard).mock.calls.map(([, params]) => params)).toEqual([
      expect.objectContaining({ startZone: 'grave', cardsToMove: { card: [{ cardId: 7 }] }, targetZone: 'command' }),
      expect.objectContaining({ startZone: 'deck', cardsToMove: { card: [{ cardId: 3 }] }, targetZone: 'command' }),
    ]);
  });

  it('dismisses an offer', () => {
    const { store } = renderStatus();
    const dismiss = screen.getAllByTestId('commander-return')[0].nextElementSibling as HTMLElement;
    fireEvent.click(dismiss);
    expect(games.Selectors.getCommanderReturns(store.getState(), 1).map((offer) => offer.cardName)).toEqual(['Tymna']);
  });
});
