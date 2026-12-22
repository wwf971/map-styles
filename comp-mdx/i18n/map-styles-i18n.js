// The languages of the package (doc/map-styles-language.md): English and Japanese, made as zene's,
// cv's and db-migration-tool's are. A text is translated where it is drawn, by its wording:
//
//   t('Download the file')               a text
//   t('{count} blocks', { count })       a text with what it names: the places keep their braces
//   tData(topic, 'title')                a word of the portal's plan, in the language shown when the
//                                        plan has it (byLanguage.ja.title), else as written
//
// A language is a dictionary from the wording a text is written in to the wording in that language.
// Most of the package is written in English, so Japanese is a dictionary from English
// (map-styles-i18n-ja.js); the selector of Japanese areas is written in Japanese, so English holds a
// dictionary from those words (map-styles-i18n-en.js). A text a language does not hold is drawn as
// written: a new text never breaks a language, and mapStylesTextMissingList() (window.mapStylesTextMissing()
// in a page) says which were drawn without one.
//
// Block maps (comp-mdx/map-block/) and icon maps (comp-mdx/icon-map/) know no language: their words go
// through mapBlockWord and iconMapWord, which are t once this module is read. The panel of the
// assistant is react-doc's package ai-utils, which has its words in both languages itself and is
// told which one is shown where the assistant is made (comp-mdx/assistant/MapAssistantStore.js:
// aiLanguageSet; not here, since this module is read by tests that know no other package). The data of a map (its
// labels, the names of prefectures, municipalities and mountains) is not translated: a map is written
// in one language.
//
// The language is the reader's choice (the switch of the portal), remembered in the browser; until
// one is chosen, the language of the browser (Japanese when the browser asks for it first, else
// English). It is the package's: the portal and every component of it follow the same choice.
import { makeAutoObservable } from 'mobx';
import { mapBlockWordSet } from '../map-block/map-block-word';
import { iconMapWordSet } from '../icon-map/icon-map-word';
import { MAP_STYLES_EN } from './map-styles-i18n-en.js';
import { MAP_STYLES_JA } from './map-styles-i18n-ja.js';

export const MAP_STYLES_LANGUAGE_LIST = [
	{ code: 'en', label: 'English', short: 'EN' },
	{ code: 'ja', label: '日本語', short: '日本語' },
];
const DICTIONARY = { en: MAP_STYLES_EN, ja: MAP_STYLES_JA };
const CODE_FALLBACK = 'en';
const STORAGE_KEY = 'map-styles.language';

export const mapStylesLanguageIs = (code) => MAP_STYLES_LANGUAGE_LIST.some((one) => one.code === code);

function storedRead() {
	try {
		const code = globalThis.localStorage?.getItem(STORAGE_KEY);
		return mapStylesLanguageIs(code) ? code : '';
	} catch {
		return '';
	}
}

// the language the browser asks for first, of those the package has: ja-JP and ja are Japanese
export function mapStylesLanguageOfBrowser(languageList = globalThis.navigator?.languages ?? [globalThis.navigator?.language]) {
	const first = (languageList ?? []).find(Boolean);
	if (!first) return '';
	const code = String(first).toLowerCase().split('-')[0];
	return mapStylesLanguageIs(code) ? code : CODE_FALLBACK;
}

class MapStylesLanguage {
	// what the reader chose ('' none yet), and what the browser asks for
	chosen = storedRead();
	codeBrowser = mapStylesLanguageOfBrowser();

	constructor() {
		makeAutoObservable(this, {}, { autoBind: true });
	}

	get code() {
		return this.chosen || this.codeBrowser || CODE_FALLBACK;
	}

	set(code) {
		if (!mapStylesLanguageIs(code)) return;
		this.chosen = code;
		try {
			globalThis.localStorage?.setItem(STORAGE_KEY, code);
		} catch {
			// for this visit only
		}
	}
}

export const mapStylesLanguage = new MapStylesLanguage();

const missing = new Set();
export const mapStylesTextMissingList = () => [...missing].sort();
if (typeof window !== 'undefined') window.mapStylesTextMissing = mapStylesTextMissingList;

// the places of a text filled: {count} by param.count; a place nothing fills is kept as written
export const mapStylesTextFill = (text, param) => (param ? text.replace(/\{(\w+)\}/g, (whole, key) => (param[key] === undefined || param[key] === null ? whole : String(param[key]))) : text);

// a text in a language: its entry, else the text as written
export function mapStylesTranslate(code, text, param, { isMissingNoted = false } = {}) {
	if (typeof text !== 'string' || text === '') return text;
	const found = DICTIONARY[code]?.[text];
	if (found !== undefined) return mapStylesTextFill(found, param);
	// a text written in the language shown needs nothing; one written in the other is noted
	const isWrittenInJapanese = /[぀-ヿ一-鿿]/.test(text);
	if (isMissingNoted && (code === 'ja' ? !isWrittenInJapanese && /[A-Za-z]{2}/.test(text) : isWrittenInJapanese)) missing.add(`${code}: ${text}`);
	return mapStylesTextFill(text, param);
}

// anything but a text is given back as it is, so what is handed on (a node, a number) can go through t
export function t(text, param) {
	return mapStylesTranslate(mapStylesLanguage.code, text, param, { isMissingNoted: true });
}

// a word of the plan in the language shown: byLanguage.{code}.{key} when it has it, else as written
export function tData(entity, key) {
	const word = entity?.byLanguage?.[mapStylesLanguage.code]?.[key];
	return typeof word === 'string' && word !== '' ? word : entity?.[key] ?? '';
}

// the words of block maps, in the language shown
mapBlockWordSet(t);
// the words of icon maps
iconMapWordSet(t);
