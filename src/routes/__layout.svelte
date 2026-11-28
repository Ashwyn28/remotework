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
	$: path = $page.url.pathname;
	$: bare = path === '/agent' || path.startsWith('/agent/');

	// each section's accent (matches its nav key): pages use var(--accent) / --accent-rgb
	// for their highlights
	const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
	$: accent = under(path, '/agent')
		? '123 92 255'
		: under(path, '/salaries')
		? '29 74 255'
		: under(path, '/saved')
		? '249 189 43'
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
	<Header>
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
