# Architecture & file placement

Target architecture: **feature-based modular**. Every module is self-contained and does not
leak outside itself. Before applying the tree below, run the framework detector described in
`SKILL.md`; keep the framework's own routing/file-system conventions if the project is
Next/Nuxt/SvelteKit/Angular/React Native.

## Target directory tree

Create only the folders and files the task needs, not the whole tree.

```
src/
  main.tsx                      # Entry — ReactDOM.createRoot
  App.tsx                       # Root: Providers + Router

  router/                       # Central routing when the framework has no file routing
    index.tsx                   # createBrowserRouter
    routes.tsx                  # path → module view (lazy import)
    protected-route.tsx

  providers/
    app-provider.tsx            # QueryClientProvider, Theme, i18n

  modules/                      # FEATURE MODULES — self-contained
    <feature>/                  # layers: see "Layers inside a module"
      components/ hooks/ api/ utils/ types/ constants/ stores/ services/
      views/<feature>-page-view.tsx
                                # ❌ NO index.ts

  components/                   # SHARED across the whole app
    ui/                         # shadcn primitives (button, input, dialog…)
    layouts/                    # app shells
    common/                     # empty-state, error-state, loading-state

  hooks/                        # shared hooks/composables (use-debounce…)
    queries/                    # query hooks used by 2+ features only
  lib/                          # shared infrastructure: logger, utils, single-flight…
  api/                          # shared HTTP client, interceptors, error helpers
  config/                       # app/env/route/theme config
  constants/                    # shared constants
  types/                        # shared types
  styles/ or index.css          # global styles + @theme tokens
  assets/                       # images/ icons/ fonts/
```

## Rules for deciding "where does this file go"

Used by exactly one feature → `src/modules/<feature>/<layer>/`. Used by 2+ features or app-wide →
the matching shared folder in the tree above.

Unsure whether something is shared? → **put it in the module.** Promote it to shared once
there is a real second consumer, not on speculation.

## One feature's API setup lives in one module

Under `modules/<feature>/`: `api/<feature>.api.ts` (request + response mapping),
`api/<feature>.query-key.ts`, `hooks/use-*-query.hook.ts` (the only thing the UI calls), and
`types/<feature>.type.ts`.

- Do **not** split one feature's API setup across `src/api/`, `src/hooks/queries/`, and the
  module. Adding an endpoint should touch one module, not three shared directories.
- Only the **transport** is shared: the single HTTP client, interceptors, auth/refresh logic,
  error helpers, and the generic response envelope type live in `src/api` / `src/lib`. Feature
  endpoints never do.
- A second module genuinely needs the same endpoint → move the whole cluster (api + keys +
  hook + types) to shared in one change. Never leave an endpoint half-shared.
- Framework with its own server layer (Next route handlers/server actions, Nuxt `server/`,
  SvelteKit `+page.server.ts`) → keep the server file where the framework requires it, and keep
  the client-side cluster in the module.
- Exception: the repo already centralizes API files or query keys. Leave the existing ones where
  they are and place only *new* clusters in the module, unless the task is that refactor.

## Module boundaries

- A module **does not** import from `modules/<other>/`. If something must be shared, promote
  the common part to `src/lib` / `src/components/common` / `src/types`.
- A module **may** import from `src/components/ui`, `src/hooks`, `src/lib`, `src/config`,
  `src/constants`, `src/types`, `src/api`.
- `src/components/**` **must not** import from `src/modules/**`. The dependency direction goes
  one way only: shared ← module.
- `views/` is the only entry point a module exposes to the router.

## Layers inside a module

| Layer | May contain | Must not contain |
|---|---|---|
| `components/` | JSX, hook calls, event handling | direct fetching, multi-step orchestration |
| `views/` | component composition, screen layout | business logic |
| `hooks/` | state, effects, module API calls, data-fetching hooks/composables | JSX |
| `api/` | request/response + mapping | React, state |
| `lib/`, `utils/` | pure, testable functions | React, side effects, DOM |
| `stores/` | client state store/slice | server state (belongs in the data-fetching cache) |
| `services/` | multi-step orchestration | JSX |
| `types/`, `constants/` | declarations | logic |

## Naming & format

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
