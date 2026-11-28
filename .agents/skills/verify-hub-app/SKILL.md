---
name: verify-hub-app
description: Launch, check, drive, and verify the HPC4 Hub web application across Learn, Practice, Weeks, Resources, Atlas, Quick Switcher (Ctrl+K), Explore cutaways, and Stage scenarios. Use when changing UI, routes, scenarios, layout styles, or interactive workflows in hkust-asc/hub.
---

# Verify HPC4 Hub

This skill drives the live HPC4 Hub Vite web application on an isolated localhost port and disposable Chromium profile. Read [features/README.md](./features/README.md) before driving a specific user journey, and select the smallest journey covering your change rather than running everything unconditionally.

## Static preflight

Run the fast deterministic check from the repository root before booting a browser (installing dependencies first in a fresh git worktree):

```sh
[ -d node_modules ] || npm ci
npm run check
```

- `npm run check` runs `node --test "tests/*.test.ts"` (including `tests/link-graph.test.ts` and `scripts/check-state-machines.ts` invariants, `tests/model.test.ts`, `tests/platform.test.ts`, and `tests/practice-*.test.ts`) followed by `tsc && vite build`.
- Run `node scripts/check-state-machines.ts` directly when inspecting route/state-machine counts; pass `--mermaid` **only** when debugging topology.
- Run `bash formal/check.sh <Model>` **only** when changing modeled transition logic (see [AGENTS.md](../../../AGENTS.md)). Do not run TLC for copy, catalog JSON, CSS, or visual layout edits.

## Launch

Pick a unique `RUN_ID` (for example `verify-$(date +%s)`) so concurrent worktrees or sessions never collide on ports or browser `localStorage`:

```sh
RUN_ID="verify-$(date +%s)"
EVIDENCE_DIR="/tmp/hub-evidence-${RUN_ID}"
node .agents/skills/verify-hub-app/scripts/control-hub.ts launch --run-id "$RUN_ID"
```

What `launch` guarantees:

- Installs `node_modules` via `npm ci` automatically if `node_modules/.bin/vite` is absent in a fresh git worktree.
- Allocates an unused loopback port (`127.0.0.1:<port>`) with `--strictPort`—never sharing or hijacking another session's dev server.
- Writes `/tmp/hub-verify-$RUN_ID/instance.json` (`pid`, `port`, `url`, `repoRoot`, `commit`) and waits until both `GET /` (matching `<div id="app">` and `/src/entry.ts`) and `GET /src/catalog.ts` return HTTP 200.

## Doctor

Run this read-only health check before driving or whenever behavior looks unexpected:

```sh
node .agents/skills/verify-hub-app/scripts/control-hub.ts doctor --run-id "$RUN_ID"
```

`doctor` confirms that `instance.json` belongs to the current `repoRoot`, the recorded Vite `pid` is alive, `/proc/<pid>/cmdline` matches our `vite --port <port>` process, and HTTP module serving is responsive. Refuse to drive any server that fails `doctor`.

## Drive (targeted by default)

Drive the live app through real DOM clicks, forms, keyboard shortcuts, media emulation, and viewport resizes using a disposable headless Chromium `--user-data-dir` via CDP. Pick the **smallest matching `--journey`** for routine edits; reserve `--journey all` for cross-cutting router/shell changes:

```sh
node .agents/skills/verify-hub-app/scripts/control-hub.ts drive \
  --run-id "$RUN_ID" \
  --evidence-dir "$EVIDENCE_DIR" \
  --journey resources
```

Supported `--journey` selectors:

