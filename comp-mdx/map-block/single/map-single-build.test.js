import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync, transformSync } from 'esbuild';
import { MAP_SINGLE_FLAVOR_LIST, MAP_SINGLE_KIND_LIST, MAP_SINGLE_PART_NAME_LIST, mapSingleFileBuild } from './map-single-build.js';
import { mapSingleCompile } from './map-single-compile.js';
import { tileMapBoxMerge, tileMapBoxTake, tileMapPress } from './map-single-select.js';

// The single-file component (doc/map-block-single.md): a file put together for every kind and
// flavor is compiled as a consumer's build would compile it, loaded with nothing but the packages
// it says it imports, and drawn. It must draw exactly what the parts draw as modules of the
// package, since the page shows those and offers the file.

const here = dirname(fileURLToPath(import.meta.url));
const sourceByName = Object.fromEntries(MAP_SINGLE_PART_NAME_LIST.map((name) => [name, readFileSync(join(here, name), 'utf8')]));

// The packages a file is loaded with (react, react-dom, mobx, mobx-react-lite) must be one set:
// an observer drawn by another copy of React than the one drawing it fails. They are taken from
// the first place that has one consistent set: this package's own install, else the react-doc
// checkout the page is served from (REACT_DOC_DIR, or beside the repository as the build script
// finds it). Where none has, the tests that draw are skipped and say so.
function packageRequireFind() {
	const baseList = [
		join(here, '../../..'),
		...(process.env.REACT_DOC_DIR ? [join(process.env.REACT_DOC_DIR, 'main/frontend')] : []),
		resolve(here, '../../../../../react-doc/main/frontend'),
	];
	for (const base of baseList) {
		if (!existsSync(base)) continue;
		const requireAt = createRequire(join(base, 'package.json'));
		try {
			const reactPath = realpathSync(requireAt.resolve('react'));
			const reactOfObserverPath = realpathSync(createRequire(requireAt.resolve('mobx-react-lite')).resolve('react'));
			const reactOfDomPath = realpathSync(createRequire(requireAt.resolve('react-dom/server')).resolve('react'));
			requireAt.resolve('mobx');
			if (reactPath === reactOfObserverPath && reactPath === reactOfDomPath) return requireAt;
		} catch {
			// this place has not all of them
		}
	}
	return null;
}

const packageRequire = packageRequireFind();
const drawSkip = packageRequire ? false : 'no place has one set of react, react-dom, mobx and mobx-react-lite (npm install here, or set REACT_DOC_DIR)';
const React = packageRequire?.('react');
const renderToStaticMarkup = packageRequire?.('react-dom/server').renderToStaticMarkup;

// a map with everything a map may hold: groups, rectangles, a polygon, styles, a label point, a
// label written downward, notes with and without a mark, a legend
const mapData = {
	formatVersion: 2,
	label: 'Test map',
	grid: { rowStart: 1, rowEnd: 6, colStart: 1, colEnd: 8, cellAspectRatio: { width: 1, height: 1 } },
	view: { mapWidthMax: 480, backgroundColor: '#ffffff', groupGreyedIdList: [], labelSize: 0.4, isLegendShown: true },
	styleList: [
		{ id: 'warm', label: 'Warm', fill: '#FFD9D4', border: '#111111', borderWidth: 0.1, radius: 0.2 },
		{ id: 'apart', label: 'Apart', fill: '#F4F4EF', border: '#77776E', borderLine: 'dashed', pattern: 'hatch' },
	],
	compList: [
		{ id: 'group-a', kind: 'group', label: 'A', shape: { type: 'rect', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 2 }, childIdList: ['a1', 'a2'] },
		{ id: 'a1', kind: 'block', label: 'One', shape: { type: 'rect', rowStart: 2, rowEnd: 3, colStart: 1, colEnd: 2 } },
		{ id: 'a2', kind: 'block', label: 'Two', shape: { type: 'rect', rowStart: 2, rowEnd: 3, colStart: 3, colEnd: 4 }, styleId: 'warm', labelDirection: 'vertical' },
		{ id: 'b1', kind: 'block', label: 'Ell', shape: { type: 'polygon', pointList: [[4, 1], [4, 5], [6, 5], [6, 3], [7, 3], [7, 1]] }, styleId: 'apart' },
		{ id: 'b2', kind: 'block', label: 'Far', shape: { type: 'rect', rowStart: 5, rowEnd: 6, colStart: 7, colEnd: 8 }, labelAt: [6.5, 7.5] },
	],
	noteList: [
		{ id: 'n1', text: 'Border', at: [1.5, 6], symbol: 'cross' },
		{ id: 'n2', text: 'Only words', at: [3.5, 6], place: 'center' },
	],
};

// compiled code loaded with the packages above: its exports, and what it asked for
function codeLoad(code) {
	const module = { exports: {} };
	const requiredList = [];
	new Function('require', 'module', 'exports', code)((name) => {
		requiredList.push(name);
		return packageRequire(name);
	}, module, module.exports);
	return { exports: module.exports, requiredList };
}

// a file compiled as it is, alone
function fileLoad(text) {
	return codeLoad(transformSync(text, { loader: 'jsx', format: 'cjs', jsx: 'transform' }).code);
}

// a part of the package with the parts it imports, as the page runs it
function partLoad(name) {
	const built = buildSync({ entryPoints: [join(here, name)], bundle: true, write: false, format: 'cjs', jsx: 'transform', external: ['react', 'mobx', 'mobx-react-lite'] });
	return codeLoad(built.outputFiles[0].text).exports;
}

const partNameByPlan = { 'view.react': 'MapSingleView.jsx', 'view.mobx': 'MapSingleViewMobx.jsx', 'select.react': 'MapSingleSelect.jsx', 'select.mobx': 'MapSingleSelectMobx.jsx' };

