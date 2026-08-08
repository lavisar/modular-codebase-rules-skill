# Modular Codebase Rules Skill

## Install

Run directly with `npx`:

```bash
npx --yes modular-codebase-rules-skill install
```

Install into another project:

```bash
npx --yes modular-codebase-rules-skill install --cwd /path/to/project
```

Pin i18n behavior explicitly:

```bash
npx --yes modular-codebase-rules-skill install --i18n yes
npx --yes modular-codebase-rules-skill install --i18n no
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

The installer writes lightweight pointer files for common AI coding agents:

- Codex / OpenAI coding agents: `AGENTS.md`
- Claude Code: `CLAUDE.md`, `.claude/CLAUDE.md`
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
PROJECT-DETECTION.md
PROJECT-DETECTION.json
ARCHITECTURE.md
CODING-RULES.md
CHECKLIST.md
REVIEW-BACKLOG.md
scripts/detect-framework.mjs
```

The root-level agent files are only pointers. They tell the agent to read:

```text
.agents/skills/modular-codebase-rules/SKILL.md
```

before coding.

## How It Works

1. The installer detects the project framework, package manager, state libraries, styling
   system, i18n setup, and validation commands.
2. Detection is cached in:

   ```text
   .agents/skills/modular-codebase-rules/PROJECT-DETECTION.md
   ```

3. Agent pointer files are generated or updated with a marked block.
4. On every coding task, the agent reads the pointer, then `SKILL.md`.
5. `SKILL.md` tells the agent to read only the deeper rule files needed for the task.

This keeps token use low. Agents do not preload every rule file for every task.

## Refresh Detection

Refresh after changing dependencies, lockfiles, framework config, i18n setup, or scripts:

```bash
modular-codebase-rules detect --cwd "$PWD" --write
```

Print without writing:

```bash
modular-codebase-rules detect --cwd "$PWD" --format markdown
modular-codebase-rules detect --cwd "$PWD" --format json
```

## CLI

```bash
modular-codebase-rules detect [--cwd <project>] [--format json|markdown] [--write]
modular-codebase-rules install [--cwd <project>] [--force] [--i18n yes|no] [--yes]
modular-codebase-rules install-agent-rules [--cwd <project>] [--force]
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

- `SKILL.md` is short and must be read first.
- `PROJECT-DETECTION.md` is the cached stack summary.
- `ARCHITECTURE.md` is read only for file placement and module boundaries.
- `CODING-RULES.md` is read only for implementation details.
- `CHECKLIST.md` is read before final reporting, commit, or PR.
- `REVIEW-BACKLOG.md` is legacy context and should only apply when its paths exist.

This design keeps day-to-day token consumption low while preserving deeper rules for larger
tasks.

## Notes

- The detector is heuristic. It should guide the agent, not replace reading nearby code.
- The package does not install runtime dependencies into your app.
- The installer is idempotent: it updates its own marked block instead of duplicating it.
- Existing instruction files are preserved; the generated pointer block is appended unless
  `--force` is used.
