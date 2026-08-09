# Coding rules

## 0. How to read this file

The code examples below come from one **Vite + React + TS + TanStack Query + Zustand +
Tailwind v4** repo. They illustrate the **principle**, not a required path. Before applying
anything, read `project-detection.md` and substitute these placeholders with whatever the
current repo actually uses:

| Placeholder | Meaning | Example in the origin repo |
|---|---|---|
| `<http-client>` | the repo's single HTTP client | `@/api/axios` |
| `<query-lib>` | detected data-fetching library | TanStack Query |
| `<store-lib>` | detected client state library | Zustand |
| `<logger>` | the repo's logger util | `@/lib/logger` |
| `<cn>` | helper for composing dynamic classes | `cn()` from `@/lib/utils` |
| `<ui-common>` | where Loading/Error/Empty states live | `src/components/common/` |
| `<env>` | how environment variables are read | `import.meta.env.VITE_*` |

General rule when a placeholder has no equivalent in the repo: **do not create one just to
satisfy a rule here.** Use the repo's existing convention, or the detected framework's
standard convention.

Sections 3 and 11 are React-specific. For another renderer, apply the equivalent principle
(Vue composable, Svelte rune/store, Angular signal + service) — do not translate React APIs
mechanically.

## 1. Naming & format

| Subject | Convention | Example |
|---|---|---|
| File | kebab-case | `chat-input.tsx`, `home-component.tsx`, `map-be-message-response.ts` |
| Hook | `use-*.hook.ts` | `use-chat-messages.hook.ts` |
| Store | `use-*.store.ts` | `use-chat.store.ts` |
| Type file | `*.type.ts` | `message.type.ts` |
| Constant file | `*.constant.ts` | `chat.constant.ts` |
| API file | `*.api.ts` | `chat.api.ts` |
| Query key file | `*.query-key.ts` | `chat.query-key.ts` |
| Test | `*.test.ts` next to the file under test | `timeline-order.test.ts` |
| Component symbol | PascalCase | `ChatInput`, `HomeComponent` |
| Constant | SCREAMING_SNAKE_CASE | `MAX_RETRY_COUNT` |
| Boolean | `is/has/should/can` prefix | `isConnected` |

Component filenames stay kebab-case even when the exported component symbol is PascalCase:
`home-component.tsx` exports `HomeComponent`.

That table is the origin repo's convention. If the current repo already has a different one
(Next uses `page.tsx`/`route.ts`, Angular uses `*.service.ts`) → **follow the repo**, do not
migrate it to this table.

Format: use the formatter configured in the repo (Prettier/Biome/ESLint stylistic) — run it,
do not format by hand. No formatter in the repo → match the surrounding file, and never
reformat files outside the task scope.

## 2. TypeScript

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

## 3. React components

- Function component + named export. No `React.FC`.
- A component only: reads props → calls hooks → renders. Logic longer than ~20 lines gets
  extracted into a hook/util.
- Never define a component inside another component (it loses identity → remounts).
- Props: declare an `interface XxxProps`; no long inline object types.
- Conditional rendering: early return; avoid ternaries nested more than one level.
- Lists: `key` is a stable id from the data, **never** the index.
- Effects: one purpose per `useEffect`, with cleanup and complete dependencies. Do not use
  `// eslint-disable-next-line react-hooks/exhaustive-deps` — fix the real dependency.
- Do not read/write the DOM directly unless required (scroll, measure), and then only via a ref.

## 4. Server state — detected data-fetching stack

Mandatory for every REST call: the UI never requests directly. Use the detected stack:

- TanStack Query/React Query → create a query key factory + `use-*.hook.ts`.
- SWR → create a key factory + fetcher/hook.
- Apollo/urql → use a query/mutation document + the repo's generated/typed hook if it has one.
- No data-fetching library yet → build a service/API layer first; never put requests in components.

