/**
 * Contact details removed from CV text before the agent may read it. Kept apart from profile.ts
 * so it can be tested on its own.
 */
/** A run of nothing but years and months, such as two date ranges on neighbouring lines. */
const isDates = (run: string): boolean =>
	run
		.split(/\D+/)
		.filter(Boolean)
		.every((n) => /^(?:(?:19|20)\d\d|0?[1-9]|1[0-2])$/.test(n));

/** what may sit between the digits of a phone number: up to three of these, on one line */
const GAP = '[ \\t\\u00a0.\\/()\\u2010-\\u2014-]{0,3}';
const MU_WITH_CODE = new RegExp(
	`(?:(?:\\+|\\b00)${GAP}230|\\(230\\))(?:${GAP}\\d){7,8}(?!\\d)`,
	'g'
);
// the character before is captured and put back: Safari before 16.4 cannot run a lookbehind
const MU_MOBILE = new RegExp(`(^|\\D)(5(?:${GAP}\\d){7})(?!\\d)`, 'g');
// 3-4 and 4-4, or 3-2-2
const MU_OTHER = new RegExp(
	`(^|[^\\d.,])(\\d{3,4}${GAP}\\d{4}|\\d{3}${GAP}\\d{2}${GAP}\\d{2})(?![.,]?\\d)`,
	'g'
);
const keepDates = (_: string, before: string, run: string): string =>
	before + (isDates(run) ? run : '[phone]');

export function redact(text: string, region: 'uk' | 'mu'): string {
	let out = text.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]');
	if (region === 'mu') {
		out = out
			// +230 and the 7 or 8 digits after it
			.replace(MU_WITH_CODE, '[phone]')
			// mobiles (8 digits starting with 5) and other numbers of 7 or 8 digits, however they
			// are grouped; date ranges such as "2017 - 2021" are left
			.replace(MU_MOBILE, keepDates)
			.replace(MU_OTHER, keepDates);
	}
	// phone numbers have 10 or more digits; date ranges like "2017 - 2021" have 8
	// in Mauritius a run stops at the end of a line, so stacked date ranges stay apart
	const long = region === 'mu' ? /\+?\d[\d \t().-]{8,}\d/g : /\+?\d[\d\s().-]{8,}\d/g;
	out = out.replace(long, (m) =>
		m.replace(/\D/g, '').length >= 10 && !(region === 'mu' && isDates(m)) ? '[phone]' : m
	);
	const links =
		region === 'mu'
			? /(?:https?:\/\/)?(?:[\w-]+\.)+(?:com|io|dev|me|co\.uk|org|net|app|mu)\b\/?\S*/gi
			: /(?:https?:\/\/)?(?:www\.)?[\w-]+\.(?:com|io|dev|me|co\.uk|org|net|app)\/?\S*/gi;
	return out
		.replace(links, '[link]')
		.replace(/[ \t]+/g, ' ')
		.trim()
		.slice(0, 6000);
}
