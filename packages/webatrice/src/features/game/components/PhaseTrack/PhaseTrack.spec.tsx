import { vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Phase } from '@cockatrice/datatrice';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState } from '../../__test-utils__/seatFixtures';
import PhaseTrack from './PhaseTrack';

function renderTrack({ activePlayerId = 1, phaseStops }: { activePlayerId?: number; phaseStops?: number } = {}) {
  const preloadedState = buildSeatGameState({
    localPlayerId: 1,
    activePlayerId,
    seats: [{ playerId: 1, name: 'Alice' }, { playerId: 2, name: 'Bob' }],
  });
  preloadedState.games!.games![1]!.activePhase = Phase.Upkeep;
  if (phaseStops !== undefined) {
    preloadedState.games!.games![1]!.phaseStops = phaseStops;
  }
  const webClient = createMockWebClient();
  renderWithProviders(<PhaseTrack />, { preloadedState, webClient });
  return { game: webClient.request.game, track: screen.getByRole('navigation', { name: 'PhaseTrack.label' }) };
}

describe('PhaseTrack', () => {
  it('names every phase button, shows its label, and marks the current phase', () => {
    const { track } = renderTrack();
    const phases = within(track).getAllByRole('button').filter((button) => button.dataset.phase !== undefined);
    expect(phases.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Untap',
      'Upkeep',
      'Draw',
      'Main 1',
      'Start Combat',
      'Attack',
      'Block',
      'Damage',
      'End Combat',
      'Main 2',
      'End',
    ]);
    expect(within(track).getByText('Draw')).toBeInTheDocument();
    expect(within(track).getByRole('button', { current: 'step' })).toHaveAccessibleName('Upkeep');
  });

  it('changes phase from the keyboard', async () => {
    const user = userEvent.setup();
    const { game, track } = renderTrack();
    within(track).getByRole('button', { name: 'Main 1' }).focus();
    await user.keyboard('{Enter}');
    expect(game.setActivePhase).toHaveBeenCalledWith(1, { phase: Phase.FirstMain }, expect.anything());
  });

  it('untaps everything when the untap step is clicked', async () => {
    const user = userEvent.setup();
    const { game, track } = renderTrack();
    await user.click(within(track).getByRole('button', { name: 'Untap' }));
    expect(game.setActivePhase).toHaveBeenCalledWith(1, { phase: Phase.Untap }, expect.anything());
    expect(game.setCardAttr).toHaveBeenCalledTimes(1);
  });

  it('keeps the buttons focusable but inert for a player who may not change phases', async () => {
    const user = userEvent.setup();
    const { game, track } = renderTrack({ activePlayerId: 2 });
    const main = within(track).getByRole('button', { name: 'Main 1' });
    expect(main).toHaveAttribute('aria-disabled', 'true');
    expect(main).not.toBeDisabled();
    expect(main).toHaveAttribute('title', 'PhaseTrack.activePlayerOnly');
    main.focus();
    await user.keyboard('{Enter}');
    await user.dblClick(within(track).getByRole('button', { name: 'Untap' }));
    expect(game.setActivePhase).not.toHaveBeenCalled();
    expect(game.setCardAttr).not.toHaveBeenCalled();
    expect(within(track).getByRole('button', { current: 'step' })).toHaveAccessibleName('Upkeep');
  });

  describe('phase stops', () => {
    it('reads each toggle from the players own state', () => {
      const { track } = renderTrack({ phaseStops: (1 << Phase.Draw) | (1 << Phase.EndCleanup) });
      const pressed = within(track)
        .getAllByRole('button', { name: /^PhaseTrack\.stopAt/ })
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.dataset.stopPhase);
      expect(pressed).toEqual([String(Phase.Draw), String(Phase.EndCleanup)]);
    });

    it('sends the whole new mask when a stop is turned on, without changing phase', async () => {
      const user = userEvent.setup();
      const { game, track } = renderTrack({ phaseStops: 1 << Phase.Draw });
      await user.click(track.querySelector(`[data-stop-phase="${Phase.Upkeep}"]`)!);
      expect(game.setPhaseStops).toHaveBeenCalledWith(
        1,
        { phaseMask: (1 << Phase.Draw) | (1 << Phase.Upkeep) },
        expect.anything(),
      );
      expect(game.setActivePhase).not.toHaveBeenCalled();
      expect(track.querySelector(`[data-stop-phase="${Phase.Upkeep}"]`)).toHaveAttribute('aria-pressed', 'true');
    });

    it('turns a stop off and rolls the toggle back when the server refuses', async () => {
      const user = userEvent.setup();
      const { game, track } = renderTrack({ phaseStops: 1 << Phase.Draw });
      const draw = track.querySelector(`[data-stop-phase="${Phase.Draw}"]`)!;
      await user.click(draw);
      expect(game.setPhaseStops).toHaveBeenCalledWith(1, { phaseMask: 0 }, expect.anything());
      expect(draw).toHaveAttribute('aria-pressed', 'false');
      await act(async () => {
        vi.mocked(game.setPhaseStops).mock.calls[0][2]?.onError?.(1, {} as never);
      });
      expect(track.querySelector(`[data-stop-phase="${Phase.Draw}"]`)).toHaveAttribute('aria-pressed', 'true');
    });

    it('lets a player who is not the active player set stops', async () => {
      const user = userEvent.setup();
      const { game, track } = renderTrack({ activePlayerId: 2 });
      await user.click(track.querySelector(`[data-stop-phase="${Phase.EndCleanup}"]`)!);
      expect(game.setPhaseStops).toHaveBeenCalledWith(1, { phaseMask: 1 << Phase.EndCleanup }, expect.anything());
    });
  });
});
