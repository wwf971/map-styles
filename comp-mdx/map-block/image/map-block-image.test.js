import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import { mapBlockImageFileName, mapBlockSvgBuild, textWidthEm, xmlEscape } from './map-block-image.js';
import { mapBlockDataNormalize } from '../MapBlockData.ts';
import { mapBlockDataDrawnGet } from '../MapBlockResolve.ts';

// A block map as an image (doc/map-block-image.md): every map the package holds becomes an SVG that
// is well-formed XML, draws each of its components and says each of their labels; what is selected
// and what is faded changes the drawing; texts are escaped.

const here = dirname(fileURLToPath(import.meta.url));
const objectDir = join(here, '../../../.doc-page/object-frontend');

// the head version of every map of the example partitions: { name, data }
function exampleMapList() {
	const list = [];
	for (const objectName of readdirSync(objectDir)) {
		const mapDir = join(objectDir, objectName, 'item/example/map');
		if (!existsSync(mapDir)) continue;
		for (const itemId of readdirSync(mapDir)) {
			const itemYaml = readFileSync(join(mapDir, itemId, 'item.yaml'), 'utf8');
			const versionId = itemYaml.match(/^versionIdHead:\s*(\S+)/m)?.[1];
			if (!versionId) continue;
			const path = join(mapDir, itemId, `${versionId}.json`);
			if (!existsSync(path)) continue;
			list.push({ name: `${objectName.split('--')[0]}/${itemId}`, data: JSON.parse(readFileSync(path, 'utf8')) });
		}
	}
	return list;
}

function parse(text) {
	const errorList = [];
	const doc = new DOMParser({ onError: (level, message) => { if (level !== 'warning') errorList.push(message); } }).parseFromString(text, 'image/svg+xml');
	return { doc, errorList };
}

const textOf = (doc) => Array.from(doc.getElementsByTagName('tspan')).map((node) => node.textContent).join('|');

const mapList = exampleMapList();

test('the package holds example maps to draw', () => {
	assert.ok(mapList.length >= 8, `${mapList.length} maps found`);
});

for (const { name, data } of mapList) {
	test(`the map ${name} (${data.label}) as an SVG`, () => {
		const svg = mapBlockSvgBuild(data);
		const { doc, errorList } = parse(svg.text);
		assert.deepEqual(errorList, []);
		const root = doc.documentElement;
		assert.equal(root.tagName, 'svg');
		assert.equal(root.getAttribute('xmlns'), 'http://www.w3.org/2000/svg');
		assert.equal(Number(root.getAttribute('width')), svg.width);
		assert.equal(Number(root.getAttribute('height')), svg.height);
		assert.ok(svg.width > 100 && svg.height > 50);
		assert.equal(svg.text.includes('foreignObject'), false);
		// one drawing per component, each label said (a label written downward: a letter a line)
		const shapeList = Array.from(doc.getElementsByTagName('g')).filter((node) => node.getAttribute('data-id'));
		// (the components as drawn: a transform draws many of one, a group that only holds none)
		const drawnList = mapBlockDataDrawnGet(mapBlockDataNormalize(data)).compList.filter((component) => component.shape);
		assert.equal(shapeList.length, drawnList.length);
		const said = textOf(doc).replace(/\|/g, '');
		for (const component of drawnList) assert.ok(said.includes(component.label.replace(/\n/g, '')), `label ${component.label}`);
		for (const note of data.noteList ?? []) if (note.text) assert.ok(said.includes(note.text.replace(/\n/g, '')), `note ${note.text}`);
		if (data.view.isLegendShown) {
			for (const style of (data.styleList ?? []).filter((one) => one.label)) assert.ok(said.includes(style.label) || svg.text.includes(`>${xmlEscape(style.label)}<`), `legend ${style.label}`);
		}
		// the board as wide as the map is drawn at
		assert.ok(Math.abs(svg.width - (data.view.mapWidthMax + 2)) < 1, `width ${svg.width}`);
	});
}

test('a selected block and a faded one change the drawing', () => {
	const { data } = mapList.find((one) => one.data.compList.some((component) => component.kind === 'group'));
	const block = data.compList.find((component) => component.kind === 'block');
	const plain = mapBlockSvgBuild(data).text;
	const selected = mapBlockSvgBuild(data, { selectedIdList: [block.id] }).text;
	const faded = mapBlockSvgBuild(data, { offIdList: [block.id] }).text;
	assert.notEqual(selected, plain);
	assert.notEqual(faded, plain);
	assert.ok(selected.includes('#475569'));
	assert.ok(faded.includes('feColorMatrix') && faded.includes('opacity="0.42"'));
	assert.equal(plain.includes('feColorMatrix'), false);
	// a group is drawn selected when all its blocks are
	const group = data.compList.find((component) => component.kind === 'group' && component.childIdList.length > 0);
	const groupSelected = mapBlockSvgBuild(data, { selectedIdList: group.childIdList }).text;
	const { doc } = parse(groupSelected);
	const groupNode = Array.from(doc.getElementsByTagName('g')).find((node) => node.getAttribute('data-id') === group.id);
	assert.ok(groupNode.toString().includes('#475569'));
});