```ts
// src/hooks/queries/query-keys.ts — declare the key first
export const keys = {
	brand: {
		all: ['brand'] as const,
		byLicense: (license: string) => [...keys.brand.all, 'by-license', license] as const,
	},
};

// <module>/api/brand.api.ts — request + mapping only
export async function getBrandByLicense(license: string): Promise<Brand> {
	const { data } = await axiosInstance.get<ApiResponse<Brand>>(`/client/brands/${license}`);
	if (!data?.element) throw new Error(`Empty brand response for license ${license}`);
	return data.element;
}

// <module>/hooks/use-brand-by-license-query.hook.ts — components only call this
export function useBrandByLicenseQuery(license: string) {
	return useQuery({
		queryKey: keys.brand.byLicense(license),
		queryFn: () => getBrandByLicense(license),
		enabled: Boolean(license),
	});
}
```

Rules:
- Every query key segment must be a **primitive** (string/number/boolean) so structural
  comparison stays stable. Serialize object filters into a string.
- Never build a query key / cache key inline in a component or hook — always via the
  factory/helper.
- Mutations must invalidate or update the correct cache namespace on success.
- **Realtime (Centrifugo / LiveKit) does not replace queries.** On an event, sync into the
  cache through the data-fetching library's API; do not keep a parallel copy of the state.
- No `useEffect` + HTTP client to fetch. Never store an API response in a client store.

## 5. Client state — detected store

- The client store holds **client state** only: UI state, session, feature flags, realtime
  data that has nowhere else to live. Never REST data that already lives in the server-state cache.
- Stores live at `<module>/stores/use-<name>.store.ts`.
- Select narrowly to limit re-renders: `useChatStore((s) => s.isOpen)`, **not**
  `const store = useChatStore()`.
- Actions live inside the store; never mutate store state from outside.

## 6. API layer

- One feature's API setup lives in **one** module: `api/*.api.ts`, `api/*.query-key.ts`, the
  `use-*.hook.ts` that wraps it, and its request/response types all sit under
  `modules/<feature>/`. Only the shared transport (`<http-client>`, interceptors, error
  helpers, response envelope type) stays global — see `architecture.md`.
- `<http-client>` is the **only** client — do not create new instances, do not scatter direct
  `fetch` calls. No central client in the repo → create one first, then every API file uses it.
- Each API function: takes typed parameters, returns a mapped domain type, and **throws** on
  failure (never silently returns `null`).
- A 200 response with an empty body → throw explicitly (see `getBrandByLicense` in section 4).
- BE → domain mapping lives in `api/` or `utils/map-*.ts`, never in a component.
- Read error codes through **one** shared helper (`isNotFoundApiError`, `readApiErrorStatus`…),
  not by reaching into `error.response.status` all over the codebase.

## 7. Styling

- Styling must follow the detected system:
  - Tailwind **v4** → tokens declared in the global CSS `@theme` block. If the repo has no
    `tailwind.config.js`, **do not create one**.
  - Tailwind **v3** → tokens in `theme.extend` of `tailwind.config.*`.
  - CSS-in-JS (styled-components/emotion) → tokens via the theme object + `ThemeProvider`.
  - CSS Modules / SCSS → CSS variables in a shared token file.
- Colors: always use tokens (`bg-primary`, `text-foreground`, `var(--color-primary)`).
  **Never** hardcode hex or arbitrary colors (`bg-[#12214d]`). Need a new color → add the token
  first, named by **role** (`--color-muted-foreground`), not by hue (`--color-blue-2`).
- Dynamic classes: use `<cn>` (clsx + tailwind-merge or equivalent), never manual string
  concatenation.
- Inline `style={{}}` is for **runtime** values only (menu coordinates, progress animation).
  Static coordinates/spacing belong in classes.
- Do not create new `.css` files. Accepted exceptions: complex keyframes,
  `env(safe-area-inset-*)`, browser hacks. Put a comment at the top explaining why.
- A pattern repeated many times → `@apply` in a CSS layer, or a `cva` variant for the component.

## 8. Logging

```ts
// Example where <logger> is the origin repo's @/lib/logger
import { createLogger } from '@/lib/logger';
const log = createLogger('chat-connection');
log.debug('resync', { attempt });   // silent by default, enable: localStorage.chat_debug = '1'
log.warn('socket dropped');          // always visible in dev, stripped from prod builds
```

- Repo has a `<logger>` → use it. `console.*` is usually blocked by ESLint
  (`no-console: error`) with the logger file as the only exemption. **Do not add new exemptions.**
