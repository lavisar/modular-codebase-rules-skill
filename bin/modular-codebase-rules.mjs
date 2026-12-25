#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [command = 'help', ...args] = process.argv.slice(2);

const commands = {
	install: join(root, 'scripts', 'install-agent-instructions.mjs'),
	'install-skill': join(root, 'bin', 'install-skill.mjs'),
	'install-codex-skill': join(root, 'bin', 'install-skill.mjs'),
	'install-agent-rules': join(root, 'scripts', 'install-agent-instructions.mjs'),
	detect: join(root, 'plugin/skills/modular-codebase-rules/scripts/detect-framework.mjs'),
};

if (command === 'help' || command === '--help' || command === '-h') {
	console.log(`Usage:
  modular-codebase-rules detect [--cwd <project>] [--format json|markdown] [--write] [--out <dir>]
  modular-codebase-rules install [--cwd <project>] [--force] [--i18n yes|no] [--yes] [--agents minimal|all|<ids>]
  modular-codebase-rules install-agent-rules [--cwd <project>] [--force] [--agents minimal|all|<ids>]
  modular-codebase-rules install-codex-skill
`);
	process.exit(0);
}

const script = commands[command];
if (!script) {
	console.error(`Unknown command: ${command}`);
	process.exit(1);
}

const child = spawn(process.execPath, [script, ...args], { stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 1));