test('a greyed group fades its blocks', () => {
	const { data } = mapList.find((one) => one.data.compList.some((component) => component.kind === 'group'));
	const group = data.compList.find((component) => component.kind === 'group' && component.childIdList.length > 0);
	const greyed = { ...data, view: { ...data.view, groupGreyedIdList: [group.id] } };
	const { doc } = parse(mapBlockSvgBuild(greyed).text);
	const fadedIdList = Array.from(doc.getElementsByTagName('g')).filter((node) => node.getAttribute('data-id') && node.getAttribute('opacity') === '0.42').map((node) => node.getAttribute('data-id'));
	assert.deepEqual(new Set(fadedIdList), new Set([group.id, ...group.childIdList]));
});

test('texts are escaped, and the size follows the options', () => {
	const data = {
		formatVersion: 2,
		label: 'A <map> & "its" \'title\'',
		grid: { rowStart: 1, rowEnd: 4, colStart: 1, colEnd: 6, cellAspectRatio: { width: 1, height: 1 } },
		view: { mapWidthMax: 600, backgroundColor: '#ffffff', groupGreyedIdList: [], isLegendShown: true },
		styleList: [{ id: 's1', label: 'x < y & "z"', fill: '#ff0000', pattern: 'hatch', borderLine: 'dashed', radius: 0.2 }],
		compList: [
			{ id: 'a', kind: 'block', label: 'R&D <1>', styleId: 's1', shape: { type: 'rect', rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 2 } },
			{ id: 'b', kind: 'block', label: '縦書き', labelDirection: 'vertical', shape: { type: 'rect', rowStart: 1, rowEnd: 4, colStart: 4, colEnd: 4 } },
			{ id: 'c', kind: 'block', label: 'L', shape: { type: 'polygon', pointList: [[3, 1], [3, 3], [4, 3], [4, 2], [5, 2], [5, 1]] } },
		],
		noteList: [{ id: 'n1', text: 'a "note" <here>\nand a line', at: [2, 5], symbol: 'cross', place: 'lower-right' }],
	};
	const svg = mapBlockSvgBuild(data, { cellPx: 50 });
	const { doc, errorList } = parse(svg.text);
	assert.deepEqual(errorList, []);
	assert.equal(svg.width, 302);
	assert.equal(doc.getElementsByTagName('title')[0].textContent, data.label);
	const said = textOf(doc);
	assert.ok(said.includes('R&D <1>'));
	assert.ok(said.includes('縦|書|き'), 'downward: a letter a tspan');
	assert.ok(said.includes('a "note" <here>|and a line'));
	assert.ok(svg.text.includes('x &lt; y &amp; &quot;z&quot;'));
	assert.equal(/<(?!\/?(?:svg|title|defs|pattern|rect|circle|path|clipPath|filter|feColorMatrix|g|text|tspan)\b|\?xml)/.test(svg.text), false, 'only the elements of a plain SVG');
	assert.ok(svg.text.includes('<pattern'), 'the hatch is a pattern');
	assert.ok(svg.text.includes('stroke-dasharray'), 'the dashed border');
	assert.ok(svg.height > 4 * 50 + 2, 'the legend under the board');
	const transparent = mapBlockSvgBuild(data, { cellPx: 50, background: 'transparent', isLegendShown: false });
	assert.equal(transparent.width, 300);
	assert.equal(transparent.height, 200);
	assert.equal(transparent.text.includes('#d5dde6'), false);
	assert.equal(mapBlockSvgBuild(data, { width: 900 }).width, 902);
});

test('file names and widths of text', () => {
	assert.equal(mapBlockImageFileName('jp-prefecture', 'svg'), 'jp-prefecture.svg');
	assert.equal(mapBlockImageFileName('旅の記録（都道府県）', 'png'), '旅の記録-都道府県.png');
	assert.equal(mapBlockImageFileName('a/b:c', '.png'), 'a-b-c.png');
	assert.equal(mapBlockImageFileName('', 'svg'), 'map.svg');
	assert.equal(textWidthEm('東京'), 2);
	assert.ok(textWidthEm('WA') > 1 && textWidthEm('WA') < 1.6);
});

test('a polygon with the radius of its style is drawn with round corners', () => {
	const box = [[2.83, 4.72], [2.83, 5.28], [3.17, 5.28], [3.17, 4.72]];
	const map = (radius) => mapBlockDataNormalize({
		formatVersion: 2, label: 'Round', view: {},
		grid: { rowStart: 1, rowEnd: 5, colStart: 1, colEnd: 8, cellAspectRatio: { width: 1, height: 1 } },
		styleList: [{ id: 'station', fill: '#ffffff', border: '#333333', borderWidth: 0.06, ...(radius ? { radius } : {}) }],
		compList: [{ id: 'box', kind: 'block', label: '', shape: { type: 'polygon', pointList: box }, styleId: 'station' }],
	});
	const pointCount = (text) => {
		const d = text.match(/<g data-id="box"[^>]*>\s*<path d="([^"]+)"/)?.[1] ?? '';
		return (d.match(/[ML]/g) ?? []).length;
	};
	assert.equal(pointCount(mapBlockSvgBuild(map(0), { width: 400 }).text), 4);
	assert.ok(pointCount(mapBlockSvgBuild(map(0.08), { width: 400 }).text) > 40);
});
