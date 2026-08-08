# Known technical debt — status

This file is the legacy backlog of the origin repo that produced this skill. For any other
project, **do not apply the paths/items below if the corresponding files do not exist**. Use
this file only as an example of how to handle known debt, or when you are actually working in
the repo that has these paths.

Source: `review/review.md` (2026-07-24). The **Status** column was re-checked against the code
on **2026-08-07**. Agents use this file to (a) avoid re-reporting what is already fixed, and
(b) avoid making unfixed items worse.

## Status of all 14 items

| # | Item | Level | Status 2026-08-07 |
|---|---|:--:|---|
| 1 | Feature-based modularization | 🔴 | **Worse** — `chat-container.tsx` 4210 → **4994** lines |
| 2 | Separate shared vs feature code | 🟡 | Progress — `message-reactions`, `image-preview-modal` moved out of `src/components`; `landing/` still shared |
| 3 | React Query for server state | 🔴 | **Good progress** — `src/hooks/queries/` exists (query-keys, brand/config/message queries, conversation/message mutations). Many manual fetches remain |
| 4 | Standardize the API layer | 🟡 | Progress — added `api-error-shape.ts`, `form-content-policy.ts`. `greeting-service.ts` still 1119 lines |
| 5 | Shared theme/colors | 🟡 | Not done — hex still hardcoded in `landing/*.css` |
| 6 | Duplicated code | 🟡 | Not reviewed — waiting on the god file split |
| 7 | Loose CSS | 🟡 | Unchanged — **2353 lines** of hand-written CSS |
| 8 | Separate UI ↔ business logic | 🔴 | Not done — logic still lives in the god file |
| 9 | Restrict `any` | 🟢 | **Fixed** — `no-explicit-any: 'warn'` enabled in `eslint.config.js` |
| 10 | Naming convention | 🟢 | **Fixed** — `formContent.ts` → `form-content.ts` |
| 11 | Loading/error/empty states | 🟡 | Not done — no `src/components/common/` yet |
| 12 | Lint/format/pre-commit | 🟡 | Partial — ESLint is solid, `logger` chokepoint exists. **Still missing Prettier + lint-staged + `.husky/pre-commit`** (only `pre-push` runs the build) |
| 13 | Tests | 🔴 | **Worse** — the 2 old tests were deleted; **0 test files** now |
| 14 | Performance | 🔴 | Not done — `chat-container` re-render risk is high |

## God files — rules for touching them

| File | Lines | Rule |
|---|--:|---|
| `src/modules/chat/components/chat-container.tsx` | 4994 | **Do not add new logic to this file.** Extract a hook into `modules/chat/hooks/` and call it. Bug fixes stay in place, with a small diff |
| `src/modules/chat/components/message-item.tsx` | 1745 | Sanitize/parse helpers must move to `modules/chat/utils/`; no new helpers in the file |
| `src/modules/chat/services/greeting-service.ts` | 1119 | New functions → their own service/util file |
| `src/api/centrifuge-v2.ts` | 890 | In-place fixes only |
| `src/api/chat.ts` | 733 | New APIs → `modules/<feature>/api/*.api.ts` |

Split direction for `chat-container.tsx` (when a refactor task exists): by business area —
`connection`, `message-sync`, `scroll`, `greeting`, `live-support` — one custom hook plus a
sub-component each. Target: every file under 400 lines.

## CSS to review (2353 lines)

| File | Lines | Note |
|---|--:|---|
| `src/modules/chat/components/feedback-rating-demo/demo-styles.css` | 912 | Review this one first |
| `src/index.css` | 514 | The `@theme` token block is fine, keep it |
| `src/components/landing/mobile-view.css` | 475 | ~20 hardcoded colors |
| `src/components/landing/desktop-view.css` | 324 | Many rules duplicated from mobile |
| `src/modules/chat/components/feedback-rating-interactive.css` | 128 | |

## Leftover barrel exports (do not extend, do not create new ones)

- `src/i18n/index.ts`
- `src/modules/chat/faq-bot/index.ts`
- `src/modules/chat/components/feedback-rating-demo/index.ts`

## Priorities

| Priority | Items | Work |
|:--:|---|---|
| 🔴 P0 | 13 | Restore unit tests for `modules/chat/utils/*` |
| 🔴 P0 | 1, 8, 14 | Split `chat-container.tsx` + `message-item.tsx` |
| 🔴 P0 | 3 | Move the remaining manual fetches to React Query |
| 🟡 P1 | 12 | Prettier + lint-staged + `.husky/pre-commit` |
| 🟡 P1 | 2, 4, 5, 7 | `landing/` → module · split `greeting-service` · color tokens · reduce CSS |
| 🟡 P1 | 11 | `src/components/common/` for loading/error/empty |
| 🟢 P2 | 6, 9 | DRY review after the split · raise `no-explicit-any` to `error` |

Full detail per item: `review/review.md`.
