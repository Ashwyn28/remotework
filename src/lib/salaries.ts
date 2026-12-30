import { CATEGORIES, getCategory, SENIORITIES, seniorityLabel } from './board';
import type { Job } from './board';
import { CURRENCY, isMu, LOWEST_PAY, SALARY_PATTERN } from './region';

/** One listing whose employer advertised annual pay, parsed into thousands (see region.ts). */
export interface PaidJob {
	job: Job;
	low: number;
	high: number;
	/** midpoint of the advertised range */
	mid: number;
}

export interface SalaryStats {
	count: number;
	employers: number;
	/** quartiles of the per-role midpoint */
	p25: number;
	median: number;
	p75: number;
	/** enough roles from enough employers to take the figure seriously */
	confident: boolean;
}

export type Dimension = 'level' | 'work' | 'industry';

export interface SalaryFilters {
	level: string;
	work: string;
	industry: string;
	/** start of the chosen salary band, in thousands, or '' */
	band?: string;
}



const excludedTitle = /\b(intern(ship)?|apprentice(ship)?|part[- ]time|contract(or)?)\b/i;

/**
 * Level names for pay. The feed files a role under "mid" when its title matches no level, so
 * that group is a mix of levels, not mid-level pay: it is named for that and listed last.
 */
export const salaryLevelLabel = (level: string) =>
	level === 'mid' ? 'Level not stated' : seniorityLabel(level);

export const SALARY_LEVELS = [
	...SENIORITIES.filter(({ value }) => value !== 'mid'),
	...SENIORITIES.filter(({ value }) => value === 'mid')
].map(({ value, label }) => ({
	value,
	label: value === 'mid' ? salaryLevelLabel(value) : label
}));

/** Fewer roles than this and no figure is shown at all. */
export const MIN_ROLES = 3;
const CONFIDENT_ROLES = 10;
const CONFIDENT_EMPLOYERS = 4;

export const formatSalary = (amount: number) => `${CURRENCY}${Math.round(amount).toLocaleString('en-GB')}k`;

export function formatSalaryRange(low: number, high: number) {
	const minimum = formatSalary(low);
	const maximum = formatSalary(high);
	return minimum === maximum ? minimum : `${minimum}–${maximum}`;
}

/**
 * Full-time roles with employer-advertised pay in a range we can read. Roles open worldwide are
 * not evidence of what jobs in Mauritius pay.
 */
export function paidJobs(jobs: Job[], estimates = false): PaidJob[] {
	return jobs.flatMap((job) => {
		const wantedPay = estimates ? job.salaryEstimated : job.salaryAdvertised;
		if (!wantedPay || job.worldwide || excludedTitle.test(job.title)) return [];
		const match = SALARY_PATTERN.exec(job.salary.trim());
		if (!match) return [];
		const low = Number(match[1]);
		const high = Number(match[2] ?? match[1]);
		if (low < LOWEST_PAY || high > 500 || low > high) return [];
		return [{ job, low, high, mid: (low + high) / 2 }];
	});
}

/**
 * What the salaries page shows: posted pay, except that in Mauritius, while employers post too
 * little for any figure, it shows our estimates and says so.
 */
export function salaryRows(jobs: Job[]): { paid: PaidJob[]; estimated: boolean } {
	const posted = paidJobs(jobs);
	if (!isMu || posted.length >= MIN_ROLES) return { paid: posted, estimated: false };
	return { paid: paidJobs(jobs, true), estimated: true };
}

/**
 * Quantile where each employer carries equal weight, so one company posting a dozen roles
 * cannot set the figure for a whole group.
 */
function weightedQuantile(points: { value: number; weight: number }[], q: number) {
	const sorted = [...points].sort((a, b) => a.value - b.value);
	const total = sorted.reduce((sum, { weight }) => sum + weight, 0);
	let before = 0;
	for (let i = 0; i < sorted.length; i++) {
		const after = before + sorted[i].weight;
		// the value at the centre of each point's weight is its position on the curve
		const centre = (before + after) / 2 / total;
		if (centre >= q) {
			if (i === 0) return sorted[0].value;
			const previous = (before - sorted[i - 1].weight / 2) / total;
			const share = (q - previous) / (centre - previous);
			return sorted[i - 1].value + (sorted[i].value - sorted[i - 1].value) * share;
		}
		before = after;
	}
	return sorted[sorted.length - 1].value;
}

export function salaryStats(rows: PaidJob[]): SalaryStats | null {
	if (rows.length < MIN_ROLES) return null;
	const perEmployer = new Map<string, number>();
	for (const { job } of rows) {
		perEmployer.set(job.company.id, (perEmployer.get(job.company.id) ?? 0) + 1);
	}
	const points = rows.map(({ job, mid }) => ({
		value: mid,
		weight: 1 / (perEmployer.get(job.company.id) ?? 1)
	}));
	return {
		count: rows.length,
		employers: perEmployer.size,
		p25: weightedQuantile(points, 0.25),
		median: weightedQuantile(points, 0.5),
		p75: weightedQuantile(points, 0.75),
		confident: rows.length >= CONFIDENT_ROLES && perEmployer.size >= CONFIDENT_EMPLOYERS
	};
}

