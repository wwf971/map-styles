import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAP_STYLES_EN } from './map-styles-i18n-en.js';
import { MAP_STYLES_JA } from './map-styles-i18n-ja.js';
import { mapStylesLanguage, mapStylesLanguageOfBrowser, mapStylesTranslate, t, tData } from './map-styles-i18n.js';
import { mapBlockWord } from '../map-block/map-block-word.ts';
import { MAP_BLOCK_NOTE_PLACE_LIST, MAP_BLOCK_NOTE_SYMBOL_LIST, MAP_BLOCK_STYLE_LINE_LIST, MAP_BLOCK_STYLE_PATTERN_LIST } from '../map-block/MapBlockData.ts';
import { MAP_SINGLE_FLAVOR_LIST, MAP_SINGLE_KIND_LIST } from '../map-block/single/map-single-build.js';

// The languages of the package (doc/map-styles-language.md): every text the components give to t,
// mapBlockWord or iconMapWord (w in comp-mdx/icon-map/) has its other language, written in English it has Japanese, written in Japanese it has
// English; so has every text they hand on indirectly (an option list, a hint, a refusal).

const here = dirname(fileURLToPath(import.meta.url));
const comp = join(here, '..');
const isJapanese = (text) => /[぀-ヿ一-鿿]/.test(text);

function sourceList() {
	const list = [];
	const walk = (dir) => {
		for (const name of readdirSync(dir)) {
			const path = join(dir, name);
			if (statSync(path).isDirectory()) walk(path);
			else if (/\.(jsx?|tsx?)$/.test(name) && !/\.test\./.test(name) && !/map-styles-i18n-(ja|en)\.js$/.test(name)) list.push(path);
		}
	};
	walk(comp);
	return list;
}

// the literal texts given to the functions, every branch of a choice included
function literalList() {
	const wordSet = new Set();
	for (const path of sourceList()) {
		const text = readFileSync(path, 'utf8').replace(/^\s*\/\/.*$/gm, '');
		for (const match of text.matchAll(/\b(?:mapBlockWord|iconMapWord|w|t)\(\s*([^()]*?)(?:,\s*\{|\))/g)) {
			for (const literal of match[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) wordSet.add(literal[1].replace(/\\'/g, "'"));
		}
	}
	return [...wordSet].filter(Boolean);
}

// the texts that reach the functions by a list or a table of the code
function indirectList() {
	const editor = readFileSync(join(comp, 'map-block/MapBlockEditor.tsx'), 'utf8');
	const store = readFileSync(join(comp, 'map-block/MapBlockStore.ts'), 'utf8');
	const geom = readFileSync(join(comp, 'map-block/MapBlockGeom.ts'), 'utf8');
	// a list or a table of the code: from its name to its closing line
	const block = (source, name) => {
		const start = source.indexOf(name);
		const endList = ['\n]', '\n}'].map((close) => source.indexOf(close, start)).filter((index) => index > 0);
		return source.slice(start, Math.min(...endList) + 2);
	};
	const valueList = (source) => [...source.matchAll(/:\s*'((?:[^'\\]|\\.)*)'/g)].map((match) => match[1]);
	const capital = (word) => word[0].toUpperCase() + word.slice(1);
	return [
		...valueList(block(editor, 'const modeOptionList')).filter((word) => !['display', 'select', 'edit'].includes(word)),
		...valueList(block(editor, 'const toolOptionList')).filter((word) => !['select', 'rect', 'polygon', 'note'].includes(word)),
		...valueList(block(editor, 'const toolHintById')),
		...valueList(block(editor, 'const textDefault')),
		...valueList(block(editor, 'const mapObjDataFormatOptions')).filter((word) => !['tight', 'pretty'].includes(word)),
		...[...store.matchAll(/const note(?:Symbol|Place)LabelById[^=]*=\s*(\{[^\n]*\})/g)].flatMap((match) => valueList(match[1])),
		...MAP_BLOCK_STYLE_LINE_LIST.map(capital),
		...MAP_BLOCK_STYLE_PATTERN_LIST.map(capital),
		...[...geom.matchAll(/return '([^']+)'/g)].map((match) => match[1]),
		...MAP_SINGLE_KIND_LIST.map((one) => one.label),
		...MAP_SINGLE_FLAVOR_LIST.map((one) => one.label),
	];
}

test('every text of the code has its other language', () => {
	const wordList = [...literalList(), ...indirectList()];
	assert.ok(wordList.length > 150, `only ${wordList.length} texts found: the search is broken`);
	const missingList = wordList.filter((word) => (isJapanese(word) ? MAP_STYLES_EN[word] === undefined : MAP_STYLES_JA[word] === undefined && /[A-Za-z]{2}/.test(word) && !['React', 'React + MobX'].includes(word) ? true : false))
		.filter((word) => !(isJapanese(word) ? false : MAP_STYLES_JA[word] !== undefined));
	assert.deepEqual([...new Set(missingList)], []);
	// a symbol and a place of a note, a line and a pattern of a style: all named in the store's tables
	assert.equal(MAP_BLOCK_NOTE_SYMBOL_LIST.length + 1, 5);
	assert.equal(MAP_BLOCK_NOTE_PLACE_LIST.length, 9);
});

test('a translation keeps the places of its text', () => {
	for (const [dictionary, name] of [[MAP_STYLES_JA, 'ja'], [MAP_STYLES_EN, 'en']]) {
		for (const [text, word] of Object.entries(dictionary)) {
			const placeList = (value) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(',');
			assert.equal(placeList(word), placeList(text), `${name}: ${text}`);
		}
	}
});

test('t follows the language shown, block maps with it', () => {
	const codeBefore = mapStylesLanguage.code;
	mapStylesLanguage.set('ja');
	assert.equal(t('Download the file'), 'ファイルをダウンロード');
	assert.equal(t('{count} blocks', { count: 47 }), '47 ブロック');
	assert.equal(mapBlockWord('Undo'), '元に戻す');
	assert.equal(t('市区町村検索'), '市区町村検索');
	assert.equal(t('A text no dictionary has'), 'A text no dictionary has');
	assert.equal(tData({ title: 'Maps', byLanguage: { ja: { title: '地図' } } }, 'title'), '地図');
	mapStylesLanguage.set('en');
	assert.equal(t('市区町村検索'), 'Find municipalities');
	assert.equal(t('{count}列', { count: 3 }), '3 col');
	assert.equal(mapBlockWord('Undo'), 'Undo');
	assert.equal(tData({ title: 'Maps', byLanguage: { ja: { title: '地図' } } }, 'title'), 'Maps');
	mapStylesLanguage.set(codeBefore);
	assert.equal(mapStylesTranslate('fr', 'Undo'), 'Undo');
});

test('the browser asks: Japanese first is Japanese, anything else English', () => {
	assert.equal(mapStylesLanguageOfBrowser(['ja-JP', 'en']), 'ja');
	assert.equal(mapStylesLanguageOfBrowser(['en-US', 'ja']), 'en');
	assert.equal(mapStylesLanguageOfBrowser(['fr']), 'en');
	assert.equal(mapStylesLanguageOfBrowser([]), '');
});
