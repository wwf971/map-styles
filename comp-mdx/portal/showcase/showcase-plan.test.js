import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showcaseAtBuild, showcaseAtRead, showcaseIndexStep, showcaseMapFactListGet, showcaseOffsetGet, showcasePlanRead } from './showcase-plan.js';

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
		{ id: 'component', demoList: [{ id: 'file', kind: 'component', map: 'm', state: 'mobx' }, { id: 'edit', kind: 'editor', map: 'a', mapList: ['b', 'a'] }, { id: 'area', kind: 'mode', mode: 'selector' }, { id: 'odd', kind: 'film', map: 'm' }] },
		{ id: 'map', demoList: [] },
		{ label: 'No id' },
	],
};

test('the plan keeps what is right and says what is wrong', () => {
	const plan = showcasePlanRead(param);
	assert.deepEqual(plan.topicList.map((topic) => topic.id), ['map', 'component']);
	assert.deepEqual(plan.topicList[0].demoList.map((demo) => [demo.id, demo.kind, demo.interaction]), [['square', 'map', 'select'], ['shown', 'map', 'display']]);
	assert.deepEqual(plan.topicList[1].demoList.map((demo) => demo.id), ['file', 'edit', 'area']);
	assert.deepEqual(plan.topicList[1].demoList[0], { id: 'file', kind: 'component', title: 'file', text: '', object: '', map: 'm', component: 'select', state: 'mobx' });
	assert.deepEqual(plan.topicList[1].demoList[1].mapList, ['a', 'b']);
	assert.equal(plan.topicList[1].label, 'component');
	assert.deepEqual(plan.linkList, [{ label: 'GitHub', url: 'https://example.org/x' }]);
	assert.equal(plan.problemList.length, 6);
	assert.match(plan.problemList.join('\n'), /square: its id is used twice/);
	assert.match(plan.problemList.join('\n'), /no-map: it names no map/);
	assert.match(plan.problemList.join('\n'), /odd: its kind is one of/);
});

test('nothing given is an empty plan, not an error', () => {
	assert.deepEqual(showcasePlanRead(undefined), { title: '', text: '', topicList: [], linkList: [], problemList: [] });
});

test('the place names the topic, and the demonstration enlarged', () => {
	const plan = showcasePlanRead(param);
	assert.deepEqual(showcaseAtRead('', plan), { topicId: 'map', demoId: '' });
	assert.deepEqual(showcaseAtRead('/component', plan), { topicId: 'component', demoId: '' });
	assert.deepEqual(showcaseAtRead('/component/file', plan), { topicId: 'component', demoId: 'file' });
	// a demonstration the topic has not: the topic alone; a topic the plan has not: the first
	assert.deepEqual(showcaseAtRead('/component/gone', plan), { topicId: 'component', demoId: '' });
	assert.deepEqual(showcaseAtRead('/gone/file', plan), { topicId: 'map', demoId: '' });
	assert.deepEqual(showcaseAtRead('/map', { topicList: [] }), { topicId: '', demoId: '' });
	assert.equal(showcaseAtBuild('map'), '/map');
	assert.equal(showcaseAtBuild('map', 'square'), '/map/square');
	assert.deepEqual(showcaseAtRead(showcaseAtBuild('map', 'square'), plan), { topicId: 'map', demoId: 'square' });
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
