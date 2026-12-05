import { ZoneName } from '@cockatrice/sockatrice';
import { makeCard } from '@cockatrice/datatrice/testing';

import { chooseMenuPath, menuLabels, openMenus, renderSeatCell, type SeatGameSpec } from '../../../__test-utils__/seatFixtures';

vi.mock('../../../../../services/cards/catalog/lookup', async () =>
  (await import('../../../__test-utils__/unknownCardCatalog')).unknownCardCatalog());

const SPEC: SeatGameSpec = {
  localPlayerId: 1,
  seats: [
    { playerId: 1, stack: [makeCard({ id: 50, name: 'Counterspell' })] },
    { playerId: 2, stack: [makeCard({ id: 51, name: 'Shock' })] },
  ],
};

const renderMenu = (playerId: number, cardId: number, spec: SeatGameSpec = SPEC) => renderSeatCell(spec, playerId, {
  gameDialogs: { seatCardMenu: { kind: 'stack', playerId, cardId: String(cardId), x: 0, y: 0 } },
});

describe('StackCardMenu', () => {
  it('gives the owner desktop\'s stack menu, and moving a card sends it', () => {
    const { game } = renderMenu(1, 50);
    expect(menuLabels(openMenus()[0]).slice(0, 3)).toEqual(['Play', 'Play Face Down', 'Clone']);
    chooseMenuPath('Move to', 'Graveyard');
    expect(vi.mocked(game.moveCard).mock.calls[0][1]).toMatchObject({
      startZone: ZoneName.STACK,
      cardsToMove: { card: [{ cardId: 50 }] },
      targetZone: ZoneName.GRAVE,
    });
  });

  it('offers Resolve on the owner\'s stack card in an automated game, and sends it', () => {
    const { game } = renderMenu(1, 50, { ...SPEC, automateCardEffects: true });
    expect(menuLabels(openMenus()[0])[0]).toBe('Resolve');
    chooseMenuPath('Resolve');
    expect(game.resolveCard).toHaveBeenCalledWith(1, { cardId: 50 });
  });

  it('offers Resolve on a trigger-offer token on the owner stack', () => {
    const spec: SeatGameSpec = {
      localPlayerId: 1,
      automateCardEffects: true,
      seats: [{ playerId: 1, stack: [makeCard({ id: 60, name: 'Soulherder', destroyOnZoneChange: true })] }],
    };
    const { game } = renderMenu(1, 60, spec);
    expect(menuLabels(openMenus()[0])[0]).toBe('Resolve');
    chooseMenuPath('Resolve');
    expect(game.resolveCard).toHaveBeenCalledWith(1, { cardId: 60 });
  });

  it('hides Resolve when the game does not automate card effects', () => {
    renderMenu(1, 50);
    expect(menuLabels(openMenus()[0])).not.toContain('Resolve');
  });

  it('never offers Resolve on another player\'s stack card', () => {
    renderMenu(2, 51, { ...SPEC, automateCardEffects: true });
    expect(menuLabels(openMenus()[0])).not.toContain('Resolve');
  });

  it('gives another player\'s stack card only the viewer\'s items', () => {
    renderMenu(2, 51);
    expect(menuLabels(openMenus()[0])).toEqual(['Draw arrow...', 'Clone', 'Select All']);
  });
});