for (const kind of MAP_SINGLE_KIND_LIST) {
	for (const flavor of MAP_SINGLE_FLAVOR_LIST) {
		test(`a file of kind ${kind.id}, flavor ${flavor.id}, stands alone and draws the map`, { skip: drawSkip }, () => {
			const built = mapSingleFileBuild({ mapData, mapKey: 'Test map', kind: kind.id, flavor: flavor.id, sourceByName });
			assert.equal(built.code, 0, built.message);
			assert.equal(built.fileName, `test-map.${kind.id === 'select' ? 'select' : 'map'}${flavor.id === 'mobx' ? '.mobx' : ''}.jsx`);
			// nothing of the package is left in it: no import of a file beside it, no word export but its own
			assert.doesNotMatch(built.text, /^import .* from '\./m);
			assert.equal(built.text.match(/^export /gm).length, 2);
			const { exports, requiredList } = fileLoad(built.text);
			assert.deepEqual([...new Set(requiredList)].sort(), flavor.id === 'mobx' ? ['mobx', 'mobx-react-lite', 'react'] : ['react']);
			assert.deepEqual(built.importList.slice().sort(), [...new Set(requiredList)].sort());
			assert.equal(typeof exports.default === 'function' || typeof exports.default === 'object', true);
			assert.equal(exports.default, exports[built.componentName]);
			assert.equal(exports.TILE_MAP.shapeList.length, 5);
			const markup = renderToStaticMarkup(React.createElement(exports.default));
			for (const label of ['One', 'Two', 'Ell', 'Far', 'Border', 'Only words', 'Warm', 'Apart']) assert.ok(markup.includes(`>${label}<`), `${label} is drawn`);
			// what the parts draw as modules of the package, given the same map
			const Component = partLoad(partNameByPlan[`${kind.id}.${flavor.id}`])[built.componentName];
			assert.equal(markup, renderToStaticMarkup(React.createElement(Component, { map: mapSingleCompile(mapData) })));
		});
	}
}

test('a selector file selects: its store, as the file gives it', { skip: drawSkip }, () => {
	const built = mapSingleFileBuild({ mapData, mapKey: 'test', kind: 'select', flavor: 'mobx', sourceByName });
	const { exports } = fileLoad(built.text);
	const store = new exports.TileMapSelectStore(['b2']);
	const shapeById = new Map(exports.TILE_MAP.shapeList.map((shape) => [shape.id, shape]));
	store.press(shapeById.get('group-a'));
	assert.deepEqual(store.selectedIdList, ['a1', 'a2', 'b2']);
	assert.deepEqual(store.selectedLabelList, ['One', 'Two', 'Far']);
	store.press(shapeById.get('group-a'));
	assert.deepEqual(store.selectedIdList, ['b2']);
	const markup = renderToStaticMarkup(React.createElement(exports.default, { store }));
	assert.equal(markup.match(/class="[^"]*is-selected/g).length, 1);
});

test('the map is made ready to draw: boxes in percent, a polygon cut, a label at its point', () => {
	const map = mapSingleCompile(mapData);
	const shapeById = new Map(map.shapeList.map((shape) => [shape.id, shape]));
	assert.equal(map.cols, 8);
	assert.equal(map.aspect, '8 / 6');
	assert.deepEqual(shapeById.get('a1').at, [0, 16.6667, 25, 33.3333]);
	assert.equal(shapeById.get('a1').groupId, 'group-a');
	// a block without a style takes the fill of its group, the first of the fills in turn
	assert.equal(shapeById.get('a1').style.backgroundColor, '#bceee0');
	assert.equal(shapeById.get('a2').style.backgroundColor, '#FFD9D4');
	assert.equal(shapeById.get('a2').isVertical, true);
	assert.match(shapeById.get('b1').clip, /^polygon\(0% 0%, 100% 0%/);
	assert.equal(shapeById.get('b1').ringStyle.strokeDasharray, '8 6');
	assert.deepEqual(shapeById.get('b2').labelAt, [25, 75]);
	assert.deepEqual(shapeById.get('group-a').blockIdList, ['a1', 'a2']);
	assert.deepEqual(map.legendList.map((entry) => entry.label), ['Warm', 'Apart']);
	assert.equal(map.noteList[0].symbol, 'cross');
});

test('a press and a box select as the page says', () => {
	const map = mapSingleCompile(mapData);
	const shapeById = new Map(map.shapeList.map((shape) => [shape.id, shape]));
	const off = new Set(['a2']);
	// a group takes its blocks that can be taken, and lets them go again
	assert.deepEqual([...tileMapPress(new Set(), off, shapeById.get('group-a'))], ['a1']);
	assert.deepEqual([...tileMapPress(new Set(['a1']), off, shapeById.get('group-a'))], []);
	assert.deepEqual([...tileMapPress(new Set(['a1']), null, shapeById.get('a1'))], []);
	// a box over the left half: touching takes three, whole takes the one it holds whole
	assert.deepEqual(tileMapBoxTake(map, { left: 0, top: 0, width: 30, height: 60, isWhole: false }, null), ['a1', 'a2', 'b1']);
	assert.deepEqual(tileMapBoxTake(map, { left: 0, top: 0, width: 30, height: 60, isWhole: true }, null), ['a1']);
	assert.deepEqual([...tileMapBoxMerge(new Set(['b2']), ['a1'], { isAdd: true })], ['b2', 'a1']);
	assert.deepEqual([...tileMapBoxMerge(new Set(['b2', 'a1']), ['a1'], { isToggle: true })], ['b2']);
	assert.deepEqual([...tileMapBoxMerge(new Set(['b2']), ['a1'], {})], ['a1']);
});
