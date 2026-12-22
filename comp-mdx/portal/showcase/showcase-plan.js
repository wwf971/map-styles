// What the portal Showcase shows (doc/map-styles-showcase.md#the-plan): its topics, and under each
// the demonstrations that pass by, or the editor. The plan is data of the portal (param.topicList in
// the portal.yaml of the object providing it), so a demonstration is added, moved or reworded
// without a line of code. This file reads it: what is right is kept, what is wrong is left out and
// said.
//
//   topicList:
//     - id: map                     # its name in the address: letters, digits, "-"
//       kind: ring                  # ring (default): demonstrations passing by | editor: the editor
//       label: Maps                 # on the control switching the topics
//       title: An atlas of maps     # the line under the control
//       text: …                     # one or two sentences
//       byLanguage: { ja: { label, title, text } }   # its words in another language (a demonstration's,
//                                                    # a variant's, the page's too: doc/map-styles-language.md)
//       demoList:                   # kind ring
//         - id: jp-prefecture       # its name in the address, unique in the topic
//           kind: map               # how it is drawn: map | component | editor | mode
//           title: …
//           text: …
//           object: frontend:w65…   # the object holding what it shows; absent: the one providing the portal
//           map: jp-prefecture-square      # kinds map, component, editor: the map, an asset reference
//           variantList:            # kind map: the same thing drawn more than one way, one shown at a
//             - id: square          # time, switched on the card (the first is shown first)
//               map: jp-prefecture-square  # its map (object: as the demonstration's when absent)
//               label: Squares      # on the switch
//               text: …             # what this way of drawing it is
//           interaction: select     # kind map: select (default) | display
//           drawing: tokyo-rail-color  # the drawing the map is shown with (of a variant too): an asset of
//                                   # the object providing the portal; absent, drawingByMap of the page
//           component: select       # kind component: select (default) | view
//           state: react            # kind component: react (default) | mobx
//           mode: selector          # kind mode: a mode of the object; param: its parameters
//           isFilled: true          # kind mode: enlarged, the mode fills the card (its own map zooms and
//                                   # pans inside) instead of standing in a body that scrolls
//       templateList:               # kind editor: the maps offered to start from, [{ object?, map }];
//         - { map: us-state }       # absent: every map a demonstration of the page shows
//       assistant:                  # kind editor: its assistant (doc/map-assistant.md). false, or
//         isOff: false              # isOff: true: the editor has none
//         confirm:                  # what it asks the reader about first, by kind: enforced (always),
//           delete: enforced        # asked (unless the reader switches it off), free (not, unless the
//           create: asked           # reader switches it on). these are the defaults
//           edit: free
//
// A demonstration of kind editor stands in a ring as the way into the editor: enlarged, it opens
// the topic of kind editor with a copy of its map.
//
// The place of the portal (config.portal.at) is the topic shown, the demonstration enlarged when
// one is, and the variant it shows: /map, /map/jp-prefecture, /map/jp-prefecture/square.

import { mapBlockDataDrawnGet } from '../../map-block/MapBlockResolve';
import { mapAssistantConfirmModeRead } from '../../assistant/map-assistant-confirm.js';

export const SHOWCASE_DEMO_KIND_LIST = ['map', 'component', 'editor', 'mode'];
export const SHOWCASE_TOPIC_KIND_LIST = ['ring', 'editor'];
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

const textGet = (value) => (typeof value === 'string' ? value.trim() : '');

