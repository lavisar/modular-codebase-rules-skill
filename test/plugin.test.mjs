import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const version = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).version;

test('the plugin and the npm package have the same version', () => {
	assert.equal(version('../plugin/.claude-plugin/plugin.json'), version('../package.json'));
});
