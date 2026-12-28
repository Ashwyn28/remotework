<script lang="ts">
	/** The wordmark, with "job" on the board's green; the mark is a briefcase on the same green. */
	export let size = 32;
	/** false shows the wordmark alone */
	export let mark = true;
</script>

<span class="logo group inline-flex items-center gap-2">
	{#if mark}
	<svg viewBox="0 0 64 64" width={size} height={size} class="shrink-0 overflow-visible" aria-hidden="true">
		<g class="logo-face">
			<rect width="64" height="64" rx="12" fill="#48bb78" />
			<path d="M13 23h38v28H13zM24 23v-9h16v9M13 35h38" fill="none" stroke="#1b2145" stroke-width="5" stroke-linejoin="round" />
		</g>
	</svg>
	{/if}
	<span
		class="inline-flex items-center whitespace-nowrap text-xl font-extrabold tracking-tight text-slate-900 dark:text-white"
		>orbbits <span class="ml-1 rounded-lg bg-[#48bb78] px-1 pb-0.5 leading-6 text-[#1b2145]">job</span></span
	>
</span>

<style>
	.logo-face {
		transform: translateY(-1px);
		transition: transform 0.1s ease;
	}
	.logo:hover .logo-face {
		transform: translateY(-2.5px);
	}
	:global(a:active) .logo-face {
		transform: translateY(2px);
	}
</style>
