#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { cp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { cancel, intro, isCancel, log, multiselect, note, outro, select, spinner } from '@clack/prompts';
import pc from 'picocolors';

const execFileAsync = promisify(execFile);
const scriptsDir = dirname(fileURLToPath(import.meta.url));
const skillSource = resolve(scriptsDir, '../plugin/skills/modular-codebase-rules');
const skillRelativeDir = '.agents/skills/modular-codebase-rules';
const startMarker = '<!-- modular-codebase-rules:start -->';
const endMarker = '<!-- modular-codebase-rules:end -->';
const agentDefinitions = [
	{
		id: 'codex',
		label: 'Codex / OpenAI coding agents',
		paths: ['AGENTS.md'],
		defaultSelected: true,
	},
	{
		id: 'claude',
		label: 'Claude Code',
		paths: ['CLAUDE.md'],
	},
	{
		id: 'gemini',
		label: 'Gemini',
		paths: ['GEMINI.md', '.gemini/GEMINI.md'],
	},
	{
		id: 'cursor',
		label: 'Cursor',
		paths: ['.cursor/rules/modular-codebase-rules.mdc'],
	},
	{
		id: 'copilot',
		label: 'GitHub Copilot',
		paths: ['.github/copilot-instructions.md'],
	},
	{
		id: 'windsurf',
		label: 'Windsurf',
		paths: ['.windsurfrules'],
	},
	{
		id: 'cline',
		label: 'Cline',
		paths: ['.clinerules/modular-codebase-rules.md'],
	},
	{
		id: 'roo',
		label: 'Roo',
		paths: ['.roo/rules/modular-codebase-rules.md'],
	},
	{
		id: 'deepseek',
		label: 'DeepSeek',
		paths: ['DEEPSEEK.md'],
	},
	{
		id: 'qwen',
		label: 'Qwen',
		paths: ['QWEN.md'],
	},
	{
		id: 'generic',
		label: 'Generic AI rules',
		paths: ['AI_RULES.md', 'CONVENTIONS.md'],
	},
];
const args = parseArgs(process.argv.slice(2));
const cwd = resolve(args.cwd ?? process.cwd());
const force = Boolean(args.force);
const ruleDir = join(cwd, skillRelativeDir);

intro(pc.bold('Modular Codebase Rules'));

const installSpinner = spinner();
installSpinner.start('Copying skill files');
await mkdir(ruleDir, { recursive: true });
await copyRulePack(ruleDir);
installSpinner.stop('Skill files copied');

installSpinner.start('Detecting project setup');
const detected = await runDetector(cwd);
installSpinner.stop('Project setup detected');
reportDetection(detected);
const i18nChoice = await resolveI18nChoice(detected);
const selectedAgentIds = await resolveAgentSelection();

installSpinner.start('Writing project-local rules');
await writeDetection(ruleDir, cwd, i18nChoice);
const writtenPointers = await writeAgentShims(cwd, force, selectedAgentIds);
installSpinner.stop('Project-local rules written');

const backedUp = writtenPointers.filter((pointer) => pointer.backupPath);
if (backedUp.length > 0) {
	log.warn(
		`--force replaced ${backedUp.length} existing file(s). The previous contents were saved to:\n${backedUp
			.map((pointer) => `  ${relative(cwd, pointer.backupPath)}`)
			.join('\n')}`,
	);
}

note(
	`${ruleDir}\n\n${writtenPointers.map((pointer) => `${pointer.path} ${pc.dim(`(${pointer.action})`)}`).join('\n')}`,
	'Installed',
);
outro(pc.green('Done'));

