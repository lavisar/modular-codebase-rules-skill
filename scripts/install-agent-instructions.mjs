#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = parseArgs(process.argv.slice(2));
const cwd = resolve(args.cwd ?? process.cwd());
const force = Boolean(args.force);
const skillRelativeDir = '.agents/skills/modular-codebase-rules';
const ruleDir = join(cwd, skillRelativeDir);
const startMarker = '<!-- modular-codebase-rules:start -->';
const endMarker = '<!-- modular-codebase-rules:end -->';

await mkdir(ruleDir, { recursive: true });
await copyRulePack(ruleDir);

const detected = await runDetector(cwd);
reportDetection(detected);
const i18nChoice = await resolveI18nChoice(detected);

await writeDetection(ruleDir, cwd, i18nChoice);
await writeAgentShims(cwd, force);

console.log('');
console.log(`Installed skill into ${ruleDir}`);
console.log('Generated pointer files for Codex, Claude, Gemini, Cursor, Windsurf, Cline, Roo, Copilot, Aider, DeepSeek, Qwen, and generic agents.');

function parseArgs(argv) {
	const parsed = {};
	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		if (arg === '--cwd') parsed.cwd = argv[index += 1];
		else if (arg === '--force') parsed.force = true;
		else if (arg === '--i18n') parsed.i18n = argv[index += 1];
		else if (arg === '--yes' || arg === '-y') parsed.yes = true;
		else if (arg === '--help' || arg === '-h') {
			console.log(`Usage: install-ai-agent-rules [--cwd <project>] [--force] [--i18n yes|no] [--yes]

  --i18n   Skip the i18n question and record the answer directly.
  --yes    Accept every detected default without prompting (for CI / scripted installs).`);
			process.exit(0);
		}
	}
	return parsed;
}

async function runDetector(projectRoot) {
	const detector = join(packageRoot, 'scripts', 'detect-framework.mjs');
	const { stdout } = await execFileAsync(process.execPath, [detector, '--cwd', projectRoot, '--format', 'json']);
	return JSON.parse(stdout);
}

function reportDetection(detection) {
	const list = (values) => (values.length > 0 ? values.join(', ') : '—');
	const rows = [
		['Project', detection.packageName ?? 'unknown'],
		['Framework', detection.framework],
		['Renderer', detection.renderer],
		['Language', detection.language],
		['Build tool', detection.buildTool],
		['Router', detection.router],
		['Package manager', detection.packageManager],
		['Styling', list(detection.styling)],
		['Server state', list(detection.serverState)],
		['Client state', list(detection.clientState)],
		['Testing', list(detection.testing)],
		['i18n libraries', list(detection.i18n.libraries)],
		['Locale folders', list(detection.i18n.localeDirs)],
		['Codebase language', `${detection.i18n.sourceLanguage} (${detection.i18n.sourceLanguageConfidence})`],
	];
	const width = Math.max(...rows.map(([label]) => label.length));

	console.log('');
	console.log('Detected project setup');
	console.log('──────────────────────');
	for (const [label, value] of rows) {
		console.log(`  ${label.padEnd(width)}  ${value}`);
	}
	console.log('');
	console.log('  Validation commands');
	for (const key of ['lint', 'typecheck', 'test', 'e2e', 'build']) {
		console.log(`    ${key.padEnd(9)}  ${detection.commands[key] ?? '— (not configured)'}`);
	}
	console.log('');
}

async function resolveI18nChoice(detection) {
	const explicit = normaliseAnswer(args.i18n);
	if (explicit) {
		console.log(`i18n: ${explicit} (from --i18n)`);
		return explicit;
	}

	const suggested = detection.i18n.detected ? 'yes' : 'no';
	const reason = detection.i18n.detected
		? `found ${[...detection.i18n.libraries, ...detection.i18n.localeDirs].join(', ')}`
		: 'no i18n library or locale folder found';

	// Nobody was asked, so keep the answer labelled as inferred rather than user-supplied.
	if (args.yes || !process.stdin.isTTY) {
		console.log(`i18n: ${suggested} (${reason}${args.yes ? '' : '; non-interactive install'})`);
		return 'auto';
	}

	const { createInterface } = await import('node:readline/promises');
	const rl = createInterface({ input: process.stdin, output: process.stdout });
	try {
		console.log(`Detection suggests i18n = ${suggested} (${reason}).`);
		console.log(
			suggested === 'yes'
				? '  yes → agents route every display string through your i18n layer.'
				: `  no  → agents write display strings inline in ${detection.i18n.sourceLanguage}, the language already used in this codebase.`,
		);
		const answer = await rl.question(`Does this project use i18n? [${suggested === 'yes' ? 'Y/n' : 'y/N'}] `);
		const choice = normaliseAnswer(answer);
		if (!choice) console.log(`i18n: ${suggested} (kept the detected default)`);
		return choice ?? 'auto';
	} catch {
		// Ctrl+D or a closed stdin — keep installing with the detected default.
		console.log(`\ni18n: ${suggested} (prompt closed; kept the detected default)`);
		return 'auto';
	} finally {
		rl.close();
	}
}

