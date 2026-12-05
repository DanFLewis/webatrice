import { create } from '@bufbuild/protobuf';
import { act, fireEvent, screen } from '@testing-library/react';
import { games, Phase } from '@cockatrice/datatrice';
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

  it('lists each thing the server did not check', () => {
    renderBar({ combat: { ...ATTACK, issue: [
      { playerId: 1, cardId: 3, reason: 'Shadow not checked: Bat' },
      { playerId: 1, cardId: 4, reason: 'Fear not checked: Rat' },
    ] } });
    const list = screen.getByTestId('combat-issues');
    expect(list.querySelectorAll('li')).toHaveLength(2);
    expect(list).toHaveTextContent('Fear not checked: Rat');
  });

  describe('blocks', () => {
    const ON_ME = {
      attackersConfirmed: true,
      attack: [{ attackerPlayerId: 2, attackerCardId: 3, defenderPlayerId: 1, defenderCardId: -1, blocker: [{ playerId: 1, cardId: 7 }] }],
    };
    const blockStep = (combat: typeof ON_ME & { blockersConfirmed?: boolean }) =>
      renderBar({ activePlayerId: 2, phase: Phase.DeclareBlockers, combat });

    it('an attacked player confirms the blocks', () => {
      const { game } = blockStep(ON_ME);
      expect(screen.getByTestId('combat-blocker-count')).toHaveTextContent('1 blocker');
      fireEvent.click(screen.getByTestId('combat-confirm-blocks'));
      expect(game.confirmCombat).toHaveBeenCalledWith(1, { step: Command_ConfirmCombat_Step.BLOCKERS, unconfirm: false, force: false });
    });

    it('offers to undo confirmed blocks', () => {
      const { game } = blockStep({ ...ON_ME, blockersConfirmed: true });
      expect(screen.getByTestId('combat-confirm-blocks')).toHaveTextContent('Undo confirm');
      fireEvent.click(screen.getByTestId('combat-confirm-blocks'));
      expect(game.confirmCombat).toHaveBeenCalledWith(1, { step: Command_ConfirmCombat_Step.BLOCKERS, unconfirm: true, force: false });
    });

    it('a player who is not attacked gets no confirm blocks button', () => {
      renderBar({ activePlayerId: 2, phase: Phase.DeclareBlockers, combat: {
        attackersConfirmed: true,
        attack: [{ attackerPlayerId: 2, attackerCardId: 3, defenderPlayerId: 3, defenderCardId: -1 }],
      } });
      expect(screen.queryByTestId('combat-confirm-blocks')).not.toBeInTheDocument();
    });

    it('shows a refusal with "Declare anyway", which resends the command with force', () => {
      const { game, store } = blockStep(ON_ME);
      fireEvent.click(screen.getByTestId('combat-confirm-blocks'));
      act(() => {
        store.dispatch(games.Actions.combatRefused({
          gameId: 1, playerId: 1, cardName: '', reason: 'Serra Angel has menace and needs at least two blockers',
        }));
      });
      expect(screen.getByTestId('combat-refusal')).toHaveTextContent('menace');
      fireEvent.click(screen.getByTestId('combat-force'));
      expect(game.confirmCombat).toHaveBeenLastCalledWith(1, { step: Command_ConfirmCombat_Step.BLOCKERS, unconfirm: false, force: true });
      expect(screen.queryByTestId('combat-refusal')).not.toBeInTheDocument();
    });

    it('dismissing a refusal drops the retry', () => {
      const { store } = blockStep(ON_ME);
      fireEvent.click(screen.getByTestId('combat-confirm-blocks'));
      act(() => {
        store.dispatch(games.Actions.combatRefused({ gameId: 1, playerId: 1, cardName: 'Wall', reason: 'Wall is tapped' }));
      });
      expect(screen.getByTestId('combat-refusal')).toHaveTextContent('Wall refused: Wall is tapped');
      fireEvent.click(screen.getByTestId('combat-refusal-dismiss'));
      expect(screen.queryByTestId('combat-refusal')).not.toBeInTheDocument();
      act(() => {
        store.dispatch(games.Actions.combatRefused({ gameId: 1, playerId: 1, cardName: 'Wall', reason: 'Wall is tapped' }));
      });
      expect(screen.queryByTestId('combat-force')).not.toBeInTheDocument();
    });
  });
});
