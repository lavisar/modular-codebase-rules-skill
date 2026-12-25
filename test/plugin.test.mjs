import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const version = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).version;

test('the plugin and the npm package have the same version', () => {
	assert.equal(version('../plugin/.claude-plugin/plugin.json'), version('../package.json'));
});

test('the plugin holds only files the plugin directory accepts', () => {
	const files = readdirSync(new URL('../plugin', import.meta.url), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
	for (const { name } of files) assert.match(name, /\.(md|json|png)$|^LICENSE$/);
});
