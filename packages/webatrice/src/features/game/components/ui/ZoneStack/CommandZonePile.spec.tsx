import { screen, within } from '@testing-library/react';
import { makeCard, makeCounter, makeZoneEntry } from '@cockatrice/datatrice/testing';

import {
  buildSeatGameState,
  chooseMenuPath,
  openContextMenu,
  pointerDrag,
  renderSeatCell,
  type SeatGameSpec,
} from '../../../__test-utils__/seatFixtures';

vi.mock('../../../../../services/cards/catalog/lookup', async () =>
  (await import('../../../__test-utils__/unknownCardCatalog')).unknownCardCatalog());

const SPEC: SeatGameSpec = {
  localPlayerId: 1,
  seats: [
    { playerId: 1, deckCount: 40 },
    { playerId: 2, deckCount: 40 },
  ],
};
const TAX_COUNTER_ID = 20;

function commanderGame(commanderRules = true) {
  return (state: ReturnType<typeof buildSeatGameState>) => {
    const game = state.games!.games![1]!;
    game.info.commanderRules = commanderRules;
    for (const [playerId, name, cardId, tax] of [[1, 'Kenrith', 70, 4], [2, 'Atraxa', 80, 0]] as const) {
      const player = game.players![playerId]!;
      player.zones!.command = makeZoneEntry({
        name: 'command',
        type: 1,
        withCoords: false,
        cards: [makeCard({ id: cardId, name })],
        cardCount: 1,
      });
      player.counters![TAX_COUNTER_ID] = makeCounter({ id: TAX_COUNTER_ID, name: `Tax: ${name}`, count: tax });
    }
  };
}

// The local player (seat 1) may act only for themself.
const OWNER = { mutate: commanderGame(), cardVisualState: { canActFor: (id: number) => id === 1 } };

describe('CommandZonePile', () => {
  it('shows nothing outside Commander-rules games', () => {
    renderSeatCell(SPEC, 1, { mutate: commanderGame(false) });
    expect(screen.queryByRole('group', { name: 'Command zone' })).toBeNull();
  });

  it('shows the commander\'s face and current tax', () => {
    renderSeatCell(SPEC, 1, { mutate: commanderGame() });
    const zone = screen.getByRole('group', { name: 'Command zone' });
    expect(within(zone).getByRole('button', { name: 'Kenrith, commander tax 4' })).toBeInTheDocument();
    expect(within(zone).getByText('+4')).toBeInTheDocument();
  });

  it('casts the commander to the stack from its menu', () => {
    const { game } = renderSeatCell(SPEC, 1, OWNER);
    openContextMenu(screen.getByRole('button', { name: 'Kenrith, commander tax 4' }));
    chooseMenuPath('Cast (to stack)');
    expect(vi.mocked(game.moveCard).mock.calls[0]?.[1]).toEqual(expect.objectContaining({
      startPlayerId: 1,
      startZone: 'command',
      targetZone: 'stack',
      cardsToMove: { card: [{ cardId: 70 }] },
    }));
  });

  it('puts the commander onto the battlefield from its menu', () => {
    const { game } = renderSeatCell(SPEC, 1, OWNER);
    openContextMenu(screen.getByRole('button', { name: 'Kenrith, commander tax 4' }));
    chooseMenuPath('Put onto battlefield');
    expect(vi.mocked(game.moveCard).mock.calls[0]?.[1]).toEqual(expect.objectContaining({
      startZone: 'command',
      targetZone: 'table',
      cardsToMove: { card: [{ cardId: 70 }] },
    }));
  });

  it('shows an opponent\'s commander but does not let the viewer move it', () => {
    const { game } = renderSeatCell(SPEC, 2, OWNER);
    const tile = screen.getByRole('button', { name: 'Atraxa, commander tax 0' });
    expect(tile).not.toHaveAttribute('aria-haspopup');
    pointerDrag(tile, { x: 10, y: 10 }, { x: 11, y: 11 });
    expect(game.moveCard).not.toHaveBeenCalled();
  });
});
