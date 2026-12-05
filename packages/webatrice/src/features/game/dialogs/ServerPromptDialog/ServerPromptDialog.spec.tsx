import { create } from '@bufbuild/protobuf';
import { fireEvent, screen } from '@testing-library/react';
import { ServerInfo_Prompt_Kind, ServerInfo_PromptSchema } from '@cockatrice/sockatrice/generated';

import { createMockWebClient, renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState } from '../../__test-utils__/seatFixtures';
import ServerPromptBanner from '../../components/TurnBar/ServerPromptBanner';
import { GameIdProvider } from '../../components/ui/GameIdContext';
import ServerPromptDialog from './ServerPromptDialog';

type PromptInit = Parameters<typeof create<typeof ServerInfo_PromptSchema>>[1];

function renderPrompt(init: PromptInit, options: { localPlayerId?: number; judge?: boolean } = {}) {
  const preloadedState = buildSeatGameState({
    localPlayerId: options.localPlayerId ?? 1,
    seats: [{ playerId: 1, name: 'Alice' }, { playerId: 2, name: 'Bob' }],
  });
  const game = preloadedState.games.games[1];
  game.judge = options.judge ?? false;
  game.serverPrompt = {
    prompt: create(ServerInfo_PromptSchema, {
      promptId: 7, casterPlayerId: 1, responderPlayerId: 1, sourceCardName: 'Test Charm', ...init,
    }),
    timeReceived: Date.now(),
  };
  const webClient = createMockWebClient();
  renderWithProviders(
    <GameIdProvider value={1}><ServerPromptDialog /><ServerPromptBanner /></GameIdProvider>,
    { preloadedState, webClient },
  );
  return webClient.request.game;
}

const options = (...labels: string[]) => labels.map((label) => ({ label }));

describe('ServerPromptDialog', () => {
  it('answers a CONFIRM with the index of the clicked option', () => {
    const game = renderPrompt({ kind: ServerInfo_Prompt_Kind.CONFIRM, text: 'Pay 2?', options: options('Yes', 'No') });
    expect(screen.getByText('Pay 2?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(game.promptResponse).toHaveBeenCalledWith(1, { promptId: 7, option: [1] });
  });

  it('cancels the prompt', () => {
    const game = renderPrompt({ kind: ServerInfo_Prompt_Kind.CONFIRM, options: options('Yes', 'No') });
    fireEvent.click(screen.getAllByRole('button', { name: 'Common.action.cancel' })[0]);
    expect(game.promptResponse).toHaveBeenCalledWith(1, { promptId: 7, cancel: true });
  });

  it('keeps Confirm disabled until a PICK_MODE selection satisfies min/max', () => {
    const game = renderPrompt({ kind: ServerInfo_Prompt_Kind.PICK_MODE, min: 2, max: 2, options: options('A', 'B', 'C') });
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByLabelText('A'));
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByLabelText('C'));
    expect(confirm).toBeEnabled();
    // At the maximum a further pick is ignored.
    fireEvent.click(screen.getByLabelText('B'));
    expect(screen.getByLabelText('B')).not.toBeChecked();
    fireEvent.click(confirm);
    expect(game.promptResponse).toHaveBeenCalledWith(1, { promptId: 7, option: [0, 2] });
  });

  it('picks a single player with a radio list', () => {
    const game = renderPrompt({ kind: ServerInfo_Prompt_Kind.PICK_PLAYER, min: 1, max: 1, options: options('Alice', 'Bob') });
    fireEvent.click(screen.getByLabelText('Bob'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(game.promptResponse).toHaveBeenCalledWith(1, { promptId: 7, option: [1] });
  });

  it('tells the responder to resolve by hand for kinds it cannot show', () => {
    renderPrompt({ kind: ServerInfo_Prompt_Kind.DIVIDE, options: options('x') });
    expect(screen.getByTestId('server-prompt-unsupported')).toBeInTheDocument();
  });

  it('shows other players a banner with cancel for the caster instead of the dialog', () => {
    const game = renderPrompt({ kind: ServerInfo_Prompt_Kind.CONFIRM, responderPlayerId: 2 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('server-prompt-banner')).toHaveTextContent('Waiting for Bob to choose for Test Charm');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel resolve' }));
    expect(game.promptResponse).toHaveBeenCalledWith(1, { promptId: 7, cancel: true });
  });

  it('shows a countdown from seconds_left', () => {
    renderPrompt({ kind: ServerInfo_Prompt_Kind.CONFIRM, secondsLeft: 90, options: options('Yes') });
    expect(screen.getByTestId('server-prompt-countdown')).toHaveTextContent('90 seconds left');
  });
});
