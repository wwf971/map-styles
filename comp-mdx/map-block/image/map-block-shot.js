import { mapBlockDataNormalize } from '../MapBlockData';
import { mapBlockSvgBuild, xmlEscape } from './map-block-image.js';

// A picture of a block map to LOOK AT while working on it (doc/map-assistant.md#pictures): the
// whole map or a part of it, drawn from its data as the image of the map is (map-block-image.js),
// with the grid over it and the numbers of its rows and columns on a frame around it, so that
// whoever looks at the picture can say where a thing is in the words of the map (a model that is
// shown the map; a person who cuts a part out for it).
//
//   mapBlockShotBuild(mapData, option) -> { text, width, height, range, cellPx }     an SVG document
//     option.range          the part drawn, in grid lines (line r is the top edge of row r; fractions
//                           allowed): { rowStart, rowEnd, colStart, colEnd }. absent: the whole map.
//                           kept inside the map
//     option.width          the width of the picture in px (the part and its frame), 320 to 1568 (1000)
//     option.heightMax      the picture is made narrower where it would be taller than this (1568)
//     option.isGridShown    the lines of the grid and the numbers on the frame (true)
//     option.selectedIdList, option.offIdList, option.drawing    as mapBlockSvgBuild
//
// What the numbers say: a number on the frame stands at the middle of a row or a column and is the
// index of that CELL. Grid line n is the top (left) edge of cell n: a rectangle of rows 3 to 4 lies
// between the lines 3 and 5. Not every cell is numbered where they are small; the lines of every
// fifth (or tenth, …) cell are drawn stronger.
//
// It runs anywhere (node too): nothing is measured. The pixel image is this SVG drawn on a canvas
// (map-block-image-browser.js: mapBlockPngBuild).

export const MAP_BLOCK_SHOT_WIDTH_DEFAULT = 1000;
export const MAP_BLOCK_SHOT_WIDTH_MIN = 320;
// the longest edge a model reads a picture at without making it smaller
export const MAP_BLOCK_SHOT_SIDE_MAX = 1568;
const FRAME = 26;
const FRAME_FONT = 11;
const NUMBER_GAP_PX = 30;
const STEP_LIST = [1, 2, 5, 10, 20, 50, 100, 200, 500];

const round = (value) => Math.round(value * 100) / 100;

// the part asked for, in grid lines, kept inside the map; the whole map when none is asked for
export function mapBlockShotRangeGet(grid, rangeInput) {
	const whole = { rowStart: grid.rowStart, rowEnd: grid.rowEnd + 1, colStart: grid.colStart, colEnd: grid.colEnd + 1 };
	if (!rangeInput || typeof rangeInput !== 'object') return whole;
	const pick = (key, fallback) => {
		const value = Number(rangeInput[key]);
		return Number.isFinite(value) ? value : fallback;
	};
	const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
	const rowStart = clamp(pick('rowStart', whole.rowStart), whole.rowStart, whole.rowEnd);
	const colStart = clamp(pick('colStart', whole.colStart), whole.colStart, whole.colEnd);
	const rowEnd = clamp(pick('rowEnd', whole.rowEnd), whole.rowStart, whole.rowEnd);
	const colEnd = clamp(pick('colEnd', whole.colEnd), whole.colStart, whole.colEnd);
	// a part without an area is the cell it starts in
	return {
		rowStart: Math.min(rowStart, rowEnd), rowEnd: Math.max(rowStart, rowEnd) > Math.min(rowStart, rowEnd) ? Math.max(rowStart, rowEnd) : Math.min(whole.rowEnd, Math.min(rowStart, rowEnd) + 1),
		colStart: Math.min(colStart, colEnd), colEnd: Math.max(colStart, colEnd) > Math.min(colStart, colEnd) ? Math.max(colStart, colEnd) : Math.min(whole.colEnd, Math.min(colStart, colEnd) + 1),
	};
}

// every how many cells a number stands, so that two numbers are at least NUMBER_GAP_PX apart
export function mapBlockShotStepGet(cellPx) {
	return STEP_LIST.find((step) => step * cellPx >= NUMBER_GAP_PX) ?? STEP_LIST[STEP_LIST.length - 1];
}

