---
name: modular-codebase-rules
description: Token-efficient, framework-aware coding rules for AI coding agents including Codex, Claude, Gemini, Cursor, Copilot, Windsurf, Cline, Roo, DeepSeek, Qwen, and similar agents. Use before creating files, adding components/hooks/API calls/stores/tests, changing styling, or refactoring source code. The skill detects the current framework and tooling, then applies only the relevant modular architecture, naming, state, API, styling, testing, and validation rules.
---

# Modular Codebase Rules

Use this as a small router, not a full manual. Load deeper files only when the task needs them.

## Required First Step

At the project root, inspect existing framework signals. Prefer the saved project-local detection if present:

```bash
cat .agents/skills/modular-codebase-rules/project-detection.md
```

If missing, or stale after a dependency/lockfile/tooling change, refresh the cache with `--write`:

```bash
node .agents/skills/modular-codebase-rules/scripts/detect-framework.mjs --cwd "$PWD" --write
```

If installed globally:

```bash
modular-codebase-rules detect --cwd "$PWD" --write
```

Drop `--write` (add `--format markdown` or `--format json`) for a one-off read that leaves
the cache untouched.

The report's **Display strings (i18n)** block is authoritative for any user-facing text. It
records whether this repo routes strings through i18n — answered by the user during install,
not guessed — and, when it does not, which natural language the codebase already writes in.
Write new strings in that language rather than defaulting to English, and never add an i18n
library to a repo that answered "no".

The detection report includes a **Validation commands** block resolved against the repo's
package manager and `package.json` scripts. Use those exact commands wherever `checklist.md`
shows a `<lint>` / `<typecheck>` / `<test>` / `<build>` placeholder. A `null` entry means the
repo has no such script — skip that check rather than inventing a command.

## Apply Rules

Always:

- Follow the detected framework/router/build conventions; never force React/Vite patterns onto Next, Nuxt, Angular, SvelteKit, React Native, or unknown stacks.
- Keep feature-specific code inside the feature/module. Promote shared code only after a real second consumer.
- Keep UI/components out of direct HTTP calls. Route through hook/composable/service → API/client.
- Keep one feature's whole API setup — API file, query keys, data-fetching hook, request/response types — inside that feature's module. Only the shared HTTP client, interceptors, and error helpers stay global.
- Keep server state in the detected data-fetching cache, not in client stores.
- Avoid new barrel exports unless the repo already requires them.
- Keep files small, diffs scoped, types explicit, and validation commands aligned with the detected package manager.

Read deeper only when relevant:

| Need | File |
|---|---|
| New/moved files, module boundaries | `architecture.md` |
| Hooks, API, stores, styling, tests, naming | `coding-rules.md` |
| Final response, commit, PR readiness | `checklist.md` |
| Known legacy debt for the original repo only | `review-backlog.md` |

`architecture.md` and `coding-rules.md` illustrate their rules with examples from one
Vite + React + TanStack Query + Zustand + Tailwind v4 repo. Treat concrete paths, imports,
and commands there as *examples of the principle*, not as required identifiers — `coding-rules.md`
section 0 maps each one to a placeholder you resolve from the detection report.

If a referenced file/path does not exist in the current repo, ignore that repo-specific rule and use the detected framework convention. Never introduce a library, logger, i18n system, or test runner that the repo does not already have, just to satisfy a rule.
