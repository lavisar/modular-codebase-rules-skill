#!/usr/bin/env node
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const SKILL_RELATIVE_DIR = '.agents/skills/modular-codebase-rules';

const I18N_LIBRARIES = [
	['react-i18next', 'react-i18next'],
	['next-intl', 'next-intl'],
	['next-i18next', 'next-i18next'],
	['vue-i18n', 'vue-i18n'],
	['@nuxtjs/i18n', 'nuxt-i18n'],
	['@angular/localize', 'angular-localize'],
	['svelte-i18n', 'svelte-i18n'],
	['@inlang/paraglide-js', 'paraglide'],
	['@lingui/core', 'lingui'],
	['react-intl', 'react-intl'],
	['@formatjs/intl', 'formatjs'],
	['i18next', 'i18next'],
	['intlayer', 'intlayer'],
];

const LOCALE_DIR_CANDIDATES = [
	'locales', 'src/locales', 'public/locales', 'i18n', 'src/i18n', 'app/i18n',
	'messages', 'src/messages', 'lang', 'src/lang', 'translations', 'src/translations',
];

const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mts', '.cts', '.mjs', '.vue', '.svelte', '.astro'];
const SKIPPED_DIRS = new Set([
	'node_modules', '.git', '.agents', 'dist', 'build', 'out', 'coverage',
	'.next', '.nuxt', '.svelte-kit', '.turbo', '.output', '.vercel', 'vendor', 'public',
]);
const MAX_SCANNED_FILES = 250;
const MAX_BYTES_PER_FILE = 64 * 1024;

// Script ranges that identify a natural language unambiguously. Latin-1 accents are
// deliberately excluded — they are shared by too many languages to be evidence.
const LANGUAGE_PATTERNS = [
	['vi', /[ĂăĐđƠơƯưẠ-ỹ]/g],
	['ja', /[぀-ゟ゠-ヿ]/g],
	['ko', /[가-힯]/g],
	['zh', /[一-鿿]/g],
	['ru', /[Ѐ-ӿ]/g],
	['th', /[฀-๿]/g],
	['ar', /[؀-ۿ]/g],
];

const args = parseArgs(process.argv.slice(2));
const cwd = resolve(args.cwd ?? process.cwd());
const format = args.format ?? 'json';

const result = await detectProject(cwd, { i18nChoice: args.i18n ?? 'auto' });

if (args.write) {
	const outDir = resolve(args.out ?? join(cwd, SKILL_RELATIVE_DIR));
	await writeDetectionFiles(outDir, result);
	console.log(`Wrote PROJECT-DETECTION.{json,md} to ${outDir}`);
} else if (format === 'markdown') {
	console.log(toMarkdown(result));
} else {
	console.log(JSON.stringify(result, null, 2));
}

function parseArgs(argv) {
	const parsed = {};
	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		if (arg === '--cwd') parsed.cwd = argv[index += 1];
		else if (arg === '--format') parsed.format = argv[index += 1];
		else if (arg === '--out') parsed.out = argv[index += 1];
		else if (arg === '--write') parsed.write = true;
		else if (arg === '--i18n') parsed.i18n = normaliseI18nChoice(argv[index += 1]);
		else if (arg === '--help' || arg === '-h') {
			console.log(`Usage: detect-framework [--cwd <project>] [--format json|markdown] [--write] [--out <dir>] [--i18n yes|no|auto]

  --write   Refresh PROJECT-DETECTION.json and PROJECT-DETECTION.md instead of
            printing to stdout. Defaults to <cwd>/${SKILL_RELATIVE_DIR}.
  --out     Directory to write the detection files into (implies --write).
  --i18n    Record whether display strings go through i18n. "auto" (default)
            answers from detected signals; "no" pins strings to the codebase's
            own natural language instead.`);
			process.exit(0);
		}
	}
	if (parsed.out) parsed.write = true;
	return parsed;
}

function normaliseI18nChoice(value) {
	const choice = String(value ?? '').toLowerCase();
	if (['yes', 'y', 'true', '1'].includes(choice)) return 'yes';
	if (['no', 'n', 'false', '0'].includes(choice)) return 'no';
	return 'auto';
}

async function writeDetectionFiles(outDir, detection) {
	await mkdir(outDir, { recursive: true });
	await writeFile(join(outDir, 'PROJECT-DETECTION.json'), `${JSON.stringify(detection, null, 2)}\n`);
	await writeFile(join(outDir, 'PROJECT-DETECTION.md'), `${toMarkdown(detection)}\n`);
}

