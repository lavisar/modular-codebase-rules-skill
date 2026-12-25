# TypeScript, logging, security & git rules

## TypeScript

- `strict: true` — do not loosen it.
- No new `any`. Use `unknown` + narrowing, or a generic. `AxiosError<unknown>` instead of
  `AxiosError<any>`.
- No `as` to silence a type error. If a cast is unavoidable, write a type guard:
  ```ts
  function isFormMessage(m: Message): m is FormMessage {
  	return m.type === 'form' && typeof m.formId === 'string';
  }
  ```
- Prefer `type` for unions/mapped types, `interface` for object shapes meant to be extended.
- No `enum` — use an `as const` object + `keyof typeof`.
- Export shared types from `*.type.ts`; do not scatter shared types across component files.
- No `!` non-null assertion; handle the `undefined` branch explicitly.

## Logging

- Repo has a logger util → use it. `console.*` is usually blocked by ESLint
  (`no-console: error`) with the logger file as the only exemption. **Do not add new exemptions.**
- Repo has no logger and does not enable `no-console` → `console.warn`/`console.error` are
  acceptable; do not build a logger util just to satisfy this rule.
- Scope names are kebab-case and describe a business area.
- `debug`/`info` for diagnostics, `warn`/`error` for genuine anomalies. Never log inside a
  render loop.

## Security & environment

- Never commit secrets. Environment variables go through the mechanism the detected
  framework actually uses (`import.meta.env.VITE_*` for Vite, `process.env.NEXT_PUBLIC_*` for
  Next, `PUBLIC_*` for SvelteKit…) — and get declared in `.env.example`.
- Only use a public prefix for values that are genuinely safe to expose to the client.
  Server-side secrets never carry a public prefix.
- Never log tokens, PII, or user message content.
- Server-supplied HTML must be sanitized before rendering; no `dangerouslySetInnerHTML` (or
  `v-html`, `{@html}`) with unsanitized data.

## Git

- Follow the repo's commit convention. None → prefix with `fix:`, `feat:`, `refactor:`, or
  `chore:`, plus the task id if there is one (`#287`).
- Never commit build output or scratch files.
- A failing git hook → fix the cause; **do not** bypass with `--no-verify`.
