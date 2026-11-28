import { readFile } from 'node:fs/promises';
import { Server } from './server/index.js';
import { manifest } from './manifest.js';

const server = new Server(manifest);
const origin = process.env.SITE_ORIGIN || 'https://jobs.orbbits.io';

export async function handler(event) {
	const { method, sourceIp } = event.requestContext.http;
	// Assign the path to a trusted URL. A path beginning with // cannot change the host.
	const url = new URL(origin);
	url.pathname = event.rawPath;
	url.search = event.rawQueryString;

	// SvelteKit removes prerendered client-only pages from the server manifest.
	const shell = /^\/([a-z]+)$/.exec(url.pathname);
	if (shell && shell[1] !== 'index') {
		try {
			const body = await readFile(new URL(`./shells/${shell[1]}.html`, import.meta.url), 'utf8');
			return {
				statusCode: 200,
				headers: {
					'content-type': 'text/html; charset=utf-8',
					'cache-control': 'public, max-age=0, s-maxage=300',
					'x-robots-tag': 'noindex'
				},
				body: method === 'HEAD' ? '' : body
			};
		} catch (error) {
			if (error.code !== 'ENOENT') throw error;
		}
	}

	const response = await server.respond(new Request(url, { method }), {
		getClientAddress: () => sourceIp
	});
	return {
		statusCode: response.status,
		headers: Object.fromEntries(response.headers),
		body: method === 'HEAD' ? '' : await response.text()
	};
}
