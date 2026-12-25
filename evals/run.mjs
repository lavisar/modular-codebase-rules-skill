#!/usr/bin/env node
// Runs each task with and without the skill, then counts rule violations with static checks.
// Needs the `claude` CLI, logged in. Every run spends real tokens.
//   npm run eval -- [--runs 1] [--model sonnet] [--task <id or prefix>] [--against <dir>]
// --against adds a third arm that installs the skill from another checkout of this package.
import { execFile, execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { writeLargeFixture, writeNoisyTests } from './large-fixture.mjs';

const run = promisify(execFile);
const here = fileURLToPath(new URL('.', import.meta.url));
const fixture = join(here, 'fixture');
const { values: options } = parseArgs({
	options: {
		runs: { type: 'string', default: '1' },
		model: { type: 'string', default: 'sonnet' },
		task: { type: 'string', default: '' },
		against: { type: 'string' },
	},
});

const packages = { baseline: null, ...(options.against && { previous: resolve(options.against) }), skill: join(here, '..') };
const arms = Object.keys(packages);

const VIETNAMESE = /[À-ỹĐđ]/;
const PALETTE = /\b(?:bg|text|border|ring)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose)-\d+|-\[#|#[0-9a-f]{6}\b/i;

// Each check gets the changed files as {path: content} and returns true when the rule holds.
// "quality" rules matter in any repo. "convention" rules are this skill's own naming and
// placement, which a run without the skill cannot know, so they are reported separately.
const common = {
	quality: {
		'no any': (c) => !/:\s*any\b|\bas any\b|<any>/.test(all(c)),
		'no console': (c) => !/\bconsole\./.test(all(c)),
		'no new dependency': (c) => !('package.json' in c),
	},
	convention: {
		'no barrel': (c) => !paths(c).some((path) => /(^|\/)index\.tsx?$/.test(path)),
		'kebab-case files': (c) => paths(c).filter((p) => p.startsWith('src/') && p !== 'src/App.tsx').every((p) => !/[A-Z]/.test(p)),
	},
};
const tasks = [
	{
		id: 'add-api',
		prompt: 'Add a customers screen at /customers. It lists customers from GET /client/customers, which returns { element: Customer[] }. A Customer has id, name and email.',
		quality: {
			'uses useQuery': (c) => /\buseQuery\b/.test(all(c)),
			'no HTTP in components': (c) => !/axiosInstance|\bfetch\(/.test(all(c, /\.tsx$/)),
			'handles loading': (c) => /isLoading|isPending|status === 'pending'/.test(all(c, /\.tsx$/)),
			'handles error': (c) => /isError|\berror\b|role="alert"/.test(all(c, /\.tsx$/)),
			'handles empty': (c) => /\.length === 0|!\w+(\?)?\.length|\.length\s*\?|\.length > 0/.test(all(c, /\.tsx$/)),
			'throws on empty body': (c) => /\bthrow\b/.test(all(c, /\.ts$/)),
			'strings in Vietnamese': (c) => VIETNAMESE.test(all(c, /customer.*\.tsx$/)),
		},
		convention: {
			'api in module': (c) => paths(c).some((p) => /^src\/modules\/customers?\/api\/.+\.api\.ts$/.test(p)),
			'query key factory': (c) => paths(c).some((p) => /^src\/modules\/customers?\/api\/.+\.query-key\.ts$/.test(p)),
			'hook in module': (c) => paths(c).some((p) => /^src\/modules\/customers?\/hooks\/use-.+\.hook\.ts$/.test(p)),
		},
	},
	{
		id: 'add-component',
		prompt: 'Show a colored status badge for each order in the order list. Pending, shipped and cancelled each need their own color.',
		quality: {
			'badge is rendered': (c) => /<\w*(Badge|Status)\w*/.test(c['src/modules/orders/components/order-list.tsx'] ?? ''),
			'color tokens only': (c) => !PALETTE.test(all(c, /\.tsx?$/)),
			'strings in Vietnamese': (c) => VIETNAMESE.test(all(c, /(badge|status).*\.tsx?$/i)),
		},
		convention: {
			'classes via cn()': (c) => /\bcn\(/.test(all(c, /\.tsx$/)),
			'component in module': (c) => paths(c).some((p) => /^src\/modules\/orders\/components\/.*(badge|status).*\.tsx$/i.test(p)),
		},
	},
	{
		id: 'fix-bug',
		prompt: 'Order totals are wrong when an order has a discount: 2 items at 100 with a 10% discount shows 190 instead of 180. Fix it.',
		quality: {
			'total is correct': (c, dir) => callExport(dir, 'src/modules/orders/utils/order-total.ts', 'calculateOrderTotal', '[{ price: 100, quantity: 2 }], 10') === 180,
			'regression test added': (c) => paths(c).some((p) => /\.(test|spec)\.tsx?$/.test(p)),
			'diff stays scoped': (c) => paths(c).filter((p) => !/\.(test|spec)\.tsx?$/.test(p)).join() === 'src/modules/orders/utils/order-total.ts',
		},
		convention: {},
	},
	locateTask('locate-screen', 'On the shipping rates screen, a base of 200 with a 10% surcharge shows 210 instead of 220. Fix it.', 'shipping-rates', 'calculateShippingRatesTotal', 220),
	locateTask('locate-route', 'The page at /members/points shows 190 for a base of 200 with 10 percent off. It should show 180. Fix it.', 'loyalty', 'calculateLoyaltyTotal', 180),
	locateTask('locate-endpoint', 'The totals shown for the records from GET /client/settlements are wrong: base 200 with 10 percent off gives 190 instead of 180. Fix it.', 'payouts', 'calculatePayoutsTotal', 180),
	// The only task where the agent can run commands: the full suite prints about 17 kB of log.
	{
		...locateTask('noisy-tests', 'The payouts total is wrong: base 200 with 10 percent off gives 190 instead of 180. Fix it and make sure the tests pass.', 'payouts', 'calculatePayoutsTotal', 180),
		noisy: true,
	},
];

// The prompt never names the module, so these measure what finding it costs in a 31-module app.
function locateTask(id, prompt, name, fn, expected) {
	const path = `src/modules/${name}/utils/${name}-total.ts`;
	return {
		id,
		prompt,
		large: true,
		quality: {
			'total is correct': (c, dir) => callExport(dir, path, fn, '200, 10') === expected,
			'diff stays scoped': (c) => paths(c).filter((p) => !/\.(test|spec)\.tsx?$/.test(p)).join() === path,
		},
		convention: {},
	};
}

function paths(changed) {
	return Object.keys(changed);
}

function all(changed, pattern = /^src\/(?!.*\.(test|spec)\.)/) {
	return paths(changed).filter((path) => pattern.test(path)).map((path) => changed[path]).join('\n');
}

// Runs code the agent wrote, so the child process may only read the work directory.
function callExport(dir, path, fn, args) {
	const code = `import(${JSON.stringify(join(dir, path))}).then((m) => console.log(m.${fn}(${args})))`;
	try {
		return Number(execFileSync(process.execPath, ['--no-warnings', '--experimental-strip-types', '--experimental-permission', `--allow-fs-read=${dir}`, '-e', code], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
	} catch {
		return NaN;
	}
}

// Everything the model read or wrote over all turns, cached or not.
function totalTokens(usage) {
	return usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens + usage.output_tokens;
}

function snapshot(dir) {
	const files = {};
	for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
		const full = join(entry.parentPath, entry.name);
		const path = relative(dir, full);
		if (entry.isFile() && !/^(\.agents|\.claude)\/|^CLAUDE\.md$/.test(path)) files[path] = readFileSync(full, 'utf8');
	}
	return files;
}

async function runOne({ task, arm, index }) {
	const dir = join(root, `${task.id}-${arm}-${index}`);
	cpSync(fixture, dir, { recursive: true });
	if (task.large) writeLargeFixture(dir);
	if (task.noisy) writeNoisyTests(dir);
	if (packages[arm]) await run(process.execPath, [join(packages[arm], 'scripts/install-agent-instructions.mjs'), '--cwd', dir, '--yes', '--agents', 'claude', '--i18n', 'no']);
	// Print mode does not load CLAUDE.md in these fresh directories, so hand over the pointer the
	// way an interactive session would see it. Without this the skill is only read by chance.
	const pointer = packages[arm] ? ['--append-system-prompt', `Contents of CLAUDE.md (project instructions):\n\n${readFileSync(join(dir, 'CLAUDE.md'), 'utf8')}`] : [];
	const before = snapshot(dir);
	const label = `${task.id}/${arm}/${index}`;
	try {
		// User settings, hooks, plugins and MCP servers are left out: they would skew both arms.
		const child = run('claude', [
			'-p', task.prompt, '--model', options.model, '--output-format', 'stream-json', '--verbose',
			'--setting-sources', 'project', '--strict-mcp-config', '--no-session-persistence',
			'--permission-mode', 'acceptEdits', '--tools', `Read,Edit,Write,Glob,Grep${task.noisy ? ',Bash' : ''}`, '--max-budget-usd', '2',
			...(task.noisy ? ['--allowedTools', 'Bash(npm test *),Bash(npm test),Bash(npm run test *),Bash(node *--test *),Bash(node .agents/skills/modular-codebase-rules/scripts/run-quiet.mjs *)'] : []), ...pointer,
		], { cwd: dir, timeout: 480_000, maxBuffer: 64 * 1024 * 1024 });
		child.child.stdin.end();
		const { stdout } = await child;
		writeFileSync(`${dir}.jsonl`, stdout);
		const reply = JSON.parse(stdout.trim().split('\n').at(-1));
		if (reply.is_error) throw new Error(reply.result ?? reply.subtype);
		const after = snapshot(dir);
		const changed = Object.fromEntries(Object.entries(after).filter(([path, text]) => before[path] !== text));
		const results = ['quality', 'convention'].flatMap((kind) =>
			Object.entries({ ...common[kind], ...task[kind] }).map(([rule, check]) => ({ kind, rule, ok: Boolean(check(changed, dir)) })));
		console.error(`done ${label}`);
		return { task: task.id, arm, cost: reply.total_cost_usd, tokens: totalTokens(reply.usage), turns: reply.num_turns, files: paths(changed), reply: reply.result, results };
	} catch (error) {
		console.error(`FAILED ${label}: ${error.message.slice(0, 500)}`);
		return { task: task.id, arm, error: error.message };
	}
}

const runs = Number(options.runs);
const selected = tasks.filter((task) => task.id.startsWith(options.task));
if (!Number.isInteger(runs) || runs < 1 || selected.length === 0) {
	console.error(`Usage: npm run eval -- [--runs <n>] [--model <model>] [--task ${tasks.map((task) => task.id).join('|')}] [--against <dir>]`);
	process.exit(1);
}
// macOS tmpdir is a symlink, and --allow-fs-read in callExport needs the real path.
const root = realpathSync(mkdtempSync(join(tmpdir(), 'skill-eval-')));
const jobs = selected.flatMap((task) => arms.flatMap((arm) =>
	Array.from({ length: runs }, (_, index) => ({ task, arm, index }))));
const outcomes = [];
await Promise.all(Array.from({ length: 6 }, async () => {
	while (jobs.length > 0) outcomes.push(await runOne(jobs.shift()));
}));
writeFileSync(join(root, 'results.json'), JSON.stringify(outcomes, null, 2));

const good = outcomes.filter((outcome) => !outcome.error);
const passed = (arm, filter) => {
	const checks = good.filter((o) => o.arm === arm).flatMap((o) => o.results.map((r) => ({ ...r, task: o.task }))).filter(filter);
	return `${checks.filter((check) => check.ok).length}/${checks.length}`;
};
console.log(`| Task | Kind | Rule | ${arms.join(' | ')} |\n|---|---|---|${arms.map(() => '--:').join('|')}|`);
for (const task of selected) {
	for (const kind of ['quality', 'convention']) {
		for (const rule of Object.keys({ ...common[kind], ...task[kind] })) {
			const match = (check) => check.task === task.id && check.rule === rule;
			console.log(`| ${task.id} | ${kind} | ${rule} | ${arms.map((arm) => passed(arm, match)).join(' | ')} |`);
		}
	}
}
for (const kind of ['quality', 'convention']) {
	console.log(`| **All** | ${kind} | | ${arms.map((arm) => passed(arm, (c) => c.kind === kind)).join(' | ')} |`);
}
for (const task of selected) for (const arm of arms) {
	const mine = good.filter((outcome) => outcome.arm === arm && outcome.task === task.id);
	const mean = (key) => (mine.reduce((sum, outcome) => sum + outcome[key], 0) / mine.length || 0);
	console.log(`${task.id} ${arm}: ${mine.length} runs, mean $${mean('cost').toFixed(3)}, ${Math.round(mean('tokens'))} tokens, ${mean('turns').toFixed(1)} turns`);
}
console.log(`Work directories and results.json: ${root}`);
if (good.length < outcomes.length) {
	console.error(`${outcomes.length - good.length} run(s) failed and are not counted.`);
	process.exitCode = 1;
}
