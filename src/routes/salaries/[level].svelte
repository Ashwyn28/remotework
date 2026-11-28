<script context="module" lang="ts">
	import type { Load } from '@sveltejs/kit';

	// Earlier links put the level in the path: /salaries/senior → /salaries?level=senior
	export const load: Load = ({ params }) => ({
		status: 301,
		redirect: `/salaries?level=${encodeURIComponent(params.level)}`
	});
</script>