function parseArgs(argv) {
	const parsed = {};
	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		if (arg === '--cwd') parsed.cwd = argv[index += 1];
		else if (arg === '--force') parsed.force = true;
		else if (arg === '--i18n') parsed.i18n = argv[index += 1];
		else if (arg === '--yes' || arg === '-y') parsed.yes = true;
		else if (arg === '--all-agents') parsed.agents = 'all';
		else if (arg === '--agents') {
			const mode = argv[index += 1];
			const parsedAgents = parseAgentMode(mode);
			if (!parsedAgents) {
				console.error(`Invalid --agents value "${mode}". Expected "minimal", "all", or a comma-separated list such as "codex,cursor,claude".`);
				process.exit(1);
			}
			parsed.agents = mode;
		}
		else if (arg === '--help' || arg === '-h') {
			console.log(`Usage: install-ai-agent-rules [--cwd <project>] [--force] [--i18n yes|no] [--yes] [--agents minimal|all|<ids>]

  --force  Rewrite pointer files that have no marker block, instead of appending to
           them. The previous contents are copied to <file>.bak first — nothing is
           deleted. Files that already contain the marker block are updated in place
           either way, so you rarely need this.
  --i18n   Skip the i18n question and record the answer directly.
  --yes    Accept every detected default without prompting (for CI / scripted installs).
  --agents Pointer files to generate. Use "minimal", "all", or comma-separated ids.
           Agent ids: ${agentDefinitions.map((agent) => agent.id).join(', ')}
  --all-agents
          Alias for --agents all.`);
			process.exit(0);
		}
	}
	return parsed;
}

async function runDetector(projectRoot) {
	const detector = join(scriptsDir, 'detect-framework.mjs');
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
		['Client state', list(detection.clientState)],
		['Testing', list(detection.testing)],
		['i18n libraries', list(detection.i18n.libraries)],
		['Locale folders', list(detection.i18n.localeDirs)],
		['Codebase language', `${detection.i18n.sourceLanguage} (${detection.i18n.sourceLanguageConfidence})`],
	];
	const width = Math.max(...rows.map(([label]) => label.length));
	note(rows.map(([label, value]) => `${pc.dim(label.padEnd(width))}  ${value}`).join('\n'), 'Detected project setup');
}

async function resolveI18nChoice(detection) {
	const explicit = normaliseAnswer(args.i18n);
	if (explicit) {
		log.info(`i18n: ${explicit} (from --i18n)`);
		return explicit;
	}

	const saved = detection.i18n.answeredBy === 'user' ? (detection.i18n.enabled ? 'yes' : 'no') : null;
	const suggested = saved ?? (detection.i18n.detected ? 'yes' : 'no');
	const reason = detection.i18n.detected
		? `found ${[...detection.i18n.libraries, ...detection.i18n.localeDirs].join(', ')}`
		: 'no i18n library or locale folder found';

	// Nobody was asked, so keep the answer labelled as inferred rather than user-supplied.
	if (args.yes || !process.stdin.isTTY) {
		if (saved) {
			log.info(`i18n: ${saved} (kept from the previous install)`);
			return saved;
		}
		log.info(`i18n: ${suggested} (${reason}${args.yes ? '' : '; non-interactive install'})`);
		return 'auto';
	}

	note(
		suggested === 'yes'
			? `Detected ${reason}.\nAgents will route every display string through your i18n layer.`
			: `Detected ${reason}.\nAgents will write display strings inline in ${detection.i18n.sourceLanguage}.`,
		'i18n',
	);
	const choice = await select({
		message: 'Does this project use i18n?',
		options: [
			{ value: 'yes', label: '1. yes' },
			{ value: 'no', label: '2. no' },
		],
		initialValue: suggested,
	});
	if (isCancel(choice)) exitCancelled();
	log.info(`i18n: ${choice} (selected by user)`);
	return choice;
}

function normaliseAnswer(value) {
	const answer = String(value ?? '').trim().toLowerCase();
	if (['y', 'yes', 'true', '1'].includes(answer)) return 'yes';
	if (['n', 'no', 'false', '0'].includes(answer)) return 'no';
	return null;
}

