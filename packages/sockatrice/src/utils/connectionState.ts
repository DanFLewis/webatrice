import { WebSocketConnectReason, type WebSocketConnectOptions } from '../types/ConnectOptions';

type LoginConnectOptions = Extract<WebSocketConnectOptions, { reason: WebSocketConnectReason.LOGIN }>;

let pendingOptions: WebSocketConnectOptions | null = null;
let reconnectLoginOptions: LoginConnectOptions | null = null;

export function setPendingOptions(options: WebSocketConnectOptions) {
  pendingOptions = options;
  reconnectLoginOptions = options.reason === WebSocketConnectReason.LOGIN ? { ...options } : null;
}

export function consumePendingOptions(): WebSocketConnectOptions | null {
  const opts = pendingOptions;
  pendingOptions = null;
  return opts;
}

export function getReconnectLoginOptions(): WebSocketConnectOptions | null {
  return reconnectLoginOptions ? { ...reconnectLoginOptions } : null;
}

export function updateReconnectLoginUser(userName: string, hashedPassword?: string): void {
  if (!reconnectLoginOptions) {
    return;
  }
  reconnectLoginOptions = {
    ...reconnectLoginOptions,
    userName,
    ...(hashedPassword ? { hashedPassword } : {}),
  };
}

export function clearReconnectOptions(): void {
  reconnectLoginOptions = null;
}
