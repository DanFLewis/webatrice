// One port block per run, shared by the config (parent process), the global
// setup and every worker through process.env. The parent evaluates the config
// first and sets the variable; forked workers inherit it, so all of them see
// the same ports. servatrice listens on WS, its TCP port is WS + 1 and the
// vite preview app is WS + 2.

function pickBase(): number {
  return 20_000 + Math.floor(Math.random() * 20_000);
}

if (!process.env.RULES_E2E_WS_PORT) {
  process.env.RULES_E2E_WS_PORT = String(pickBase());
}

export const WS_PORT = Number(process.env.RULES_E2E_WS_PORT);
export const TCP_PORT = WS_PORT + 1;
export const APP_PORT = WS_PORT + 2;
