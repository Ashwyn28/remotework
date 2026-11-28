import type { Handle } from '@sveltejs/kit';

const clientRoutes = new Set(['/account', '/agent', '/login', '/match', '/saved']);
const publicPage = /^(?:\/|\/(?:category|company|jobs)\/[^/]+|\/salaries(?:\/[^/]+)?|\/sitemap\.xml)$/;

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname.replace(/\/$/, '') || '/';
	const clientOnly = clientRoutes.has(path);
	const response = await resolve(event, { ssr: !clientOnly });
	const headers = new Headers(response.headers);

	if (clientOnly) headers.set('x-robots-tag', 'noindex');
	if (response.ok && publicPage.test(path)) {
		headers.set('cache-control', 'public, max-age=0, s-maxage=300');
	} else {
		headers.set('cache-control', 'no-store');
	}
	return new Response(response.body, { status: response.status, headers });
};
