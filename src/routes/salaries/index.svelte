<script context="module" lang="ts">
	import type { Load } from '@sveltejs/kit';
	import { loadBoard } from '$lib/board';
	import { salaryRows } from '$lib/salaries';

	// Filters live in the query string but are read in the component, not here, so changing
	// them navigates without fetching the board again.
	export const load: Load = async ({ fetch }) => {
		const { jobs, generatedAt, offline } = await loadBoard(fetch);
		if (offline) return { status: 503, error: 'Salary data is temporarily unavailable' };
		return { props: { ...salaryRows(jobs), generatedAt } };
	};
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { jobPath } from '$lib/seo';
	import { COPY, CURRENCY, isMu, PER_PERIOD } from '$lib/region';
	import {
		BAND_SIZE,
		bandOf,
		companiesPaying,
		dimensionOptions,
		filterPaid,
		filtersQuery,
		formatSalary,
		formatSalaryRange,
		MIN_ROLES,
		readFilters,
		salaryBands,
		salaryLevelLabel,
		SALARY_LEVELS,
		salaryStats
	} from '$lib/salaries';
	import type { PaidJob, SalaryFilters } from '$lib/salaries';
	import Avatar from '../../components/avatar.svelte';
	import SalaryChart from '../../components/salaryChart.svelte';
	import Seo from '../../components/seo.svelte';

	export let paid: PaidJob[];
	export let estimated = false;
	export let generatedAt: string | null;

	const companyBatch = 10;
	$: bandIntro = `Roles per ${CURRENCY}${BAND_SIZE}k band of ${estimated ? 'estimated' : 'advertised'} ${
		isMu ? 'monthly ' : ''
	}pay · `;
	const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

	$: filters = readFilters($page.url.searchParams, paid);

	// the view: every role, or one type of work, or one industry
	const countIn = (key: 'work' | 'industry', value: string) =>
		paid.filter(({ job }) => (key === 'work' ? job.workType : job.industry) === value).length;
	$: viewGroups = [
		{ label: 'Type of work', key: 'work' as const },
		{ label: 'Industry', key: 'industry' as const }
	].map((group) => ({
		...group,
		options: dimensionOptions(paid, group.key)
			.map((option) => ({ ...option, count: countIn(group.key, option.value) }))
			.filter(({ count }) => count >= MIN_ROLES)
	}));
	$: view = filters.work ? `work:${filters.work}` : filters.industry ? `industry:${filters.industry}` : '';
	$: viewLabel =
		viewGroups.flatMap(({ key, options }) =>
			options.filter(({ value }) => `${key}:${value}` === view).map(({ label }) => label)
		)[0] ?? 'All roles';

	const navigate = (next: SalaryFilters) =>
		goto(`/salaries${filtersQuery(next)}`, { noscroll: true, keepfocus: true });
	function chooseView(event: Event) {
		const [key, value] = (event.currentTarget as HTMLSelectElement).value.split(':');
		navigate({
			level: filters.level,
			work: key === 'work' ? value : '',
			industry: key === 'industry' ? value : '',
			band: ''
		});
	}
	const chooseLevel = (level: string) => navigate({ ...filters, level, band: '' });
	const chooseBand = (band: string) =>
		navigate({ ...filters, band: filters.band === band ? '' : band });

	// every role in the view fixes the bands, so the axis holds still across levels
	$: inView = filterPaid(paid, { ...filters, level: '' });
	$: levelTabs = [
		{ value: '', label: 'All levels', count: inView.length },
		...SALARY_LEVELS.map(({ value }) => ({
			value,
			label: salaryLevelLabel(value),
			count: inView.filter(({ job }) => job.seniority === value).length
		}))
	];
	$: inLevel = filters.level ? inView.filter(({ job }) => job.seniority === filters.level) : inView;
	$: stats = salaryStats(inLevel);
	$: bands = salaryBands(inLevel, inView);
	$: band = bands.find(({ from }) => String(from) === filters.band);
	$: levelLabel = SALARY_LEVELS.find(({ value }) => value === filters.level)?.label ?? 'All levels';

	$: payers = companiesPaying(band ? band.rows : inLevel);
	let shown = companyBatch;
	$: filters, (shown = companyBatch);

	$: timestamp = generatedAt ? Date.parse(generatedAt) : NaN;
	const roles = (n: number) => `${n} ${n === 1 ? 'role' : 'roles'}`;
	const employers = (n: number) => `${n} ${n === 1 ? 'employer' : 'employers'}`;
