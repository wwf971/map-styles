import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOWCASE_GRID, showcaseAtBuild, showcaseAtRead, showcaseDemoOfVariant, showcaseGridGet, showcaseIndexStep, showcaseMapFactListGet, showcaseOffsetGet, showcasePlanRead, showcaseVariantGet } from './showcase-plan.js';

const param = {
	title: 'Maps',
	linkList: [{ label: 'GitHub', url: 'https://example.org/x' }, { label: 'Bad', url: 'javascript:alert(1)' }],
	topicList: [
		{
			id: 'map',
			label: 'Maps',
			demoList: [
				{ id: 'square', title: 'Squares', map: 'jp-prefecture-square' },
				{ id: 'square', map: 'again' },
				{ id: 'shown', map: 'x', interaction: 'display' },
				{ id: 'no-map' },
				{ id: 'Bad Id', map: 'x' },
			],
		},
		{ id: 'component', demoList: [{ id: 'file', kind: 'component', map: 'm', state: 'mobx' }, { id: 'edit', kind: 'editor', map: 'a' }, { id: 'area', kind: 'mode', mode: 'selector' }, { id: 'odd', kind: 'film', map: 'm' }] },
		{ id: 'map', demoList: [] },
		{ label: 'No id' },
		{ id: 'editor', kind: 'editor', templateList: ['us', { object: 'frontend:x', map: 'jp' }, { object: 'frontend:x' }] },
		{ id: 'film', kind: 'film' },
	],
};

test('the plan keeps what is right and says what is wrong', () => {
	const plan = showcasePlanRead(param);
	assert.deepEqual(plan.topicList.map((topic) => [topic.id, topic.kind]), [['map', 'ring'], ['component', 'ring'], ['editor', 'editor']]);
	assert.deepEqual(plan.topicList[0].demoList.map((demo) => [demo.id, demo.kind, demo.interaction]), [['square', 'map', 'select'], ['shown', 'map', 'display']]);
	assert.deepEqual(plan.topicList[1].demoList.map((demo) => demo.id), ['file', 'edit', 'area']);
	assert.deepEqual(plan.topicList[1].demoList[0], { id: 'file', kind: 'component', title: 'file', text: '', object: '', map: 'm', component: 'select', state: 'mobx' });
	assert.deepEqual(plan.topicList[2].demoList, []);
	assert.deepEqual(plan.topicList[2].templateList, [{ object: '', map: 'us' }, { object: 'frontend:x', map: 'jp' }]);
	assert.equal(plan.topicList[1].label, 'component');
	assert.deepEqual(plan.linkList, [{ label: 'GitHub', url: 'https://example.org/x' }]);
	assert.equal(plan.problemList.length, 7);
	assert.match(plan.problemList.join('\n'), /topic film: its kind is one of ring, editor/);
	assert.match(plan.problemList.join('\n'), /square: its id is used twice/);
	assert.match(plan.problemList.join('\n'), /no-map: it names no map/);
	assert.match(plan.problemList.join('\n'), /odd: its kind is one of/);
});

test('a demonstration of a map drawn more than one way', () => {
	const plan = showcasePlanRead({
		topicList: [{
			id: 'map',
			demoList: [
				{ id: 'jp', object: 'frontend:a', title: 'Japan', variantList: [
					{ id: 'tile', map: 'jp-tile', label: 'Outline', byLanguage: { ja: { label: '形' } } },
					{ id: 'square', map: 'jp-square', object: 'frontend:b', text: 'Squares' },
				] },
				{ id: 'twice', variantList: [{ id: 'a', map: 'x' }, { id: 'a', map: 'y' }] },
				{ id: 'no-map', variantList: [{ id: 'a' }] },
				{ id: 'none', variantList: [] },
			],
		}],
	});
	const demo = plan.topicList[0].demoList[0];
	assert.equal(demo.map, 'jp-tile');
	assert.deepEqual(demo.variantList.map((one) => [one.id, one.map, one.object, one.label]), [['tile', 'jp-tile', '', 'Outline'], ['square', 'jp-square', 'frontend:b', 'square']]);
	assert.deepEqual(demo.variantList[0].byLanguage, { ja: { label: '形' } });
	assert.equal(showcaseVariantGet(demo, 'square').id, 'square');
	assert.equal(showcaseVariantGet(demo, 'gone').id, 'tile');
	assert.equal(showcaseVariantGet({ id: 'plain' }), null);
	assert.deepEqual([showcaseDemoOfVariant(demo, demo.variantList[0]).object, showcaseDemoOfVariant(demo, demo.variantList[1]).object], ['frontend:a', 'frontend:b']);
	assert.equal(showcaseDemoOfVariant(demo, demo.variantList[1]).map, 'jp-square');
	assert.deepEqual(plan.topicList[0].demoList.map((one) => one.id), ['jp']);
	assert.match(plan.problemList.join('\n'), /twice: variant a: its id is used twice/);
	assert.match(plan.problemList.join('\n'), /no-map: variant a: it names no map/);
	assert.match(plan.problemList.join('\n'), /none: it names no map/);
	// the place names the variant shown
	assert.deepEqual(showcaseAtRead('/map/jp/square', plan), { topicId: 'map', demoId: 'jp', variantId: 'square' });
	assert.deepEqual(showcaseAtRead('/map/jp/gone', plan), { topicId: 'map', demoId: 'jp', variantId: '' });
	assert.equal(showcaseAtBuild('map', 'jp', 'square'), '/map/jp/square');
	assert.equal(showcaseAtBuild('map', '', 'square'), '/map');
});

