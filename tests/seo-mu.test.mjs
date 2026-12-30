// The Mauritius renderer. Run after `VITE_REGION=mu npm run build`; skipped on a UK build.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const built = new URL('../.svelte-kit/lambda/handler.mjs', import.meta.url);
let isMauritius = false;
try {
	isMauritius = readFileSync(built, 'utf8').includes('http://localhost:3001');
} catch {
	// nothing built yet
}

const roleId = '0123456789abcdef';
const digest = 'a'.repeat(64);
const company = { id: 'example', name: 'Example', industry: 'it-services', is_top: true, rank: 1 };
const now = new Date();
const role = (id, extra = {}) => ({
	id,
	company: company.id,
	job_title: 'Software Engineer',
	description: 'Build accessible software.',
	description_digest: digest,
	category: 'engineering',
	region: 'Ebene, Mauritius',
	open_to: 'local',
	arrangement: '',
	salary: '',
	salary_estimated: false,
	application_url: 'https://example.com/apply',
	posted_at: new Date(now - 86400000).toISOString(),
	posted_at_is_original: true,
	verified_at: now.toISOString().slice(0, 10),
	...extra
});
const figure = /Rs\s?\d|MUR\s?\d|baseSalary/;

test('Mauritius pages claim no pay until a role states it', { skip: !isMauritius }, async (t) => {
	const { handler } = await import(built);
	let listings = [role(roleId)];
	t.mock.method(globalThis, 'fetch', (url) =>
		url.pathname === '/data/board.json'
			? Response.json({
					region: 'mu',
					companies: [company],
					listings,
					generated_at: now.toISOString()
			  })
			: new Response('Build accessible software.')
	);
	const request = (path, query = '') =>
		handler({
			rawPath: path,
			rawQueryString: query,
			requestContext: { http: { method: 'GET', sourceIp: '127.0.0.1' } }
		});

	for (const path of ['/', `/jobs/${roleId}`, '/company/example', '/category/it-services']) {
		const page = await request(path);
		assert.equal(page.statusCode, 200, path);
		assert.doesNotMatch(page.body, figure, path);
		assert.ok(page.body.includes(`rel="canonical" href="http://localhost:3001${path}"`), path);
		assert.ok(!page.body.includes('jobs.orbbits.io'), path);
	}
	const job = await request(`/jobs/${roleId}`);
	assert.match(job.body, /"addressCountry":"MU"/);

	const salaries = await request('/salaries');
	assert.equal(salaries.statusCode, 200);
	assert.match(salaries.body, /No open role in Mauritius states its pay yet\./);
	assert.match(salaries.body, /name="robots" content="noindex/);
	assert.doesNotMatch(salaries.body, /Salary distribution|Median|by level/);
	assert.doesNotMatch(salaries.body, figure);
	const level = await request('/salaries/senior');
	assert.equal(level.statusCode, 301);
	assert.equal((await request('/salaries', 'level=senior')).statusCode, 200);
	assert.ok(!(await request('/sitemap.xml')).body.includes('/salaries'));

	// posted rupee pay brings the salary features back
	listings = ['1', '2', '3'].map((n) =>
		role(n.repeat(16), { salary: 'Rs 60k – Rs 90k', salary_estimated: false })
	);
	const paid = await request('/salaries');
	assert.match(paid.body, /Salary distribution/);
	assert.match(paid.body, /Rs 75k/);
	assert.doesNotMatch(paid.body, /noindex/);
	assert.match((await request('/')).body, /Rs 60k – Rs 90k a month/);
	assert.ok((await request('/sitemap.xml')).body.includes('/salaries'));
});

// Holds whatever VITE_POSTHOG_KEY or .env.production said when the site was built.
test('a Mauritius build carries no analytics key', { skip: !isMauritius }, () => {
	const root = new URL('../build/', import.meta.url);
	const files = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js'));
	assert.ok(files.length > 0);
	for (const file of files) {
		assert.doesNotMatch(readFileSync(new URL(file, root), 'utf8'), /phc_[A-Za-z0-9]{10}/, file);
	}
});