async function detectProject(projectRoot, options = {}) {
	const packageJson = await readJsonIfExists(join(projectRoot, 'package.json'));
	const deps = {
		...(packageJson?.dependencies ?? {}),
		...(packageJson?.devDependencies ?? {}),
	};
	const scripts = packageJson?.scripts ?? {};
	const files = await listTopLevelFiles(projectRoot);
	const has = (name) => Object.prototype.hasOwnProperty.call(deps, name);
	const hasFile = (name) => files.includes(name);
	const hasPrefix = (prefix) => files.some((file) => file.startsWith(prefix));

	const framework = detectFramework({ has, hasFile, hasPrefix });
	const renderer = detectRenderer({ has, framework });
	const language = detectLanguage({ hasFile, hasPrefix });
	const styling = detectStyling({ deps, has, hasFile, hasPrefix });
	const serverState = detectServerState(has);
	const clientState = detectClientState(has);
	const router = detectRouter({ has, framework });
	const testing = detectTesting(has);
	const packageManager = detectPackageManager(files);
	const buildTool = detectBuildTool({ has, hasFile, framework });
	const sourceFiles = await collectSourceFiles(projectRoot);
	const i18n = await detectI18n({ has, projectRoot, sourceFiles, choice: options.i18nChoice ?? 'auto' });

	return {
		cwd: projectRoot,
		packageName: packageJson?.name ?? null,
		framework,
		renderer,
		language,
		buildTool,
		router,
		styling,
		serverState,
		clientState,
		testing,
		packageManager,
		i18n,
		commands: buildCommands({ packageManager, scripts, language }),
		signals: {
			hasSrc: await exists(join(projectRoot, 'src')),
			hasAppDir: await exists(join(projectRoot, 'app')),
			hasPagesDir: await exists(join(projectRoot, 'pages')),
			hasPackageJson: Boolean(packageJson),
		},
		recommendations: buildRecommendations({
			framework,
			renderer,
			language,
			buildTool,
			router,
			styling,
			serverState,
			clientState,
			testing,
			i18n,
		}),
	};
}

function detectFramework({ has, hasFile, hasPrefix }) {
	if (has('next') || hasFile('next.config.js') || hasFile('next.config.mjs') || hasFile('next.config.ts')) return 'next';
	if (has('nuxt') || hasFile('nuxt.config.ts') || hasFile('nuxt.config.js')) return 'nuxt';
	if (has('@angular/core') || hasFile('angular.json')) return 'angular';
	if (has('@sveltejs/kit') || hasFile('svelte.config.js')) return 'sveltekit';
	if (has('@remix-run/react') || hasFile('remix.config.js') || hasFile('remix.config.mjs')) return 'remix';
	if (has('vite') || hasFile('vite.config.ts') || hasFile('vite.config.js') || hasFile('vite.config.mjs')) return 'vite';
	if (has('expo')) return 'expo';
	if (has('react-native')) return 'react-native';
	if (hasPrefix('astro.config.')) return 'astro';
	return 'unknown';
}

function detectRenderer({ has, framework }) {
	if (has('react') || ['next', 'remix', 'vite', 'expo', 'react-native'].includes(framework)) return 'react';
	if (has('vue') || framework === 'nuxt') return 'vue';
	if (has('svelte') || framework === 'sveltekit') return 'svelte';
	if (framework === 'angular') return 'angular';
	return 'unknown';
}

function detectLanguage({ hasFile, hasPrefix }) {
	if (hasFile('tsconfig.json') || hasPrefix('tsconfig.')) return 'typescript';
	if (hasFile('jsconfig.json')) return 'javascript';
	return 'unknown';
}

function detectStyling({ deps, has, hasFile, hasPrefix }) {
	const styling = [];
	if (has('tailwindcss') || hasFile('tailwind.config.js') || hasFile('tailwind.config.ts')) {
		const version = deps.tailwindcss?.replace(/^[^\d]*/, '') ?? 'unknown';
		styling.push(version.startsWith('4') ? 'tailwind-v4' : 'tailwind');
	}
	if (has('styled-components')) styling.push('styled-components');
	if (has('@emotion/react') || has('@emotion/styled')) styling.push('emotion');
	if (has('sass') || has('less') || hasPrefix('postcss.config.')) styling.push('css-tooling');
	if (has('class-variance-authority')) styling.push('cva');
	if (has('tailwind-merge')) styling.push('tailwind-merge');
	return styling;
}

