import { useSyncExternalStore } from 'react';

import type { RegisterFormValues } from './forms/RegisterForm/registerFormSchema';

export type RegistrationField = 'userName' | 'email' | 'password';

export interface RegistrationAttemptState {
  /** Whether the "Create an account" dialog is open. */
  dialogOpen: boolean;
  /** The last registration was rejected; the sign-in panel hides its "Connection Closed" status. */
  failed: boolean;
  /** What the user last submitted, to refill the form after a rejection. */
  values: RegisterFormValues | null;
  fieldErrors: Record<RegistrationField, string | null>;
  /** A rejection that names no field, such as "Registration is currently disabled". */
  error: string | null;
  emailRequired: boolean;
}

const NO_FIELD_ERRORS: Record<RegistrationField, string | null> = { userName: null, email: null, password: null };

const CLOSED: RegistrationAttemptState = {
  dialogOpen: false,
  failed: false,
  values: null,
  fieldErrors: NO_FIELD_ERRORS,
  error: null,
  emailRequired: false,
};

let state: RegistrationAttemptState = CLOSED;
const listeners = new Set<() => void>();

function set(next: RegistrationAttemptState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

/**
 * The registration dialog's state, kept outside React.
 *
 * Servatrice answers a rejected registration and then the client disconnects.
 * The disconnect starts a new session epoch, and `SessionScope` remounts the
 * whole tree, so dialog state held in `useState` would be gone before the user
 * saw why the server said no. Like `loginAttempt`, this store outlives the
 * remount: the dialog stays open with what the user typed and the server's
 * reasons under the fields.
 */
export const registrationAttempt = {
  open(): void {
    set({ ...CLOSED, dialogOpen: true });
  },
  close(): void {
    set(CLOSED);
  },
  submitted(values: RegisterFormValues): void {
    set({ ...state, failed: false, values, fieldErrors: NO_FIELD_ERRORS, error: null });
  },
  fieldRejected(field: RegistrationField, message: string): void {
    set({ ...state, failed: true, fieldErrors: { ...state.fieldErrors, [field]: message } });
  },
  rejected(message: string | null): void {
    set({ ...state, failed: true, error: message });
  },
  emailRequired(): void {
    set({ ...state, failed: true, emailRequired: true });
  },
  clearFieldError(field: RegistrationField): void {
    if (state.fieldErrors[field] !== null) {
      set({ ...state, fieldErrors: { ...state.fieldErrors, [field]: null } });
    }
  },
  clearEmailRequired(): void {
    if (state.emailRequired) {
      set({ ...state, emailRequired: false });
    }
  },
  get(): RegistrationAttemptState {
    return state;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useRegistrationAttempt(): RegistrationAttemptState {
  return useSyncExternalStore(registrationAttempt.subscribe, registrationAttempt.get);
}
