#!/usr/bin/env node
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const targetRoot = process.env.CODEX_HOME
	? join(process.env.CODEX_HOME, 'skills')
	: join(process.env.HOME ?? process.cwd(), '.codex', 'skills');
const skillName = 'modular-codebase-rules';
const target = join(targetRoot, skillName);

const excluded = new Set([
	'.git',
	'node_modules',
	'.DS_Store',
	'package-lock.json',
	'npm-debug.log',
]);

await mkdir(targetRoot, { recursive: true });
await rm(target, { recursive: true, force: true });
await cp(packageRoot, target, {
	recursive: true,
	filter: (source) => !excluded.has(source.split('/').at(-1)),
});

console.log(`Installed ${skillName} skill to ${target}`);
console.log('Restart Codex/your AI agent if it does not pick up new skills automatically.');