function detectServerState(has) {
	const state = [];
	if (has('@tanstack/react-query') || has('react-query')) state.push('tanstack-query');
	if (has('swr')) state.push('swr');
	if (has('@apollo/client')) state.push('apollo-client');
	if (has('urql')) state.push('urql');
	if (has('axios')) state.push('axios');
	return state;
}

function detectClientState(has) {
	const state = [];
	if (has('zustand')) state.push('zustand');
	if (has('@reduxjs/toolkit') || has('redux')) state.push('redux');
	if (has('jotai')) state.push('jotai');
	if (has('recoil')) state.push('recoil');
	if (has('pinia')) state.push('pinia');
	return state;
}

function detectRouter({ has, framework }) {
	if (framework === 'next') return 'next-router';
	if (framework === 'nuxt') return 'nuxt-router';
	if (framework === 'sveltekit') return 'sveltekit-router';
	if (framework === 'angular') return 'angular-router';
	if (has('react-router') || has('react-router-dom')) return 'react-router';
	if (has('vue-router')) return 'vue-router';
	return 'unknown';
}

function detectTesting(has) {
	const testing = [];
	if (has('vitest')) testing.push('vitest');
	if (has('jest')) testing.push('jest');
	if (has('@playwright/test')) testing.push('playwright');
	if (has('cypress')) testing.push('cypress');
	if (has('@testing-library/react')) testing.push('testing-library-react');
	return testing;
}

function detectBuildTool({ has, hasFile, framework }) {
	if (framework === 'next') return 'next';
	if (framework === 'nuxt') return 'nuxt';
	if (framework === 'sveltekit') return 'sveltekit';
	if (has('vite') || hasFile('vite.config.ts') || hasFile('vite.config.js')) return 'vite';
	if (has('webpack')) return 'webpack';
	if (has('turbo')) return 'turbo';
	return 'unknown';
}

function detectPackageManager(files) {
	if (files.includes('pnpm-lock.yaml')) return 'pnpm';
	if (files.includes('yarn.lock')) return 'yarn';
	if (files.includes('bun.lockb') || files.includes('bun.lock')) return 'bun';
	if (files.includes('package-lock.json')) return 'npm';
	return 'unknown';
}

async function collectSourceFiles(projectRoot) {
	const collected = [];
	const queue = [projectRoot];
	while (queue.length > 0 && collected.length < MAX_SCANNED_FILES) {
		const dir = queue.shift();
		let entries = [];
		try {
			entries = await readdir(dir, { withFileTypes: true });
		} catch {
			continue;
		}
		for (const entry of entries) {
			if (collected.length >= MAX_SCANNED_FILES) break;
			if (entry.name.startsWith('.')) continue;
			const full = join(dir, entry.name);
			if (entry.isDirectory()) {
				if (!SKIPPED_DIRS.has(entry.name)) queue.push(full);
			} else if (SOURCE_EXTENSIONS.some((extension) => entry.name.endsWith(extension))) {
				collected.push(full);
			}
		}
	}
	return collected;
}

async function detectI18n({ has, projectRoot, sourceFiles, choice }) {
	const libraries = I18N_LIBRARIES.filter(([dependency]) => has(dependency)).map(([, name]) => name);
	const localeDirs = [];
	for (const candidate of LOCALE_DIR_CANDIDATES) {
		if (await exists(join(projectRoot, candidate))) localeDirs.push(candidate);
	}
	const locales = localeDirs.length > 0 ? await listLocales(join(projectRoot, localeDirs[0])) : [];
	const detected = libraries.length > 0 || localeDirs.length > 0;
	const enabled = choice === 'auto' ? detected : choice === 'yes';
	const sourceLanguage = await detectSourceLanguage(sourceFiles);

	return {
		enabled,
		answeredBy: choice === 'auto' ? 'detection' : 'user',
		detected,
		libraries,
		localeDirs,
		locales,
		sourceLanguage: sourceLanguage.language,
		sourceLanguageConfidence: sourceLanguage.confidence,
		sourceLanguageEvidence: sourceLanguage.evidence,
	};
}

async function listLocales(localeDir) {
	try {
		const entries = await readdir(localeDir, { withFileTypes: true });
		return entries
			.filter((entry) => entry.isDirectory() || /\.(json|ya?ml|ts|js)$/.test(entry.name))
			.map((entry) => entry.name.replace(/\.(json|ya?ml|ts|js)$/, ''))
			.filter((name) => /^[a-z]{2}([-_][A-Za-z0-9]+)?$/.test(name))
			.sort();
	} catch {
		return [];
	}
}

