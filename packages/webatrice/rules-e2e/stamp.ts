// Stale-stamp fail-fast for the shared servatrice build.
//
// `cockatrice-plans/refresh-server.sh` builds servatrice and scenario_runner in one shared folder and writes
// `build/VERIFY_STAMP` (commit=<sha> ...) next to the binaries. Before a run starts we compare that commit with
//   - RULES_E2E_EXPECT_COMMIT, when set (prefix match), and
//   - the commit `vendor/cockatrice` pins: the stamped server must contain it (pin is an ancestor of, or equal to, the stamp).
// A mismatch throws with the fix instead of producing fixmes from an old binary.
//
// RULES_E2E_VERIFY_STAMP  stamp file (default <dir of exe>/../VERIFY_STAMP)
// RULES_E2E_ALLOW_UNSTAMPED=1  skip the check (own build, no stamp)

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const REFRESH = 'bash C:/Users/Dan/projects/cockatrice-plans/refresh-server.sh';

export type Git = (cwd: string, args: string[]) => { code: number; out: string };

export const realGit: Git = (cwd, args) => {
  try {
    return { code: 0, out: execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() };
  } catch (e) {
    return { code: (e as { status?: number }).status ?? 1, out: '' };
  }
};

export function parseStamp(text: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^([a-z_]+)=(.*)$/.exec(line.trim());
    if (m) {
      fields[m[1]] = m[2];
    }
  }
  return fields;
}

export interface StampOptions {
  exe: string;
  repoRoot: string;
  env?: NodeJS.ProcessEnv;
  git?: Git;
}

/** Throws when the stamp is missing, unreadable, behind the vendor pin or not the expected commit. */
export function assertFreshStamp({ exe, repoRoot, env = process.env, git = realGit }: StampOptions): void {
  if (env.RULES_E2E_ALLOW_UNSTAMPED === '1') {
    return;
  }
  const stampPath = resolve(env.RULES_E2E_VERIFY_STAMP ?? join(dirname(exe), '..', 'VERIFY_STAMP'));
  const fix = `Refresh it with: ${REFRESH}  (or set RULES_E2E_ALLOW_UNSTAMPED=1 for your own build).`;
  if (!existsSync(stampPath)) {
    throw new Error(`No server build stamp at ${stampPath}, so the server's commit is unknown. ${fix}`);
  }
  const commit = parseStamp(readFileSync(stampPath, 'utf8')).commit ?? '';
  if (!/^[0-9a-f]{40}$/.test(commit)) {
    throw new Error(`Server build stamp ${stampPath} has no valid commit=<40 hex>. ${fix}`);
  }

  const expected = env.RULES_E2E_EXPECT_COMMIT?.trim().toLowerCase();
  if (expected && !commit.startsWith(expected)) {
    throw new Error(`Stale server build: stamp is ${commit.slice(0, 9)}, expected ${expected.slice(0, 9)}. ${fix}`);
  }

  const pin = /^160000 commit ([0-9a-f]{40})\t/.exec(git(repoRoot, ['ls-tree', 'HEAD', 'vendor/cockatrice']).out)?.[1];
  if (!pin) {
    return; // no vendor pin to compare with
  }
  // The stamped server's own repo (build/ is inside the shared worktree) knows both commits.
  const serverRepo = resolve(dirname(stampPath), '..');
  const ancestor = git(serverRepo, ['merge-base', '--is-ancestor', pin, commit]);
  if (ancestor.code === 1) {
    throw new Error(
      `Stale server build: stamp is ${commit.slice(0, 9)} but vendor/cockatrice pins ${pin.slice(0, 9)}, which it does not contain. ${fix}`,
    );
  }
  if (ancestor.code !== 0) {
    throw new Error(
      `Cannot compare server stamp ${commit.slice(0, 9)} with vendor pin ${pin.slice(0, 9)} (unknown commit in ${serverRepo}). ${fix}`,
    );
  }
}
