---
name: modular-codebase-rules
description: Token-efficient, framework-aware coding rules for AI coding agents. Use before creating files, adding components/hooks/API calls/stores/tests, changing styling, or refactoring source code. The skill detects the current framework and tooling, then applies only the relevant modular architecture, naming, state, API, styling, testing, and validation rules.
---

# Modular Codebase Rules

## 1. Size the task

**Small edit** — a fix or tweak inside existing files, with no new source file (a test does not
count), API call, store, or dependency:

- Do not open the other files of this skill, except the i18n block of `project-detection.md` when adding a display string.
- Match the surrounding code. Bug fix → if that code already has a test file, add a case there; if not, just say so.
- Validate with the scripts that exist in `package.json`.

**Anything larger** — read `project-detection.md` (section 3) and every matching row below
together, in one parallel batch:

| The task involves | Read |
|---|---|
| A new module, moved files, or no sibling file to copy placement and naming from | `architecture.md` |
| API calls, query/mutation hooks, stores | `rules/data.md` |
| Components, styling, loading/error states, display strings, render performance | `rules/ui.md` |
| Writing new test files | `rules/tests.md` |
| Type modelling, logging, env vars/secrets, commits | `rules/code-style.md` |

The detection report already covers the stack and scripts, so do not open `package.json` or config
files to rediscover them. Read one existing module as the pattern, plus the files you will change.

## 2. Always

- Follow the detected framework/router/build conventions; never force React/Vite patterns onto Next, Nuxt, Angular, SvelteKit, React Native, or unknown stacks.
- Keep feature-specific code inside the feature/module. Promote shared code only after a real second consumer.
- Keep UI/components out of direct HTTP calls. Route through hook/composable/service → API/client.
- Keep one feature's API file, query keys, data-fetching hook, and request/response types inside that feature's module. Only the HTTP client, interceptors, and error helpers are global.
- Keep server state in the detected data-fetching cache, not in client stores.
- No new barrel exports unless the repo already requires them.
- No new `any`, no `as` or `!` to silence a type error, no `console.*` when the repo has a logger.
- Import through the repo's alias, no `../../` climbing. No new `eslint-disable` / `@ts-ignore`.
- Keep new files under 400 lines and diffs scoped: no drive-by reformatting or renaming.
- Never add a library, logger, i18n system, or test runner just to satisfy a rule. If a path or tool named in these rules does not exist here, follow the repo's own convention.

## 3. Detection report

`project-detection.md` describes the stack. Its **Display strings (i18n)** block is authoritative for
user-facing text, and its **Validation commands** are the exact commands to run; `null` means the
repo has no such script, so skip that check.

It is at `.agents/skills/modular-codebase-rules/project-detection.md` when this skill was installed into
the project. Not there → run this skill's own detector once and use what it prints as the report:

```bash
node <folder of this SKILL.md>/scripts/detect-framework.mjs --cwd "$PWD" --format markdown
```

There, but stale after a dependency/lockfile/tooling change → run the same with `--write` instead of
`--format markdown`. Do not pass `--i18n` yourself; a refresh keeps the user's answer.

## 4. Before reporting

- Run the detected lint and typecheck, plus tests related to the change; add build if config or dependencies changed. Run them through `node <folder of this SKILL.md>/scripts/run-quiet.mjs <command>` to keep long logs out of context. Fix what fails.
- Report which files changed, what you did not do, and any failure with its output.
