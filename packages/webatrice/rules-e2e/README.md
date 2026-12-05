# Rules-automation browser tests

Playwright specs that drive the built Webatrice app in two browser contexts (two players)
against a local `servatrice.exe` built from the `commander-rules` server branch, with
"Automate card effects" on (and one spec with it off). No docker, no database, no internet:
the existing e2e network stubbing (`../e2e/fixtures/test.ts`) is reused, and the server reads
the tiny Forge-format scripts in `fixtures/cardsfolder` (Forest, Mountain, Lightning Bolt,
Grizzly Bears, Quick Study, Elvish Visionary, Twin Study). The main `e2e/` suite is not touched.

## 1. Build the server (Windows, once per server change)

```
git -C C:/Users/Dan/projects/cockatrice worktree add C:/Users/Dan/projects/cockatrice-e2e-server commander/commander-rules --detach
```

Then configure and build only the `servatrice` target the way the other server worktrees do
(VS Build Tools vcvars64, Qt 6.10.3 on PATH, Ninja):

```
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Debug -DCMAKE_PREFIX_PATH=C:/Qt/6.10.3/msvc2022_64 ^
  -DCMAKE_TOOLCHAIN_FILE=<cockatrice>/vcpkg/scripts/buildsystems/vcpkg.cmake ^
  -DVCPKG_INSTALLED_DIR=<an existing build/vcpkg_installed> -DWITH_CLIENT=0 -DWITH_ORACLE=0 -DWITH_SERVER=1
cmake --build build --target servatrice
```

Rebuild when the server branch moves: the specs assert server behaviour. The vendored protocol
may lag the server; the helpers close the "server supports additional features" notice that
causes.

## 2. Run

From `packages/webatrice` (needs `npx playwright install chromium` once):

```
npm run test:rules-e2e
```

This builds the app (`npm run build` at the repo root), starts `vite preview` and servatrice on
random ports (`ports.ts`), runs the specs, and stops both.

| Env var | Default |
| --- | --- |
| `SERVATRICE_EXE` | `C:/Users/Dan/projects/cockatrice-e2e-server/build/servatrice/servatrice.exe` |
| `QT_BIN` | `C:/Qt/6.10.3/msvc2022_64/bin` (put on PATH for the exe) |
| `FORGE_CARDSFOLDER` | `fixtures/cardsfolder` |
| `RULES_E2E_WS_PORT` | random 20000-40000 (TCP is +1, the app +2) |

The server ini is generated per run (authentication none, no database, one auto-joined room).
To skip the rebuild: `npx playwright test -c rules-e2e/playwright.config.ts [spec name]`.

## 3. Add a spec

1. Add cards the spec needs as a script under `fixtures/cardsfolder/<first letter>/<name>.txt`
   and to `fixtures/decks/rules.cod`.
2. Create `specs/<name>.spec.ts`; import `test`/`expect` from `../../e2e/fixtures/test` and the
   helpers from `../helpers` (`startGame(() => newContext(), automate)`, `drawAll`, `playFromHand`,
   `stackMenu`).
3. Without options the shared deck is used and `drawAll` draws 55 of its 60 cards. For a known hand pass a
   per-spec deck: `startGame(() => newContext(), true, { deck: [['Twin Study', 2], ['Forest', 4]] })` (or
   `{ deck: { host, guest } }`). The deck file is generated, `drawAll(player)` draws all of it, so the hand is
   exactly the list, and `putOnLibraryTop(player, name)` fixes the next draw (the server always shuffles a
   deck on load and has no seed option, so this is the way to a known library). Every card in a deck needs a
   script under `fixtures/cardsfolder`.
4. `helpers-prompts.ts`: `promptDialog(player)` waits for the server prompt dialog and returns its `kind`
   (`confirm`, `options`, `cards`, `library-search`, `unless-pay`, `unsupported`), `title`, `options` (labels) and
   `answer(...labels|indexes)` / `cancel()`; `promptLocator(player)` is for "no prompt open" checks
   (`toHaveCount(0)`). `expectLog(player, text|regex)` waits for a game-log line.
5. If a real server or client bug blocks the spec, mark it `test.fixme(...)` with a one-line reason.

## Specs

- `game-start`: two players start an automated game; the "Automated" pill shows on a scripted card.
- `cast-and-resolve`: land to the battlefield, spell to the stack, Resolve, card in the graveyard.
- `trigger-offer`: an enters trigger is offered on the stack; accept, decline, or ignore it.
- `prompt-charm`: a Charm spell prompts its caster for a mode (guest sees nothing); the chosen mode runs.
- `automation-off`: the same plays offer nothing and show no automation menu entries.
- `prompt-optional`: "you may" Yes / No / left open, and ChoosePlayer.
- `prompt-unless-pay`: UNLESS_PAY Pay and Don't pay (payer is the caster; an opponent payer needs second-player helpers).
- `prompt-picks`: discard pick, choose color / creature type as a permanent enters, enters as a copy (accept, decline).
- `prompt-library`: scry's library pick; library search and dig are `fixme` (client bugs, see the spec comments).
- `prompt-x-cost`, `prompt-targeted`: `fixme` placeholders (no X dialog offline; divide and counter-kind need arrows).
  `helpers-picks.ts` has the cast / resolve / mana pool / pick helpers these specs share.
