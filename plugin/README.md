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

## What it runs

The skill has no hooks, MCP servers, or network access, and collects no data. It includes two Node.js
scripts (Node 18 or later), which Claude runs through the normal permission prompts:

- `detect-framework.mjs` reads `package.json`, config file names, locale folders, and up to 250
  source files to report the stack. It prints the report. With `--write` it saves the report under
  `.agents/skills/modular-codebase-rules/` in your project.
- `run-quiet.mjs` runs the command it is given, such as your test script, and prints only failures and
  the summary. The full log goes to a file in the system's temporary folder.

Source, issues, and the npm installer for other agents: https://github.com/lavisar/modular-codebase-rules-skill
