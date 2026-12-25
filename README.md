# Modular Codebase Rules Skill

[![npm downloads](https://img.shields.io/npm/dm/modular-codebase-rules-skill.svg)](https://www.npmjs.com/package/modular-codebase-rules-skill)
[![npm total downloads](https://img.shields.io/npm/dt/modular-codebase-rules-skill.svg)](https://www.npmjs.com/package/modular-codebase-rules-skill)
[![npm version](https://img.shields.io/npm/v/modular-codebase-rules-skill.svg)](https://www.npmjs.com/package/modular-codebase-rules-skill)
[![license](https://img.shields.io/npm/l/modular-codebase-rules-skill.svg)](https://www.npmjs.com/package/modular-codebase-rules-skill)

## Install

As a Claude Code plugin (Claude Code 2.1.275 or later):

```text
/plugin install modular-codebase-rules --marketplace lavisar/modular-codebase-rules-skill
```

For any agent, or to keep the rules in the repository, use the installer below. Pick one of the two
for a project, not both.

Run directly with `npx`:

```bash
npx modular-codebase-rules-skill install
```

Run directly from GitHub:

```bash
npx github:lavisar/modular-codebase-rules-skill install
```

Install into another project:

```bash
npx modular-codebase-rules-skill install --cwd /path/to/project
```

Install into another project from GitHub:

```bash
npx github:lavisar/modular-codebase-rules-skill install --cwd /path/to/project
```

Pin i18n behavior explicitly:

```bash
npx modular-codebase-rules-skill install --i18n yes
npx modular-codebase-rules-skill install --i18n no
```

For CI or fully non-interactive installs, `npx --yes` answers npm's package download prompt,
while `install --yes` accepts this installer's defaults:

```bash
npx --yes modular-codebase-rules-skill install --yes
```

Or install globally:

```bash
npm install -g modular-codebase-rules-skill
```

Then use:

```bash
modular-codebase-rules install
```

## What It Does

Installs a project-local AI coding skill into `.agents/skills/modular-codebase-rules/`.
The generated agent pointer files make AI coding agents read the skill before coding, detect
the current frontend stack, and apply modular architecture, naming, API, state, styling,
i18n, and validation rules that match the project.

## Supported Agents

By default, the installer keeps the target repo quiet: it writes one root pointer file,
`AGENTS.md`, and stores the full rule pack under `.agents/skills/modular-codebase-rules/`.
In an interactive terminal, the installer shows a checkbox list so you can choose only the
agent adapters this repo actually uses.

Generate every best-effort adapter only when the repo needs them:

```bash
npx modular-codebase-rules-skill install --agents all
```

Generate only specific adapters in CI or scripts:

```bash
npx modular-codebase-rules-skill install --agents codex,cursor,claude
```

In `--agents all` mode, the installer writes lightweight pointer files for common AI coding
agents:

- Codex / OpenAI coding agents: `AGENTS.md`
- Claude Code: `CLAUDE.md`
- Gemini: `GEMINI.md`, `.gemini/GEMINI.md`
- Cursor: `.cursor/rules/modular-codebase-rules.mdc`
- GitHub Copilot: `.github/copilot-instructions.md`
- Windsurf: `.windsurfrules`
- Cline: `.clinerules/modular-codebase-rules.md`
- Roo: `.roo/rules/modular-codebase-rules.md`
- DeepSeek: `DEEPSEEK.md`
- Qwen: `QWEN.md`
- Generic agents: `AI_RULES.md`, `CONVENTIONS.md`

Support is best-effort: each agent decides which instruction files it reads, but the package
generates the most common project-level entrypoints.

## Supported Frameworks And Tooling

The detector recognizes common frontend stacks:

- Frameworks: Next.js, Nuxt, Angular, SvelteKit, Remix, Vite, Expo, React Native, Astro
- Renderers: React, Vue, Svelte, Angular
- Languages: TypeScript, JavaScript
- Styling: Tailwind CSS v4/v3, CSS tooling, styled-components, Emotion, CVA, tailwind-merge
- Server state: TanStack Query, SWR, Apollo Client, urql, axios-based API layers
- Client state: Zustand, Redux, Jotai, Recoil, Pinia
- Routing: Next, Nuxt, SvelteKit, Angular router, React Router, Vue Router
- Tests: Vitest, Jest, Playwright, Cypress, Testing Library
- Package managers: npm, pnpm, yarn, bun
- i18n: i18next, react-i18next, next-intl, next-i18next, vue-i18n, nuxt-i18n,
  Angular localize, svelte-i18n, Lingui, FormatJS, Intlayer, Paraglide

Unknown stacks are still supported with universal modularity rules.

## What Gets Installed

The rule pack is copied into:

```text
.agents/skills/modular-codebase-rules/
```

That folder contains:

```text
SKILL.md
project-detection.md
project-detection.json
architecture.md
rules/data.md
rules/ui.md
rules/tests.md
rules/code-style.md
scripts/detect-framework.mjs
scripts/run-quiet.mjs
```

The root-level `AGENTS.md` block holds the core rules, enough for fixes and for features that can
copy a sibling module. It points to `SKILL.md` for larger work.

## How It Works

1. The installer detects the project framework, package manager, state libraries, styling
   system, i18n setup, and validation commands.
2. Detection is cached in:

   ```text
   .agents/skills/modular-codebase-rules/project-detection.md
   ```

3. `AGENTS.md` is generated or updated with a marked block. Use `--agents all` when the repo
   needs Claude, Gemini, Cursor, Copilot, Windsurf, Cline, Roo, DeepSeek, Qwen, or generic
   adapter files too.
4. For fixes and ordinary features, the agent works from that block alone.
5. For cross-module refactors, new stores, auth/env work, or a repo with no module to copy, it
   reads `SKILL.md`, which names the topic files that match the task.

## Estimated Token Cost

Rough estimates at ~4 bytes per token. Actual counts vary by tokenizer and by how large
`project-detection.md` grows for your repo.

| File | Size | ~Tokens | Read when |
|---|--:|--:|---|
| `AGENTS.md` (core rules) | 1.8 kB | ~450 | Always |
| `SKILL.md` | 3.8 kB | ~940 | Refactors, new stores, auth/env, no sibling module to copy |
| `project-detection.md` | ~1.5 kB | ~380 | With `SKILL.md` |
| `architecture.md` | 6.1 kB | ~1,530 | New modules, moved files, naming |
| `rules/data.md` | 3.4 kB | ~850 | API calls, query hooks, stores |
| `rules/ui.md` | 4.0 kB | ~990 | Components, styling, UI states, display strings |
| `rules/tests.md` | 0.9 kB | ~220 | Writing new test files |
| `rules/code-style.md` | 2.1 kB | ~540 | Type modelling, logging, env/secrets, commits |
| **Whole pack** | **23.6 kB** | **~5,900** | Rarely needed at once |

Measured cost per task, mean of 3 runs with Sonnet (`npm run eval -- --runs 3`):

| Task | Without | With |
|---|--:|--:|
| Fix a small bug | $0.027 | $0.037 |
| Add a component | $0.057 | $0.070 |
| Add an API screen | $0.075 | $0.100 |
| Find and fix, by screen name (31 modules) | $0.032 | $0.050 |
| Find and fix, by route | $0.071 | $0.058 |
| Find and fix, by endpoint | $0.056 | $0.048 |
| Fix a bug and run a test suite with a long log | $0.096 | $0.064 |
| **Sum** | **$0.414** | **$0.427** |

Small tasks in a small repo cost more with the rules; the task with a long test log costs less,
because `run-quiet.mjs` keeps the log out of context. The rules also buy consistency: 57/57
convention checks passed with them and 49/57 without. Three runs is a small sample.

### Settings that also cut tokens

The rules cannot control these; set them in your agent:

- Use a smaller model or lower reasoning effort for searches and simple fixes.
- Start a new session for each feature, carrying over a short summary of decisions.
- Turn off MCP servers the project does not need.
- Process large data or logs with a script and give the agent only the summary.

## Refresh Detection

Refresh after changing dependencies, lockfiles, framework config, i18n setup, or scripts:

```bash
modular-codebase-rules detect --cwd "$PWD" --write
```

The i18n answer given at install time survives a refresh. Pass `--i18n yes|no` to change it, or
`--i18n auto` to discard it and infer again.

Print without writing:

```bash
modular-codebase-rules detect --cwd "$PWD" --format markdown
modular-codebase-rules detect --cwd "$PWD" --format json
```

## CLI

```bash
modular-codebase-rules detect [--cwd <project>] [--format json|markdown] [--write]
modular-codebase-rules install [--cwd <project>] [--force] [--i18n yes|no] [--yes] [--agents minimal|all|<ids>]
modular-codebase-rules install-agent-rules [--cwd <project>] [--force] [--agents minimal|all|<ids>]
modular-codebase-rules install-codex-skill
```

Useful aliases:

```bash
install-modular-codebase-rules-skill
install-ai-agent-rules
detect-codebase-framework
```

## Maintenance Model

The skill uses progressive disclosure:

- The `AGENTS.md` block carries the core rules and is always loaded.
- `SKILL.md` routes larger work to the right topic files.
- `project-detection.md` is the cached stack summary.
- `architecture.md` is read only for file placement and module boundaries.
- `rules/*.md` are split by topic (data, ui, tests, code-style); only matching ones are read.

This design keeps day-to-day token consumption low while preserving deeper rules for larger
tasks.

## Development

```bash
npm test                      # detector check
npm run eval -- --runs 3      # with/without the skill, needs a logged-in `claude` CLI
```

The eval gives an agent seven tasks and counts rule violations with static checks. Only
`noisy-tests` lets the agent run commands, against a test suite with a long log. The `locate-*`
tasks use a generated 31-module app and measure what finding the right module costs. Add
`--against <dir>` to compare with another checkout of this package. Each run spends real tokens. "Convention" rules are this skill's own naming and
placement, so a run without the skill is expected to miss some of them.

### Releasing

CI checks every push and pull request. To release, run `npm version <x.y.z> --no-git-tag-version`,
set the same version in `plugin/.claude-plugin/plugin.json`, and merge to `main`: CI publishes any version npm does not have yet. This needs a trusted publisher on npmjs.com for
the workflow file `ci.yml`.

## Notes

- The detector is heuristic. It should guide the agent, not replace reading nearby code.
- The package does not install runtime dependencies into your app.
- The installer is idempotent: it updates its own marked block instead of duplicating it.
- Existing instruction files are never destroyed. A file that already contains the marker
  block has that block updated in place. A file with unmarked content gets the block appended
  to the end.
- `--force` only changes that last case: instead of appending, it rewrites the file with just
  the generated block. The previous contents are copied to `<file>.bak` first (`.bak.1`,
  `.bak.2`… if a backup already exists) and the installer prints the backup paths, so nothing
  is lost. You rarely need this flag.
- `--agents minimal` is the default and writes only `AGENTS.md`; `--agents all` writes every
  supported adapter pointer. You can also pass comma-separated ids: `codex`, `claude`,
  `gemini`, `cursor`, `copilot`, `windsurf`, `cline`, `roo`, `deepseek`, `qwen`, `generic`.
