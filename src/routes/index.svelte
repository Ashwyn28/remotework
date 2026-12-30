<script context="module" lang="ts">
	import { loadBoard } from '$lib/board';
	import { browser } from '$app/env';
	import type { Load } from '@sveltejs/kit';

	export const load: Load = async ({ fetch }) => {
		const { jobs, companies, offline } = await loadBoard(fetch);
		if (offline && !browser) return { status: 503, error: 'The job board is temporarily unavailable' };
		return { props: { jobs, companies, offline } };
	};
</script>

<script lang="ts">
	import {
		applyFilters,
		categorySummaries,
		CATEGORIES,
		inPlaces,
		isOnboarded,
		linkOnlyCompanies,
		MATCH_THRESHOLD,
		matchScore,
		NO_FILTERS,
		PLACES,
		presentStages,
		SENIORITIES,
		STAGES,
		topJobs,
		wanted,
		WORK_MODES
	} from '$lib/board';
	import { COPY, CURRENCY, isMu, PER_PERIOD } from '$lib/region';
	import type { Company, Filters, Job, Stage, WorkMode } from '$lib/board';
	import { preferences, tracked } from '$lib/personal';
	import { lengthBucket, track } from '$lib/analytics';
	import CategoryCard from '../components/categoryCard.svelte';
	import Avatar from '../components/avatar.svelte';
	import ChipGroup from '../components/chipGroup.svelte';
	import JobCard from '../components/jobCard.svelte';
	import Seo from '../components/seo.svelte';

	export let jobs: Job[];
	export let companies: Company[] = [];
	export let offline: boolean;

	const PAGE = 20;
	type Sort = 'match' | 'newest';
	const SORTS: { value: Sort; label: string }[] = [
		{ value: 'match', label: 'Best match' },
		{ value: 'newest', label: 'Newest' }
	];

	let query = '';
	let filters: Filters = NO_FILTERS;
	let sort: Sort = 'match';
	// nothing to match on yet: show the newest roles first, until the visitor picks a sort
	let sortChosen = false;
	$: if (!sortChosen) sort = isOnboarded($preferences) ? 'match' : 'newest';
	let hideApplied = true;
	let shown = PAGE;
	/** one of the visitor's industries, or '' for all of them */
	let tab = '';
	/** sort and every filter sit behind one button */
	let showFilters = false;

	const label = (list: { value: string; label: string }[], value: string) =>
		list.find((item) => item.value === value)?.label ?? value;
	const categoryName = (slug: string) => CATEGORIES.find((c) => c.slug === slug)?.name ?? slug;

	$: scored = topJobs(jobs)
		.map((job) => ({ job, score: matchScore(job, $preferences) }))
		.filter(({ score }) => score >= MATCH_THRESHOLD);

	$: q = query.trim().toLowerCase();
	$: visible = wanted(
		applyFilters(
			scored.map((s) => s.job),
			filters
		),
		$preferences.places,
		filters.modes
	);
	$: visibleIds = new Set(visible.map((j) => j.id));
	$: candidates = scored
		.filter(({ job }) => visibleIds.has(job.id))
		.filter(({ job }) => !(hideApplied && $tracked[job.id]?.status === 'applied'))
		.filter(
			({ job }) =>
				!q ||
				[job.title, job.company.name, job.region, job.description]
					.join(' ')
					.toLowerCase()
					.includes(q)
		)
		.sort((a, b) =>
			sort === 'newest'
				? (a.job.postedDays ?? 999) - (b.job.postedDays ?? 999) || b.score - a.score
				: b.score - a.score || (a.job.postedDays ?? 999) - (b.job.postedDays ?? 999)
		);

	// visitors who have not answered the questions see every role, newest first
	$: personalised = isOnboarded($preferences);
	// the visitor's own industries, or every industry with roles; in board order
	$: myIndustries = CATEGORIES.filter(
		(c) =>
			c.kind === 'industry' &&
			(personalised
				? $preferences.industries.includes(c.slug)
				: candidates.some(({ job }) => job.industry === c.slug))
	);
	$: if (tab && !myIndustries.some((c) => c.slug === tab)) tab = '';
	$: tabCounts = Object.fromEntries(
		myIndustries.map((c) => [
			c.slug,
			candidates.filter(({ job }) => job.industry === c.slug).length
		])
	);
	$: matching = tab ? candidates.filter(({ job }) => job.industry === tab) : candidates;
	$: fresh = matching.filter(({ job }) => job.addedInLatestBatch);
	// best match: roles new to the board since the last sync lead; newest: posting date alone
	$: ordered =
		sort === 'match' && fresh.length
			? [...fresh, ...matching.filter(({ job }) => !job.addedInLatestBatch)]
			: matching;
	// Mauritius: once remote work is asked for, remote roles follow those in Mauritius
	$: abroad = ordered.filter(({ job }) => job.worldwide);
	$: atHome = ordered.length - abroad.length;
	$: feed = abroad.length ? [...ordered.filter(({ job }) => !job.worldwide), ...abroad] : ordered;
	// chosen industries' companies that list roles only on their own sites (Google, Meta…)
	// In Mauritius few employers publish roles, so visitors who have not chosen see them all
	$: elsewhere =
		isMu && !personalised && !tab
			? companies.filter((c) => c.careersUrl).sort((a, b) => a.rank - b.rank)
			: myIndustries
					.filter((c) => !tab || tab === c.slug)
					.flatMap((c) => linkOnlyCompanies(companies, c.slug));

	// the filters panel edits these; filters follows them
	let modes: string[] = [];
	let stages: string[] = [];
	$: filters = { modes: modes as WorkMode[], stages: stages as Stage[] };
	$: stageOptions = presentStages(jobs);
	$: defaultSort = (personalised ? 'match' : 'newest') as Sort;

	$: activeFilters =
		filters.modes.length +
		filters.stages.length +
		(sortChosen && sort !== defaultSort ? 1 : 0) +
		(hideApplied ? 0 : 1);
	$: activePills = [
		...modes.map((m) => ({ key: `mode:${m}`, label: label(WORK_MODES, m) })),
		...stages.map((st) => ({ key: `stage:${st}`, label: label(STAGES, st) })),
		...(sortChosen && sort !== defaultSort ? [{ key: 'sort', label: `Sort: ${label(SORTS, sort)}` }] : []),
		...(hideApplied ? [] : [{ key: 'applied', label: 'Showing applied' }])
	];
	function removePill(key: string) {
		const [kind, value] = key.split(':');
		if (kind === 'mode') modes = modes.filter((x) => x !== value);
		else if (kind === 'stage') stages = stages.filter((x) => x !== value);
		else if (kind === 'sort') sortChosen = false;
		else if (kind === 'applied') hideApplied = true;
	}
	function clearFilters() {
		modes = [];
		stages = [];
		sortChosen = false;
		hideApplied = true;
	}

	let feedTop: HTMLElement;
	/** switch industry; if the list has scrolled away on a phone, bring its start back into view */
	const selectTab = (slug: string) => {
		tab = slug;
		track('industry_tab', { industry: slug || 'all' });
		if (feedTop && feedTop.getBoundingClientRect().top < 0) {
			feedTop.scrollIntoView({ block: 'start' });
		}
	};

	// industries the visitor did not pick, counted for where they can work
	$: others = personalised
		? categorySummaries(inPlaces(jobs, $preferences.places), 'industry').filter(
				(summary) => !$preferences.industries.includes(summary.category.slug)
		  )
		: [];

	// analytics: what people search for is never sent, only roughly how long it was
	let searchTimer: ReturnType<typeof setTimeout>;
	$: if (browser && q) {
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => track('board_searched', { length: lengthBucket(q) }), 1200);
	}
	let lastFilters = JSON.stringify(NO_FILTERS);
	$: if (browser && JSON.stringify(filters) !== lastFilters) {
		const before = JSON.parse(lastFilters);
		lastFilters = JSON.stringify(filters);
		for (const key of ['modes', 'stages'] as const)
			for (const value of (filters[key] as string[]).filter((v) => !before[key].includes(v)))
				track('board_filtered', { filter: key, value });
	}

	// start from the top again whenever the list changes shape
	$: query, filters, sort, hideApplied, tab, (shown = PAGE);

	$: companyCount = new Set(feed.map(({ job }) => job.company.id)).size;
	// what the count counts; one string, so the UK line is laid out as before
	$: rolesWhere = !isMu
		? ' roles · '
		: abroad.length
		? ` roles (${atHome.toLocaleString()} in Mauritius, ${abroad.length.toLocaleString()} remote, open to Mauritius) · `
		: ' roles in Mauritius · ';
	$: newThisWeek = feed.filter(({ job }) => job.postedDays !== null && job.postedDays <= 7).length;
	$: answers = [
		...$preferences.places.map((p) => label(PLACES, p)),
		...$preferences.workTypes.map(categoryName),
		...$preferences.seniorities.map((s) => label(SENIORITIES, s)),
		...$preferences.stages.map((s) => label(STAGES, s)),
		...($preferences.minSalary ? [`${CURRENCY}${$preferences.minSalary}k+${PER_PERIOD}`] : [])
	];
	$: reachableCount = inPlaces(topJobs(jobs), $preferences.places).length;
