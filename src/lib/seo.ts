import type { Job } from './board';

export const SITE_ORIGIN = 'https://jobs.orbbits.io';
export const absoluteUrl = (path: string) => new URL(path, SITE_ORIGIN).href;
export const jobPath = (id: string) => `/jobs/${encodeURIComponent(id)}`;
export const isJobId = (id: string) => /^[a-f0-9]{16}$/.test(id);

export const jsonLd = (data: object) =>
	`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

export const escapeMarkup = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const ukLocation = /\b(?:UK|United Kingdom|Great Britain|England|Scotland|Wales|Northern Ireland|London|Manchester|Edinburgh|Glasgow|Bristol|Cambridge|Oxford|Leeds|Cardiff|Belfast|Birmingham|Newcastle|Brighton|Reading|Sheffield|Nottingham|Liverpool)\b/i;

export function jobPosting(job: Job, fullDescription: string, generatedAt: string | null) {
	const now = Date.now();
	const feedTime = Date.parse(generatedAt || '');
	if (
		!fullDescription.trim() || !job.applyUrl || !job.title || !job.company.name ||
		!job.postedAtIsOriginal || !job.postedAt ||
		!Number.isFinite(Date.parse(job.postedAt)) || Date.parse(job.postedAt) > now ||
		!generatedAt || job.verifiedAt !== generatedAt.slice(0, 10) ||
		!Number.isFinite(feedTime) || now - feedTime > 36 * 60 * 60 * 1000 ||
		!ukLocation.test(job.region)
	) return null;

	const location = job.mode === 'remote'
		? {
			jobLocationType: 'TELECOMMUTE',
			applicantLocationRequirements: { '@type': 'Country', name: 'United Kingdom' }
		}
		: {
			jobLocation: {
				'@type': 'Place',
				address: { '@type': 'PostalAddress', addressCountry: 'GB' },
				name: job.region
			}
		};
	return {
		'@context': 'https://schema.org',
		'@type': 'JobPosting',
		title: job.title,
		description: fullDescription.split(/\n\s*\n/).map((p) => `<p>${escapeMarkup(p)}</p>`).join(''),
		datePosted: job.postedAt,
		identifier: { '@type': 'PropertyValue', name: job.company.name, value: job.id },
		hiringOrganization: { '@type': 'Organization', name: job.company.name },
		url: absoluteUrl(jobPath(job.id)),
		...location
	};
}
