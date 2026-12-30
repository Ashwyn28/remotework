import type { RequestHandler } from '@sveltejs/kit';
import { loadBoard, topJobs } from '$lib/board';
import { isMu } from '$lib/region';
import { paidJobs } from '$lib/salaries';
import { absoluteUrl, escapeMarkup, isJobId, jobPath } from '$lib/seo';

export const get: RequestHandler = async () => {
	const { jobs, offline } = await loadBoard();
	if (offline) return { status: 503, body: 'The job board is temporarily unavailable' };

	const paths = new Set(['/']);
	// Mauritius lists the salaries page only once a role there states its pay
	if (!isMu || paidJobs(jobs).length) paths.add('/salaries');
	for (const job of topJobs(jobs)) {
		if (job.industry) paths.add(`/category/${encodeURIComponent(job.industry)}`);
		if (job.workType) paths.add(`/category/${encodeURIComponent(job.workType)}`);
		paths.add(`/company/${encodeURIComponent(job.company.id)}`);
		if (job.description && isJobId(job.id)) paths.add(jobPath(job.id));
	}
	const urls = [...paths].sort().map((path) => `<url><loc>${escapeMarkup(absoluteUrl(path))}</loc></url>`);
	return {
		headers: { 'content-type': 'application/xml; charset=utf-8' },
		body: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
	};
};
