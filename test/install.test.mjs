import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const installer = fileURLToPath(new URL('../scripts/install-agent-instructions.mjs', import.meta.url));

test('Claude gets the rules once, also when upgrading from 0.2.0', (t) => {
	const cwd = mkdtempSync(join(tmpdir(), 'install-'));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const install = () => execFileSync(process.execPath, [installer, '--cwd', cwd, '--yes', '--agents', 'claude,cursor'], { stdio: 'ignore' });
	const nested = join(cwd, '.claude/CLAUDE.md');
	writeFileSync(join(cwd, 'package.json'), '{}');

	install();
	const block = readFileSync(join(cwd, 'CLAUDE.md'), 'utf8');
	assert.match(block, /modular-codebase-rules:start/);
	assert.equal(existsSync(nested), false);
	const cursorPath = join(cwd, '.cursor/rules/modular-codebase-rules.mdc');
	const cursor = readFileSync(cursorPath, 'utf8');

	mkdirSync(join(cwd, '.claude'), { recursive: true });
	writeFileSync(nested, block);
	install();
	assert.equal(existsSync(nested), false, 'a file holding only our block is removed');

	writeFileSync(nested, `    npm test\n\n${block}\nKeep me.\n`);
	install();
	const kept = readFileSync(nested, 'utf8');
	assert.equal(kept, '    npm test\n\n\n\nKeep me.\n', 'other content is untouched');
	assert.equal(readFileSync(join(cwd, 'CLAUDE.md'), 'utf8'), block, 'reinstalling changes nothing');
	assert.equal(readFileSync(cursorPath, 'utf8'), cursor, 'reinstalling keeps one frontmatter');

	rmSync(nested);
	symlinkSync('../CLAUDE.md', nested);
	install();
	assert.equal(readFileSync(join(cwd, 'CLAUDE.md'), 'utf8'), block, 'nested file linked to the root file');

	rmSync(nested);
	rmSync(join(cwd, 'CLAUDE.md'));
	writeFileSync(nested, block);
	symlinkSync('.claude/CLAUDE.md', join(cwd, 'CLAUDE.md'));
	install();
	assert.equal(readFileSync(join(cwd, 'CLAUDE.md'), 'utf8'), block, 'root file linked to the nested file');
});
