<script context="module" lang="ts">
	import { loadBoard, topJobs } from '$lib/board';
	import { isMu } from '$lib/region';
	import type { Load } from '@sveltejs/kit';

	export const load: Load = async ({ fetch }) => {
		if (!isMu) return {};
		const { jobs, companies } = await loadBoard(fetch);
		const hiring = [...new Set(topJobs(jobs).map((job) => job.industry))];
		// companies that list roles only on their own sites still make an industry worth picking
		const linked = companies.filter((c) => c.careersUrl).map((c) => c.industry);
		return {
			props: { hiring },
			stuff: { industries: [...new Set([...hiring, ...linked])] }
		};
	};
</script>

<script lang="ts">
	import { page } from '$app/stores';
	import Header from '$lib/header/Header.svelte';
	import { onMount } from 'svelte';
	import { startAccount } from '$lib/account';
	import { start as startAnalytics } from '$lib/analytics';
	import ConsentBanner from '../components/consentBanner.svelte';
	import '../app.css';

	onMount(() => {
		startAccount();
		startAnalytics();
	});

	// everyone lands on the roles; the questions at /match are an optional way to personalise.
	// The agent fills the screen below the header.
	/** Mauritius: industries with a role now; null shows every industry */
	export let hiring: string[] | null = null;

	$: path = $page.url.pathname;
	$: bare = path === '/agent' || path.startsWith('/agent/');

	// each section's accent (matches its nav key): pages use var(--accent) / --accent-rgb
	// for their highlights
	const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
	$: accent = under(path, '/agent')
		? '43 116 99'
		: under(path, '/salaries')
		? '58 95 196'
		: under(path, '/saved')
		? '239 196 67'
		: '72 187 120';
</script>

<!--
	One structure for every page, so moving between the board and the agent never swaps the layout
	(an if/else here kept the outgoing branch on screen when its animations were interrupted).
	The agent fills the screen below the header; board pages scroll as a normal document.
-->
<div
	class="flex flex-col bg-canvas dark:bg-canvas-dark {bare ? 'agent-layout' : 'min-h-screen'}"
	style="--accent-rgb: {accent}; --accent: rgb({accent});"
>
	<Header {hiring}>
		<main
			class={bare
				? 'flex min-h-0 flex-1 flex-col'
				: 'mx-auto w-full max-w-5xl flex-1 px-4 pb-28 sm:px-6 sm:pb-16'}
		>
			<slot />
		</main>
	</Header>
</div>

<ConsentBanner />

<style>
	.agent-layout {
		height: 100vh;
		height: 100dvh;
	}
</style>
