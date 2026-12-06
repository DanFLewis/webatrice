// Starts servatrice.exe for the run and returns the teardown that stops it.
//
// SERVATRICE_EXE   path to servatrice.exe
//                  (default C:/Users/Dan/projects/cockatrice-e2e-server/build/servatrice/servatrice.exe)
// QT_BIN           Qt runtime directory put on PATH (default C:/Qt/6.10.3/msvc2022_64/bin)
// FORGE_CARDSFOLDER  Forge card scripts (default: fixtures/cardsfolder next to this file)
// RULES_E2E_REAL_CARDS=1  real-card mode: use the Forge checkout's cardsfolder (default
//                  C:/Users/Dan/projects/forge-cards/forge-gui/res/cardsfolder) instead of the tiny fixtures
// The server build must carry a fresh VERIFY_STAMP (see stamp.ts); a stale one stops the run here.
//
// The generated servatrice.ini has no database, authentication "none", one
// auto-joined room and a websocket on localhost:RULES_E2E_WS_PORT.

import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

import WebSocket from 'ws';

import { TCP_PORT, WS_PORT } from './ports';
import { assertFreshStamp } from './stamp';

const DEFAULT_EXE = 'C:/Users/Dan/projects/cockatrice-e2e-server/build/servatrice/servatrice.exe';
const DEFAULT_QT_BIN = 'C:/Qt/6.10.3/msvc2022_64/bin';
const REAL_CARDSFOLDER = 'C:/Users/Dan/projects/forge-cards/forge-gui/res/cardsfolder';
const READINESS_TIMEOUT_MS = 60_000;

function iniFor(cardsFolder: string, logFile: string): string {
  const slash = (p: string): string => p.replace(/\\/g, '/');
  return `[server]
name="Rules E2E"
id=1
host=127.0.0.1
port=${TCP_PORT}
websocket_host=127.0.0.1
websocket_port=${WS_PORT}
number_pools=1
websocket_number_pools=1
writelog=0
logfile="${slash(logFile)}"
clientkeepalive=1
idleclienttimeout=3600

[authentication]
method=none

[users]
minnamelength=4
maxnamelength=16
allowlowercase=true
allownumerics=true
allowedpunctuation=_.-

[registration]
enabled=false

[database]
type=none

[rooms]
method=config
roomlist\\size=1
roomlist\\1\\name="General room"
roomlist\\1\\description="Rules e2e"
roomlist\\1\\autojoin=true

[game]
max_game_inactivity_time=600
store_replays=false
forge_cardsfolder="${slash(cardsFolder)}"

[security]
enable_max_user_limit=false
max_users_per_address=0
max_tcp_users_per_address=0
max_websocket_users_per_address=0
`;
}

function probe(): Promise<boolean> {
  return new Promise((resolveProbe) => {
    const ws = new WebSocket(`ws://127.0.0.1:${WS_PORT}`);
    const timer = setTimeout(() => finish(false), 3_000);
    const finish = (ok: boolean): void => {
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // never opened
      }
      resolveProbe(ok);
    };
    // servatrice sends Event_ServerIdentification as soon as the socket opens.
    ws.on('message', () => finish(true));
    ws.on('error', () => finish(false));
    ws.on('close', () => finish(false));
  });
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  const exe = process.env.SERVATRICE_EXE ?? DEFAULT_EXE;
  if (!existsSync(exe)) {
    throw new Error(
      `servatrice.exe not found at ${exe}. Build it (see rules-e2e/README.md) or set SERVATRICE_EXE.`,
    );
  }
  assertFreshStamp({ exe, repoRoot: resolve(__dirname, '..', '..', '..') });
  const cardsFolder = resolve(
    process.env.FORGE_CARDSFOLDER ??
      (process.env.RULES_E2E_REAL_CARDS === '1' ? REAL_CARDSFOLDER : join(__dirname, 'fixtures', 'cardsfolder')),
  );
  const dir = mkdtempSync(join(tmpdir(), 'rules-e2e-'));
  mkdirSync(dir, { recursive: true });
  const iniPath = join(dir, 'servatrice.ini');
  writeFileSync(iniPath, iniFor(cardsFolder, join(dir, 'server.log')));

  const output: string[] = [];
  const child: ChildProcess = spawn(exe, ['--config', iniPath], {
    cwd: dir,
    env: { ...process.env, PATH: `${process.env.QT_BIN ?? DEFAULT_QT_BIN}${delimiter}${process.env.PATH ?? ''}` },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let exited = false;
  child.on('exit', () => {
    exited = true;
  });
  for (const stream of [child.stdout, child.stderr]) {
    stream?.on('data', (chunk: Buffer) => {
      output.push(chunk.toString());
      if (output.length > 200) {
        output.shift();
      }
    });
  }

  const stop = async (): Promise<void> => {
    if (!exited) {
      child.kill();
      await new Promise<void>((done) => {
        const timer = setTimeout(done, 5_000);
        child.once('exit', () => {
          clearTimeout(timer);
          done();
        });
      });
    }
    rmSync(dir, { recursive: true, force: true });
  };

  const deadline = Date.now() + READINESS_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (exited) {
      await stop();
      throw new Error(`servatrice exited during startup:\n${output.join('')}`);
    }
    if (await probe()) {
      return stop;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  await stop();
  throw new Error(`servatrice not ready on ws://127.0.0.1:${WS_PORT} after ${READINESS_TIMEOUT_MS}ms:\n${output.join('')}`);
}
