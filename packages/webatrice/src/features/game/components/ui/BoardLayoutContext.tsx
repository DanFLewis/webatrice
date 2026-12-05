import { createContext, useContext, type ReactNode } from 'react';
import type { BoardLayoutMode } from '../../hooks/useGameBoardLayout';

export interface BoardLayoutControls {
  mode: BoardLayoutMode;
  canToggleFocus: boolean;
  toggleMode: () => void;
  spotlightPlayerId: number | null;
  toggleSpotlight: (playerId: number) => void;
  clearSpotlight: () => void;
}

const BoardLayoutContext = createContext<BoardLayoutControls | null>(null);

export function BoardLayoutProvider({ value, children }: { value: BoardLayoutControls; children: ReactNode }) {
  return <BoardLayoutContext.Provider value={value}>{children}</BoardLayoutContext.Provider>;
}

export function useBoardLayoutControls(): BoardLayoutControls | null {
  return useContext(BoardLayoutContext);
}
