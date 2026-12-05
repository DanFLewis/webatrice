import { fireEvent, screen } from '@testing-library/react';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState } from '../../__test-utils__/seatFixtures';
import { GameIdProvider } from '../ui/GameIdContext';
import SagaSacrificeBanner from './SagaSacrificeBanner';

function renderBanner(automate: boolean) {
  const preloadedState = buildSeatGameState({
    localPlayerId: 1,
    seats: [{ playerId: 1, name: 'Alice' }, { playerId: 2, name: 'Bob' }],
  });
  const game = preloadedState.games.games[1];
  game.info.automateCardEffects = automate;
  game.sagaSacrifices = [{ cardId: 9, cardName: 'The Bath Song', chapters: 3 }];
  const webClient = createMockWebClient();
  const utils = renderWithProviders(
    <GameIdProvider value={1}><SagaSacrificeBanner /></GameIdProvider>,
    { preloadedState, webClient },
  );
  return { ...utils, game: webClient.request.game };
}

describe('SagaSacrificeBanner', () => {
  it('offers to sacrifice a finished Saga and moves it to the graveyard', () => {
    const { game } = renderBanner(true);
    fireEvent.click(screen.getByTestId('saga-sacrifice'));
    expect(game.moveCard).toHaveBeenCalledWith(1, expect.objectContaining({
      startPlayerId: 1, startZone: 'table', targetZone: 'grave', cardsToMove: { card: [{ cardId: 9 }] },
    }));
  });

  it('dismisses the offer without moving the card', () => {
    const { game, store } = renderBanner(true);
    fireEvent.click(screen.getByTestId('saga-sacrifice-dismiss'));
    expect(game.moveCard).not.toHaveBeenCalled();
    expect(store.getState().games.games[1].sagaSacrifices).toEqual([]);
  });

  it('shows nothing when automation is off', () => {
    renderBanner(false);
    expect(screen.queryByTestId('saga-sacrifice')).not.toBeInTheDocument();
  });
});
