import { fireEvent, screen } from '@testing-library/react';

import { renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState } from '../../__test-utils__/seatFixtures';
import { GameIdProvider } from '../ui/GameIdContext';
import ChatLog from './ChatLog';

function renderLog(messages: { message: string; kind: 'chat' | 'event' }[]) {
  const preloadedState = buildSeatGameState({ localPlayerId: 1, seats: [{ playerId: 1, name: 'Alice' }] });
  preloadedState.games!.games![1]!.messages = messages.map((m, i) => ({
    playerId: 1, senderName: 'Alice', timeReceived: i, ...m,
  }));
  return renderWithProviders(
    <GameIdProvider value={1}>
      <ChatLog />
    </GameIdProvider>,
    { preloadedState },
  );
}

describe('ChatLog filter', () => {
  it('shows everything by default, then only chat or only game events', () => {
    renderLog([
      { message: 'good luck', kind: 'chat' },
      { message: 'Alice draws a card.', kind: 'event' },
    ]);
    const log = screen.getByRole('log');
    expect(log).toHaveTextContent('good luck');
    expect(log).toHaveTextContent('Alice draws a card.');
    expect(screen.getByRole('button', { name: 'ChatLog.filter.all' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'ChatLog.filter.chat' }));
    expect(log).toHaveTextContent('good luck');
    expect(log).not.toHaveTextContent('Alice draws a card.');

    fireEvent.click(screen.getByRole('button', { name: 'ChatLog.filter.log' }));
    expect(log).not.toHaveTextContent('good luck');
    expect(log).toHaveTextContent('Alice draws a card.');
  });

  it('says when a filter hides every line', () => {
    renderLog([{ message: 'Alice draws a card.', kind: 'event' }]);
    fireEvent.click(screen.getByRole('button', { name: 'ChatLog.filter.chat' }));
    expect(screen.getByRole('log')).toHaveTextContent('ChatLog.filter.empty.chat');
  });
});
