#!/usr/bin/env node
// Runs a command and prints only its failures and closing summary, so a long log stays out of an
// agent's context. The exit code is the command's own, and the full log is kept in a file.
//   node run-quiet.mjs npm test
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

const TAIL = 12;
const MAX_LINES = 120;
// ponytail: matches by keyword, not per runner; add a runner's own marker here if one is missed.
const FAILURE = /\bnot ok\b|[✖✗×●]|\bFAIL(ED)?\b|\b\w*Error\b|\berror\b|\bERR(OR)?\b/;

const [command, ...args] = process.argv.slice(2);
if (!command) {
	console.error('Usage: run-quiet.mjs <command> [args...]');
	process.exit(2);
}
// npm and friends are .cmd files on Windows, which only a shell can start.
const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, shell: process.platform === 'win32' });
if (result.error) {
	console.error(`Cannot run ${command}: ${result.error.message}`);
	process.exit(1);
}
const exitCode = result.status ?? 1;
const lines = stripVTControlCharacters(`${result.stdout}${result.stderr}`).trimEnd().split('\n');

const keep = new Set();
const add = (from, to) => {
	for (let index = Math.max(0, from); index <= Math.min(lines.length - 1, to); index += 1) keep.add(index);
};
if (exitCode !== 0) {
	for (let index = 0; index < lines.length && keep.size < MAX_LINES; index += 1) {
		if (FAILURE.test(lines[index])) add(index - 1, index + 10);
	}
	if (keep.size === 0) add(lines.length - 60, lines.length);
}
add(lines.length - TAIL, lines.length);

let previous = -1;
for (const index of [...keep].sort((a, b) => a - b)) {
	if (index > previous + 1) console.log('...');
	console.log(lines[index]);
	previous = index;
}
const omitted = lines.length - keep.size;
if (omitted > 0) {
	const log = join(mkdtempSync(join(tmpdir(), 'run-quiet-')), 'output.log');
	writeFileSync(log, lines.join('\n'));
	console.log(`[${omitted} lines hidden, full log: ${log}]`);
}
console.log(`[exit ${exitCode}]`);
process.exitCode = exitCode;
