# Modular Codebase Rules

A skill that keeps AI-written frontend code consistent. It detects the project's framework and
tooling, then has Claude read only the rules the task needs: module boundaries and file naming, API
calls and query hooks, state, UI and styling, tests, logging, and secrets. Rules follow the
repository's own conventions first and never add a library just to satisfy a rule.

## Install

```text
/plugin install modular-codebase-rules --marketplace lavisar/modular-codebase-rules-skill
```

## Use

Claude loads the skill when it creates files, adds components, hooks, API calls, stores, or tests,
changes styling, or refactors. You can also ask for it by name:

- "Add a customers screen that lists GET /customers, following the modular codebase rules."
- "Check whether this module follows the modular codebase rules."

## What it contains

Only Markdown rules. The skill has no scripts, hooks, MCP servers, or network access, and collects no
data.

Source, issues, and the npm installer for other agents: https://github.com/lavisar/modular-codebase-rules-skill