export function showcasePlanRead(param) {
	const problemList = [];
	const topicIdSet = new Set();
	const topicList = [];
	for (const [index, topicRaw] of (Array.isArray(param?.topicList) ? param.topicList : []).entries()) {
		const id = textGet(topicRaw?.id);
		if (!ID_PATTERN.test(id)) {
			problemList.push(`topic ${index + 1}: its id is letters, digits and "-" (${id || 'none given'})`);
			continue;
		}
		if (topicIdSet.has(id)) {
			problemList.push(`topic ${id}: its id is used twice`);
			continue;
		}
		const kind = textGet(topicRaw.kind) || 'ring';
		if (!SHOWCASE_TOPIC_KIND_LIST.includes(kind)) {
			problemList.push(`topic ${id}: its kind is one of ${SHOWCASE_TOPIC_KIND_LIST.join(', ')} (${kind})`);
			continue;
		}
		topicIdSet.add(id);
		const topicBase = { id, kind, label: textGet(topicRaw.label) || id, title: textGet(topicRaw.title), text: textGet(topicRaw.text), ...byLanguageRead(topicRaw) };
		if (kind === 'editor') {
			const templateList = Array.isArray(topicRaw.templateList)
				? topicRaw.templateList.map((one) => (typeof one === 'string' ? { map: textGet(one) } : { object: textGet(one?.object), map: textGet(one?.map) })).filter((one) => one.map).map((one) => ({ object: one.object || '', map: one.map }))
				: null;
			// the assistant of the editor (doc/map-assistant.md): shown unless the plan says no, and what
			// it asks the reader about first
			const assistantRaw = topicRaw.assistant;
			const confirmRead = mapAssistantConfirmModeRead(assistantRaw && typeof assistantRaw === 'object' ? assistantRaw.confirm : undefined);
			for (const problem of confirmRead.problemList) problemList.push(`topic ${id}: ${problem}`);
			const assistant = { isOff: assistantRaw === false || assistantRaw?.isOff === true, confirm: confirmRead.modeByKind };
			topicList.push({ ...topicBase, demoList: [], templateList, assistant });
			continue;
		}
		const demoIdSet = new Set();
		const demoList = [];
		for (const [demoIndex, demoRaw] of (Array.isArray(topicRaw.demoList) ? topicRaw.demoList : []).entries()) {
			const read = demoRead(demoRaw);
			const where = `topic ${id}, demonstration ${read.demo?.id || demoIndex + 1}`;
			if (read.problem) {
				problemList.push(`${where}: ${read.problem}`);
				continue;
			}
			if (demoIdSet.has(read.demo.id)) {
				problemList.push(`${where}: its id is used twice`);
				continue;
			}
			demoIdSet.add(read.demo.id);
			demoList.push(read.demo);
		}
		topicList.push({ ...topicBase, demoList });
	}
	const linkList = (Array.isArray(param?.linkList) ? param.linkList : [])
		.filter((one) => textGet(one?.label) && /^https?:\/\//.test(textGet(one?.url)))
		.map((one) => ({ label: textGet(one.label), url: textGet(one.url) }));
	return {
		title: textGet(param?.title),
		text: textGet(param?.text),
		...byLanguageRead(param),
		topicList,
		linkList,
		// the drawing each map is shown with, by the key of the map: said once for the whole page
		drawingByMap: Object.fromEntries(Object.entries(param?.drawingByMap && typeof param.drawingByMap === 'object' ? param.drawingByMap : {}).map(([map, drawing]) => [map, textGet(drawing)]).filter(([, drawing]) => drawing)),
		problemList,
	};
}

function demoRead(demoRaw) {
	const id = textGet(demoRaw?.id);
	if (!ID_PATTERN.test(id)) return { problem: `its id is letters, digits and "-" (${id || 'none given'})` };
	const kind = textGet(demoRaw.kind) || 'map';
	const demo = { id, kind, title: textGet(demoRaw.title) || id, text: textGet(demoRaw.text), ...byLanguageRead(demoRaw), object: textGet(demoRaw.object) };
	if (!SHOWCASE_DEMO_KIND_LIST.includes(kind)) return { demo, problem: `its kind is one of ${SHOWCASE_DEMO_KIND_LIST.join(', ')} (${kind})` };
	if (kind === 'mode') {
		demo.mode = textGet(demoRaw.mode);
		demo.param = demoRaw.param && typeof demoRaw.param === 'object' ? demoRaw.param : {};
		if (demoRaw.isFilled === true) demo.isFilled = true;
		return { demo };
	}
	demo.map = textGet(demoRaw.map);
	// the drawing it is shown with (an asset of the object providing the portal); absent: the page's for the map
	if (textGet(demoRaw.drawing)) demo.drawing = textGet(demoRaw.drawing);
	if (kind === 'map' && Array.isArray(demoRaw.variantList)) {
		const read = variantListRead(demoRaw.variantList);
		if (read.problem) return { demo, problem: read.problem };
		if (read.variantList.length > 0) {
			demo.variantList = read.variantList;
			demo.map = demo.map || read.variantList[0].map;
		}
	}
	if (!demo.map) return { demo, problem: 'it names no map' };
	if (kind === 'map') demo.interaction = demoRaw.interaction === 'display' ? 'display' : 'select';
	if (kind === 'component') {
		demo.component = demoRaw.component === 'view' ? 'view' : 'select';
		demo.state = demoRaw.state === 'mobx' ? 'mobx' : 'react';
	}
	return { demo };
}

// the ways of drawing what a demonstration of a map shows: each its id, its map, its words
function variantListRead(variantListRaw) {
	const variantList = [];
	for (const [index, raw] of variantListRaw.entries()) {
		const id = textGet(raw?.id);
		if (!ID_PATTERN.test(id)) return { problem: `variant ${index + 1}: its id is letters, digits and "-" (${id || 'none given'})` };
		if (variantList.some((one) => one.id === id)) return { problem: `variant ${id}: its id is used twice` };
		const map = textGet(raw.map);
		if (!map) return { problem: `variant ${id}: it names no map` };
		// a variant may be the same map under another drawing
		variantList.push({ id, map, object: textGet(raw.object), ...(textGet(raw.drawing) ? { drawing: textGet(raw.drawing) } : {}), label: textGet(raw.label) || id, text: textGet(raw.text), ...byLanguageRead(raw) });
	}
	return { variantList };
}

// the variant of a demonstration shown: the one named, else its first; none where it has none
export function showcaseVariantGet(demo, variantId = '') {
	const variantList = demo?.variantList ?? [];
	return variantList.find((one) => one.id === variantId) ?? variantList[0] ?? null;
}

// what a demonstration shows in a variant: its map, and the object holding it
export function showcaseDemoOfVariant(demo, variant) {
	if (!variant) return demo;
	return { ...demo, map: variant.map, object: variant.object || demo.object, ...(variant.drawing || demo.drawing ? { drawing: variant.drawing || demo.drawing } : {}) };
}

// the words of something of the plan in other languages: byLanguage.{code}.{key}, texts only
function byLanguageRead(raw) {
	const byLanguage = {};
	for (const [code, wordByKey] of Object.entries(raw?.byLanguage && typeof raw.byLanguage === 'object' ? raw.byLanguage : {})) {
		const wordList = Object.entries(wordByKey && typeof wordByKey === 'object' ? wordByKey : {}).filter(([, word]) => textGet(word));
		if (wordList.length) byLanguage[code] = Object.fromEntries(wordList.map(([key, word]) => [key, textGet(word)]));
	}
	return Object.keys(byLanguage).length ? { byLanguage } : {};
}

// the place of the portal read: the topic shown (the first where the place names none it has),
// the demonstration enlarged, '' when none is, and the variant it shows, '' when the place names
// none it has
export function showcaseAtRead(at, plan) {
	const [topicIdAt = '', demoIdAt = '', variantIdAt = ''] = String(at ?? '').replace(/^[#/]+/, '').split(/[?#]/)[0].split('/');
	const topic = plan.topicList.find((one) => one.id === topicIdAt) ?? plan.topicList[0] ?? null;
	if (!topic) return { topicId: '', demoId: '', variantId: '' };
	const demo = topic.id === topicIdAt ? topic.demoList.find((one) => one.id === demoIdAt) : null;
	const variant = demo?.variantList?.find((one) => one.id === variantIdAt);
	return { topicId: topic.id, demoId: demo?.id ?? '', variantId: variant?.id ?? '' };
}

export function showcaseAtBuild(topicId, demoId = '', variantId = '') {
	if (!topicId) return '';
	if (!demoId) return `/${topicId}`;
	return variantId ? `/${topicId}/${demoId}/${variantId}` : `/${topicId}/${demoId}`;
}

// the demonstration after or before another, around: the last is followed by the first
export function showcaseIndexStep(index, count, step) {
	if (count <= 0) return 0;
	return ((index + step) % count + count) % count;
}

// how far a card stands from the one in the middle, by the shorter way around the ring: with
// five demonstrations, the last stands just left of the first (-1), not four to its right
export function showcaseOffsetGet(index, indexActive, count) {
	if (count <= 0) return 0;
	let offset = (index - indexActive) % count;
	if (offset > count / 2) offset -= count;
	if (offset < -count / 2) offset += count;
	// two cards: the other one always to the right
	if (count === 2 && offset === -1) offset = 1;
	return offset;
}

// the demonstrations of a topic as a grid (the view Grid): the number of columns that makes the cards
// largest while every card is in the stage at once, a card neither much taller nor much wider than
// a card of the ring (its width over its height between aspectMin and aspectMax). where the cards
// would be too small to read (narrower than widthMin, lower than heightMin), as many columns of
// cards widthScroll wide as fit, and the stage scrolls
export const SHOWCASE_GRID = { gap: 16, aspectMin: 0.85, aspectMax: 1.6, aspectScroll: 1.15, widthMin: 240, heightMin: 200, widthScroll: 300 };

export function showcaseGridGet(width, height, count, grid = SHOWCASE_GRID) {
	const { gap, aspectMin, aspectMax, aspectScroll, widthMin, heightMin, widthScroll } = grid;
	if (count <= 0 || width <= 0 || height <= 0) return { colCount: 1, cardWidth: 0, cardHeight: 0, isScrolled: false };
	let best = null;
	for (let colCount = 1; colCount <= count; colCount += 1) {
		const rowCount = Math.ceil(count / colCount);
		const cellWidth = (width - gap * (colCount - 1)) / colCount;
		const cellHeight = (height - gap * (rowCount - 1)) / rowCount;
		const cardWidth = Math.min(cellWidth, cellHeight * aspectMax);
		const cardHeight = Math.min(cellHeight, cellWidth / aspectMin);
		if (cardWidth <= 0 || cardHeight <= 0) continue;
		// the larger cards win; of two as large, the one with fewer rows (the stage is wider than tall)
		if (!best || cardWidth * cardHeight > best.cardWidth * best.cardHeight * 1.001) best = { colCount, cardWidth, cardHeight };
	}
	if (best && best.cardWidth >= Math.min(widthMin, width) && best.cardHeight >= heightMin) {
		return { colCount: best.colCount, cardWidth: Math.floor(best.cardWidth), cardHeight: Math.floor(best.cardHeight), isScrolled: false };
	}
	const colCount = Math.max(1, Math.min(count, Math.floor((width + gap) / (widthScroll + gap))));
	const cardWidth = Math.floor((width - gap * (colCount - 1)) / colCount);
	return { colCount, cardWidth, cardHeight: Math.floor(cardWidth / aspectScroll), isScrolled: true };
}

// what a map is, in numbers a card shows: its blocks, its groups, its grid, and what it has more;
// worded by word (the language shown: t), in English without it
const wordFill = (text, valueByName) => text.replace(/\{(\w+)\}/g, (whole, name) => (name in valueByName ? String(valueByName[name]) : whole));
export function showcaseMapFactListGet(mapData, word = wordFill) {
	if (!mapData) return [];
	// the blocks are those drawn: a transform draws many of one (map-block/MapBlockResolve.ts)
	const drawnList = mapBlockDataDrawnGet(mapData).compList;
	const blockCount = drawnList.filter((component) => component.kind === 'block').length;
	const groupCount = mapData.compList.filter((component) => component.kind === 'group').length;
	const transformCount = mapData.compList.filter((component) => component.kind === 'transform').length;
	const polygonCount = drawnList.filter((component) => component.shape?.type === 'polygon').length;
	// lines, and the named points of them (the stations of a railway): a point several lines name counts once
	const lineList = drawnList.filter((component) => component.kind === 'line');
	const namedPointCount = new Set(lineList.flatMap((line) => line.pointList.filter((point) => point[2]).map((point) => `${point[0]}:${point[1]}`))).size;
	const rowCount = mapData.grid.rowEnd - mapData.grid.rowStart + 1;
	const colCount = mapData.grid.colEnd - mapData.grid.colStart + 1;
	const count = (number, one, many) => word(number === 1 ? `{count} ${one}` : `{count} ${many}`, { count: number });
	return [
		...(blockCount || lineList.length === 0 ? [count(blockCount, 'block', 'blocks')] : []),
		...(lineList.length ? [count(lineList.length, 'line', 'lines')] : []),
		...(namedPointCount ? [count(namedPointCount, 'named point', 'named points')] : []),
		...(groupCount ? [count(groupCount, 'group', 'groups')] : []),
		...(transformCount ? [count(transformCount, 'transform', 'transforms')] : []),
		word('{colCount} × {rowCount} cells', { colCount, rowCount }),
		...(polygonCount ? [count(polygonCount, 'polygon', 'polygons')] : []),
		...(mapData.styleList?.length ? [count(mapData.styleList.length, 'style', 'styles')] : []),
		...(mapData.noteList?.length ? [count(mapData.noteList.length, 'note', 'notes')] : []),
	];
}
