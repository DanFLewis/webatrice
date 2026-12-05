import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../__test-utils__';
import { buildSeatGameState } from '../../__test-utils__/seatFixtures';
import { BoardLayoutProvider, type BoardLayoutControls } from './BoardLayoutContext';
import { GameIdProvider } from './GameIdContext';
import TurnBar from '../TurnBar/TurnBar';
import { readStoredBoardLayoutMode, writeStoredBoardLayoutMode } from '../../hooks/useGameBoardLayout';

describe('BoardLayoutControls & TurnBar toggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults stored board layout mode to focus and persists changes', () => {
    expect(readStoredBoardLayoutMode()).toBe('focus');
    writeStoredBoardLayoutMode('grid');
    expect(readStoredBoardLayoutMode()).toBe('grid');
    writeStoredBoardLayoutMode('focus');
    expect(readStoredBoardLayoutMode()).toBe('focus');
  });

  it('shows the Focus / Grid toggle in TurnBar when 3+ players are seated and calls toggleMode', () => {
    const toggleMode = vi.fn();
    const controls: BoardLayoutControls = {
      mode: 'focus',
      canToggleFocus: true,
      toggleMode,
      spotlightPlayerId: null,
      toggleSpotlight: vi.fn(),
      clearSpotlight: vi.fn(),
    };
    const preloadedState = buildSeatGameState({
      localPlayerId: 1,
      seats: [
        { playerId: 1, name: 'Alice' },
        { playerId: 2, name: 'Bob' },
        { playerId: 3, name: 'Cara' },
      ],
    });

    renderWithProviders(
      <GameIdProvider value={1}>
        <BoardLayoutProvider value={controls}>
          <TurnBar />
        </BoardLayoutProvider>
      </GameIdProvider>,
      { preloadedState },
    );

    const toggle = screen.getByTestId('board-layout-toggle');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(toggle).toHaveTextContent('Focus');
    fireEvent.click(toggle);
    expect(toggleMode).toHaveBeenCalledOnce();
  });

  it('hides the layout toggle for 1–2 player games', () => {
    const controls: BoardLayoutControls = {
      mode: 'grid',
      canToggleFocus: false,
      toggleMode: vi.fn(),
      spotlightPlayerId: null,
      toggleSpotlight: vi.fn(),
      clearSpotlight: vi.fn(),
    };
    const preloadedState = buildSeatGameState({
      localPlayerId: 1,
      seats: [
        { playerId: 1, name: 'Alice' },
        { playerId: 2, name: 'Bob' },
      ],
    });

    renderWithProviders(
      <GameIdProvider value={1}>
        <BoardLayoutProvider value={controls}>
          <TurnBar />
        </BoardLayoutProvider>
      </GameIdProvider>,
      { preloadedState },
    );

    expect(screen.queryByTestId('board-layout-toggle')).not.toBeInTheDocument();
  });
});