</script>

<Seo
	title={COPY.homeTitle}
	description={COPY.homeDescription}
	path="/"
/>

<section class="pb-4 pt-5 sm:py-10">
	<h1 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
		{personalised ? 'Your roles' : 'Latest engineering roles'}
	</h1>
	<p class="mt-1 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
		{feed.length.toLocaleString()}{rolesWhere}{companyCount} companies{#if newThisWeek} · {newThisWeek} new this week{/if}
	</p>
	{#if !personalised}
		<div class="mt-4 flex gap-3">
			<a href="/match" class="btn3d btn3d-primary"><span>Personalise</span></a>
			<a href="/agent" class="btn3d btn3d-secondary"><span>Ask the agent</span></a>
		</div>
	{:else}
	<!-- phones: one line, tap to change -->
	<a
		href="/match"
		class="mt-2 flex items-center gap-2 text-sm hover:no-underline sm:hidden"
		aria-label="Your answers: {answers.join(', ')}. Change answers"
	>
		<span class="min-w-0 truncate text-slate-600 dark:text-slate-300">{answers.join(' · ')}</span>
		<span class="shrink-0 font-semibold text-send-green">Change</span>
	</a>
	<div class="mt-4 hidden flex-wrap items-center gap-2 sm:flex">
		{#each answers as answer}
			<span
				class="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200"
				>{answer}</span
			>
		{/each}
		<a href="/match" class="ml-1 text-sm font-semibold text-send-green hover:underline"
			>Change answers</a
		>
	</div>
	{/if}
	{#if myIndustries.length > 1}
		<!-- phones: pick an industry to narrow the roles below (desktop has them in the header) -->
		<div class="mt-4 flex flex-wrap gap-2 sm:hidden" role="radiogroup" aria-label="Industry">
			{#each [{ slug: '', name: 'All industries' }, ...myIndustries] as item (item.slug)}
				<button
					type="button"
					role="radio"
					aria-checked={tab === item.slug}
					class="rounded-full border px-3 py-1.5 text-sm font-semibold transition {tab === item.slug
						? 'border-dark-beach-black bg-dark-beach-black text-white dark:border-white dark:bg-white dark:text-slate-900'
						: 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-500'}"
					on:click={() => selectTab(item.slug)}
				>
					{item.name}
					<span class="ml-0.5 font-normal opacity-60">{item.slug ? tabCounts[item.slug] ?? 0 : candidates.length}</span>
				</button>
			{/each}
		</div>
	{/if}
</section>

<div class="mb-4 space-y-3 sm:mb-5">
	<div class="flex items-center gap-2 sm:gap-3">
		<label class="sr-only" for="search">Search your roles</label>
		<input
			id="search"
			type="search"
			bind:value={query}
			placeholder="Search title, company, location…"
			class="min-w-0 flex-1 rounded-lg border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 shadow-sm focus:border-send-green focus:ring-send-green dark:border-slate-600 dark:bg-slate-900 dark:text-white sm:max-w-sm sm:py-2 sm:text-sm"
		/>
		<button
			type="button"
			class="relative flex h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition sm:h-9 {showFilters
				? 'border-dark-beach-black bg-dark-beach-black text-white dark:border-white dark:bg-white dark:text-slate-900'
				: 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'}"
			aria-expanded={showFilters}
			aria-controls="feed-filters"
			on:click={() => (showFilters = !showFilters)}
		>
			<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
				<path d="M4 6h16M7 12h10M10 18h4" />
			</svg>
			Filters
			{#if activeFilters}
				<span class="rounded-full bg-send-green px-1.5 text-xs text-white">{activeFilters}</span>
			{/if}
		</button>
	</div>

	{#if !showFilters && activePills.length}
		<!-- what is on, at a glance; tap to remove -->
		<div class="flex flex-wrap items-center gap-2">
			{#each activePills as pill (pill.key)}
				<button
					type="button"
					class="flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
					aria-label="Remove filter: {pill.label}"
					on:click={() => removePill(pill.key)}
					>{pill.label}<span aria-hidden="true" class="text-slate-400">✕</span></button
				>
			{/each}
			<button type="button" class="text-xs font-semibold text-slate-500 underline dark:text-slate-400" on:click={clearFilters}
				>Clear all</button
			>
		</div>
	{/if}

	{#if showFilters}
		<div
			id="feed-filters"
			class="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5"
			on:keydown={(e) => e.key === 'Escape' && (showFilters = false)}
		>
			<div class="sm:flex sm:gap-4">
				<p class="mb-2 w-24 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:mb-0 sm:pt-1.5">
					Work style
				</p>
				<ChipGroup options={WORK_MODES} bind:selected={modes} label="Filter by working arrangement" />
			</div>
			{#if stageOptions.length > 1}
				<div class="sm:flex sm:gap-4">
					<p class="mb-2 w-24 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:mb-0 sm:pt-1.5">
						Stage
					</p>
					<ChipGroup options={stageOptions} bind:selected={stages} label="Filter by company stage" />
				</div>
			{/if}
			<div class="sm:flex sm:gap-4">
				<p class="mb-2 w-24 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:mb-0 sm:pt-1.5">
					Sort
				</p>
				<div class="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800" role="group" aria-label="Sort">
					{#each SORTS as { value, label }}
						<button
							type="button"
							aria-pressed={sort === value}
							class="rounded-md px-3 py-1.5 text-sm font-semibold transition sm:py-1 {sort === value
								? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white'
								: 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'}"
							on:click={() => ((sort = value), (sortChosen = true))}>{label}</button
						>
					{/each}
				</div>
			</div>
			<label class="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300 sm:pl-28">
				<input
					type="checkbox"
					bind:checked={hideApplied}
					class="h-5 w-5 rounded border-slate-300 text-send-green focus:ring-send-green sm:h-4 sm:w-4"
				/>
				Hide roles I applied to
			</label>
			<div class="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
				<button
					type="button"
					class="text-sm font-semibold text-slate-500 underline disabled:no-underline disabled:opacity-40 dark:text-slate-400"
					disabled={!activeFilters}
					on:click={clearFilters}>Clear all</button
				>
				<button type="button" class="btn3d btn3d-primary btn3d-sm" on:click={() => (showFilters = false)}
					><span>Show {feed.length.toLocaleString()} {feed.length === 1 ? 'role' : 'roles'}</span></button
				>
			</div>
		</div>
	{/if}
</div>

<span bind:this={feedTop} aria-hidden="true" />

{#if offline}
	<p class="mt-12 text-center text-sm text-slate-500 dark:text-slate-400">
		Can't reach the listings API right now. Start the backend and reload.
	</p>
{:else if !feed.length}
	<div
		class="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-600"
	>
		<p class="font-semibold text-slate-900 dark:text-white">Nothing fits right now.</p>
		<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
			{#if q || filters.modes.length || filters.stages.length}
				Clear the search or filters above.
			{:else}
				There are {reachableCount} roles where you can work. Try adding another type of work or level.
			{/if}
		</p>
		<a href="/match" class="mt-3 inline-block text-sm font-semibold text-send-green hover:underline"
			>Change answers</a
		>
	</div>
{:else}
	<ol class="grid gap-3">
		{#each feed.slice(0, shown) as { job, score }, i (job.id)}
			<li>
				{#if abroad.length}
					{#if i === 0 && atHome}
						<h2 class="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">In Mauritius</h2>
					{:else if i === atHome}
						<h2 class="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100" class:mt-5={i > 0}>
							Remote, open to Mauritius
						</h2>
					{/if}
				{:else if fresh.length && i === 0}
					<h2 class="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">Latest</h2>
				{:else if fresh.length && i === fresh.length}
					<h2 class="mb-3 mt-5 text-lg font-semibold text-slate-900 dark:text-slate-100">Earlier roles</h2>
				{/if}
				<JobCard {job} score={personalised ? score : null} />
			</li>
		{/each}
	</ol>
	{#if shown < feed.length}
		<div class="mt-6 text-center">
			<button
				type="button"
				class="w-full rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 sm:w-auto sm:py-2"
				on:click={() => (shown += PAGE)}
				>Show {Math.min(PAGE, feed.length - shown)} more of {feed.length - shown}</button
			>
		</div>
	{/if}
{/if}

{#if !offline && elsewhere.length}
	<aside
		class="mt-6 rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-600"
		aria-labelledby="elsewhere-heading"
	>
		<h2 id="elsewhere-heading" class="text-sm font-semibold text-slate-900 dark:text-white">
			Also hiring, on their own sites
		</h2>
		<ul class="mt-3 flex flex-wrap gap-2">
			{#each elsewhere as company (company.id)}
				<li>
					<a
						href={company.careersUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 text-sm font-semibold text-slate-800 hover:border-slate-400 hover:no-underline dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
					>
						<Avatar {company} size="sm" />
						{company.name} {COPY.ownRoles}
						<span class="font-normal text-slate-400" aria-hidden="true">↗</span>
					</a>
				</li>
			{/each}
		</ul>
	</aside>
{/if}

{#if !offline && others.length}
	<section class="mt-16" aria-labelledby="explore-heading">
		<h2 id="explore-heading" class="text-xl font-bold text-slate-900 dark:text-white">
			Explore other industries
		</h2>
		<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
			Not in your answers, but hiring where you can work.
		</p>
		<div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each others as summary (summary.category.slug)}
				<CategoryCard {summary} />
			{/each}
		</div>
	</section>
{/if}
