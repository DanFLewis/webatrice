// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import { assertFreshStamp, parseStamp, type Git } from './stamp';

const PIN = 'a'.repeat(40);
const NEW = 'b'.repeat(40);
const OLD = 'c'.repeat(40);

function build(stamp?: string): { exe: string; stampPath: string } {
  const root = mkdtempSync(join(tmpdir(), 'stamp-spec-'));
  mkdirSync(join(root, 'build', 'servatrice'), { recursive: true });
  const stampPath = join(root, 'build', 'VERIFY_STAMP');
  if (stamp !== undefined) {
    writeFileSync(stampPath, stamp);
  }
  return { exe: join(root, 'build', 'servatrice', 'servatrice.exe'), stampPath };
}

// pin is an ancestor of NEW only
const git: Git = (_cwd, args) =>
  args[0] === 'ls-tree'
    ? { code: 0, out: `160000 commit ${PIN}\tvendor/cockatrice` }
    : { code: args[2] === PIN && args[3] === NEW ? 0 : args[3] === OLD ? 1 : 128, out: '' };

const run = (exe: string, env: NodeJS.ProcessEnv = {}): void => assertFreshStamp({ exe, repoRoot: '.', env, git });

it('parses key=value lines', () => {
  expect(parseStamp(`commit=${NEW}\r\nref=x\n`)).toEqual({ commit: NEW, ref: 'x' });
});

it('accepts a stamp that contains the vendor pin', () => {
  expect(() => run(build(`commit=${NEW}\n`).exe)).not.toThrow();
});

it('stops on a missing stamp and names the refresh command', () => {
  expect(() => run(build().exe)).toThrow(/No server build stamp.*refresh-server\.sh/s);
});

it('stops on a stamp older than the vendor pin', () => {
  expect(() => run(build(`commit=${OLD}\n`).exe)).toThrow(/Stale server build.*does not contain/s);
});

it('stops when the stamp is not the expected commit', () => {
  expect(() => run(build(`commit=${NEW}\n`).exe, { RULES_E2E_EXPECT_COMMIT: 'ddddddd' })).toThrow(/expected ddddddd/);
});

it('stops when the stamp commit is unknown to the server repo', () => {
  expect(() => run(build(`commit=${'e'.repeat(40)}\n`).exe)).toThrow(/Cannot compare/);
});

it('is skipped for an unstamped own build when asked', () => {
  expect(() => run(build().exe, { RULES_E2E_ALLOW_UNSTAMPED: '1' })).not.toThrow();
});