- Repo has no logger and does not enable `no-console` → `console.warn`/`console.error` are
  acceptable; do not build a logger util just to satisfy this rule.
- Scope names are kebab-case and describe a business area.
- `debug`/`info` for diagnostics, `warn`/`error` for genuine anomalies. Never log inside a
  render loop.

## 9. Loading / error / empty states

- With a data-fetching library in place, use that library's loading/error/data state — do not
  build your own `loading` flag with `useState`.
- Use the shared components in `<ui-common>` (`LoadingState`, `ErrorState`, `EmptyState`).
  If they do not exist yet, create them there rather than writing the second inline copy.
- Every data-fetching screen must handle all **three** states. Never leave a blank UI on error.
- User-facing errors: a localized message via the repo's toast library or `ErrorState`, never
  the raw error message.

## 10. Display strings & i18n

The decision lives in the **Display strings (i18n)** block of `project-detection.md` — settled
at install time (answered by the user) or inferred from dependencies and locale folders.
Read it before writing any display string.

**`i18n in use: yes`**

- Never hardcode a display string. Use the detected i18n library's API (`useTranslation()`,
  `$t()`, `next-intl`…) with a key in the repo's locale directory.
- Keys follow a hierarchical namespace: `chat.input.placeholder`.
- Adding a key means adding it to **every** locale listed in the detection.

**`i18n in use: no`**

- Write strings inline, in the **codebase language** recorded in the detection (for example
  `vi` → write Vietnamese; do not default to English).
- Match the surrounding strings: same voice, same level of formality, same capitalization and
  punctuation conventions.
- **Do not** install an i18n library, create a locale directory, or wrap strings in a `t()`
  helper — that is out of scope unless the user asks for it directly.
- If the detection reports `low`/`unknown` confidence, open a few nearby files to see which
  language existing strings use before writing new ones. Do not guess.

## 11. Performance

- `React.memo` for items in long lists (`message-item`), together with stable callbacks via
  `useCallback` and derived values via `useMemo`.
- Never create a new object/array/function inline as a prop for a memoized component.
- Effects must not cause fetch waterfalls — parallelize through the repo's data-fetching layer.
- Long lists (message list, chat history) → consider virtualization.
- Large components → split them to limit re-render scope; keep state as close to its use as possible.
- Heavy imports (emoji picker, LiveKit, lottie) → `lazy()` + `Suspense`.

## 12. Tests

Use the **detected test stack** (`testing:` in `project-detection.md`) and the commands in the
Validation commands block. Do not add a new test runner to a repo that already has one.

- Test file location: follow the repo. No precedent → put `*.test.ts` **next to** the file
  under test.
- Highest priority: **pure functions** in `utils/`/`lib/` (response mapping, sort/merge, policy
  checks) — high ROI because they do not depend on the UI framework or the DOM.
- New branching logic → write the test at the same time, not later.
- E2E (Playwright/Cypress if detected): locate by role/label, never brittle CSS selectors.
- Fixing a bug → add a test reproducing it **before** the fix.
- No test stack in the repo at all → say so explicitly in your report; do not install a new
  library unless the task asks for it.

## 13. Security & environment

- Never commit secrets. Environment variables go through `<env>` — the mechanism the detected
  framework actually uses (`import.meta.env.VITE_*` for Vite, `process.env.NEXT_PUBLIC_*` for
  Next, `PUBLIC_*` for SvelteKit…) — and get declared in `.env.example`.
- Only use a public prefix for values that are genuinely safe to expose to the client.
  Server-side secrets never carry a public prefix.
- Never log tokens, PII, or user message content.
- Server-supplied HTML must be sanitized before rendering; no `dangerouslySetInnerHTML` (or
  `v-html`, `{@html}`) with unsanitized data.

## 14. Git

- Commit messages may be in any language the team uses, with a type prefix: `fix:`, `feat:`,
  `refactor:`, `chore:`, plus a task id if there is one (`#287`). If the repo already has a
  different convention (Conventional Commits scopes, gitmoji…) → follow the repo.
- Never commit build output (`dist/`, `.next/`, `build/`…) or scratch files.
- If the repo has git hooks (`pre-commit`/`pre-push`) and one fails, fix the cause —
  **do not** bypass with `--no-verify`.
