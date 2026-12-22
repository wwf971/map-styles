import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOMParser } from '@xmldom/xmldom';
import { mapBlockDataNewBuild } from '../MapBlockData';
import { mapBlockShotBuild, mapBlockShotRangeGet, mapBlockShotStepGet } from './map-block-shot.js';

const svgRead = (text) => {
	const problemList = [];
	const document = new DOMParser({ onError: (level, message) => problemList.push(`${level}: ${message}`) }).parseFromString(text, 'image/svg+xml');
	return { document, problemList };
};

test('the part of a map a picture shows: the whole map, a part kept inside it', () => {
	const grid = { rowStart: 1, rowEnd: 8, colStart: 1, colEnd: 12 };
	assert.deepEqual(mapBlockShotRangeGet(grid), { rowStart: 1, rowEnd: 9, colStart: 1, colEnd: 13 });
	assert.deepEqual(mapBlockShotRangeGet(grid, { rowStart: 3, rowEnd: 5, colStart: 2.5, colEnd: 40 }), { rowStart: 3, rowEnd: 5, colStart: 2.5, colEnd: 13 });
	// turned around, and without an area: put right
	assert.deepEqual(mapBlockShotRangeGet(grid, { rowStart: 5, rowEnd: 3, colStart: 4, colEnd: 4 }), { rowStart: 3, rowEnd: 5, colStart: 4, colEnd: 5 });
	assert.deepEqual(mapBlockShotRangeGet(grid, { rowStart: 'x' }), { rowStart: 1, rowEnd: 9, colStart: 1, colEnd: 13 });
	assert.equal(mapBlockShotStepGet(80), 1);
	assert.equal(mapBlockShotStepGet(16), 2);
	assert.equal(mapBlockShotStepGet(7), 5);
	assert.equal(mapBlockShotStepGet(3.2), 10);
});

test('a picture of a map: an svg of the width asked, the part cut by a view box, numbers on its frame', () => {
	const map = mapBlockDataNewBuild('Shot');
	const whole = mapBlockShotBuild(map, { width: 1000 });
	assert.equal(whole.width, 1000);
	// 12 columns in 974 px, 8 rows of the same cells, and the frame
	assert.equal(whole.cellPx, 81.17);
	assert.equal(whole.height, Math.round((26 + 8 * (974 / 12)) * 100) / 100);
	const read = svgRead(whole.text);
	assert.deepEqual(read.problemList, []);
	const textList = Array.from(read.document.getElementsByTagName('text')).map((node) => node.textContent);
	// every column and every row is numbered, and the labels of the map are drawn
	for (const number of ['1', '12', '8']) assert.ok(textList.includes(number), `the number ${number}`);
	assert.ok(textList.includes('Block 1') && textList.includes('Group 1'));
	// a part: only it is seen through the view box, and its numbers are its cells
	const part = mapBlockShotBuild(map, { range: { rowStart: 3, rowEnd: 5, colStart: 3, colEnd: 7 }, width: 500 });
	assert.deepEqual(part.range, { rowStart: 3, rowEnd: 5, colStart: 3, colEnd: 7 });
	const nested = svgRead(part.text).document.getElementsByTagName('svg')[1];
	const cell = (500 - 26) / 4;
	assert.equal(nested.getAttribute('viewBox'), `${Math.round((1 + 2 * cell) * 100) / 100} ${Math.round((1 + 2 * cell) * 100) / 100} 474 237`);
	const partTextList = Array.from(svgRead(part.text).document.getElementsByTagName('text')).map((node) => node.textContent);
	assert.ok(['3', '4', '5', '6'].every((number) => partTextList.includes(number)));
	assert.ok(!partTextList.includes('7') && !partTextList.includes('1'));
	// no grid: the map alone, no frame
	const plain = mapBlockShotBuild(map, { width: 600, isGridShown: false });
	assert.equal(plain.width, 600);
	assert.equal(plain.height, 400);
	// a tall part is made narrower, never taller than the limit
	const tall = mapBlockShotBuild({ ...map, grid: { ...map.grid, rowEnd: 400 } }, { width: 1000 });
	assert.ok(tall.height <= 1568 && tall.width < 1000);
});
