import { CardAttribute } from '@cockatrice/sockatrice/generated';
import { ZoneName } from '@cockatrice/sockatrice';
import { makeCard } from '@cockatrice/datatrice/testing';

import { screen, waitFor } from '@testing-library/react';
import { chooseMenuPath, menuLabels, openMenus, renderSeatCell, type SeatGameSpec } from '../../../__test-utils__/seatFixtures';

vi.mock('../../../../../services/cards/catalog/lookup', async () =>
  (await import('../../../__test-utils__/unknownCardCatalog')).unknownCardCatalog());

const BOLT = makeCard({ id: 10, name: 'Bolt', x: 3, y: 1 });
const BEAR = makeCard({ id: 20, name: 'Bear', x: 0, y: 0 });

const SPEC: SeatGameSpec = {
  localPlayerId: 1,
  seats: [
    { playerId: 1, table: [BOLT] },
    { playerId: 2, table: [BEAR] },
  ],
};

function renderMenu(playerId: number, cardId: number) {
  const closeSeatCardMenu = vi.fn();
  const utils = renderSeatCell(SPEC, playerId, {
    gameDialogs: { seatCardMenu: { kind: 'battlefield', playerId, cardId: String(cardId), x: 10, y: 10 }, closeSeatCardMenu },
  });
  return { ...utils, closeSeatCardMenu };
}

describe('BattlefieldCardMenu', () => {
  it('renders nothing until this seat\'s battlefield menu is open', () => {
    renderSeatCell(SPEC, 1, { gameDialogs: { seatCardMenu: { kind: 'battlefield', playerId: 2, cardId: '20', x: 0, y: 0 } } });
    expect(openMenus()).toEqual([]);
  });

  it('gives the owner the full card menu, whose actions send the card\'s command and close it', () => {
    const { game, closeSeatCardMenu } = renderMenu(1, BOLT.id);
    expect(menuLabels(openMenus()[0]).slice(0, 2)).toEqual(['Tap / Untap', 'Skip untapping']);
    chooseMenuPath('Tap / Untap');
    expect(vi.mocked(game.setCardAttr).mock.calls[0][1]).toEqual({
      zone: ZoneName.TABLE,
      cardId: BOLT.id,
      attribute: CardAttribute.AttrTapped,
      attrValue: '1',
    });
    expect(closeSeatCardMenu).toHaveBeenCalled();
  });

  it('gives another player\'s card the viewer\'s menu, without the owner\'s actions', () => {
    renderMenu(2, BEAR.id);
    const labels = menuLabels(openMenus()[0]);
    expect(labels).toContain('Draw arrow...');
    expect(labels).not.toContain('Tap / Untap');
  });
});

describe('BattlefieldCardMenu generic Activate entries', () => {
  const support = (abilities: object[]) => ({
    status: 'automated', reasons: [], summary: '', faceNames: ['Bolt'], abilities,
  });
  const ABILITIES = [
    { index: 0, text: 'Add G.', cost: 'T', isManaAbility: true, isCycling: false, automated: true, reason: '' },
    { index: 1, text: 'Draw a card.', cost: '2 T', isManaAbility: false, isCycling: false, automated: true, reason: '' },
    {
      index: 2, text: 'Destroy target land.', cost: 'T', isManaAbility: false, isCycling: false,
      automated: false, reason: 'not automated yet',
    },
  ];

  function renderActivate(
    abilities: object[],
    { automate = true, playerId = 1, cardId = BOLT.id }: { automate?: boolean; playerId?: number; cardId?: number } = {},
  ) {
    const closeSeatCardMenu = vi.fn();
    const utils = renderSeatCell({ ...SPEC, automateCardEffects: automate }, playerId, {
      gameDialogs: { seatCardMenu: { kind: 'battlefield', playerId, cardId: String(cardId), x: 10, y: 10 }, closeSeatCardMenu },
      setupGame: (game) => {
        vi.mocked(game.queryCardSupport).mockResolvedValue(support(abilities) as never);
      },
    });
    return { ...utils, closeSeatCardMenu };
  }

  it('lists the server ability list, automated, non-mana abilities as "Activate: <text>" without card names', async () => {
    const { game } = renderActivate(ABILITIES);
    await waitFor(() => expect(menuLabels(openMenus()[0])).toContain('Activate: Draw a card.'));
    const labels = menuLabels(openMenus()[0]);
    expect(labels).not.toContain('Activate: Add G.');
    expect(labels).not.toContain('Activate: Destroy target land.');
    expect(labels).toContain('Tap / Untap');
    expect(game.queryCardSupport).toHaveBeenCalledWith(1, { cardName: 'Bolt' });
  });

  it('sends the ability index of the chosen entry and closes the menu', async () => {
    const { game, closeSeatCardMenu } = renderActivate(ABILITIES);
    await waitFor(() => expect(menuLabels(openMenus()[0])).toContain('Activate: Draw a card.'));
    chooseMenuPath('Activate: Draw a card.');
    expect(game.activateAbility).toHaveBeenCalledWith(1, { cardId: BOLT.id, abilityIndex: 1 }, expect.any(Function));
    expect(closeSeatCardMenu).toHaveBeenCalled();
  });

  it('shows a refusal the server sent no notice for', async () => {
    const { game } = renderActivate(ABILITIES);
    vi.mocked(game.activateAbility).mockImplementation((_id, _params, onResult) => onResult({ status: 'unsupported' }));
    await waitFor(() => expect(menuLabels(openMenus()[0])).toContain('Activate: Draw a card.'));
    chooseMenuPath('Activate: Draw a card.');
    expect(await screen.findByText(/could not activate that ability/)).toBeTruthy();
  });

  it('leaves a server refusal to its own notice (no extra toast)', async () => {
    const { game } = renderActivate(ABILITIES);
    vi.mocked(game.activateAbility).mockImplementation((_id, _params, onResult) => onResult({ status: 'refused' }));
    await waitFor(() => expect(menuLabels(openMenus()[0])).toContain('Activate: Draw a card.'));
    chooseMenuPath('Activate: Draw a card.');
    expect(screen.queryByText(/could not activate that ability/)).toBeNull();
  });

  it('offers nothing when automation is off, and never asks the server', async () => {
    const { game } = renderActivate(ABILITIES, { automate: false });
    await Promise.resolve();
    expect(menuLabels(openMenus()[0]).some((l) => l.startsWith('Activate:'))).toBe(false);
    expect(game.queryCardSupport).not.toHaveBeenCalled();
  });

  it('offers nothing on an opponent permanent', async () => {
    const { game } = renderActivate(ABILITIES, { playerId: 2, cardId: BEAR.id });
    await Promise.resolve();
    expect(menuLabels(openMenus()[0]).some((l) => l.startsWith('Activate:'))).toBe(false);
    expect(game.queryCardSupport).not.toHaveBeenCalled();
  });
});