</script>

<Seo
	title={COPY.salariesTitle}
	description={COPY.salariesDescription}
	path="/salaries"
/>

<header class="pb-4 pt-5 sm:pb-6 sm:pt-10">
	<h1 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
		Salaries
	</h1>
	<p class="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400 sm:text-base">
		{#if estimated}
			Estimated monthly pay for {roles(paid.length)} in Mauritius. Employers have not posted pay for
			them.
		{:else}
			What employers on orbbits job advertise, from {roles(paid.length)} with posted pay.
		{/if}
		{#if generatedAt && Number.isFinite(timestamp)}
			Updated <time datetime={generatedAt}>{dateFormat.format(timestamp)}</time>.
		{/if}
	</p>
</header>

<!-- insight card -->
<section
	aria-labelledby="salary-chart-title"
	class="overflow-hidden rounded-md border border-ph-border bg-ph-surface text-ph-text dark:border-ph-border-dark dark:bg-ph-surface-dark dark:text-ph-text-dark"
>
	<div class="flex flex-wrap items-center justify-between gap-3 border-b border-ph-border px-4 py-3 dark:border-ph-border-dark">
		<div class="min-w-0">
			<h2 id="salary-chart-title" class="text-base font-semibold">Salary distribution</h2>
			<p class="text-xs text-ph-muted dark:text-ph-muted-dark">
				{bandIntro}{viewLabel} · {levelLabel}
			</p>
		</div>
		<label class="flex items-center gap-2 text-xs font-semibold text-ph-muted dark:text-ph-muted-dark">
			Showing
			<select
				class="rounded-md border border-ph-border bg-ph-surface py-1 pl-2.5 pr-8 text-sm font-semibold text-ph-text shadow-[0_2px_0_rgba(0,0,0,0.06)] focus:border-accent focus:ring-0 dark:border-ph-border-dark dark:bg-ph-surface-dark dark:text-ph-text-dark"
				value={view}
				on:change={chooseView}
			>
				<option value="">All roles ({paid.length})</option>
				{#each viewGroups as group (group.key)}
					<optgroup label={group.label}>
						{#each group.options as option (option.value)}
							<option value="{group.key}:{option.value}">{option.label} ({option.count})</option>
						{/each}
					</optgroup>
				{/each}
			</select>
		</label>
	</div>

	<!-- filter bar: level as a segmented control -->
	<div class="border-b border-ph-border bg-ph-secondary px-4 py-2.5 dark:border-ph-border-dark dark:bg-ph-secondary-dark">
		<div
			class="inline-flex max-w-full overflow-x-auto rounded-md border border-ph-border bg-ph-surface p-0.5 dark:border-ph-border-dark dark:bg-ph-surface-dark"
			role="tablist"
			aria-label="Level"
		>
			{#each levelTabs as tab (tab.value)}
				<button
					type="button"
					role="tab"
					aria-selected={filters.level === tab.value}
					disabled={!tab.count}
					on:click={() => chooseLevel(tab.value)}
					class="shrink-0 whitespace-nowrap rounded px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 {filters.level ===
					tab.value
						? 'bg-accent text-white'
						: 'text-ph-muted hover:bg-ph-secondary hover:text-ph-text dark:text-ph-muted-dark dark:hover:bg-ph-secondary-dark dark:hover:text-ph-text-dark'}"
				>
					{tab.label}
					<span class="ml-1 font-normal tabular-nums opacity-70">{tab.count}</span>
				</button>
			{/each}
		</div>
	</div>

	<!-- stat strip -->
	<dl class="grid grid-cols-3 divide-x divide-ph-border border-b border-ph-border dark:divide-ph-border-dark dark:border-ph-border-dark">
		<div class="px-4 py-3">
			<dt class="text-[11px] font-semibold uppercase tracking-wide text-ph-muted dark:text-ph-muted-dark">
				Median{PER_PERIOD}
			</dt>
			<dd class="mt-0.5 text-2xl font-bold tabular-nums sm:text-3xl">
				{stats ? formatSalary(stats.median) : '—'}
			</dd>
		</div>
		<div class="px-4 py-3">
			<dt class="text-[11px] font-semibold uppercase tracking-wide text-ph-muted dark:text-ph-muted-dark">
				Middle half{PER_PERIOD}
			</dt>
			<dd class="mt-0.5 text-lg font-bold tabular-nums sm:text-3xl">
				{stats ? formatSalaryRange(stats.p25, stats.p75) : '—'}
			</dd>
		</div>
		<div class="px-4 py-3">
			<dt class="text-[11px] font-semibold uppercase tracking-wide text-ph-muted dark:text-ph-muted-dark">
				Roles
			</dt>
			<dd class="mt-0.5 text-2xl font-bold tabular-nums sm:text-3xl">
				{inLevel.length}
				<span class="block text-xs font-normal text-ph-muted dark:text-ph-muted-dark sm:inline"
					>{employers(new Set(inLevel.map(({ job }) => job.company.id)).size)}</span
				>
			</dd>
		</div>
	</dl>

	<div class="px-2 pb-2 pt-4 sm:px-4">
		{#if inLevel.length}
			<SalaryChart
				{bands}
				median={stats ? stats.median : null}
				selected={band ? String(band.from) : ''}
				on:select={(e) => chooseBand(e.detail)}
			/>
		{:else}
			<p class="py-16 text-center text-sm text-ph-muted dark:text-ph-muted-dark">
				No roles with posted pay for these filters.
			</p>
		{/if}
	</div>

	<div
		class="flex flex-wrap items-center justify-between gap-2 border-t border-ph-border bg-ph-secondary px-4 py-2 text-xs text-ph-muted dark:border-ph-border-dark dark:bg-ph-secondary-dark dark:text-ph-muted-dark"
	>
		{#if estimated}
			<span
				>Click a bar to see the companies with estimates in that range. Levels come from job titles,
				so they’re approximate.</span
			>
		{:else}
			<span
				>Click a bar to see the companies paying that much. Levels come from job titles, so they’re
				approximate.</span
			>
		{/if}
		{#if stats && !stats.confident}
			<span class="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
				>Small sample</span
			>
		{/if}
	</div>
</section>

<!-- companies, as a table -->
<section id="salary-companies" aria-labelledby="salary-companies-heading" class="mt-6 scroll-mt-4">
	<div class="mb-2 flex flex-wrap items-end justify-between gap-2">
		<div>
			<h2 id="salary-companies-heading" class="text-lg font-semibold text-ph-text dark:text-ph-text-dark">
				{estimated
					? `Estimated pay by company${band ? `: ${band.label}` : ''}`
					: band
					? `Who pays ${band.label}`
					: 'Who pays what'}
			</h2>
			<p class="text-xs text-ph-muted dark:text-ph-muted-dark">
				{payers.length}
				{payers.length === 1 ? 'company' : 'companies'} · {viewLabel} · {levelLabel}{band
					? ''
					: ' · highest paying first'}
			</p>
		</div>
		{#if band}
			<button
				type="button"
				class="rounded-md border border-ph-border bg-ph-surface px-2.5 py-1 text-xs font-semibold text-ph-text shadow-[0_2px_0_rgba(0,0,0,0.06)] hover:bg-ph-secondary dark:border-ph-border-dark dark:bg-ph-surface-dark dark:text-ph-text-dark"
				on:click={() => chooseBand(String(band?.from))}>Clear band ✕</button
			>
		{/if}
	</div>

	{#if payers.length}
		<div
			class="overflow-hidden rounded-md border border-ph-border bg-ph-surface dark:border-ph-border-dark dark:bg-ph-surface-dark"
		>
			<table class="w-full text-sm text-ph-text dark:text-ph-text-dark">
				<thead
					class="border-b border-ph-border bg-ph-secondary text-left text-[11px] font-semibold uppercase tracking-wide text-ph-muted dark:border-ph-border-dark dark:bg-ph-secondary-dark dark:text-ph-muted-dark"
				>
					<tr>
						<th class="px-3 py-2 font-semibold">Company</th>
						<th class="px-3 py-2 font-semibold">Role</th>
						{#if !filters.level}<th class="hidden px-3 py-2 font-semibold sm:table-cell">Level</th>{/if}
						<th class="px-3 py-2 text-right font-semibold"
							>{estimated ? 'Estimate' : 'Salary'}{PER_PERIOD}</th
						>
					</tr>
				</thead>
				{#each payers.slice(0, shown) as group (group.company.id)}
					<tbody class="border-b border-ph-border last:border-b-0 dark:border-ph-border-dark">
						{#each group.rows as { job, low, high, mid }, i (job.id)}
							<tr class="h-11 align-middle hover:bg-ph-secondary/70 dark:hover:bg-ph-secondary-dark">
								<td class="w-40 px-3 py-2 sm:w-52">
									{#if i === 0}
										<a
											href="/company/{encodeURIComponent(group.company.id)}"
											class="flex items-center gap-2 font-semibold text-ph-text hover:underline dark:text-ph-text-dark"
										>
											<Avatar company={group.company} size="sm" />
											<span class="truncate">{group.company.name}</span>
										</a>
									{/if}
								</td>
								<td class="px-3 py-2">
									<a href={jobPath(job.id)} class="text-accent hover:underline dark:text-ph-blue-dark"
										>{job.title}</a
									>
								</td>
								{#if !filters.level}
									<td class="hidden whitespace-nowrap px-3 py-2 text-ph-muted dark:text-ph-muted-dark sm:table-cell"
										>{salaryLevelLabel(job.seniority) || '—'}</td
									>
								{/if}
								<td
									class="whitespace-nowrap px-3 py-2 text-right tabular-nums {band && bandOf(mid) !== band.from
										? 'text-ph-muted dark:text-ph-muted-dark'
										: 'font-semibold'}">{formatSalaryRange(low, high)}</td
								>
							</tr>
						{/each}
					</tbody>
				{/each}
			</table>
		</div>
		{#if shown < payers.length}
			<div class="mt-4 text-center">
				<button
					type="button"
					class="rounded-md border border-ph-border bg-ph-surface px-3 py-1.5 text-sm font-semibold text-ph-text shadow-[0_2px_0_rgba(0,0,0,0.06)] hover:bg-ph-secondary dark:border-ph-border-dark dark:bg-ph-surface-dark dark:text-ph-text-dark"
					on:click={() => (shown += companyBatch)}>Show more companies</button
				>
			</div>
		{/if}
	{:else}
		<p class="rounded-md border border-ph-border bg-ph-surface px-4 py-6 text-center text-sm text-ph-muted dark:border-ph-border-dark dark:bg-ph-surface-dark dark:text-ph-muted-dark">
			{#if estimated}
				No estimates for these filters.
			{:else}
				No companies advertise pay for these filters right now.
			{/if}
		</p>
	{/if}
</section>

{#if estimated}
	<p class="mt-6 text-xs text-slate-500 dark:text-slate-400">
		These are estimates from published salary guides for each level, not pay posted by employers.
		Each role sits at the middle of its estimated range. The median counts each employer equally.
		Internships, contracts and part-time roles are left out.
	</p>
{:else}
	<p class="mt-6 text-xs text-slate-500 dark:text-slate-400">
		Each role sits at the middle of its advertised range. The median counts each employer equally, so
		one company posting many roles cannot set it. Estimated pay, internships, contracts and part-time
		roles are left out.
	</p>
{/if}
