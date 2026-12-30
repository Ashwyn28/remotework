<script lang="ts">
	import { createEventDispatcher, onDestroy, onMount } from 'svelte';
	import type { Chart as ChartType, TooltipModel } from 'chart.js';
	import { BAND_SIZE, formatSalary } from '$lib/salaries';
	import type { SalaryBand } from '$lib/salaries';

	/** the distribution: one bar per salary band */
	export let bands: SalaryBand[];
	/** start of the chosen band, or '' */
	export let selected = '';
	/** drawn as a dashed reference line, or null */
	export let median: number | null = null;

	const dispatch = createEventDispatcher<{ select: string }>();

	let canvas: HTMLCanvasElement;
	let chart: ChartType | null = null;
	let dark = false;
	let observer: MutationObserver | null = null;

	// Orbbits kit palette
	const theme = () =>
		dark
			? {
					series: [127, 156, 240],
					text: '#f1f3fa',
					muted: '#b6bdd6',
					grid: 'rgba(255, 255, 255, 0.08)',
					axis: '#4d5680'
			  }
			: {
					series: [58, 95, 196],
					text: '#1b2145',
					muted: '#4b506b',
					grid: 'rgba(0, 0, 0, 0.06)',
					axis: '#a9b8c6'
			  };
	const rgba = ([r, g, b]: number[], a: number) => `rgba(${r}, ${g}, ${b}, ${a})`;

	const isSelected = (band: SalaryBand) => selected === String(band.from);
	const colour = (band: SalaryBand) =>
		rgba(theme().series, selected !== '' && !isSelected(band) ? 0.25 : 1);
	const tick = (band: SalaryBand) => (band.to === Infinity ? band.label : formatSalary(band.from));

	// ---- tooltip, drawn in HTML like PostHog's insight tooltip ----
	let tip: {
		x: number;
		y: number;
		band: SalaryBand;
		names: string[];
		flip: boolean;
	} | null = null;
	let wrapper: HTMLDivElement;

	function external({ tooltip }: { chart: ChartType; tooltip: TooltipModel<'bar'> }) {
		if (!tooltip.opacity || !tooltip.dataPoints?.length) {
			tip = null;
			return;
		}
		const band = bands[tooltip.dataPoints[0].dataIndex];
		const names = [...new Set(band.rows.map(({ job }) => job.company.name))];
		tip = {
			x: tooltip.caretX,
			y: tooltip.caretY,
			band,
			names,
			flip: tooltip.caretX > (wrapper?.clientWidth ?? 0) * 0.6
		};
	}

	// ---- dashed median line with a label pill ----
	const medianLine = {
		id: 'medianLine',
		afterDatasetsDraw(c: ChartType) {
			if (median === null || !bands.length) return;
			const index = bands.findIndex((band) => median! >= band.from && median! < band.to);
			if (index < 0) return;
			const band = bands[index];
			const fraction = band.to === Infinity ? 0.5 : (median - band.from) / BAND_SIZE;
			const x0 = c.scales.x.getPixelForValue(index);
			const step =
				bands.length > 1
					? c.scales.x.getPixelForValue(1) - c.scales.x.getPixelForValue(0)
					: c.chartArea.width;
			const x = x0 - step / 2 + step * fraction;
			const { top, bottom } = c.chartArea;
			const { ctx } = c;
			const colours = theme();
			ctx.save();
			ctx.strokeStyle = colours.text;
			ctx.globalAlpha = 0.55;
			ctx.setLineDash([4, 4]);
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(x, top + 18);
			ctx.lineTo(x, bottom);
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.globalAlpha = 1;
			const label = `Median ${formatSalary(median)}`;
			ctx.font = '600 11px Karla, system-ui, sans-serif';
			const width = ctx.measureText(label).width + 12;
			const left = Math.min(Math.max(x - width / 2, c.chartArea.left), c.chartArea.right - width);
			ctx.fillStyle = dark ? '#1b2145' : '#FFFFFF';
			ctx.strokeStyle = colours.axis;
			ctx.beginPath();
			// roundRect is newer than this project's TypeScript DOM types
			const path = ctx as CanvasRenderingContext2D & { roundRect?: (...args: number[]) => void };
			if (path.roundRect) path.roundRect(left, top, width, 18, 4);
			else ctx.rect(left, top, width, 18);
			ctx.fill();
			ctx.stroke();
			ctx.fillStyle = colours.text;
			ctx.textBaseline = 'middle';
			ctx.fillText(label, left + 6, top + 9);
			ctx.restore();
		}
	};

	function data() {
		return {
			labels: bands.map(tick),
			datasets: [
				{
					label: 'Roles',
					data: bands.map((band) => band.rows.length),
					backgroundColor: bands.map(colour),
					hoverBackgroundColor: rgba(theme().series, 1),
					borderRadius: 3,
					borderSkipped: 'bottom' as const,
					categoryPercentage: 0.9,
					barPercentage: 0.9
				}
			]
		};
	}

	function options() {
		const colours = theme();
		const font = { family: 'Karla, system-ui, sans-serif', size: 11, weight: 500 };
		return {
			responsive: true,
			maintainAspectRatio: false,
			animation: { duration: 250 },
			layout: { padding: { top: 4 } },
			interaction: { mode: 'index' as const, intersect: false },
			onClick: (_: unknown, elements: { index: number }[]) => {
				const band = elements.length ? bands[elements[0].index] : null;
				if (band && band.rows.length) dispatch('select', String(band.from));
			},
			onHover: (event: { native: Event | null }, elements: { index: number }[]) => {
				const target = event.native?.target as HTMLElement | null;
				const band = elements.length ? bands[elements[0].index] : null;
				if (target) target.style.cursor = band?.rows.length ? 'pointer' : 'default';
			},
			scales: {
				x: {
					grid: { display: false },
					border: { color: colours.axis },
					ticks: { color: colours.muted, font, autoSkip: true, maxRotation: 0, padding: 6 }
				},
				y: {
					beginAtZero: true,
					grace: '12%',
					border: { display: false },
					grid: { color: colours.grid, drawTicks: false },
					ticks: { color: colours.muted, font, precision: 0, padding: 8, maxTicksLimit: 6 }
				}
			},
			plugins: {
				legend: { display: false },
				tooltip: { enabled: false, external }
			}
		};
	}

	onMount(async () => {
		const { Chart, registerables } = await import('chart.js');
		// left the page while Chart.js was loading
		if (destroyed || !canvas) return;
		Chart.register(...registerables);
		dark = document.documentElement.classList.contains('dark');
		chart = new Chart(canvas, {
			type: 'bar',
			data: data(),
			/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
			options: options() as any,
			plugins: [medianLine]
		});
		observer = new MutationObserver(() => {
			const next = document.documentElement.classList.contains('dark');
			if (next !== dark) dark = next;
		});
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
	});

	let destroyed = false;
	onDestroy(() => {
		destroyed = true;
		observer?.disconnect();
		chart?.destroy();
	});

	$: if (chart) {
		bands, selected, dark, median;
		chart.data = data();
		/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
		chart.options = options() as any;
		chart.update();
	}

	const roles = (n: number) => `${n} ${n === 1 ? 'role' : 'roles'}`;
