import {
  clearReconnectOptions,
  consumePendingOptions,
  getReconnectLoginOptions,
  setPendingOptions,
  updateReconnectLoginUser,
} from './connectionState';
import { WebSocketConnectReason, type WebSocketConnectOptions } from '../types/ConnectOptions';

const opts = (over: Partial<WebSocketConnectOptions> = {}): WebSocketConnectOptions => ({
  reason: WebSocketConnectReason.LOGIN,
  host: 'h',
  port: '1',
  userName: 'u',
  password: 'p',
  ...over,
} as unknown as WebSocketConnectOptions);

describe('connectionState', () => {
  beforeEach(() => {
    // Drain any value lingering from prior tests.
    consumePendingOptions();
    clearReconnectOptions();
  });

  it('returns null when nothing has been set', () => {
    expect(consumePendingOptions()).toBeNull();
    expect(getReconnectLoginOptions()).toBeNull();
  });

  it('round-trips a value through set → consume', () => {
    const value = opts({ host: 'a' });
    setPendingOptions(value);
    expect(consumePendingOptions()).toBe(value);
  });

  it('consume is one-shot — second call returns null', () => {
    setPendingOptions(opts());
    expect(consumePendingOptions()).not.toBeNull();
    expect(consumePendingOptions()).toBeNull();
  });

  it('retains LOGIN options for automatic reconnect until cleared or replaced by a non-login flow', () => {
    setPendingOptions(opts({ userName: 'alice', password: 'secret' }));
    expect(consumePendingOptions()).not.toBeNull();
    expect(getReconnectLoginOptions()).toMatchObject({ userName: 'alice', password: 'secret' });

    updateReconnectLoginUser('alice_1', 'hashed-pw');
    expect(getReconnectLoginOptions()).toMatchObject({ userName: 'alice_1', hashedPassword: 'hashed-pw' });

    clearReconnectOptions();
    expect(getReconnectLoginOptions()).toBeNull();
  });

  it('a second set replaces the prior value (no queue semantics)', () => {
    const first = opts({ host: 'a' });
    const second = opts({ host: 'b' });
    setPendingOptions(first);
    setPendingOptions(second);
    expect(consumePendingOptions()).toBe(second);
    expect(consumePendingOptions()).toBeNull();
  });
});
