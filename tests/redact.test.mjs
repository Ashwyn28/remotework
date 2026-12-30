import assert from 'node:assert/strict';
import { test } from 'node:test';
import { redact } from '../src/lib/redact.ts';

test('Mauritian phone numbers are removed', () => {
	for (const phone of [
		'+230 5123 4567',
		'+23051234567',
		'(+230) 5123 4567',
		'00230 5123 4567',
		'+230 212 3456',
		'5123 4567',
		'51234567',
		'5123-4567',
		'51 23 45 67',
		'212 3456',
		'466 1234',
		'5123\u20134567',
		'5123/4567',
		'(5123) 4567',
		'212 34 56',
		'5123  4567',
		'5123 - 4567',
		'+230 (5123) 4567',
		'(230) 5123 4567'
	]) {
		const out = redact(`Mobile: ${phone}, Ebene`, 'mu');
		assert.ok(!/\d/.test(out), `${phone} became ${out}`);
		assert.match(out, /\[phone\]/);
	}
});

test('.mu links are removed', () => {
	for (const link of ['anil.mu', 'www.anil.com.mu/cv', 'https://me.intnet.mu/x', 'ANIL.MU']) {
		assert.equal(redact(`Site ${link} here`, 'mu'), 'Site [link] here');
	}
});

test('dates and ordinary figures survive', () => {
	const text =
		'Developer 2017 - 2021, then 2021-2024. 2019 2020. 01/2017 - 12/2021.\n2015 - 2017\n25,000 users.';
	assert.equal(redact(text, 'mu'), text);
});

test('date ranges survive however they are written', () => {
	for (const dates of [
		'2017\u20132021',
		'2017/2021',
		'2019 2020',
		'01/02/2019 - 03/04/2021',
		'05/2019 - 10/2021',
		'2017 - 2021'
	]) {
		assert.equal(redact(`Developer ${dates}, Ebene`, 'mu'), `Developer ${dates}, Ebene`);
	}
});

test('the UK rules are unchanged', () => {
	assert.equal(
		redact('a@b.co.uk 07700 900123 jane.dev 2017 - 2021, 5123 4567 anil.mu', 'uk'),
		'[email] [phone] [link] 2017 - 2021, 5123 4567 anil.mu'
	);
});
