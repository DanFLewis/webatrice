import { getSettings, settingsStore } from '../../../../../hooks/useSettings';
import { battlefieldEl, renderSeatCell, type SeatGameSpec } from '../../../__test-utils__/seatFixtures';

vi.mock('../../../../../services/cards/catalog/lookup', async () =>
  (await import('../../../__test-utils__/unknownCardCatalog')).unknownCardCatalog());

const spec = (own: boolean, extra: Partial<SeatGameSpec> = {}): SeatGameSpec => ({
  localPlayerId: 1,
  seats: [{ playerId: 1, freeform: own }, { playerId: 2 }],
  ...extra,
});

async function prefer(battlefieldFreeform: boolean) {
  const settings = await getSettings();
  settingsStore.setValue(Object.assign(settings, { battlefieldFreeform }));
}

describe('useFreeformFlagSync', () => {
  afterEach(() => {
    settingsStore.reset();
  });

  it('announces the preference when it differs from the flag, once', async () => {
    await prefer(true);
    const { game, rerender } = renderSeatCell(spec(false));
    expect(game.setFreeformBattlefield).toHaveBeenCalledTimes(1);
    expect(game.setFreeformBattlefield).toHaveBeenCalledWith(expect.any(Number), { enabled: true });
    rerender(<></>);
    expect(game.setFreeformBattlefield).toHaveBeenCalledTimes(1);
  });

  it('announces freeform off when the flag is on but the preference is not', async () => {
    await prefer(false);
    const { game } = renderSeatCell(spec(true));
    expect(game.setFreeformBattlefield).toHaveBeenCalledWith(expect.any(Number), { enabled: false });
  });

  it('sends nothing when the flag already matches', async () => {
    await prefer(true);
    const { game } = renderSeatCell(spec(true));
    expect(game.setFreeformBattlefield).not.toHaveBeenCalled();
  });

  it('sends nothing from an opponent seat or for a spectator', async () => {
    await prefer(true);
    const opponent = renderSeatCell(spec(false), 2);
    expect(opponent.game.setFreeformBattlefield).not.toHaveBeenCalled();
    opponent.unmount();
    const watcher = renderSeatCell(spec(false, { spectator: true }));
    expect(watcher.game.setFreeformBattlefield).not.toHaveBeenCalled();
    expect(battlefieldEl(1)).toBeInTheDocument();
  });
});
