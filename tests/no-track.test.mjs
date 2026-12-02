import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTrackingOff, NO_TRACK_KEY } from '../src/lib/noTrack.ts';

function memoryStorage() {
	const items = new Map();
	return {
		getItem: (key) => (items.has(key) ? items.get(key) : null),
		setItem: (key, value) => items.set(key, String(value)),
		removeItem: (key) => items.delete(key)
	};
}

const at = (query = '') => new URL(`https://jobs.orbbits.io/${query}`);

test('tracking is on by default', () => {
	assert.equal(isTrackingOff(at(), memoryStorage()), false);
});

test('?notrack=1 turns tracking off and it stays off on later pages', () => {
	const storage = memoryStorage();
	assert.equal(isTrackingOff(at('?notrack=1'), storage), true);
	assert.equal(storage.getItem(NO_TRACK_KEY), '1');
	assert.equal(isTrackingOff(at('salaries'), storage), true);
});

test('?notrack=0 turns tracking back on', () => {
	const storage = memoryStorage();
	isTrackingOff(at('?notrack=1'), storage);
	assert.equal(isTrackingOff(at('?notrack=0'), storage), false);
	assert.equal(isTrackingOff(at(), storage), false);
});

test('other values leave the setting unchanged', () => {
	const storage = memoryStorage();
	isTrackingOff(at('?notrack=1'), storage);
	assert.equal(isTrackingOff(at('?notrack=yes'), storage), true);
});