- `modes` — clicks topbar mode tabs (`Learn`, `Practice`, `Weeks`, `Resources`, `Atlas`), enters `#cluster` and `#a30`, toggles `Explode` (`#explode-button`) and `Cross-socket` (`#remote-button`), verifies `Reset view` (`#reset-button`), navigates back via `#think-back`, and checks `Weeks <-> Resources` navigation.
- `resources` — verifies `#weeks/asc01 <-> #resources/asc01`, `#resources` arrow-only reference links, Zoom replay links on workshop detail pages, date/topic + format filtering (`#resource-search`, `[data-resource-format="recording"]`), `#resources/archer2` multi-course collection, and `#resource-reset`.
- `search` — dispatches `Control+K`, verifies `<dialog id="switcher" open>`, queries `streams`, asserts `#lesson/streams`, `#practice/3`, and `#atlas/concept/standard-streams` appear with zero `planned` leaks, and closes cleanly with `Escape`.
- `stage` — mounts `#lesson/host-to-gpu`, steps with `[data-stage-next]`, toggles `Cross-socket` (`[data-stage-variant="remote"]`), starts `Auto` (`[data-stage-play]`), enters `Inspect` (`[data-stage-inspect]`), verifies `Escape` exits Inspect while restoring Autoplay on the same step, emulates `prefers-reduced-motion: reduce` to confirm immediate `scaleX(1)` settling, and verifies the persisted `hpc4:learning:v1` bookmark via `#resume-slot` on `#atlas`.
- `practice` — opens `#practice/1`, submits `ls -a` and `cat .vault/.access_key` through `.terminal-form`, confirms `Mission complete` + `hpc4-hub.practice.act1` persistence, and checks `#atlas/concept/dotfiles` for the `Practiced ✓` pill.
- `layout` — sweeps `320`, `390`, `768`, `1152`, and `1440` CSS-pixel viewports (`documentElement.scrollWidth <= window.innerWidth + 1`). Pass `--route "#lesson/streams"` (repeatable or comma-separated) to check only touched routes; omit `--route` to sweep all 7 representative routes (35 cells).
- `all` — runs every journey above in order.

When inspecting custom interactive changes interactively in VS Code, pair `launch` + `doctor` with the integrated browser tools (`openBrowserPage`, `readPage`, `clickElement`, `typeInPage`, `screenshotPage`) against the `url` printed by `doctor`, preferring ARIA roles and stable `data-*` / `#id` handles over DOM coordinates.

## Evidence

Proof artifacts are written to `--evidence-dir` (for example `/tmp/hub-evidence-$RUN_ID/` or the session's durable `files/` folder), never inside `/tmp/hub-verify-$RUN_ID/`:

- `01-a30-cutaway-exploded.png` (`modes` / `all`) — `#a30` cutaway with exploded layers and cross-socket locality active.
- `02-quick-switcher-streams.png` (`search` / `all`) — `<dialog#switcher>` showing Learn, Practice, and Atlas destinations for `streams`.
- `03-stage-host-to-gpu-inspect.png` (`stage` / `all`) — `Host to GPU` scenario paused in `Inspect` mode on Step 03 (`Copy in`).
- `04-practice-mission1-complete.png` (`practice` / `all`) — simulated terminal completion and state X-ray for Mission 01.
- `05-layout-stage-390w.png` & `05-layout-stage-1440w.png` (`layout` / `all`, or `05-layout-<lesson>-{390,1440}w.png` with `--route "#lesson/<id>"`) — mobile (`390px`) and wide desktop (`1440px`) stage bounds.
- `06-resources-archive-390w.png` & `06-resources-archive-1440w.png` (`layout` when `#resources` is included) — mobile and desktop Resources directory bounds.
- `verification-report.json` — structured log of actions, observed DOM/ARIA states, `localStorage` values (`hpc4:learning:v1`, `hpc4-hub.practice.act1`), and the responsive overflow matrix.

Proof standards:

- Exercise user-facing controls (`click()`, form `requestSubmit()`, `KeyboardEvent`), never internal TypeScript state setters.
- Verify persisted mutations from a second user-facing surface (`#resume-slot` on `#atlas` for `Learn` bookmarks; `Practiced ✓` on `#atlas/concept/<id>` for `Practice` awards).
- Confirm `--evidence-dir` files still exist *after* running `cleanup`.

## Cleanup

Always tear down the server you started—including after failed runs:

```sh
node .agents/skills/verify-hub-app/scripts/control-hub.ts cleanup --run-id "$RUN_ID"
```

- Terminates only the exact Vite `pid` (and its detached process group `-pid`) recorded in `/tmp/hub-verify-$RUN_ID/instance.json`—never `pkill` or `killall`.
- Deletes `/tmp/hub-verify-$RUN_ID/` scratch state and temporary Chromium profiles while preserving `--evidence-dir`.

## Helpers & maintenance

- Helper CLI: [scripts/control-hub.ts](./scripts/control-hub.ts) (`chmod +x`, native Node 22.18+ / Node 26 TypeScript, zero extra npm packages).
- Feature map: [features/README.md](./features/README.md) and its per-feature journey specs. Keep the matching feature file synchronized when user-facing routes or controls evolve.
