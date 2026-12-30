/**
 * The edition of the site being run. One codebase serves two: the UK board (the default) and,
 * with VITE_REGION=mu, the board for Mauritius. Everything that differs between them is here.
 */
export type RegionId = 'uk' | 'mu';

export const REGION: RegionId = import.meta.env.VITE_REGION === 'mu' ? 'mu' : 'uk';

export const isMu = REGION === 'mu';

/** Every place either edition asks about. */
export type Place =
	| 'london'
	| 'uk'
	| 'ebene'
	| 'port-louis'
	| 'moka'
	| 'plaines-wilhems'
	| 'north'
	| 'elsewhere'
	| 'remote';

interface PlaceRule {
	value: Place;
	label: string;
	/** what names this place in a listing's location, a CV or a message (accents removed) */
	match?: RegExp;
}

const UK_PLACES: PlaceRule[] = [
	{ value: 'london', label: 'In London', match: /\blondon\b/i },
	{
		value: 'uk',
		label: 'Elsewhere in the UK',
		match:
			/\b(manchester|edinburgh|glasgow|bristol|cambridge|oxford|leeds|cardiff|belfast|birmingham|newcastle|brighton|reading|sheffield|nottingham|liverpool|scotland|wales|northern ireland)\b/i
	},
	{ value: 'remote', label: 'Remote from the UK' }
];

const MU_PLACES: PlaceRule[] = [
	{ value: 'ebene', label: 'Ebene', match: /\bebene\b/i },
	{ value: 'port-louis', label: 'Port Louis', match: /\bport[- ]louis\b/i },
	{ value: 'moka', label: 'Moka', match: /\bmoka\b/i },
	{
		value: 'plaines-wilhems',
		label: 'Curepipe, Quatre Bornes or Vacoas',
		match:
			/\b(curepipe|quatre[- ]bornes|vacoas|phoenix|rose[- ]hill|beau[- ]bassin|plaines?[- ]wilhems)\b/i
	},
	{
		value: 'north',
		label: 'Grand Baie and the north',
		match:
			/\b(grand[- ]ba(?:ie|y)|pereybere|pamplemousses|mapou|triolet|goodlands|riviere du rempart|north of mauritius)\b/i
	},
	{ value: 'elsewhere', label: 'Elsewhere or town not stated' },
	// covers remote work for a Mauritian employer and remote roles open worldwide
	{ value: 'remote', label: 'Remote' }
];

export const PLACE_RULES: PlaceRule[] = isMu ? MU_PLACES : UK_PLACES;

/** Text with accents removed, so "Ébène" reads as "Ebene". Keeps every character's position. */
export const fold = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Browser-storage key. The editions share an address in development, so each keeps its own. */
export const storageKey = (key: string): string => (isMu ? `mu.${key}` : key);

/**
 * Pay. Amounts are thousands: pounds a year in the UK, rupees a month in Mauritius (where
 * monthly pay is the custom, so every figure shown says "a month").
 */
export const CURRENCY = isMu ? 'Rs ' : '£';
export const PER_PERIOD = isMu ? ' a month' : '';
/** a listing's pay: "£85k – £110k" or "Rs 60k – Rs 90k" */
export const SALARY_PATTERN = isMu
	? /^Rs (\d+(?:\.\d+)?)k(?:\s*[–-]\s*Rs (\d+(?:\.\d+)?)k)?$/i
	: /^£(\d+(?:\.\d+)?)k(?:\s*[–-]\s*£(\d+(?:\.\d+)?)k)?$/i;
/** pay below this is more likely a misread than a full-time salary */
export const LOWEST_PAY = isMu ? 10 : 15;
/** the minimum-salary choices in the questions; 0 means any */
export const SALARY_FLOORS = isMu ? [0, 40, 60, 80, 100, 150] : [0, 50, 70, 90, 110, 130];

/** Where the site lives. Mauritius has no public address yet, so it uses the local one. */
export const SITE_ORIGIN = isMu ? 'http://localhost:3001' : 'https://jobs.orbbits.io';

/** the country, in titles and Google's job data */
export const COUNTRY = isMu
	? { name: 'Mauritius', code: 'MU' }
	: { name: 'United Kingdom', code: 'GB' };

/** what a listing's location must name before it is described to Google as a job here */
export const COUNTRY_LOCATION = isMu
	? /\bMauritius\b/i
	: /\b(?:UK|United Kingdom|Great Britain|England|Scotland|Wales|Northern Ireland|London|Manchester|Edinburgh|Glasgow|Bristol|Cambridge|Oxford|Leeds|Cardiff|Belfast|Birmingham|Newcastle|Brighton|Reading|Sheffield|Nottingham|Liverpool)\b/i;

/** Page wording that names the country or the feed's schedule (nothing is scheduled locally). */
export const COPY = isMu
	? {
			homeTitle: 'Latest engineering jobs in Mauritius | orbbits job',
			homeDescription:
				'Browse software engineering and data jobs in Mauritius, including remote and hybrid roles.',
			inCountry: 'in Mauritius',
			categoryDescription: (name: string) =>
				`Browse open ${name} roles in Mauritius. Compare locations and work arrangements and apply with employers directly.`,
			companyDescription: (count: number, name: string) =>
				`Browse ${count} open roles at ${name}, see job details and apply through the employer.`,
			salariesTitle: 'Tech salaries in Mauritius by level | orbbits job',
			salariesDescription:
				'How advertised monthly pay for tech roles in Mauritius is spread at each level, and which companies pay it.',
			ownRoles: 'roles',
			ownRolesLink: 'Roles',
			noPayTitle: 'Tech pay in Mauritius | orbbits job',
			noPay: 'No open role in Mauritius states its pay yet.',
			estimateTitle: 'An estimate. The employer has not posted pay.'
	  }
	: {
			homeTitle: 'Latest UK engineering jobs | orbbits job',
			homeDescription:
				'Browse software engineering and data jobs across the UK, including remote and hybrid roles. Listings are refreshed daily.',
			inCountry: 'in the UK',
			categoryDescription: (name: string) =>
				`Browse open ${name} roles across the UK. Compare locations and work arrangements and apply with employers directly.`,
			companyDescription: (count: number, name: string) =>
				`Browse ${count} open UK roles at ${name}, see job details and apply through the employer.`,
			salariesTitle: 'UK tech salaries by level | orbbits job',
			salariesDescription:
				'How advertised pay for UK tech roles is spread at each level, and which companies pay it.',
			ownRoles: 'UK roles',
			ownRolesLink: 'UK roles',
			noPayTitle: '',
			noPay: '',
			estimateTitle: 'Estimated from similar roles. The employer has not posted pay.'
	  };
