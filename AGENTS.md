# Agent Guidelines

Read [CONTEXT.md](CONTEXT.md) for domain terminology, [DIRECTION.md](DIRECTION.md) for product boundaries, and [AUTHORING.md](AUTHORING.md) before authoring or editing guided scenarios.

## Scope & Preview Gates

- **Task Contract (before multi-file or new-surface work)**: state in 4 short lines (or ask if unclear):
  1. **Learner outcome** — what a learner or contributor can now understand or do.
  2. **Smallest slice** — one representative entry, route, or step to build and preview first.
  3. **Non-goals** — adjacent ideas explicitly kept out of this change.
  4. **Stop condition** — the concrete checks + preview point where implementation stops for review.
- **Restraint over chrome**: push back against speculative infrastructure, premature taxonomy/signpost layers, and decorative UI furniture (item-count pills, ornamental tags, redundant action buttons, end-of-list cards) when they do not directly clarify an active mechanism or user task in [DIRECTION.md](DIRECTION.md).
- **Preview one slice before scaling**: for UI, layout, catalog, or scenario work, wire and preview one representative item on desktop and mobile before populating bulk entries or refactoring neighboring views.
- **Delegation boundary**: keep one implementation owner per coupled vertical slice (routing + view + state). Use subagents only for independent research/source collection or isolated read-only review, with explicit file/output boundaries.

## Verification Tiers

Run the **smallest tier** that covers your change during iteration; [.github/workflows/pages.yml](.github/workflows/pages.yml) runs the full suite on push/PR.

- **Tier 1 — Copy, links, & catalog data** (`src/platform/resource-catalog.json`, `codex.ts`, `curriculum.ts`, `links.ts` content): `npm test` (runs unit, link-graph, and explicit state-machine invariants), plus `npm run build` before finishing.
- **Tier 2 — Scenario content** (`src/<lesson>/story.ts` only): `npm test` (`validateStageSpec` verifies wide/compact geometry across all lessons), `npm run build`, and browser check of **only the touched lesson** (`control-hub.ts drive --journey layout --route "#lesson/<id>"` plus the scenario's interactive checks in [AUTHORING.md](AUTHORING.md)). Sweep all scenarios and Explore views only when shared `src/stage/`, `src/iso.ts`, or `src/scene.ts` changes.
- **Tier 3 — UI, CSS, & interactive views**: `npm run check` plus `.agents/skills/verify-hub-app` with the matching `--journey` (`modes`, `resources`, `search`, `stage`, `practice`, or `layout --route <hash>`). Reserve `--journey all` for cross-cutting shell/router changes.
- **Tier 4 — State-machine, parser, & Practice engine transitions**: targeted `node --test ...`, `node scripts/check-state-machines.ts`, and the matching `.agents/skills/verify-*` formal model (`bash formal/check.sh <Model>`) **only** when transition or invariant logic in its frontmatter files changes.
- **Tier 5 — `.tla` / `formal/` spec edits**: `bash formal/check.sh <Model>` **plus** that model's negative-control variants. Regenerate `formal/*/charts.md` only when modeled states or transitions change.

## TLA+ Model Policy

- Keep `StageRunner`, `Navigation`, and `Mission` (`formal/StageRunner/`, `formal/Navigation/`, `formal/Mission/`) synced with code when their modeled transitions change. Keep `Audit`, `VFS`, and `Shell` passing in `formal/check.sh`, or retire them to TypeScript tests if they become maintenance friction.
- Never run negative-control TLC variants or dump `--mermaid` topology on routine TypeScript/UI edits.
- Do **not** create a new TLA+ model unless explicitly requested, OR the feature has:
  1. Non-trivial multi-step state interleavings, async races/cancellation, or undo/back-stack invariants, AND
  2. Failure modes that ordinary unit tests cannot easily enumerate.
- Never model CSS/theming, static content/copy, pure single-step functions, or small linear checklists (< ~20 states) in TLA+.