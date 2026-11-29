---
name: verify-shell-parser
description: Verify HPC4 Hub Practice shell submission when changing tokenizer quote boundaries, variable expansion, pipe and redirect validation, or execution after parse errors in src/practice/engine/{parser,shell,commands}.ts.
---

# Shell and parser

For TypeScript parser/shell transition changes, run from the repository root:

```sh
bash formal/check.sh Shell
node --test tests/practice-shell.test.ts tests/practice-game.test.ts
```

`formal/check.sh` bootstraps checksum-pinned TLC 1.7.4 and Zulu JRE 21.0.8 on Linux x86_64 into `${XDG_CACHE_HOME:-$HOME/.cache}/hub-formal` (Bash, `curl`, `tar`, and `sha256sum`; first run needs network). Do **not** read `formal/Shell/{Shell.tla,Shell.cfg,view.mjs,charts.md}` on routine TypeScript changes unless TLC fails or modeled transitions changed.

## Code and step boundaries

Sync commit: `2b0c6c8c493a3fc1cc4fc2411d0c2d1edf099dbf`.

| Model | Implementation |
|---|---|
| `Submit`, `FreshShell` | `Shell.run` entry and `Shell` constructor in `src/practice/engine/shell.ts`; each sample starts on a fresh fixture. |
| `Tokenize` | `tokenize` in `src/practice/engine/parser.ts`; observe the quoted word's segment boundary or an unclosed quote. The model denotes a single-quoted literal segment with quotes to separate it from expandable text. |
| `Parse` | `parse` in `src/practice/engine/parser.ts`, after tokenization; all stages and redirect targets must be valid before any stage executes. |
| `ReturnParseError`, `Execute` | `Shell.run` error return (`code: 2`) and stage loop in `src/practice/engine/shell.ts`, `expandWord` in `src/practice/engine/parser.ts`, and `echo`, `ls`, and `cat` in `src/practice/engine/commands.ts`. `output` omits the trailing newline and abstracts listing contents. |

These are synchronous internal function/phase boundaries of one submission, not separately schedulable learner steps (`28` distinct states). Seven fixed input shapes cover double-quoted and single-quoted adjacency, one valid pipeline, missing stage, missing redirect target, and unclosed quote. `USER=cadet`, `USER_lab` absent; no other shell grammar, commands, stdin, redirection effects on valid input, tab-completion, `xray()` token chips, or nested scripts are proved. `tests/practice-shell.test.ts` and `tests/practice-game.test.ts` replay the behavior and vary variable names, suffixes, escaping, and malformed pipelines.

## Spec-only maintenance (`.tla` edits only)

Run `bash formal/check.sh Shell quotes` and `bash formal/check.sh Shell partial` **only when editing `formal/Shell/`**. Expect `ExpansionKeepsBoundaries` and `ParseBeforeEffects` violations respectively; a parser/tool error is not proof. Rerun `bash formal/check.sh Shell` afterwards. Replay any counterexample via `Game.run`, checking both `stdout` and whether `shell.revealed` changed. Do not relax invariants to make findings disappear. Regenerate `charts.md` and advance the sync commit only when modeled states or transitions change.
