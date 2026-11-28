<script lang="ts">
	import { page } from '$app/stores';
	import { CATEGORIES } from '$lib/board';
	import { tracked } from '$lib/personal';
	import { account } from '$lib/account';
	import { onMount } from 'svelte';
	import Logo from '$lib/brand/Logo.svelte';
	import { track } from '$lib/analytics';

	let darkMode = true;


	const handleDarkMode = () => {
		if (
			localStorage.theme === 'dark' ||
			(!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)
		) {
			document.documentElement.classList.add('dark');
			darkMode = true;
		} else {
			document.documentElement.classList.remove('dark');
			darkMode = false;
		}
	};

	const toggleDarkMode = () => {
		localStorage.theme = darkMode ? 'light' : 'dark';
		handleDarkMode();
	};

	onMount(handleDarkMode);

	$: current = $page.url.pathname.replace(/\/$/, '');
	$: onAgent = current === '/agent' || current.startsWith('/agent/');
	$: onSalaries = current === '/salaries' || current.startsWith('/salaries/');
	$: savedCount = Object.keys($tracked).length;
	// the questions page has its own bottom bar (Back / Continue), so the tab bar steps aside
	$: showTabBar = current !== '/match';
	$: accountHref = $account.status === 'signed-in' ? '/account' : '/login';
	$: section = onAgent
		? 'agent'
		: onSalaries
		? 'salaries'
		: current === '/saved'
		? 'saved'
		: current === accountHref
		? 'you'
		: 'roles';
	const switched = (to: 'board' | 'agent') => () => {
		if ((to === 'agent') !== onAgent) track('view_switched', { to });
	};
	// each section has its own colour: the current one is a pressed key in it
	const SECTION_COLOURS = {
		roles: { key: 'btn3d-primary', bar: 'border-[#1c4532] bg-[#48bb78] text-[#0b1f14] shadow-[0_2px_0_#1c4532]' },
		agent: { key: 'btn3d-violet', bar: 'border-[#23125e] bg-[#7b5cff] text-white shadow-[0_2px_0_#23125e]' },
		salaries: { key: 'btn3d-blue', bar: 'border-[#071a5c] bg-[#1d4aff] text-white shadow-[0_2px_0_#071a5c]' },
		you: { key: 'btn3d-primary', bar: 'border-[#1c4532] bg-[#48bb78] text-[#0b1f14] shadow-[0_2px_0_#1c4532]' }
	};
	type SectionKey = keyof typeof SECTION_COLOURS;
	const industries = CATEGORIES.filter((c) => c.kind === 'industry');
	const linkClass = (active: boolean) =>
		'shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold transition hover:no-underline sm:py-1 ' +
		(active
			? 'bg-dark-beach-black text-white dark:bg-white dark:text-slate-900'
			: 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700');
	const tabClass = (active: boolean, key: SectionKey = 'roles') =>
		active
			? `btn3d ${SECTION_COLOURS[key].key} btn3d-sm`
			: 'rounded-lg px-1 text-slate-600 transition hover:bg-white/70 hover:text-slate-900 hover:no-underline dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white';
	// phones: the bottom tab bar
	let tabs: { key: SectionKey; href: string; label: string; to: string | null }[];
	$: tabs = [
		{ key: 'roles', href: '/', label: 'Roles', to: 'board' },
		{ key: 'agent', href: '/agent', label: 'Agent', to: 'agent' },
		{ key: 'salaries', href: '/salaries', label: 'Salaries', to: null },
		{ key: 'you', href: accountHref, label: $account.status === 'signed-in' ? 'You' : 'Sign in', to: null }
	];
	const barTab = (active: boolean) =>
		'flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-bold hover:no-underline ' +
		(active ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400');
</script>

<div class="mx-auto w-full max-w-5xl shrink-0 px-4 sm:px-6">
	<header class="border-b border-slate-200 dark:border-slate-700 {onAgent ? '' : 'sm:pb-3'}">
		<div class="flex items-center gap-2 py-3 sm:gap-6">
			<a href="/" class="hover:no-underline" aria-label="orbbits job, home"><Logo mark={false} /></a>
			<nav class="hidden items-center gap-2 sm:flex" aria-label="Main">
				<a href="/" class={tabClass(section === 'roles', 'roles')} aria-current={section === 'roles' ? 'page' : undefined} on:click={switched('board')}>
					<span><span class="flex items-center gap-1.5 px-1 py-0.5 text-sm font-bold">Roles</span></span>
				</a>
				<a href="/agent" class={tabClass(section === 'agent', 'agent')} aria-current={section === 'agent' ? 'page' : undefined} on:click={switched('agent')}>
					<span><span class="flex items-center gap-1.5 px-1 py-0.5 text-sm font-bold">Agent</span></span>
				</a>
				<a href="/salaries" class={tabClass(onSalaries, 'salaries')} aria-current={onSalaries ? 'page' : undefined}>
					<span><span class="flex items-center gap-1.5 px-1 py-0.5 text-sm font-bold">Salaries</span></span>
				</a>
			</nav>
			<div class="ml-auto flex items-center gap-1 sm:gap-2">
				<a
					href="/saved"
					class="relative flex h-10 w-10 items-center justify-center rounded-full hover:no-underline sm:h-8 sm:w-8 {section === 'saved'
						? 'bg-dark-beach-black text-white dark:bg-white dark:text-slate-900'
						: 'text-slate-600 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-slate-700'}"
					aria-label={savedCount ? `Saved roles (${savedCount})` : 'Saved roles'}
					aria-current={section === 'saved' ? 'page' : undefined}
					title="Saved roles"
				>
					<svg viewBox="0 0 24 24" class="h-5 w-5" fill={section === 'saved' ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"
						><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" /></svg
					>
					{#if savedCount}
						<span class="absolute -right-0.5 -top-0.5 min-w-[1.1rem] rounded-full bg-amber-400 px-1 text-center text-[10px] font-bold leading-4 text-slate-900">{savedCount}</span>
					{/if}
				</a>
				<div class="hidden sm:flex">
					{#if $account.status === 'signed-in'}
						<a
							href="/account"
							class="flex h-9 w-9 items-center justify-center rounded-full bg-send-green text-sm font-bold text-white hover:no-underline"
							title="Your account ({$account.user.email})"
							aria-label="Your account"
							>{($account.user.name || $account.user.email).charAt(0).toUpperCase()}</a
						>
					{:else if $account.status === 'signed-out'}
						<a href="/login" class="rounded-lg px-3 py-1 text-sm font-bold text-slate-600 hover:bg-white/70 hover:no-underline dark:text-slate-300 dark:hover:bg-slate-700">Sign in</a>
					{/if}
				</div>
				<button
					class="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-slate-700 sm:h-8 sm:w-8"
					aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
					on:click={toggleDarkMode}
				>
					<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						{#if darkMode}
							<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
						{:else}
							<circle cx="12" cy="12" r="4" />
							<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
						{/if}
					</svg>
				</button>
			</div>
		</div>
		{#if !onAgent}
			<!-- industries: desktop only; on phones the roles page has its own industry chips -->
			<nav class="no-scrollbar fade-right hidden items-center gap-1 overflow-x-auto sm:flex" aria-label="Industries">
				{#each industries as c (c.slug)}
					<a
						href="/category/{c.slug}"
						class={linkClass(current === `/category/${c.slug}`)}
						aria-current={current === `/category/${c.slug}` ? 'page' : undefined}>{c.name}</a
					>
				{/each}
			</nav>
		{/if}
	</header>
</div>

<slot />

{#if showTabBar}
	<!-- phones: the main places, always one thumb away -->
	<nav
		class="pb-safe z-30 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 sm:hidden {onAgent ? 'shrink-0' : 'fixed inset-x-0 bottom-0'}"
		aria-label="Main"
	>
		<div class="mx-auto grid max-w-md grid-cols-4 px-2">
			{#each tabs as item (item.key)}
				<a
					href={item.href}
					class={barTab(section === item.key)}
					aria-current={section === item.key ? 'page' : undefined}
					on:click={item.to ? switched(item.to === 'agent' ? 'agent' : 'board') : undefined}
				>
					<span
						class="relative flex h-8 w-12 items-center justify-center rounded-lg border-[1.5px] transition {section === item.key
							? SECTION_COLOURS[item.key].bar
							: 'border-transparent'}"
					>
						{#if item.key === 'roles'}
							<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
								><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg
							>
						{:else if item.key === 'salaries'}
							<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 20V12M10 20V6M15 20V10M20 20V4" /></svg>
						{:else if item.key === 'agent'}
							<svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true"
								><path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z" /></svg
							>
						{:else if $account.status === 'signed-in'}
							<span class="flex h-6 w-6 items-center justify-center rounded-full bg-send-green text-xs font-bold text-white" aria-hidden="true"
								>{($account.user.name || $account.user.email).charAt(0).toUpperCase()}</span
							>
						{:else}
							<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
								><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg
							>
						{/if}
					</span>
					{item.label}
				</a>
			{/each}
		</div>
	</nav>
{/if}
