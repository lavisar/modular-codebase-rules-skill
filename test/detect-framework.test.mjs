import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const detector = fileURLToPath(new URL('../plugin/skills/modular-codebase-rules/scripts/detect-framework.mjs', import.meta.url));

test('refresh keeps a user i18n answer, re-infers an inferred one', (t) => {
	const cwd = mkdtempSync(join(tmpdir(), 'detect-'));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const detect = (...args) => {
		execFileSync(process.execPath, [detector, '--cwd', cwd, '--write', ...args]);
		const saved = join(cwd, '.agents/skills/modular-codebase-rules/project-detection.json');
		const { enabled, answeredBy } = JSON.parse(readFileSync(saved, 'utf8')).i18n;
		return [enabled, answeredBy];
	};
	writeFileSync(join(cwd, 'package.json'), '{}');

	assert.deepEqual(detect(), [false, 'detection']);
	mkdirSync(join(cwd, 'locales'));
	assert.deepEqual(detect(), [true, 'detection'], 'inferred answer follows the repo');

	assert.deepEqual(detect('--i18n', 'no'), [false, 'user']);
	assert.deepEqual(detect(), [false, 'user'], 'user answer survives a refresh');
	assert.deepEqual(detect('--i18n', 'auto'), [true, 'detection'], 'explicit auto resets it');
});

test('a small Vietnamese repo is not reported as English, a single name is', (t) => {
	const cwd = mkdtempSync(join(tmpdir(), 'detect-'));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	writeFileSync(join(cwd, 'package.json'), '{}');
	const detect = (source) => {
		writeFileSync(join(cwd, 'app.ts'), source);
		const { sourceLanguage, sourceLanguageConfidence } = JSON.parse(execFileSync(process.execPath, [detector, '--cwd', cwd], { encoding: 'utf8' })).i18n;
		return [sourceLanguage, sourceLanguageConfidence];
	};

	assert.deepEqual(detect("const a = 'Tổng tiền', b = 'Danh sách đơn hàng', c = 'Địa chỉ';"), ['vi', 'low']);
	assert.deepEqual(detect("// author: Nguyễn Văn An"), ['en', 'low']);
});
