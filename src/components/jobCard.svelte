<script lang="ts">
	import { roleFacts, track } from '$lib/analytics';
	import type { Source } from '$lib/analytics';
	import { ago, getCategory, MATCH_THRESHOLD, NEW_DAYS, seniorityLabel } from '$lib/board';
	import type { Job } from '$lib/board';
	import { setStatus, tracked } from '$lib/personal';
	import { jobPath } from '$lib/seo';
	import { slide } from 'svelte/transition';
	import Avatar from './avatar.svelte';
	import Salary from './salary.svelte';
	import SaveButton from './saveButton.svelte';

	export let job: Job;
	/** 0–100, or null to hide the badge */
	export let score: number | null = null;
	/** where this card is shown, for analytics */
	export let source: Source = 'board';

	function applied() {
		setStatus(job.id, 'applied');
		track('apply_clicked', { ...roleFacts(job), source });
	}
	function toggle() {
		open = !open;
		if (open) {
			const { company, industry, seniority } = roleFacts(job);
			track('role_opened', { company, industry, seniority, source });
		}
	}

	let open = false;

	$: industry = getCategory(job.company.industry, 'industry');
	$: details = [seniorityLabel(job.seniority), job.arrangement, job.region].filter(Boolean);
	$: scoreClass =
		score !== null && score >= 80
			? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
			: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200';
</script>

<article
	class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-5"
>
	<div class="flex items-start gap-3 sm:gap-4">
		<a
			href="/company/{job.company.id}"
			class="shrink-0 hover:no-underline"
			aria-label="{job.company.name} profile"
		>
			<Avatar company={job.company} size="md" />
		</a>
		<div class="min-w-0 flex-1">
			<p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
				<a
					href="/company/{job.company.id}"
					class="font-semibold text-slate-700 hover:underline dark:text-slate-200"
					>{job.company.name}</a
				>
				<a
					href="/category/{industry.slug}"
					class="rounded-full px-2 py-0.5 text-[11px] font-semibold hover:no-underline {industry.chip}"
					>{industry.name}</a
				>
			</p>
			<button
				type="button"
				class="mt-1 block w-full text-left"
				aria-expanded={open}
				on:click={toggle}
			>
				<span
					class="block text-lg font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-[22px]"
				>
					{job.title}
				</span>
				<span class="mt-1 flex flex-wrap items-center gap-2 leading-tight empty:hidden">
					{#if job.postedDays !== null && job.postedDays <= NEW_DAYS}
						<span
							class="rounded bg-send-green px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white"
							>New</span
						>
					{/if}
					{#if score !== null && score >= MATCH_THRESHOLD}
						<span
							class="rounded px-1.5 py-0.5 text-[11px] font-bold {scoreClass}"
							title="How well this role fits your answers">{score}% match</span
						>
					{/if}
					{#if $tracked[job.id]?.status === 'applied'}
						<span
							class="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
							>Applied</span
						>
					{/if}
				</span>
				<span
					class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-slate-500 dark:text-slate-400"
				>
					<Salary {job} /><span>{details.join(' · ')}</span>
				</span>
				{#if job.postedDays !== null || job.verifiedDays !== null}
					<span class="mt-0.5 hidden whitespace-nowrap text-sm text-slate-400 sm:block">
						{#if job.postedDays !== null}<span>Posted {ago(job.postedDays)}</span>{/if}
						{#if job.postedDays !== null && job.verifiedDays !== null}<span aria-hidden="true">
								·
							</span>{/if}
						{#if job.verifiedDays !== null}<span class="text-emerald-600 dark:text-emerald-400"
								>✓ Still open</span
							>{/if}
					</span>
				{/if}
			</button>
			<a href={jobPath(job.id)} aria-label="Job details for {job.title}" class="mt-1 inline-block text-sm font-semibold text-slate-600 underline dark:text-slate-300">Job details</a>
		</div>
		<div class="hidden shrink-0 items-center gap-2 sm:flex">
			{#if job.applyUrl}
				<a
					href={job.applyUrl}
					target="_blank"
					rel="noopener noreferrer"
					on:click={applied}
					class="btn3d btn3d-primary btn3d-sm"><span>Apply</span></a
				>
			{/if}
			<SaveButton jobId={job.id} {job} {source} />
		</div>
	</div>
	<!-- phones: freshness and actions share one line, so the title keeps the full width -->
	<div class="mt-3 flex items-center justify-between gap-2 sm:hidden">
		<span class="whitespace-nowrap text-sm text-slate-400">
			{#if job.postedDays !== null}Posted {ago(job.postedDays)}{/if}{#if job.postedDays !== null && job.verifiedDays !== null} · {/if}{#if job.verifiedDays !== null}<span class="text-emerald-600 dark:text-emerald-400">✓ Still open</span>{/if}
		</span>
		<div class="flex items-center gap-1">
			<SaveButton jobId={job.id} {job} {source} />
			{#if job.applyUrl}
				<a href={job.applyUrl} target="_blank" rel="noopener noreferrer" on:click={applied} class="btn3d btn3d-primary btn3d-sm"><span>Apply</span></a>
			{/if}
		</div>
	</div>
	{#if open}
		<div transition:slide|local class="pt-3 sm:pl-[92px]">
			{#if job.description}
				<p class="text-sm text-slate-600 dark:text-slate-300">{job.description}</p>
			{/if}
			{#if job.applyUrl}
				<a
					href={job.applyUrl}
					target="_blank"
					rel="noopener noreferrer"
					on:click={applied}
					class="mt-3 inline-block text-sm font-semibold text-send-green hover:underline"
					>Read the full role and apply ↗</a
				>
			{/if}
		</div>
	{/if}

</article>