const valueOf: Record<Dimension, (job: Job) => string> = {
	level: (job) => job.seniority,
	work: (job) => job.workType,
	industry: (job) => job.industry
};

const matches = (job: Job, filters: SalaryFilters, skip?: Dimension) =>
	(Object.keys(valueOf) as Dimension[]).every(
		(dimension) =>
			dimension === skip || !filters[dimension] || valueOf[dimension](job) === filters[dimension]
	);

export const filterPaid = (rows: PaidJob[], filters: SalaryFilters, skip?: Dimension) =>
	rows.filter(({ job }) => matches(job, filters, skip));

/** Every value a dimension can take, in a stable, meaningful order. */
export function dimensionOptions(rows: PaidJob[], dimension: Dimension) {
	if (dimension === 'level') return SALARY_LEVELS;
	const kind = dimension === 'work' ? 'work' : 'industry';
	const present = new Set(rows.map(({ job }) => valueOf[dimension](job)).filter(Boolean));
	const known = CATEGORIES.filter((c) => c.kind === kind).map((c) => c.slug);
	const unknown = [...present].filter((slug) => !known.includes(slug)).sort();
	return [...known, ...unknown]
		.filter((slug) => present.has(slug))
		.map((slug) => ({ value: slug, label: getCategory(slug, kind).name }));
}

export function readFilters(params: URLSearchParams, rows: PaidJob[]): SalaryFilters {
	const pick = (dimension: Dimension) => {
		const value = params.get(dimension) ?? '';
		return dimensionOptions(rows, dimension).some((option) => option.value === value) ? value : '';
	};
	const band = params.get('band') ?? '';
	const validBand =
		/^\d+$/.test(band) && Number(band) % BAND_SIZE === 0 && Number(band) <= BAND_CAP ? band : '';
	return { level: pick('level'), work: pick('work'), industry: pick('industry'), band: validBand };
}

export function filtersQuery(filters: SalaryFilters) {
	const params = new URLSearchParams();
	for (const dimension of Object.keys(valueOf) as Dimension[]) {
		if (filters[dimension]) params.set(dimension, filters[dimension]);
	}
	if (filters.band) params.set('band', filters.band);
	const query = params.toString();
	return query ? `?${query}` : '';
}

/** A salary band in the distribution: roles whose midpoint falls in [from, to). */
export interface SalaryBand {
	from: number;
	/** Infinity for the open top band */
	to: number;
	label: string;
	rows: PaidJob[];
	companies: number;
}

export const BAND_SIZE = 20;
/** midpoints at or above this share one open "£300k+" band */
export const BAND_CAP = 300;

export const bandOf = (mid: number) =>
	Math.min(Math.floor(mid / BAND_SIZE) * BAND_SIZE, BAND_CAP);

/**
 * Split roles into 20k bands. `extent` fixes the bands shown (pass every role in view)
 * so the axis stays still when switching level.
 */
export function salaryBands(rows: PaidJob[], extent: PaidJob[] = rows): SalaryBand[] {
	if (!extent.length) return [];
	const starts = extent.map(({ mid }) => bandOf(mid));
	const first = Math.min(...starts);
	const last = Math.max(...starts);
	const bands: SalaryBand[] = [];
	for (let from = first; from <= last; from += BAND_SIZE) {
		const open = from >= BAND_CAP;
		const inBand = rows.filter(({ mid }) => bandOf(mid) === from);
		bands.push({
			from,
			to: open ? Infinity : from + BAND_SIZE,
			label: open ? `${formatSalary(from)}+` : `${formatSalary(from)}–${formatSalary(from + BAND_SIZE)}`,
			rows: inBand,
			companies: new Set(inBand.map(({ job }) => job.company.id)).size
		});
	}
	return bands;
}

export interface CompanyPay {
	company: PaidJob['job']['company'];
	rows: PaidJob[];
	low: number;
	high: number;
}

/** Roles grouped by employer, best paid first. */
export function companiesPaying(rows: PaidJob[]): CompanyPay[] {
	const groups = new Map<string, CompanyPay>();
	for (const row of rows) {
		const id = row.job.company.id;
		const group = groups.get(id) ?? { company: row.job.company, rows: [], low: row.low, high: row.high };
		group.rows.push(row);
		group.low = Math.min(group.low, row.low);
		group.high = Math.max(group.high, row.high);
		groups.set(id, group);
	}
	for (const group of groups.values()) group.rows.sort((a, b) => b.mid - a.mid);
	return [...groups.values()].sort(
		(a, b) => b.rows[0].mid - a.rows[0].mid || b.rows.length - a.rows.length
	);
}