async function resolveAgentSelection() {
	const explicit = parseAgentMode(args.agents);
	if (explicit) {
		log.info(`AI agents: ${explicit.join(', ')} (from ${args.agents === 'all' ? '--all-agents/--agents all' : '--agents'})`);
		return explicit;
	}

	const defaults = agentDefinitions.filter((agent) => agent.defaultSelected).map((agent) => agent.id);
	if (args.yes || !process.stdin.isTTY) {
		log.info(`AI agents: ${defaults.join(', ')} (${args.yes ? 'default from --yes' : 'non-interactive default'})`);
		return defaults;
	}

	const selected = await multiselect({
		message: 'Choose the coding agents you use in this project.',
		options: agentDefinitions.map((agent) => ({
			value: agent.id,
			label: agent.label,
			hint: agent.paths.join(', '),
		})),
		initialValues: defaults,
		required: true,
	});
	if (isCancel(selected)) exitCancelled();
	log.info(`AI agents: ${selected.join(', ')} (selected by user)`);
	return selected;
}

function parseAgentMode(value) {
	if (value === undefined) return null;
	const mode = String(value).trim().toLowerCase();
	if (!mode || mode === 'minimal') return ['codex'];
	if (mode === 'all') return agentDefinitions.map((agent) => agent.id);
	const requested = mode.split(',').map((item) => item.trim()).filter(Boolean);
	const valid = new Set(agentDefinitions.map((agent) => agent.id));
	if (requested.length === 0 || requested.some((agent) => !valid.has(agent))) return null;
	return [...new Set(requested)];
}

async function copyRulePack(target) {
	await cp(skillSource, target, { recursive: true });
	// Kept out of plugin/: Claude's plugin directory refuses scripts from unverified publishers.
	for (const script of ['detect-framework.mjs', 'run-quiet.mjs']) await cp(join(scriptsDir, script), join(target, 'scripts', script));
	// Files from older versions; an upgrade must not leave them for agents to read.
	for (const old of ['coding-rules.md', 'checklist.md']) await rm(join(target, old), { force: true });
}

async function writeDetection(target, projectRoot, i18nChoice) {
	const detector = join(scriptsDir, 'detect-framework.mjs');
	await execFileAsync(process.execPath, [detector, '--cwd', projectRoot, '--write', '--out', target, '--i18n', i18nChoice]);
}

async function writeAgentShims(projectRoot, shouldForce, selectedAgentIds) {
	const generic = buildGenericShim();
	const mdc = buildCursorShim();
	const targetByPath = new Map();
	for (const agentId of selectedAgentIds) {
		const agent = agentDefinitions.find((candidate) => candidate.id === agentId);
		for (const relativePath of agent.paths) {
			targetByPath.set(relativePath, relativePath.endsWith('.mdc') ? mdc : generic);
		}
	}
	const written = [];
	for (const [relativePath, content] of targetByPath) {
		const outcome = await writeShim(join(projectRoot, relativePath), content, shouldForce);
		written.push({ path: relativePath, ...outcome });
	}
	if (selectedAgentIds.includes('claude') && await removeShim(join(projectRoot, '.claude/CLAUDE.md'), join(projectRoot, 'CLAUDE.md'))) {
		written.push({ path: '.claude/CLAUDE.md', action: 'duplicate block removed' });
	}
	return written;
}

// Up to 0.2.0 the block also went into .claude/CLAUDE.md. Claude Code loads both files, so the
// rules were paid for twice. Only our block goes; the file goes too when nothing else is in it.
async function removeShim(path, activePath) {
	let existing = '';
	try {
		// One may be a symlink to the other; then there is no duplicate, only the rules themselves.
		if (await realpath(path) === await realpath(activePath)) return false;
		existing = await readFile(path, 'utf8');
	} catch {
		return false;
	}
	const start = existing.indexOf(startMarker);
	const end = existing.indexOf(endMarker, start);
	if (start === -1 || end === -1) return false;
	const rest = existing.slice(0, start) + existing.slice(end + endMarker.length);
	if (rest.trim()) await writeFile(path, rest);
	else await rm(path);
	return true;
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
		return { action: 'block updated' };
	}
	if (!existing.trim()) {
		await writeFile(path, content);
		return { action: 'created' };
	}
	if (!shouldForce) {
		await writeFile(path, `${existing.trimEnd()}\n\n${content}`);
		return { action: 'block appended' };
	}
	// --force rewrites the whole file, so unmarked content the repo already had would be lost.
	// Copy it aside first: the flag exists to regenerate our block, not to delete someone's notes.
	const backupPath = await backUpFile(path, existing);
	await writeFile(path, content);
	return { action: `overwritten, backup at ${relative(dirname(path), backupPath)}`, backupPath };
}

