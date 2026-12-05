import { create } from '@bufbuild/protobuf';
import { fireEvent, screen } from '@testing-library/react';
import { Phase } from '@cockatrice/datatrice';
import { Command_ConfirmCombat_Step, ServerInfo_CombatSchema } from '@cockatrice/sockatrice/generated';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState, type SeatGameSpec } from '../../__test-utils__/seatFixtures';
import { GameIdProvider } from '../ui/GameIdContext';
import CombatBar from './CombatBar';

const SPEC: SeatGameSpec = {
  localPlayerId: 1,
  seats: [
    { playerId: 1, name: 'Alice' },
    { playerId: 2, name: 'Bob' },
  ],
};

function renderBar(options: {
  automateCardEffects?: boolean;
  activePlayerId?: number;
  phase?: number;
  combat?: Parameters<typeof create<typeof ServerInfo_CombatSchema>>[1];
} = {}) {
  const { automateCardEffects = true, activePlayerId = 1, phase = Phase.DeclareAttackers, combat } = options;
  const preloadedState = buildSeatGameState(SPEC);
  const game = preloadedState.games.games[1];
  game.started = true;
  game.info.automateCardEffects = automateCardEffects;
  game.activePlayerId = activePlayerId;
  game.activePhase = phase;
  if (combat) {
    game.combat = create(ServerInfo_CombatSchema, combat);
  }
  const webClient = createMockWebClient();
  const utils = renderWithProviders(
    <GameIdProvider value={1}><CombatBar /></GameIdProvider>,
    { preloadedState, webClient },
  );
  return { ...utils, game: webClient.request.game };
}

const ATTACK = { attack: [{ attackerPlayerId: 1, attackerCardId: 3, defenderPlayerId: 2, defenderCardId: -1 }] };

describe('CombatBar', () => {
  it('renders nothing without automated card effects or outside the declare step with no combat', () => {
    const a = renderBar({ automateCardEffects: false });
    expect(screen.queryByTestId('combat-bar')).not.toBeInTheDocument();
    a.unmount();
    renderBar({ phase: Phase.FirstMain });
    expect(screen.queryByTestId('combat-bar')).not.toBeInTheDocument();
  });

  it('confirms the attackers for the active player', () => {
    const { game } = renderBar({ combat: ATTACK });
    expect(screen.getByTestId('combat-attacker-count')).toHaveTextContent('1 attacker');
    fireEvent.click(screen.getByTestId('combat-confirm'));
    expect(game.confirmCombat).toHaveBeenCalledWith(1, { step: Command_ConfirmCombat_Step.ATTACKERS, unconfirm: false });
  });

  it('disables confirm with no attackers declared', () => {
    renderBar();
    expect(screen.getByTestId('combat-confirm')).toBeDisabled();
  });

  it('offers to undo the confirmation once confirmed', () => {
    const { game } = renderBar({ combat: { ...ATTACK, attackersConfirmed: true } });
    expect(screen.getByTestId('combat-confirm')).toHaveTextContent('Undo confirm');
    fireEvent.click(screen.getByTestId('combat-confirm'));
    expect(game.confirmCombat).toHaveBeenCalledWith(1, { step: Command_ConfirmCombat_Step.ATTACKERS, unconfirm: true });
  });

  it('shows the status but no confirm button to a player who is not active', () => {
    renderBar({ activePlayerId: 2, combat: ATTACK });
    expect(screen.getByTestId('combat-bar')).toBeInTheDocument();
    expect(screen.queryByTestId('combat-confirm')).not.toBeInTheDocument();
  });

  it('lists what the server did not check', () => {
    renderBar({ combat: { ...ATTACK, issue: [{ playerId: 1, cardId: 3, reason: 'Shadow not checked: Bat' }] } });
    expect(screen.getByTestId('combat-issues')).toHaveTextContent('Shadow not checked: Bat');
  });
});
