import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

// Safari before 16.4 refuses to load a script that holds a lookbehind, which breaks the page
test('no lookbehind in code sent to the browser', () => {
	for (const file of readdirSync('src', { recursive: true })) {
		if (!/\.(ts|js|svelte)$/.test(file)) continue;
		assert.ok(!/\(\?<[!=]/.test(readFileSync(`src/${file}`, 'utf8')), `src/${file}`);
	}
});
