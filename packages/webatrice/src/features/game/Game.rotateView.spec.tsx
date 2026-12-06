
import { fireEvent, screen, within } from '@testing-library/react';
import { createMockWebClient, renderWithProviders } from '../../__test-utils__';
import { buildSeatGameState } from './__test-utils__/seatFixtures';
import Game from './Game';

vi.mock('../../hooks/useSettings');

vi.mock('../../services/cards/catalog/lookup', () => {
  const unknown = (name: string) => ({ found: false, source: 'unknown', name, printings: [] });
  return {
    lookupCard: vi.fn(async (name: string) => unknown(name)),
    lookupCards: vi.fn(async (inputs: Array<string | { name: string }>) =>
      new Map(inputs.map((i) => {
        const name = typeof i === 'string' ? i : i.name;
        return [name, unknown(name)];
      }))),
    lookupCardsCached: vi.fn(async (names: string[]) => new Map(names.map((n) => [n, unknown(n)]))),
    fetchAllPrintings: vi.fn(async () => []),
  };
});

function renderGame() {
  const webClient = createMockWebClient();
  const { container } = renderWithProviders(<Game />, {
    preloadedState: buildSeatGameState({
      localPlayerId: 1,
      seats: [
        { playerId: 1, deckCount: 40 },
        { playerId: 2, handCount: 7 },
        { playerId: 3, handCount: 7 },
      ],
    }),
    webClient,
  });
  // Three seats use the focus layout: the opponents share the top row, left to right, and the focused seat is below.
  const seatsInReadingOrder = () =>
    [...container.querySelectorAll<HTMLElement>('.game__board-cell')]
      .sort((a, b) => Number(a.style.gridRow) - Number(b.style.gridRow)
        || parseInt(a.style.gridColumn, 10) - parseInt(b.style.gridColumn, 10))
      .map((cell) => Number(cell.querySelector('[data-battlefield-owner]')?.getAttribute('data-battlefield-owner')));
  const rotate = (id: 'rotateViewCW' | 'rotateViewCCW') => {
    fireEvent.click(screen.getByRole('tab', { name: /^Players/ }));
    fireEvent.click(screen.getByRole('button', { name: /GameMenu.button/ }));
    fireEvent.click(within(screen.getByRole('menu', { name: 'GameMenu.button' }))
      .getByRole('menuitem', { name: `GameMenu.item.${id}` }));
  };
  return { webClient, seatsInReadingOrder, rotate };
}

describe('Game view rotation', () => {
  it('moves the seats around the table and back, sending nothing', () => {
    const { webClient, seatsInReadingOrder, rotate } = renderGame();
    expect(seatsInReadingOrder()).toEqual([2, 3, 1]);

    rotate('rotateViewCW');
    expect(seatsInReadingOrder()).toEqual([1, 2, 3]);

    rotate('rotateViewCCW');
    rotate('rotateViewCCW');
    expect(seatsInReadingOrder()).toEqual([3, 1, 2]);

    expect(Object.values(webClient.request.game).some((fn) => vi.mocked(fn).mock.calls.length > 0)).toBe(false);
  });
});
