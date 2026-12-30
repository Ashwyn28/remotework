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

export function redact(text: string, region: 'uk' | 'mu'): string {
	let out = text.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]');
	if (region === 'mu') {
		out = out
			// +230 and the 7 or 8 digits after it
			.replace(/(?:\+|\b00)\s?\(?230\)?(?:[\s.-]?\d){7,8}(?!\d)/g, '[phone]')
			// mobiles: 8 digits starting with 5, grouped any way
			.replace(/(?<!\d)5(?:[\s.-]?\d){7}(?!\d)/g, '[phone]')
			// other numbers of 7 or 8 digits, leaving date ranges such as "2017 - 2021"
			.replace(/(?<![\d.,])\d{3,4}[\s.-]?\d{4}(?![\d.,]\d|\d)/g, (m) =>
				/^(?:19|20)\d\d[\s.-]?(?:19|20)\d\d$/.test(m) ? m : '[phone]'
			);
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