test('nothing given is an empty plan, not an error', () => {
	assert.deepEqual(showcasePlanRead(undefined), { title: '', text: '', topicList: [], linkList: [], drawingByMap: {}, problemList: [] });
});

test('the place names the topic, and the demonstration enlarged', () => {
	const plan = showcasePlanRead(param);
	const at = (topicId, demoId = '', variantId = '') => ({ topicId, demoId, variantId });
	assert.deepEqual(showcaseAtRead('', plan), at('map'));
	assert.deepEqual(showcaseAtRead('/component', plan), at('component'));
	assert.deepEqual(showcaseAtRead('/component/file', plan), at('component', 'file'));
	assert.deepEqual(showcaseAtRead('/component/file?x=1', plan), at('component', 'file'));
	assert.deepEqual(showcaseAtRead('/editor', plan), at('editor'));
	// a demonstration the topic has not: the topic alone; a topic the plan has not: the first
	assert.deepEqual(showcaseAtRead('/component/gone', plan), at('component'));
	assert.deepEqual(showcaseAtRead('/gone/file', plan), at('map'));
	assert.deepEqual(showcaseAtRead('/map', { topicList: [] }), at(''));
	assert.equal(showcaseAtBuild('map'), '/map');
	assert.equal(showcaseAtBuild('map', 'square'), '/map/square');
	assert.deepEqual(showcaseAtRead(showcaseAtBuild('map', 'square'), plan), at('map', 'square'));
});

test('the demonstrations go around', () => {
	assert.equal(showcaseIndexStep(4, 5, 1), 0);
	assert.equal(showcaseIndexStep(0, 5, -1), 4);
	assert.equal(showcaseIndexStep(0, 0, 1), 0);
	// five in a ring around the third: two on each side
	assert.deepEqual([0, 1, 2, 3, 4].map((index) => showcaseOffsetGet(index, 2, 5)), [-2, -1, 0, 1, 2]);
	// around the first: the last two stand to its left
	assert.deepEqual([0, 1, 2, 3, 4].map((index) => showcaseOffsetGet(index, 0, 5)), [0, 1, 2, -2, -1]);
	assert.deepEqual([0, 1].map((index) => showcaseOffsetGet(index, 1, 2)), [1, 0]);
	assert.deepEqual([0, 1, 2, 3].map((index) => showcaseOffsetGet(index, 0, 4)), [0, 1, 2, -1]);
});

test('the grid: the cards as large as fits the stage, all at once, else a column of them scrolled', () => {
	// a desktop: four as two by two, seven as two rows of four, every card in the stage
	const four = showcaseGridGet(1400, 600, 4);
	assert.deepEqual([four.colCount, four.isScrolled], [2, false]);
	const seven = showcaseGridGet(1400, 600, 7);
	assert.deepEqual([seven.colCount, seven.isScrolled], [4, false]);
	for (const [grid, count] of [[four, 4], [seven, 7]]) {
		const rowCount = Math.ceil(count / grid.colCount);
		assert.ok(grid.colCount * grid.cardWidth + (grid.colCount - 1) * SHOWCASE_GRID.gap <= 1400);
		assert.ok(rowCount * grid.cardHeight + (rowCount - 1) * SHOWCASE_GRID.gap <= 600);
		const aspect = grid.cardWidth / grid.cardHeight;
		assert.ok(aspect >= SHOWCASE_GRID.aspectMin - 0.01 && aspect <= SHOWCASE_GRID.aspectMax + 0.01, `aspect ${aspect}`);
	}
	// a phone: one column, the stage scrolls
	assert.deepEqual(showcaseGridGet(360, 500, 4), { colCount: 1, cardWidth: 360, cardHeight: 313, isScrolled: true });
	// nothing to lay out
	assert.equal(showcaseGridGet(0, 500, 4).colCount, 1);
	assert.equal(showcaseGridGet(1000, 500, 0).cardWidth, 0);
});

test('a map told in numbers', () => {
	const mapData = {
		grid: { rowStart: 1, rowEnd: 6, colStart: 1, colEnd: 8 },
		compList: [
			{ kind: 'group', shape: { type: 'rect' } },
			{ kind: 'block', shape: { type: 'rect' } },
			{ kind: 'block', shape: { type: 'polygon' } },
		],
		styleList: [{ id: 'a' }],
		noteList: [{ id: 'n' }, { id: 'm' }],
	};
	assert.deepEqual(showcaseMapFactListGet(mapData), ['2 blocks', '1 group', '8 × 6 cells', '1 polygon', '1 style', '2 notes']);
	assert.deepEqual(showcaseMapFactListGet(null), []);
});