function normaliseAnswer(value) {
	const answer = String(value ?? '').trim().toLowerCase();
	if (['y', 'yes', 'true', '1'].includes(answer)) return 'yes';
	if (['n', 'no', 'false', '0'].includes(answer)) return 'no';
	return null;
}

async function copyRulePack(target) {
	const files = ['SKILL.md', 'ARCHITECTURE.md', 'CODING-RULES.md', 'CHECKLIST.md', 'REVIEW-BACKLOG.md'];
	for (const file of files) {
		await cp(join(packageRoot, file), join(target, file));
	}
	await mkdir(join(target, 'scripts'), { recursive: true });
	await cp(join(packageRoot, 'scripts', 'detect-framework.mjs'), join(target, 'scripts', 'detect-framework.mjs'));
}

async function writeDetection(target, projectRoot, i18nChoice) {
	const detector = join(packageRoot, 'scripts', 'detect-framework.mjs');
	await execFileAsync(process.execPath, [detector, '--cwd', projectRoot, '--write', '--out', target, '--i18n', i18nChoice]);
}

async function writeAgentShims(projectRoot, shouldForce) {
	const generic = buildGenericShim();
	const mdc = buildCursorShim();
	const targets = [
		['AGENTS.md', generic],
		['CLAUDE.md', generic],
		['.claude/CLAUDE.md', generic],
		['GEMINI.md', generic],
		['.gemini/GEMINI.md', generic],
		['DEEPSEEK.md', generic],
		['QWEN.md', generic],
		['AI_RULES.md', generic],
		['.windsurfrules', generic],
		['.clinerules/modular-codebase-rules.md', generic],
		['.roo/rules/modular-codebase-rules.md', generic],
		['.github/copilot-instructions.md', generic],
		['.cursor/rules/modular-codebase-rules.mdc', mdc],
		['CONVENTIONS.md', generic],
	];
	for (const [relativePath, content] of targets) {
		await writeShim(join(projectRoot, relativePath), content, shouldForce);
	}
}

async function writeShim(path, content, shouldForce) {
	await mkdir(dirname(path), { recursive: true });
	let existing = '';
	try {
		existing = await readFile(path, 'utf8');
	} catch {
		// File does not exist.
	}
	if (existing.includes(startMarker)) {
		await writeFile(path, replaceMarkedBlock(existing, content));
		return;
	}
	if (existing.trim() && !shouldForce) {
		await writeFile(path, `${existing.trimEnd()}\n\n${content}`);
		return;
	}
	await writeFile(path, content);
}

function replaceMarkedBlock(existing, nextBlock) {
	const start = existing.indexOf(startMarker);
	const end = existing.indexOf(endMarker, start);
	if (start === -1 || end === -1) return `${existing.trimEnd()}\n\n${nextBlock}`;
	return `${existing.slice(0, start)}${nextBlock}${existing.slice(end + endMarker.length)}`;
}

function buildGenericShim() {
	return `${startMarker}
# AI Agent Rules

This repository uses the project-local skill at:

\`${skillRelativeDir}/SKILL.md\`

Token budget: read this pointer first. Do not preload the full rule pack.

Before editing code:
1. Read \`${skillRelativeDir}/SKILL.md\`.
2. Read \`${skillRelativeDir}/PROJECT-DETECTION.md\` when the skill tells you to inspect the cached detection.
3. Read deeper files only when needed:
   - \`${skillRelativeDir}/ARCHITECTURE.md\` for new/moved files or module boundaries.
   - \`${skillRelativeDir}/CODING-RULES.md\` for hooks, API, stores, styling, tests.
   - \`${skillRelativeDir}/CHECKLIST.md\` before final response or commit.
   - \`${skillRelativeDir}/REVIEW-BACKLOG.md\` only if its paths exist in this repo.

Core rule: follow detected framework conventions, keep feature code modular, keep UI out of direct HTTP calls, keep server state out of client stores, avoid barrel exports unless repo requires them, and keep diffs scoped.

Display strings: follow the **Display strings (i18n)** section of \`PROJECT-DETECTION.md\`. It records whether this repo uses i18n and, if not, which natural language new strings must be written in.
${endMarker}
`;
}

function buildCursorShim() {
	return `---
alwaysApply: true
---
${buildGenericShim()}`;
}
