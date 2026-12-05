import { useSyncExternalStore } from 'react';
import type { WebsocketTypes } from '@cockatrice/sockatrice/types';

export interface ActivationAttemptState {
  dialogOpen: boolean;
  pending: WebsocketTypes.PendingActivationContext | null;
  password: string | undefined;
  error: string | null;
}

const CLOSED: ActivationAttemptState = {
  dialogOpen: false,
  pending: null,
  password: undefined,
  error: null,
};

let state: ActivationAttemptState = CLOSED;
const listeners = new Set<() => void>();

function set(next: ActivationAttemptState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

/**
 * The account activation dialog's state, kept outside React.
 *
 * Servatrice answers `RespRegistrationAcceptedNeedsActivation`,
 * `RespAccountNotActivated`, and `RespActivationFailed` and then the client
 * disconnects. That disconnect increments `sessionEpoch` and `SessionScope`
 * remounts `<Login />`, which would immediately wipe React `useState`/`useRef`
 * and close the activation dialog before the user can enter their email token.
 */
export const activationAttempt = {
  open(pending: WebsocketTypes.PendingActivationContext, password?: string): void {
    set({
      dialogOpen: true,
      pending,
      password: password || undefined,
      error: null,
    });
  },
  close(): void {
    set(CLOSED);
  },
  submitted(): void {
    if (state.error !== null) {
      set({ ...state, error: null });
    }
  },
  failed(message: string): void {
    set({ ...state, error: message });
  },
  get(): ActivationAttemptState {
    return state;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useActivationAttempt(): ActivationAttemptState {
  return useSyncExternalStore(activationAttempt.subscribe, activationAttempt.get);
}
