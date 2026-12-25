import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../plugin/skills/modular-codebase-rules/scripts/run-quiet.mjs', import.meta.url));
const quiet = (code) => spawnSync(process.execPath, [script, process.execPath, '-e', code], { encoding: 'utf8' });
const noise = "for (let i = 0; i < 500; i += 1) console.log('debug ' + i);";

test('keeps the failure and the exit code, hides the noise', () => {
	const { status, stdout } = quiet(`${noise} console.log('not ok 1 - total'); ${noise} process.exitCode = 3;`);
	assert.equal(status, 3);
	assert.match(stdout, /not ok 1 - total/);
	assert.match(stdout, /full log: /);
	assert.ok(stdout.split('\n').length < 40);
});

test('a passing run prints only the summary', () => {
	const { status, stdout } = quiet(`${noise} console.log('pass 28');`);
	assert.equal(status, 0);
	assert.match(stdout, /pass 28/);
	assert.ok(stdout.split('\n').length < 20);
});
