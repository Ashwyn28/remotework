/**
 * The skills the Mauritius agent's built-in search knows. Kept apart from agent.ts so it can be
 * tested on its own. The UK parser has its own list and is not changed by this.
 *
 * Names such as ".NET" and "C#" start or end in punctuation, where \b does not work, so each
 * pattern says what may stand either side of it. The character before is captured, not looked
 * back at: Safari before 16.4 cannot load a page whose code holds a lookbehind.
 */
const START = '(^|[^\\w@.#+-])';
const END = '(?![\\w#+])';

/** [keyword, what matches it] for names that are not simply the word itself */
const SPECIAL: [string, string][] = [
	// also ASP.NET and VB.NET, but not an address ending in ".net"
	['.net', `(?:(?:${START}|\\b(?:asp|vb))\\.net(?![\\w-])|${START}dot ?net${END})`],
	['c#', `${START}(?:c#(?![\\w#+])|c[ -]?sharp${END})`],
	['c++', `${START}c\\+\\+${END}`],
	['node', `${START}node(?:\\.?js)?${END}`],
	['cybersecurity', `${START}cyber[ -]?security${END}`],
	['power bi', `${START}power[ -]?bi${END}`],
	['qa', `${START}(?:qa|quality assurance)${END}`],
	['network', `${START}network(?:s|ing)?${END}`]
];

const PLAIN = [
	// the UK list's words
	...'rust go golang python typescript javascript react kotlin swift java scala kubernetes'.split(
		' '
	),
	...'terraform aws gcp ml llm research security platform ios android mobile payments'.split(' '),
	...'risk fraud compliance gpu cuda robotics embedded firmware infrastructure reliability'.split(
		' '
	),
	'machine learning',
	'distributed systems',
	'data engineer',
	'analytics engineer',
	'growth',
	'brand',
	// common in Mauritian listings
	...'php sql oracle angular vue laravel sap splunk biztalk sharepoint azure cloud linux'.split(' ')
];

const SOURCES = new Map<string, string>([
	...PLAIN.map((word): [string, string] => [word, `${START}${word}${END}`]),
	...SPECIAL
]);

const DISPLAY: Record<string, string> = {
	'.net': '.NET',
	'c#': 'C#',
	'c++': 'C++',
	php: 'PHP',
	sql: 'SQL',
	sap: 'SAP',
	oracle: 'Oracle',
	qa: 'QA'
};

export const skillName = (keyword: string): string => DISPLAY[keyword] ?? keyword;

/** Does this text mention the keyword? Also takes words the list does not know. */
export const skillPattern = (keyword: string): RegExp =>
	new RegExp(
		SOURCES.get(keyword) ?? `${START}${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${END}`,
		'i'
	);

/**
 * A company named like a skill (Oracle, SAP) is only meant when the message says "at" it;
 * otherwise "SQL or Oracle" would narrow to that employer.
 */
export const meansSkill = (name: string, textBefore: string): boolean =>
	SOURCES.has(name.toLowerCase()) && !/\bat\s+$/i.test(textBefore);

/** The skills a message names, in order; the longer name wins where two overlap. */
export function findSkills(text: string): { word: string; index: number }[] {
	const found: { word: string; index: number; end: number }[] = [];
	for (const [word, source] of SOURCES) {
		const match = new RegExp(source, 'i').exec(text);
		if (!match) continue;
		const before = match.slice(1).find((group) => group !== undefined) ?? '';
		found.push({
			word,
			index: match.index + before.length,
			end: match.index + match[0].length
		});
	}
	found.sort((a, b) => a.index - b.index || b.end - a.end);
	let reached = 0;
	return found
		.filter((f) => {
			if (f.index < reached) return false;
			reached = f.end;
			return true;
		})
		.map(({ word, index }) => ({ word: word === 'golang' ? 'go' : word, index }));
}
