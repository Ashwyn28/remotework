<script lang="ts">
	import { absoluteUrl, jsonLd } from '$lib/seo';

	export let title: string;
	export let description: string;
	export let path: string;
	export let noindex = false;
	export let structuredData: object | null = null;

	$: canonical = absoluteUrl(path);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:type" content="website" />
	{#if noindex}
		<meta name="robots" content="noindex, follow" />
	{/if}
	{#if structuredData}
		{@html jsonLd(structuredData)}
	{/if}
</svelte:head>
