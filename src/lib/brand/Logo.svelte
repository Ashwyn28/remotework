<script lang="ts">
	/** The wordmark, with "job" on the board's blue; the mark is a briefcase on the same blue. */
	export let size = 32;
	/** false shows the wordmark alone */
	export let mark = true;
</script>

<span class="logo group inline-flex items-center gap-2">
	{#if mark}
	<svg viewBox="0 0 64 64" width={size} height={size} class="shrink-0 overflow-visible" aria-hidden="true">
		<g class="logo-face">
			<rect width="64" height="64" rx="12" fill="#3a5fc4" />
			<path d="M13 23h38v28H13zM24 23v-9h16v9M13 35h38" fill="none" stroke="#ffffff" stroke-width="5" stroke-linejoin="round" />
		</g>
	</svg>
	{/if}
	<span
		class="inline-flex items-center whitespace-nowrap text-[27px] font-extrabold leading-none tracking-tighter text-slate-900 dark:text-white sm:text-[32px]"
		>orbbits <span class="ml-1 rounded-lg bg-[#3a5fc4] px-1.5 pb-[5px] pt-[3px] text-white">job</span></span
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