</script>

<div class="relative h-64 sm:h-72" bind:this={wrapper} on:mouseleave={() => (tip = null)}>
	<canvas
		bind:this={canvas}
		role="img"
		aria-label="Number of roles in each salary band: {bands
			.filter((band) => band.rows.length)
			.map((band) => `${band.label}: ${roles(band.rows.length)}`)
			.join(', ')}"
	/>
	{#if tip}
		<div
			class="pointer-events-none absolute z-20 w-60 overflow-hidden rounded-md border border-ph-border bg-ph-surface text-xs shadow-[0_3px_0_rgba(0,0,0,0.05),0_8px_24px_rgba(0,0,0,0.12)] dark:border-ph-border-dark dark:bg-ph-surface-dark"
			style:left="{tip.flip ? tip.x - 252 : tip.x + 12}px"
			style:top="{Math.max(0, tip.y - 40)}px"
		>
			<div
				class="border-b border-ph-border bg-ph-secondary px-3 py-2 font-semibold text-ph-text dark:border-ph-border-dark dark:bg-ph-secondary-dark dark:text-ph-text-dark"
			>
				{tip.band.label}
			</div>
			<table class="w-full">
				<tbody class="text-ph-text dark:text-ph-text-dark">
					<tr>
						<td class="py-1.5 pl-3">
							<span class="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-ph-blue align-[-1px] dark:bg-ph-blue-dark" />Roles
						</td>
						<td class="py-1.5 pr-3 text-right font-semibold tabular-nums">{tip.band.rows.length}</td>
					</tr>
					<tr class="border-t border-ph-border/60 dark:border-ph-border-dark">
						<td class="py-1.5 pl-3 text-ph-muted dark:text-ph-muted-dark">Companies</td>
						<td class="py-1.5 pr-3 text-right font-semibold tabular-nums">{tip.band.companies}</td>
					</tr>
				</tbody>
			</table>
			{#if tip.names.length}
				<div
					class="border-t border-ph-border px-3 py-2 text-ph-muted dark:border-ph-border-dark dark:text-ph-muted-dark"
				>
					{tip.names.slice(0, 5).join(', ')}{tip.names.length > 5 ? ` +${tip.names.length - 5} more` : ''}
				</div>
				<div
					class="border-t border-ph-border bg-ph-secondary px-3 py-1.5 text-[11px] text-ph-muted dark:border-ph-border-dark dark:bg-ph-secondary-dark dark:text-ph-muted-dark"
				>
					{isSelected(tip.band) ? 'Click to clear' : 'Click to see who pays this'}
				</div>
			{/if}
		</div>
	{/if}
</div>