// Reads the natural language actually used in the codebase's own strings and comments, so
// an agent generating new display text matches it instead of defaulting to English.
async function detectSourceLanguage(sourceFiles) {
	const scores = new Map();
	let scanned = 0;
	for (const file of sourceFiles) {
		let content = '';
		try {
			content = (await readFile(file, 'utf8')).slice(0, MAX_BYTES_PER_FILE);
		} catch {
			continue;
		}
		scanned += 1;
		for (const [language, pattern] of LANGUAGE_PATTERNS) {
			const matches = content.match(pattern);
			if (matches) scores.set(language, (scores.get(language) ?? 0) + matches.length);
		}
	}

	const ranked = [...scores.entries()].sort((left, right) => right[1] - left[1]);
	const [topLanguage, topCount] = ranked[0] ?? [null, 0];
	if (!topLanguage || topCount < 10) {
		return {
			language: 'en',
			confidence: scanned === 0 ? 'unknown' : 'low',
			evidence: `no non-Latin script found in ${scanned} scanned source files; assuming English`,
		};
	}
	return {
		language: topLanguage,
		confidence: topCount >= 50 ? 'high' : 'medium',
		evidence: `${topCount} ${topLanguage} characters across ${scanned} scanned source files`,
	};
}

function buildCommands({ packageManager, scripts, language }) {
	const manager = packageManager === 'unknown' ? 'npm' : packageManager;
	const runScript = (name) => (manager === 'npm' ? `npm run ${name}` : `${manager} run ${name}`);
	const runBinary = (command) => {
		if (manager === 'pnpm') return `pnpm exec ${command}`;
		if (manager === 'bun') return `bunx ${command}`;
		if (manager === 'yarn') return `yarn ${command}`;
		return `npx ${command}`;
	};
	const firstScript = (...names) => names.find((name) => isRealScript(scripts[name]));
	const scriptOr = (fallback, ...names) => {
		const found = firstScript(...names);
		return found ? runScript(found) : fallback;
	};

	return {
		packageManager: manager,
		lint: scriptOr(null, 'lint', 'eslint'),
		typecheck: scriptOr(
			language === 'typescript' ? runBinary('tsc --noEmit') : null,
			'typecheck',
			'type-check',
			'tsc',
		),
		test: scriptOr(null, 'test:unit', 'test'),
		e2e: scriptOr(null, 'test:e2e', 'e2e'),
		build: scriptOr(null, 'build'),
	};
}

function isRealScript(script) {
	if (typeof script !== 'string') return false;
	return !/no test specified/i.test(script);
}

function buildRecommendations(context) {
	const recommendations = [];
	if (context.language === 'typescript') recommendations.push('Keep strict TypeScript rules active.');
	if (context.renderer === 'react') recommendations.push('Use function components, named exports, and custom hooks for reusable logic.');
	if (context.framework === 'next') recommendations.push('Respect Next.js app/pages routing; do not force Vite-style router structure.');
	if (context.framework === 'vite') recommendations.push('Use Vite conventions; keep routing explicit unless the repo already uses file-based routing.');
	if (context.serverState.includes('tanstack-query')) recommendations.push('Put REST server state behind TanStack Query hooks and stable query-key factories.');
	if (context.serverState.includes('swr')) recommendations.push('Put REST server state behind SWR hooks and stable key factories.');
	if (context.clientState.includes('zustand')) recommendations.push('Keep Zustand for client state only; do not mirror REST cache in stores.');
	if (context.styling.includes('tailwind-v4')) recommendations.push('Use Tailwind v4 @theme tokens; do not create tailwind.config.js unless the repo already has one.');
	if (context.styling.includes('tailwind')) recommendations.push('Use existing Tailwind config and tokens; avoid hardcoded colors.');
	if (context.testing.length > 0) recommendations.push(`Use existing test stack: ${context.testing.join(', ')}.`);
	if (context.i18n?.enabled) {
		const via = context.i18n.libraries.length > 0 ? context.i18n.libraries.join(', ') : 'the existing translation setup';
		recommendations.push(`Route every display string through ${via}; add each new key to all locales.`);
	} else {
		recommendations.push(`Write display strings inline in ${context.i18n?.sourceLanguage ?? 'en'} — the codebase's own language. Do not introduce an i18n library.`);
	}
	return recommendations;
}

