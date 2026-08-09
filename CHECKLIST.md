# Checklist before reporting done

Run through all of it. Anything that fails gets fixed before you report — do not report
"done, just a small X left".

## Commands to run

Take the real commands from the **Validation commands** block in `project-detection.md`.
It already resolves them against the repo's package manager and `package.json` scripts.
Do not guess `npm run …`.

```bash
<lint>        # must be 0 errors
<typecheck>   # must be 0 errors
<test>        # if any test is related to the change
```

- A command detected as `null` means the repo has no such script — **skip that check**
  instead of inventing a command.
- Changed build config or dependencies → also run `<build>`.
- Monorepo or task runner (turbo, nx) → run through that runner for the affected package.

## Architecture

- [ ] New files sit in the right place per `architecture.md` and the detected framework's conventions
- [ ] No new barrel export (`index.ts`)
- [ ] Imports use the repo's configured alias (`@/`, `~/`, `$lib`…), no `../../` climbing
- [ ] No cross-module import `modules/a` → `modules/b`
- [ ] A feature's API setup (api file, query keys, data-fetching hook, request/response types)
      sits in that feature's module, not spread across shared directories — only the shared
      HTTP client/interceptors/error helpers stay global
- [ ] Shared directories do not import back from feature/module directories
- [ ] New files ≤ 400 lines; no god file grew further

## Code

- [ ] No `console.*` — use the repo's logger util (none exists → `console` is acceptable)
- [ ] No new `any`, no `as` to silence a type error, no `!` non-null assertion
- [ ] No new `eslint-disable` / `@ts-ignore` / `@ts-expect-error`
- [ ] Components never call the HTTP client directly (component → hook/composable/service → api)
- [ ] New REST calls go through the detected data-fetching layer, with keys declared via a factory/helper
- [ ] Mutations invalidate/update the correct cache namespace on success
- [ ] Client store holds no server state
- [ ] Effects have cleanup and complete dependencies
- [ ] File/hook/type names follow the repo's naming convention

## UI

- [ ] No hardcoded colors — use tokens from the detected styling system (`var(--color-*)`, theme tokens…)
- [ ] No new `.css` file (except keyframes/safe-area, with a comment explaining why)
- [ ] Dynamic classes go through the repo's helper (`cn()`, `clsx`…), not manual string concatenation
- [ ] Display strings follow the **Display strings (i18n)** block of `project-detection.md`:
      `yes` → i18n key added to every locale · `no` → written inline in the codebase's own
      language, with no new i18n library
- [ ] Every data-fetching screen handles loading / error / empty
- [ ] List `key` is a stable id from the data, never the index

## Quality

- [ ] Branching logic has a unit test
- [ ] Server-supplied HTML is sanitized before rendering
- [ ] No token / PII / user message content in logs
- [ ] No secrets, build output directories, or scratch files committed
- [ ] The diff contains only in-scope changes — no drive-by reformatting or renaming

## Reporting

- [ ] State which files changed and why
- [ ] State what you did **not** do and why (if anything)
- [ ] If tests or lint fail, say so plainly with the output — do not hide it