export function mapBlockShotBuild(mapDataRaw, option = {}) {
	const data = mapBlockDataNormalize(mapDataRaw);
	const grid = data.grid;
	const range = mapBlockShotRangeGet(grid, option.range);
	const isGridShown = option.isGridShown !== false;
	const frame = isGridShown ? FRAME : 0;
	const colSpan = range.colEnd - range.colStart;
	const rowSpan = range.rowEnd - range.rowStart;
	const aspect = (grid.cellAspectRatio?.height || 1) / (grid.cellAspectRatio?.width || 1);
	const sideMax = MAP_BLOCK_SHOT_SIDE_MAX;
	const widthAsked = Math.min(sideMax, Math.max(MAP_BLOCK_SHOT_WIDTH_MIN, Number(option.width) || MAP_BLOCK_SHOT_WIDTH_DEFAULT));
	const heightMax = Math.min(sideMax, Math.max(MAP_BLOCK_SHOT_WIDTH_MIN, Number(option.heightMax) || sideMax));
	// the width of a cell: what the width asked gives, less where the picture would be too tall
	let cellPx = (widthAsked - frame) / colSpan;
	if (rowSpan * cellPx * aspect + frame > heightMax) cellPx = (heightMax - frame) / (rowSpan * aspect);
	const cellHeightPx = cellPx * aspect;
	const partWidth = colSpan * cellPx;
	const partHeight = rowSpan * cellHeightPx;

	// the map drawn whole at this size of a cell, and the part cut out of it by a view box
	const map = mapBlockSvgBuild(data, { cellPx, selectedIdList: option.selectedIdList, offIdList: option.offIdList, drawing: option.drawing, isLegendShown: false, idPrefix: 'shot' });
	const cutLeft = map.board.left + (range.colStart - grid.colStart) * cellPx;
	const cutTop = map.board.top + (range.rowStart - grid.rowStart) * cellHeightPx;
	const mapText = map.text.replace(/^<\?xml[^>]*\?>\s*/, '');

	const xGet = (col) => frame + (col - range.colStart) * cellPx;
	const yGet = (row) => frame + (row - range.rowStart) * cellHeightPx;
	const partList = [];
	if (isGridShown) {
		const step = mapBlockShotStepGet(Math.min(cellPx, cellHeightPx));
		const strong = step >= 5 ? step : 5;
		const lineList = [];
		const lineAdd = (isStrong, d) => lineList.push(`<path d="${d}" fill="none" stroke="#1c2430" stroke-opacity="${isStrong ? 0.42 : 0.16}" stroke-width="${isStrong ? 1 : 0.6}"/>`);
		// the lines of the grid, where they are not too dense to tell apart
		const isEveryLineDrawn = Math.min(cellPx, cellHeightPx) >= 5;
		for (let col = Math.ceil(range.colStart); col <= Math.floor(range.colEnd); col += 1) {
			const isStrong = col % strong === 0;
			if (isEveryLineDrawn || isStrong) lineAdd(isStrong, `M${round(xGet(col))} ${frame}V${round(frame + partHeight)}`);
		}
		for (let row = Math.ceil(range.rowStart); row <= Math.floor(range.rowEnd); row += 1) {
			const isStrong = row % strong === 0;
			if (isEveryLineDrawn || isStrong) lineAdd(isStrong, `M${frame} ${round(yGet(row))}H${round(frame + partWidth)}`);
		}
		// the numbers of the cells, at the middle of each numbered column and row
		const numberList = [];
		const numberAttribute = `font-size="${FRAME_FONT}" fill="#364152" font-family="system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif"`;
		const isNumbered = (index, first) => step === 1 || index % step === 0 || index === first;
		const colFirst = Math.floor(range.colStart);
		for (let col = colFirst; col < range.colEnd; col += 1) {
			const middle = xGet(col + 0.5);
			if (middle < frame + 4 || middle > frame + partWidth - 2 || !isNumbered(col, colFirst)) continue;
			// the first is dropped where it would touch the next numbered one
			if (col === colFirst && step > 1 && col % step !== 0 && (step - (((col % step) + step) % step)) * cellPx < NUMBER_GAP_PX * 0.8) continue;
			numberList.push(`<text x="${round(middle)}" y="${round(frame - 8)}" text-anchor="middle" ${numberAttribute}>${col}</text>`);
		}
		const rowFirst = Math.floor(range.rowStart);
		for (let row = rowFirst; row < range.rowEnd; row += 1) {
			const middle = yGet(row + 0.5);
			if (middle < frame + 4 || middle > frame + partHeight - 2 || !isNumbered(row, rowFirst)) continue;
			if (row === rowFirst && step > 1 && row % step !== 0 && (step - (((row % step) + step) % step)) * cellHeightPx < FRAME_FONT * 1.4) continue;
			numberList.push(`<text x="${round(frame - 5)}" y="${round(middle + FRAME_FONT * 0.36)}" text-anchor="end" ${numberAttribute}>${row}</text>`);
		}
		partList.push(lineList.join(''), numberList.join(''));
		partList.push(`<text x="3" y="${FRAME_FONT + 1}" font-size="9" fill="#8a94a6" font-family="system-ui,sans-serif">r\\c</text>`);
		partList.push(`<rect x="${frame}" y="${frame}" width="${round(partWidth)}" height="${round(partHeight)}" fill="none" stroke="#1c2430" stroke-opacity="0.5" stroke-width="1"/>`);
	}
	const width = round(frame + partWidth);
	const height = round(frame + partHeight);
	const text = [
		'<?xml version="1.0" encoding="UTF-8"?>\n',
		`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
		`<title>${xmlEscape(data.label)}</title>`,
		`<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>`,
		// the part of the map: the map drawn whole, seen through a view box of the part
		`<svg x="${frame}" y="${frame}" width="${round(partWidth)}" height="${round(partHeight)}" viewBox="${round(cutLeft)} ${round(cutTop)} ${round(partWidth)} ${round(partHeight)}" overflow="hidden">${mapText}</svg>`,
		...partList,
		'</svg>\n',
	].join('');
	return { text, width, height, range, cellPx: round(cellPx) };
}