function toI18nSection(i18n) {
	const source = i18n.answeredBy === 'user' ? 'answered by the user at install time' : 'inferred from dependencies and locale folders';
	const lines = [
		'## Display strings (i18n)',
		'',
		`- i18n in use: **${i18n.enabled ? 'yes' : 'no'}** (${source})`,
		`- libraries: ${i18n.libraries.length ? i18n.libraries.join(', ') : 'none'}`,
		`- locale folders: ${i18n.localeDirs.length ? i18n.localeDirs.join(', ') : 'none'}`,
		`- locales: ${i18n.locales.length ? i18n.locales.join(', ') : 'none'}`,
		`- codebase language: **${i18n.sourceLanguage}** (confidence: ${i18n.sourceLanguageConfidence} — ${i18n.sourceLanguageEvidence})`,
		'',
	];

	if (i18n.enabled) {
		lines.push(
			'**Rule:** never hardcode a display string. Add the key through the library above and',
			'add it to every locale listed. Follow `CODING-RULES.md` section 10.',
		);
		if (i18n.libraries.length === 0) {
			lines.push(
				'',
				'⚠ i18n is marked as in use but no library was detected. Find how the repo loads',
				'translations before adding keys; do not install a new library on your own.',
			);
		}
	} else {
		lines.push(
			`**Rule:** this repo has no i18n layer. Write display strings inline, in **${i18n.sourceLanguage}**,`,
			'matching the tone and wording of nearby strings. Do **not** install an i18n library, create a',
			'locale folder, or wrap strings in a `t()` helper — that is out of scope unless the task asks for it.',
		);
		if (i18n.detected) {
			lines.push(
				'',
				'⚠ i18n signals were found in the repo but i18n was turned off. Re-run detection with',
				'`--i18n yes` if that was wrong.',
			);
		}
		if (i18n.sourceLanguageConfidence === 'low' || i18n.sourceLanguageConfidence === 'unknown') {
			lines.push(
				'',
				'⚠ Codebase language was not detected confidently. Confirm against existing strings in the',
				'files you touch before writing new ones.',
			);
		}
	}
	return lines;
}

function formatCommand(command) {
	return command ? `\`${command}\`` : 'null (not configured)';
}

async function readJsonIfExists(path) {
	try {
		return JSON.parse(await readFile(path, 'utf8'));
	} catch {
		return null;
	}
}

async function listTopLevelFiles(projectRoot) {
	try {
		return await readdir(projectRoot);
	} catch {
		return [];
	}
}

async function exists(path) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

function toMarkdown(result) {
	const lines = [
		'# Framework Detection',
		'',
		`- cwd: ${result.cwd}`,
		`- package: ${result.packageName ?? 'unknown'}`,
		`- framework: ${result.framework}`,
		`- renderer: ${result.renderer}`,
		`- language: ${result.language}`,
		`- build tool: ${result.buildTool}`,
		`- router: ${result.router}`,
		`- package manager: ${result.packageManager}`,
		`- styling: ${result.styling.length ? result.styling.join(', ') : 'unknown'}`,
		`- server state: ${result.serverState.length ? result.serverState.join(', ') : 'unknown'}`,
		`- client state: ${result.clientState.length ? result.clientState.join(', ') : 'unknown'}`,
		`- testing: ${result.testing.length ? result.testing.join(', ') : 'unknown'}`,
		'',
		...toI18nSection(result.i18n),
		'',
		'## Validation commands',
		'',
		'Substitute these for the placeholders in `CHECKLIST.md`. `null` means the repo has no such',
		'script — skip that check instead of inventing a command.',
		'',
		`- lint: ${formatCommand(result.commands.lint)}`,
		`- typecheck: ${formatCommand(result.commands.typecheck)}`,
		`- test: ${formatCommand(result.commands.test)}`,
		`- e2e: ${formatCommand(result.commands.e2e)}`,
		`- build: ${formatCommand(result.commands.build)}`,
		'',
		'## Recommendations',
		...(result.recommendations.length
			? result.recommendations.map((item) => `- ${item}`)
			: ['- No framework-specific recommendation detected. Use universal modularity rules only.']),
		'',
		'---',
		'',
		'Stale after a dependency, lockfile, or tooling change. Refresh with:',
		'',
		'```bash',
		'node .agents/skills/modular-codebase-rules/scripts/detect-framework.mjs --cwd "$PWD" --write',
		'```',
	];
	return lines.join('\n');
}
