# Architecture & file placement

Target architecture: **feature-based modular**. Every module is self-contained and does not
leak outside itself. Before applying the tree below, run the framework detector described in
`SKILL.md`; keep the framework's own routing/file-system conventions if the project is
Next/Nuxt/SvelteKit/Angular/React Native.

## Target directory tree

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
    chat/
      components/               # chat-specific UI
      hooks/                    # chat-specific logic/state (use-*.hook.ts)
      api/                      # module API calls + query keys
        chat.api.ts
        chat.query-key.ts
      lib/ | utils/             # pure helpers (format, map)
      types/                    # *.type.ts
      constants/                # *.constant.ts
      stores/                   # client state store (use-*.store.ts)
      services/                 # multi-step orchestration
      views/                    # composes components into a screen
        chat-page-view.tsx
                                # ❌ NO index.ts
    <feature>/                  # same structure, repeated

  components/                   # SHARED across the whole app
    ui/                         # shadcn primitives (button, input, dialog…)
    layouts/                    # app shells
    common/                     # empty-state, error-state, loading-state

  hooks/                        # shared hooks/composables (use-debounce…)
    queries/                    # ⚠ currently the central home for query keys + query hooks
  lib/                          # shared infrastructure: logger, utils, single-flight…
  api/                          # ⚠ currently the central home for the axios client + API calls
  config/                       # app/env/route/theme config
  constants/                    # shared constants
  types/                        # shared types
  styles/ or index.css          # global styles + @theme tokens
  assets/                       # images/ icons/ fonts/
```

## Reality vs target (do not confuse them)

| Current reality | Target | How to handle it |
|---|---|---|
| API calls centralized in `src/api/*.ts` | `modules/<feature>/api/*.api.ts` | **New** files go in the module. Leave old files alone until a deliberate refactor |
| Query keys centralized in `src/hooks/queries/query-keys.ts` | `<module>/api/*.query-key.ts` | **Keep adding keys to the central file** until the whole cluster is split out — one source of truth matters more than the ideal location |
| No `src/router/` yet — routes live in `App.tsx` | `src/router/` | Split it out only when the task requires it |
| Only one module: `modules/chat` | many modules | A new feature gets a new module; do not stuff it into `chat` |
| `src/components/landing/` is feature-specific | `src/modules/landing/` | Known technical debt (backlog #2) |
| 3 leftover `index.ts` barrels | 0 barrels | Do not create new ones; do not extend the old ones |

## Rules for deciding "where does this file go"

```
Used by exactly one feature?
├─ YES → src/modules/<feature>/<layer>/
└─ NO (2+ features, or app-wide)
   ├─ UI primitive with no business logic   → src/components/ui/
   ├─ reusable state UI                     → src/components/common/
   ├─ layout shell                          → src/components/layouts/
   ├─ pure hook not tied to a feature       → src/hooks/
   ├─ pure function / infrastructure        → src/lib/
   ├─ shared type                           → src/types/
   └─ constant / configuration              → src/constants/ | src/config/
```

Unsure whether something is shared? → **put it in the module.** Promote it to shared once
there is a real second consumer, not on speculation.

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
