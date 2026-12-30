import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSkills, meansSkill, skillPattern } from '../src/lib/skills.ts';

const words = (text) => findSkills(text).map((f) => f.word);
const DOTNET_TITLES = [
	'Assistant to Senior Consultant - Full Stack .NET Developer - Consulting - EY Mauritius - FY27',
	'Experienced Full-Stack .NET Developer',
	'Junior .NET Developer - Fresh Graduates',
	'Développeur Full Stack .NET'
];

test('.NET titles are found however .NET is asked for', () => {
	for (const asked of ['.NET developer', 'dotnet roles', 'Dot Net jobs', 'ASP.NET work']) {
		assert.deepEqual(words(asked), ['.net'], asked);
	}
	for (const title of DOTNET_TITLES) assert.match(title, skillPattern('.net'));
	assert.match('C#/.NET and (.NET).', skillPattern('.net'));
});

test('"X or Y" gives both, so either matches', () => {
	assert.deepEqual(words('Java or .NET roles at IT services companies'), ['java', '.net']);
	assert.deepEqual(words('C# or PHP'), ['c#', 'php']);
});

test('names with punctuation keep their edges', () => {
	assert.deepEqual(words('C# roles'), ['c#']);
	assert.deepEqual(words('C++ or C sharp'), ['c++', 'c#']);
	assert.deepEqual(words('Node.js, SQL, Oracle, Angular, SAP'), [
		'node',
		'sql',
		'oracle',
		'angular',
		'sap'
	]);
	for (const text of ['mail me at a@example.net', 'see www.example.net', 'the internet']) {
		assert.doesNotMatch(text, skillPattern('.net'), text);
	}
	assert.doesNotMatch('JavaScript', skillPattern('java'));
	assert.doesNotMatch('MySQL-like', skillPattern('sql'));
});

test('the longer name wins', () => {
	assert.deepEqual(words('cyber security roles'), ['cybersecurity']);
	assert.deepEqual(words('Cybersecurity'), ['cybersecurity']);
});

test('an employer named like a skill needs "at"', () => {
	assert.equal(meansSkill('Oracle', 'SQL or '), true);
	assert.equal(meansSkill('Oracle', 'developer at '), false);
	assert.equal(meansSkill('Accenture', ''), false);
});
