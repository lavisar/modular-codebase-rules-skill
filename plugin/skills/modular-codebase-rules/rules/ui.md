# UI rules

Paths and imports in the examples come from one Vite + React + TanStack Query repo. Use this
repo's own equivalents from `project-detection.md`; if it has none, do not create one just to
satisfy a rule.

The components and performance sections are React-specific. For another renderer, apply the
equivalent principle (Vue composable, Svelte rune/store, Angular signal + service) — do not
translate React APIs mechanically.

## React components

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

## Styling

- Styling must follow the detected system:
  - Tailwind **v4** → tokens declared in the global CSS `@theme` block. If the repo has no
    `tailwind.config.js`, **do not create one**.
  - Tailwind **v3** → tokens in `theme.extend` of `tailwind.config.*`.
  - CSS-in-JS (styled-components/emotion) → tokens via the theme object + `ThemeProvider`.
  - CSS Modules / SCSS → CSS variables in a shared token file.
- Colors: always use tokens (`bg-primary`, `text-foreground`, `var(--color-primary)`).
  **Never** hardcode hex or arbitrary colors (`bg-[#12214d]`). Need a new color → add the token
  first, named by **role** (`--color-muted-foreground`), not by hue (`--color-blue-2`).
- Dynamic classes: use the repo's class helper, e.g. `cn()` (clsx + tailwind-merge or equivalent), never manual string
  concatenation.
- Inline `style={{}}` is for **runtime** values only (menu coordinates, progress animation).
  Static coordinates/spacing belong in classes.
- Do not create new `.css` files. Accepted exceptions: complex keyframes,
  `env(safe-area-inset-*)`, browser hacks. Put a comment at the top explaining why.
- A pattern repeated many times → `@apply` in a CSS layer, or a `cva` variant for the component.

## Loading / error / empty states

- With a data-fetching library in place, use that library's loading/error/data state — do not
  build your own `loading` flag with `useState`.
- Use the shared state components, e.g. in `src/components/common/` (`LoadingState`, `ErrorState`, `EmptyState`).
  If they do not exist yet, create them there rather than writing the second inline copy.
- Every data-fetching screen must handle all **three** states. Never leave a blank UI on error.
- User-facing errors: a localized message via the repo's toast library or `ErrorState`, never
  the raw error message.

## Display strings & i18n

Read the **Display strings (i18n)** block of `project-detection.md` first and follow its rule.

- i18n in use → use the detected library's API; keys are hierarchical: `chat.input.placeholder`.
- Not in use → match nearby strings: same language, voice, formality, and punctuation.

## Performance

- `React.memo` for items in long lists (`message-item`), together with stable callbacks via
  `useCallback` and derived values via `useMemo`.
- Never create a new object/array/function inline as a prop for a memoized component.
- Effects must not cause fetch waterfalls — parallelize through the repo's data-fetching layer.
- Long lists (message list, chat history) → consider virtualization.
- Large components → split them to limit re-render scope; keep state as close to its use as possible.
- Heavy imports (emoji picker, LiveKit, lottie) → `lazy()` + `Suspense`.
