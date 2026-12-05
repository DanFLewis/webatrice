import type { CaseReducer, PayloadAction } from '@reduxjs/toolkit';
import type { ServerInfo_Combat } from '@cockatrice/sockatrice/generated';

import { GamesState } from './game.interfaces';
import { isCombatEmpty } from './game.reducer.helpers';

// Automated card effects: Event_CombatChanged carries the whole combat after every change.
export const combatReducers = {
  combatChanged: ((state, action) => {
    const game = state.games[action.payload.gameId];
    if (!game) {
      return;
    }
    const { combat } = action.payload;
    if (!combat || isCombatEmpty(combat)) {
      delete game.combat;
    } else {
      game.combat = combat;
    }
  }) as CaseReducer<GamesState, PayloadAction<{ gameId: number; combat: ServerInfo_Combat | undefined }>>,
};