async function backUpFile(path, contents) {
	for (let attempt = 0; attempt < 100; attempt += 1) {
		const candidate = attempt === 0 ? `${path}.bak` : `${path}.bak.${attempt}`;
		try {
			// wx fails instead of clobbering an older backup.
			await writeFile(candidate, contents, { flag: 'wx' });
			return candidate;
		} catch (error) {
			if (error.code !== 'EEXIST') throw error;
		}
	}
	throw new Error(`Cannot back up ${path}: 100 .bak files already exist next to it.`);
}

function replaceMarkedBlock(existing, nextBlock) {
	const start = existing.indexOf(startMarker);
	const end = existing.indexOf(endMarker, start);
	if (start === -1 || end === -1) return `${existing.trimEnd()}\n\n${nextBlock}`;
	// Only the block itself: the text around it, such as Cursor's frontmatter, is already in the file.
	const block = nextBlock.slice(nextBlock.indexOf(startMarker)).trimEnd();
	return `${existing.slice(0, start)}${block}${existing.slice(end + endMarker.length)}`;
}

function buildGenericShim() {
	return `${startMarker}
# AI Agent Rules

Work lean: locate code with one content grep, read only what you will change, batch reads and edits in parallel, and do not explore further once you know the change. If you can run commands, run typecheck and related tests before reporting.
- Skip node_modules, build output, lockfiles, logs, and \`.agents/\` when searching.
- Patch files, do not rewrite them. Run only related tests first. Run tests, lint, typecheck, and build as \`node ${skillRelativeDir}/scripts/run-quiet.mjs <command>\`; for more detail, search the log file it names instead of rerunning.
- In a large file, grep for the symbol and read only that range; do not re-read a file that has not changed.
- Before changing a shared function's signature or behavior, grep its callers.
- Do not open \`.env\` or key files; take variable names from \`.env.example\`.
- Small task: no subagents and no repeated self-review.

**Always**
- Follow the framework's and repo's existing conventions, naming, and import alias. Write display strings the way nearby ones are written (same language, same i18n use).
- No new dependency, barrel \`index.ts\`, \`any\`, \`console.*\`, hardcoded color (use tokens and the repo's class helper), or drive-by change.
- Bug fix: fix the root cause. If that code already has a test file, add a case there; if not, just say so.

**New feature or component**: read one sibling module as the pattern and keep everything in \`modules/<feature>/\`. Unless the repo names things differently:
- \`types/<feature>.type.ts\`, \`api/<feature>.api.ts\` (shared HTTP client; throw on an empty body), \`api/<feature>.query-key.ts\`, \`hooks/use-<feature>-query.hook.ts\`, \`components/\`, \`views/\`.
- UI never calls HTTP directly. Server data stays in the query cache, not a store; mutations invalidate it. Handle loading, error, and empty.

**Only** when there is no sibling to copy, or for a refactor across modules, a new store, or auth/env/secrets work: read \`${skillRelativeDir}/SKILL.md\`; it says which other files to open.
${endMarker}
`;
}

function buildCursorShim() {
	return `---
alwaysApply: true
---
${buildGenericShim()}`;
}

function exitCancelled() {
	cancel('Install cancelled');
	process.exit(0);
}
