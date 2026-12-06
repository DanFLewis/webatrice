# webatrice (web client)

npm workspaces + Turborepo: `packages/webatrice` (React app), `packages/datatrice` (Redux store/game
state), `packages/sockatrice` (WebSocket transport + generated protobuf). Default branch `main`.
Server/rules engine is the sibling repo `../cockatrice-commander` (branch `commander-rules`).

## Read only what the task needs
Detailed conventions live in scoped files under `.github/instructions/` (Copilot-style `applyTo`).
Claude does not auto-load them: read the one matching the area you edit, not all of them.

| Editing | Read |
|---|---|
| `packages/webatrice/src/features/game/` | `webatrice-game.instructions.md` |
| `packages/webatrice/src/store/` | `webatrice-store.instructions.md` |
| other `packages/webatrice/` | `webatrice.instructions.md` (long — grep the section) |
| `packages/datatrice/` | `datatrice.instructions.md` (+ `-game`, `-store`) |
| `packages/sockatrice/` | `sockatrice.instructions.md` (+ `-transport`) |
| any `*.spec.ts` | the matching `*-testing.instructions.md` |

Rules UI principles: `docs/rules-design-approach.md`.

## Don't read
`node_modules/`, `dist/`, `build/`, `.turbo/`, `vendor/`, `package-lock.json`,
`packages/webatrice/src/i18n-default.json`, `packages/webatrice/scripts/i18n-baseline.json`, `packages/sockatrice/src/generated/`.
Big specs (e.g. `game.reducer.spec.ts`, 130 KB): grep, then read ranges.

## Checks (always via the quiet wrapper)
```
scripts/claude/check.sh test [filter]          # vitest, webatrice; -p datatrice|sockatrice for others
scripts/claude/check.sh lint|typecheck|integration [-p pkg]
scripts/claude/check.sh golden                 # full gate before a PR
```
On a fresh checkout run `npx turbo run build --filter=@cockatrice/datatrice...` once first: the wrapper calls
vitest/tsc directly, which resolve `@cockatrice/*` from the packages' `dist/`.
New UI strings need i18n keys (`npm run translate`, commit `i18n-default.json`).

## Conventions
- One change = one PR from `main`; conventional-commit titles (`feat(game): …`, `fix(game): …`).
- Server-owned state comes from the server snapshot; never keep a parallel client copy.
- Desktop Cockatrice behaviour is the spec for non-rules features.
