<script context="module" lang="ts">
	import type { Load } from '@sveltejs/kit';
	import { fetchBoardAsset, loadBoard } from '$lib/board';
	import { isJobId } from '$lib/seo';

	export const load: Load = async ({ params, fetch }) => {
		if (!isJobId(params.id)) return { status: 404, error: 'Job not found' };
		const { jobs, offline, generatedAt } = await loadBoard(fetch);
		if (offline) return { status: 503, error: 'The job board is temporarily unavailable' };
		const job = jobs.find((role) => role.id === params.id && role.company.top);
		if (!job) return { status: 404, error: 'This job is no longer listed' };

		let fullDescription = '';
		if (job.descriptionDigest && /^[a-f0-9]{64}$/.test(job.descriptionDigest)) {
			try {
				const result = await fetchBoardAsset(`/data/job-details/${job.id}-${job.descriptionDigest}.txt`, fetch);
				if (result.ok && result.headers.get('content-type')?.startsWith('text/plain')) {
					fullDescription = await result.text();
				}
			} catch {
				// The listing summary remains available if the description cannot be fetched.
			}
		}
		return { props: { job, fullDescription, generatedAt } };
	};
</script>

<script lang="ts">
	import type { Job } from '$lib/board';
	import { jobPath, jobPosting } from '$lib/seo';
	import { roleFacts, track } from '$lib/analytics';
	import { setStatus } from '$lib/personal';
	import Salary from '../../components/salary.svelte';
	import Seo from '../../components/seo.svelte';

	export let job: Job;
	export let fullDescription: string;
	export let generatedAt: string | null;

	$: summary = `View the ${job.title} role at ${job.company.name}${job.region ? ` in ${job.region}` : ''} and apply through the employer.`;
	$: structuredData = jobPosting(job, fullDescription, generatedAt);
</script>

<Seo title="{job.title} at {job.company.name} | orbbits job" description={summary} path={jobPath(job.id)} noindex={!job.description} {structuredData} />

<article class="mx-auto max-w-3xl space-y-5 py-8 sm:py-12">
	<a href="/company/{job.company.id}" class="text-sm font-semibold text-slate-600 dark:text-slate-300">
		{job.company.name} jobs
	</a>
	<h1 class="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-4xl">{job.title}</h1>
	<p class="flex flex-wrap gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
		{#if job.region}<span>{job.region}</span>{/if}
		{#if job.arrangement}<span>{job.arrangement}</span>{/if}
		<Salary {job} />
	</p>
	{#if job.postedAt}
		<p class="text-sm text-slate-600 dark:text-slate-300">
			Posted <time datetime={job.postedAt}>{job.postedAt.slice(0, 10)}</time>
		</p>
	{/if}
	{#if job.applyUrl}
		<a href={job.applyUrl} class="btn3d btn3d-primary" on:click={() => {
			setStatus(job.id, 'applied');
			track('apply_clicked', { ...roleFacts(job), source: 'board' });
		}}><span>Apply on {job.company.name}’s website</span></a>
	{/if}
	{#if fullDescription || job.description}
		<section class="space-y-3">
			<h2 class="text-lg font-bold text-slate-900 dark:text-white">Job description</h2>
			<p class="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-200">{fullDescription || job.description}</p>
		</section>
	{/if}
</article>
