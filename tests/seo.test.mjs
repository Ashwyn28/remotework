import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handler } from '../.svelte-kit/lambda/handler.mjs';

const roleId = '0123456789abcdef';
const digest = 'a'.repeat(64);
const company = { id: 'example', name: 'Example', industry: 'fintech', is_top: true, rank: 1 };
const now = new Date();
const description = 'Build accessible software.\n\nHelp teammates review changes.';
const openRole = {
	id: roleId,
	company: company.id,
	job_title: 'Software Engineer',
	description: 'Build accessible software.',
	description_digest: digest,
	category: 'engineering',
	region: 'United Kingdom',
	arrangement: 'Remote',
	application_url: 'https://example.com/apply',
	posted_at: new Date(now - 86400000).toISOString(),
	posted_at_is_original: true,
	verified_at: now.toISOString().slice(0, 10)
};

function request(path, method = 'GET') {
	return handler({
		rawPath: path,
		rawQueryString: '',
		requestContext: { http: { method, sourceIp: '127.0.0.1' } }
	});
}

test('public pages and sitemap follow the current job feed', async (t) => {
	let listings = [openRole];
	let feedAvailable = true;
	t.mock.method(globalThis, 'fetch', (url) => {
		if (url.pathname === '/data/board.json') {
			return feedAvailable
				? Response.json({ companies: [company], listings, generated_at: now.toISOString() })
				: new Response(null, { status: 503 });
		}
		assert.equal(url.pathname, `/data/job-details/${roleId}-${digest}.txt`);
		return new Response(description);
	});

	for (const path of ['/', '/category/engineering', '/company/example']) {
		const page = await request(path);
		assert.equal(page.statusCode, 200);
		assert.match(page.body, /<h1[\s>]/);
		assert.match(page.body, /Software Engineer/);
		assert.ok(page.body.includes(`href="/jobs/${roleId}"`));
		assert.ok(page.body.includes(`rel="canonical" href="https://jobs.orbbits.io${path}"`));
	}

	const job = await request(`/jobs/${roleId}`);
	assert.equal(job.statusCode, 200);
	assert.ok(job.body.includes(description));
	const script = job.body.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/);
	const schema = JSON.parse(script[1]);
	assert.equal(schema['@type'], 'JobPosting');
	assert.equal(schema.jobLocationType, 'TELECOMMUTE');
	assert.equal(schema.applicantLocationRequirements.name, 'United Kingdom');
	assert.equal(schema.description, '<p>Build accessible software.</p><p>Help teammates review changes.</p>');

	const sitemap = await request('/sitemap.xml');
	assert.equal(sitemap.statusCode, 200);
	assert.match(sitemap.headers['content-type'], /^application\/xml/);
	assert.ok(sitemap.body.includes(`<loc>https://jobs.orbbits.io/jobs/${roleId}</loc>`));
	assert.equal((await request('/', 'HEAD')).body, '');

	listings = [{ ...openRole, verified_at: '2000-01-01' }];
	const unverifiedJob = await request(`/jobs/${roleId}`);
	assert.equal(unverifiedJob.statusCode, 200);
	assert.doesNotMatch(unverifiedJob.body, /application\/ld\+json/);

	listings = [{ ...openRole, description_digest: undefined, posted_at_is_original: false }];
	const legacyJob = await request(`/jobs/${roleId}`);
	assert.equal(legacyJob.statusCode, 200);
	assert.doesNotMatch(legacyJob.body, /application\/ld\+json/);

	listings = [];
	assert.equal((await request(`/jobs/${roleId}`)).statusCode, 404);
	assert.ok(!(await request('/sitemap.xml')).body.includes(roleId));
	assert.equal((await request('/this-does-not-exist')).statusCode, 404);

	feedAvailable = false;
	assert.equal((await request('/')).statusCode, 503);
	assert.equal((await request(`/jobs/${roleId}`)).statusCode, 503);
	assert.equal((await request('/sitemap.xml')).statusCode, 503);

	const agent = await request('/agent');
	assert.equal(agent.statusCode, 200);
	assert.equal(agent.headers['x-robots-tag'], 'noindex');
});
