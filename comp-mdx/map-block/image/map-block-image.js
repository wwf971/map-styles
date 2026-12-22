import { MAP_BLOCK_NOTE_SIZE_DEFAULT, MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT, mapBlockDataNormalize, shapeCellRectGet, shapeIsPolygon } from '../MapBlockData';
import { polygonLabelPointGet, polygonRoundedPointListGet } from '../MapBlockGeom';
import { mapBlockDataDrawnGet } from '../MapBlockResolve';
import { drawingBlockStyleGet, mapBlockDrawingNormalize, mapBlockLineDrawBuild } from '../MapBlockDrawing';

// A block map as an image (doc/map-block-image.md): a standalone SVG document built from the data
// of the map, every block a rect or a path, every label a text, every pattern an SVG pattern, so
// that it stays a vector image in any program that opens it (no foreignObject, no css). It looks
// as the map looks once taken home as one file (single/map-single-compile.js, single/map-single-css.js):
// the same fills of groups and styles, borders, corners, patterns, labels, notes and legend.
// The pixel image is this SVG drawn onto a canvas (map-block-image-browser.js).
//
//   mapBlockSvgBuild(mapData, option) -> { text, width, height, board }
//     board                  where the cells lie in the image: { left, top, cellWidth, cellHeight }
//                            (px; the top left corner of the first cell, the size of one cell):
//                            for what draws over the image or cuts a part of it (map-block-shot.js)
//     option.selectedIdList  blocks drawn selected; a group is drawn selected when all its blocks are
//     option.offIdList       blocks drawn faded; the blocks of the groups the view greys out are too
//     option.cellPx          the width of a cell in px; else option.width, the width of the board;
//                            else the width the map is drawn at (view.mapWidthMax)
//     option.isLegendShown   the legend under the board (default: the view's isLegendShown)
//     option.background      the ground of the board (default: the view's); 'transparent': none
//     option.title           the title of the document (default: the label of the map)
//
// It runs anywhere (node too): nothing is measured. The width of a text is estimated (a CJK letter
// is 1 em, a latin one about 0.6), and a label wider than its block is made smaller to fit.

// the fills of the groups in turn, where a group names none (as map-single-compile.js)
const GROUP_FILL_LIST = ['#bceee0', '#f3e889', '#f2a391', '#ee8cad', '#b994d1', '#8a91d9'];
const LABEL_SIZE_DEFAULT = 0.3;
const FILL_DEFAULT = '#dfe6ee';
const TEXT_COLOR_DEFAULT = '#172033';
const BORDER_DEFAULT = '#ffffff';
const GROUP_BORDER = '#9aa8b7';
const SELECTED_BORDER = '#475569';
const BOARD_BORDER = '#d5dde6';
const NOTE_COLOR_DEFAULT = '#d92d20';
const PATTERN_COLOR_DEFAULT = '#64748b';
const LEGEND_TEXT_COLOR = '#364152';
// the font of the page first (system-ui: what the component is drawn in), then fonts named for a
// program that knows no system-ui (ProN before Sans: its bold is the W6 the page shows, not W7)
const FONT_FAMILY = `system-ui,-apple-system,"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,sans-serif`;
// where the baseline of a line of text is from its middle, in em (a CJK font: ascent .88, descent .12)
const BASELINE_FROM_MIDDLE_EM = 0.36;
const DOWN_LETTER_BY_LETTER = { 'ー': '｜', '〈': '︿', '〉': '﹀', '（': '︵', '）': '︶', '・': '・' };
const LABEL_LINE_HEIGHT = 1.15;
const NOTE_LINE_HEIGHT = 1.2;
const VERTICAL_ADVANCE_EM = 1.04;
const MAP_WIDTH_FALLBACK = 620;

const round = (value) => Math.round(value * 100) / 100;

// text fit for XML: the five characters escaped, characters XML does not allow left out
export function xmlEscape(value) {
	return String(value ?? '')
		.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

// the width of a line of text, in em, estimated: a CJK letter (or a full-width one) is 1 em
export function textWidthEm(text) {
	let width = 0;
	for (const letter of String(text ?? '')) {
		if (/[ᄀ-ᇿ⺀-鿿가-힯豈-﫿︰-﹏＀-｠￠-￦]/.test(letter)) width += 1;
		else if (letter === ' ') width += 0.3;
		else if (/[il.,'|!:;()[\]]/.test(letter)) width += 0.32;
		else if (/[A-Z0-9mw]/.test(letter)) width += 0.68;
		else width += 0.58;
	}
	return width;
}

// a file name made of a key or a label: letters and digits kept, the rest a "-"
export function mapBlockImageFileName(mapKeyOrLabel, ext = 'svg') {
	const base = String(mapKeyOrLabel ?? '')
		.normalize('NFKC')
		.replace(/[^\p{L}\p{N}._-]+/gu, '-')
		.replace(/-{2,}/g, '-')
		.replace(/^[-.]+|[-.]+$/g, '')
		.slice(0, 80);
	return `${base || 'map'}.${String(ext).replace(/^\./, '')}`;
}

// an svg element written out: attributes whose value is undefined, null or '' are left out
function el(name, attributeMap, content) {
	const attributeText = Object.entries(attributeMap ?? {})
		.filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== false)
		.map(([key, value]) => ` ${key}="${xmlEscape(typeof value === 'number' ? round(value) : value)}"`)
		.join('');
	return content === undefined ? `<${name}${attributeText}/>` : `<${name}${attributeText}>${content}</${name}>`;
}

// the dashes of a css border (a block's, a swatch's), as a browser draws them: dashes and gaps three
// widths long, dots round and a width apart
function borderDashGet(line, strokeWidth) {
	if (line === 'dashed') return { 'stroke-dasharray': `${round(Math.max(3, strokeWidth * 3))} ${round(Math.max(3, strokeWidth * 3))}` };
	if (line === 'dotted') return { 'stroke-dasharray': `0 ${round(strokeWidth * 2)}`, 'stroke-linecap': 'round' };
	return {};
}

// the dashes of the border of a polygon (map-single-compile.js: the ring's strokeDasharray)
function ringDashGet(line) {
	if (line === 'dashed') return '8 6';
	if (line === 'dotted') return '2 5';
	return undefined;
}

// the patterns of the map: one per style that has one, sized by the cell (or by a swatch of the legend)
function patternDefGet(id, style, unitPx) {
	const color = style.patternColor ?? PATTERN_COLOR_DEFAULT;
	if (style.pattern === 'dots') {
		const size = unitPx * 0.25;
		return el('pattern', { id, patternUnits: 'userSpaceOnUse', width: size, height: size },
			el('circle', { cx: size / 2, cy: size / 2, r: unitPx * 0.055, fill: color }));
	}
	const pitch = unitPx * 0.2;
	const line = unitPx * 0.045;
	// lines along the pattern's y (and x for cross), turned by 45 degrees: "/" (and "\")
	const lineList = [el('rect', { x: 0, y: 0, width: line, height: pitch, fill: color })];
	if (style.pattern === 'cross') lineList.push(el('rect', { x: 0, y: 0, width: pitch, height: line, fill: color }));
	return el('pattern', { id, patternUnits: 'userSpaceOnUse', width: pitch, height: pitch, patternTransform: 'rotate(45)' }, lineList.join(''));
}

// the label of a shape: one text, or a letter a line written downward; made smaller to fit `fitPx`
// (the width of its block, or the height of it when written downward), when one is given
function labelDraw({ text, x, y, sizePx, weight, color, isVertical, fitPx }) {
	if (!text) return '';
	let size = sizePx;
	const letterList = Array.from(text);
	if (isVertical) {
		const lengthPx = letterList.length * VERTICAL_ADVANCE_EM * size;
		if (fitPx && lengthPx > fitPx) size *= fitPx / lengthPx;
		const advance = VERTICAL_ADVANCE_EM * size;
		const top = y - (letterList.length * advance) / 2;
		const spanList = letterList.map((letter, index) => el('tspan', { x, y: top + advance * (index + 0.5) + BASELINE_FROM_MIDDLE_EM * size }, xmlEscape(letter)));
		return el('text', { 'font-size': size, 'font-weight': weight, fill: color, 'text-anchor': 'middle' }, spanList.join(''));
	}
	const lineList = String(text).split('\n');
	const widthPx = Math.max(...lineList.map(textWidthEm)) * size;
	if (fitPx && widthPx > fitPx) size *= fitPx / widthPx;
	const lineHeight = LABEL_LINE_HEIGHT * size;
	const top = y - (lineList.length * lineHeight) / 2;
	const spanList = lineList.map((line, index) => el('tspan', { x, y: top + lineHeight * (index + 0.5) + BASELINE_FROM_MIDDLE_EM * size }, xmlEscape(line)));
	return el('text', { 'font-size': size, 'font-weight': weight, fill: color, 'text-anchor': 'middle' }, spanList.join(''));
}

// a mark of a note, in a box of 24 units scaled to `sizePx`, centered on the point
function markDraw(symbol, x, y, sizePx, color) {
	const scale = sizePx / 24;
	const transform = `translate(${round(x - sizePx / 2)} ${round(y - sizePx / 2)}) scale(${round(scale * 1000) / 1000})`;
	const stroke = { fill: 'none', stroke: color, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
	let content = '';
	if (symbol === 'cross') content = el('path', { d: 'M4 4 20 20M20 4 4 20', ...stroke });
	if (symbol === 'circle') content = el('circle', { cx: 12, cy: 12, r: 8.5, ...stroke });
	if (symbol === 'dot') content = el('circle', { cx: 12, cy: 12, r: 6, fill: color });
	if (symbol === 'check') content = el('path', { d: 'M4 13 10 19 20 5', ...stroke });
	return content ? el('g', { transform }, content) : '';
}

// the words of a note, placed from its point as the component places them (TILE_MAP_CSS: .tile-map-note.is-…)
function noteWordsDraw(note, x, y, cellPx, color, attributeMore = {}) {
	const size = (note.size ?? MAP_BLOCK_NOTE_SIZE_DEFAULT) * cellPx;
	const markPx = note.symbol ? (note.symbolSize ?? MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT) * cellPx : 0;
	const gap = note.symbol ? markPx * 0.5 + cellPx * 0.08 : 0;
	const lineList = String(note.text).split('\n');
	const lineHeight = NOTE_LINE_HEIGHT * size;
	const height = lineList.length * lineHeight;
	const place = note.place ?? 'right';
	const nudge = cellPx * 0.06;
	let anchor = 'start';
	let left = x;
	let top = y - height / 2;
	if (place === 'right') left = x + gap;
	if (place === 'left') { anchor = 'end'; left = x - gap; }
	if (place === 'above') { anchor = 'middle'; top = y - gap - height; }
	if (place === 'below') { anchor = 'middle'; top = y + gap; }
	if (place === 'center') anchor = 'middle';
	if (place === 'lower-right') { left = x + gap; top = y + nudge; }
	if (place === 'upper-right') { left = x + gap; top = y - nudge - height; }
	if (place === 'lower-left') { anchor = 'end'; left = x - gap; top = y + nudge; }
	if (place === 'upper-left') { anchor = 'end'; left = x - gap; top = y - nudge - height; }
	const spanList = lineList.map((line, index) => el('tspan', { x: left, y: top + lineHeight * (index + 0.5) + BASELINE_FROM_MIDDLE_EM * size }, xmlEscape(line)));
	return el('text', { 'font-size': size, 'font-weight': note.isBold ? 800 : 500, fill: color, 'text-anchor': anchor, 'xml:space': 'preserve', ...attributeMore }, spanList.join(''));
}

export function mapBlockSvgBuild(mapDataRaw, option = {}) {
	// the map as drawn (MapBlockResolve.ts): hidden things left out, transforms drawn out
	const data = mapBlockDataDrawnGet(mapBlockDataNormalize(mapDataRaw));
	const grid = data.grid;
	const view = data.view;
	const rowCount = grid.rowEnd - grid.rowStart + 1;
	const colCount = grid.colEnd - grid.colStart + 1;
	const aspectWidth = grid.cellAspectRatio?.width || 1;
	const aspectHeight = grid.cellAspectRatio?.height || 1;
	const widthMax = view.mapWidthMax || MAP_WIDTH_FALLBACK;
	const cellPx = option.cellPx > 0 ? option.cellPx : option.width > 0 ? option.width / colCount : widthMax / colCount;
	const cellHeightPx = (cellPx * aspectHeight) / aspectWidth;
	const boardWidth = colCount * cellPx;
	const boardHeight = rowCount * cellHeightPx;
	const background = option.background ?? view.backgroundColor;
	const isGround = background && background !== 'transparent' && background !== 'none';
	// the board's border is outside its inside (as a css border): the shapes start 1px in
	const inset = isGround ? 1 : 0;
	// the lengths of the legend are px of the component at the width the map is drawn at
	const legendScale = Math.min(4, Math.max(0.6, boardWidth / widthMax));
	const isLegendShown = option.isLegendShown ?? view.isLegendShown === true;
	const labelSize = view.labelSize ?? LABEL_SIZE_DEFAULT;
	const idPrefix = option.idPrefix || 'mb';
	// how the objects of the map are drawn, given by whoever asks for the image (MapBlockDrawing.ts)
	const drawing = option.drawing ? mapBlockDrawingNormalize(option.drawing) : null;

	const xGet = (col) => inset + (col - grid.colStart) * cellPx;
	const yGet = (row) => inset + (row - grid.rowStart) * cellHeightPx;

	const styleById = new Map((data.styleList ?? []).map((style) => [style.id, style]));
	const styleIndexById = new Map((data.styleList ?? []).map((style, index) => [style.id, index]));
	const groupList = data.compList.filter((component) => component.kind === 'group');
	const groupByBlockId = new Map(groupList.flatMap((group) => group.childIdList.map((blockId) => [blockId, group])));
	const groupFillGet = (group) => group.color || GROUP_FILL_LIST[groupList.indexOf(group) % GROUP_FILL_LIST.length];
	const blockIdSet = new Set(data.compList.filter((component) => component.kind === 'block').map((component) => component.id));

	const selectedIdSet = new Set(option.selectedIdList ?? []);
	const offIdSet = new Set(option.offIdList ?? []);
	for (const groupId of view.groupGreyedIdList ?? []) {
		const group = groupList.find((one) => one.id === groupId);
		if (!group) continue;
		offIdSet.add(group.id);
		for (const blockId of group.childIdList) offIdSet.add(blockId);
	}
	const isSelected = (component) => {
		if (component.kind === 'block') return selectedIdSet.has(component.id);
		const childList = component.childIdList.filter((blockId) => blockIdSet.has(blockId));
		return childList.length > 0 && childList.every((blockId) => selectedIdSet.has(blockId));
	};

	const defList = [];
	const patternIdByStyleId = new Map();
	const patternIdGet = (style) => {
		if (!style?.pattern) return '';
		if (!patternIdByStyleId.has(style.id)) {
			const id = `${idPrefix}-pattern-${styleIndexById.get(style.id)}`;
			patternIdByStyleId.set(style.id, id);
			defList.push(patternDefGet(id, style, cellPx));
		}
		return patternIdByStyleId.get(style.id);
	};
	let isOffUsed = false;

	// a shape: its fill, its pattern, its border, and when selected the mark of it
	const shapeDraw = (component, index) => {
		const range = shapeCellRectGet(component.shape);
		if (!range) return { shape: '', label: '' };
		const isGroup = component.kind === 'group';
		const isPolygon = shapeIsPolygon(component.shape);
		// the style it names in the map, and over it what the drawing says of it
		const style = isGroup ? null : drawingBlockStyleGet(drawing, component, component.styleId ? styleById.get(component.styleId) ?? null : null);
		const group = isGroup ? null : groupByBlockId.get(component.id) ?? null;
		const fill = isGroup ? groupFillGet(component) : style?.fill ?? (group ? groupFillGet(group) : FILL_DEFAULT);
		const patternId = patternIdGet(style);
		const selected = isSelected(component);
		const left = xGet(range.colStart);
		const top = yGet(range.rowStart);
		const width = (range.colEnd - range.colStart + 1) * cellPx;
		const height = (range.rowEnd - range.rowStart + 1) * cellHeightPx;
		const partList = [];

		if (isPolygon) {
			// its outline: its corners rounded by the radius of its style (MapBlockGeom.ts)
			const outline = polygonRoundedPointListGet(component.shape.pointList, style?.radius, cellHeightPx / cellPx);
			const d = `M${outline.map(([row, col]) => `${round(xGet(col))} ${round(yGet(row))}`).join(' L')} Z`;
			// its border is a line twice as wide, cut by the polygon: only the half inside is seen
			const clipId = `${idPrefix}-clip-${index}`;
			defList.push(el('clipPath', { id: clipId }, el('path', { d })));
			partList.push(el('path', { d, fill }));
			if (patternId) partList.push(el('path', { d, fill: `url(#${patternId})` }));
			let stroke = isGroup ? GROUP_BORDER : style?.border ?? BORDER_DEFAULT;
			let strokeWidth = style?.borderWidth ? style.borderWidth * cellPx * 2 : 2;
			let dash = isGroup ? '4 3' : ringDashGet(style?.borderLine);
			if (selected) {
				stroke = SELECTED_BORDER;
				strokeWidth = 7;
				dash = undefined;
			}
			partList.push(el('path', { d, fill: 'none', stroke, 'stroke-width': strokeWidth, 'stroke-dasharray': dash, 'clip-path': `url(#${clipId})`, 'stroke-linejoin': 'round' }));
		} else {
			const borderWidth = isGroup ? 1 : Math.max(1, (style?.borderWidth ?? 0) * cellPx);
			const radius = isGroup ? 3 : style?.radius ? style.radius * cellPx : 3;
			const radiusUsed = Math.min(radius, width / 2, height / 2);
			const stroke = isGroup ? GROUP_BORDER : style?.border ?? BORDER_DEFAULT;
			const line = isGroup ? 'dashed' : style?.borderLine;
			partList.push(el('rect', { x: left, y: top, width, height, rx: radiusUsed, fill }));
			if (patternId) partList.push(el('rect', { x: left, y: top, width, height, rx: radiusUsed, fill: `url(#${patternId})` }));
			// a css border lies inside the box: the line is drawn half its width in
			partList.push(el('rect', {
				x: left + borderWidth / 2,
				y: top + borderWidth / 2,
				width: Math.max(0, width - borderWidth),
				height: Math.max(0, height - borderWidth),
				rx: Math.max(0, radiusUsed - borderWidth / 2),
				fill: 'none',
				stroke,
				'stroke-width': borderWidth,
				...borderDashGet(line, borderWidth),
			}));
			if (selected) {
				// the mark of the selected (TILE_MAP_CSS: .tile-map-shape.is-selected::before): a dark
				// line 2px wide 1px in, and a white one inside it
				partList.push(el('rect', { x: left + 2, y: top + 2, width: Math.max(0, width - 4), height: Math.max(0, height - 4), rx: 2, fill: 'none', stroke: SELECTED_BORDER, 'stroke-width': 2 }));
				partList.push(el('rect', { x: left + 4.5, y: top + 4.5, width: Math.max(0, width - 9), height: Math.max(0, height - 9), rx: 1, fill: 'none', stroke: 'rgba(255,255,255,0.94)', 'stroke-width': 1 }));
			}
		}

		const isOff = offIdSet.has(component.id);
		if (isOff) isOffUsed = true;
		const offAttribute = isOff ? { opacity: 0.42, filter: `url(#${idPrefix}-off)` } : {};
		const shape = el('g', { 'data-id': component.id, 'data-kind': component.kind, ...offAttribute }, partList.join(''));

		// the label: on its point (labelAt, the inside point of a polygon), else in the middle
		const labelPoint = !isGroup && component.labelAt ? component.labelAt : isPolygon ? polygonLabelPointGet(component.shape.pointList) : null;
		const isVertical = !isGroup && component.labelDirection === 'vertical';
		const sizePx = (style?.textSize ? style.textSize : labelSize * (isGroup ? 0.88 : 1)) * cellPx;
		const labelX = labelPoint ? xGet(labelPoint[1]) : left + width / 2;
		const labelY = labelPoint ? yGet(labelPoint[0]) : top + height / 2;
		// a label on a point of its own may stand out of its box (as the component's); one in the middle fits its block
		const fitPx = labelPoint ? 0 : isVertical ? height - 4 : width - Math.max(2, cellPx * 0.08);
		const label = labelDraw({ text: component.label, x: labelX, y: labelY, sizePx, weight: isGroup ? 800 : 700, color: style?.textColor ?? TEXT_COLOR_DEFAULT, isVertical, fitPx });
		return { shape, label: label ? (isOff ? el('g', offAttribute, label) : label) : '', selected };
	};

	const drawnList = data.compList.map(shapeDraw);

	// the lines (MapBlockDrawing.ts): strokes one over the other, a mark on every named point, its
	// name beside it, as the drawing given says; over the blocks, under the notes
	const lineDraw = mapBlockLineDrawBuild(data, drawing);
	const haloGet = (text) => (text.halo ? { stroke: text.halo, 'stroke-width': text.size * cellPx * 0.24, 'stroke-linejoin': 'round', 'paint-order': 'stroke fill' } : {});
	const lineNameDraw = (text) => {
		const x = xGet(text.at[1]);
		const y = yGet(text.at[0]);
		if (!text.isDown) return noteWordsDraw({ text: text.text, size: text.size, symbol: 'dot', symbolSize: text.gap * 2, place: text.place, isBold: text.isBold }, x, y, cellPx, text.color, haloGet(text));
		// written downward, a letter under a letter, above or below its point
		const size = text.size * cellPx;
		// the letters that turn when written downward, as a browser turns them: a long vowel, brackets
		const letterList = Array.from(text.text).map((letter) => DOWN_LETTER_BY_LETTER[letter] ?? letter);
		const gap = text.gap * cellPx + cellPx * 0.08;
		const top = text.place === 'above' ? y - gap - letterList.length * size : y + gap;
		const spanList = letterList.map((letter, index) => el('tspan', { x, y: top + size * (index + 0.5) + BASELINE_FROM_MIDDLE_EM * size }, xmlEscape(letter)));
		return el('text', { 'font-size': size, 'font-weight': text.isBold ? 800 : 500, fill: text.color, 'text-anchor': 'middle', ...haloGet(text) }, spanList.join(''));
	};
	const lineText = [
		...lineDraw.strokeList.map((stroke) => el('path', {
			'data-line-id': stroke.lineId,
			d: `M${stroke.pointList.map(([row, col]) => `${round(xGet(col))} ${round(yGet(row))}`).join('L')}${stroke.isClosed ? 'Z' : ''}`,
			fill: 'none',
			stroke: stroke.color,
			'stroke-width': Math.max(1, stroke.width * cellPx),
			'stroke-linecap': stroke.cap,
			'stroke-linejoin': 'round',
			'stroke-dasharray': stroke.dash ? stroke.dash.map((one) => round(one * cellPx)).join(' ') : undefined,
		})),
		...lineDraw.markList.map((mark) => {
			const size = mark.size * cellPx;
			const strokeWidth = Math.max(1, mark.strokeWidth * cellPx);
			const x = xGet(mark.at[1]);
			const y = yGet(mark.at[0]);
			return mark.shape === 'square'
				? el('rect', { x: x - size / 2 + strokeWidth / 2, y: y - size / 2 + strokeWidth / 2, width: size - strokeWidth, height: size - strokeWidth, fill: mark.fill, stroke: mark.stroke, 'stroke-width': strokeWidth })
				: el('circle', { cx: x, cy: y, r: Math.max(0.5, (size - strokeWidth) / 2), fill: mark.fill, stroke: mark.stroke, 'stroke-width': strokeWidth });
		}),
		...lineDraw.textList.map(lineNameDraw),
	].join('');
	// the selected above the others, the labels above every shape, the notes above all (as the component's z-index)
	const shapeText = [...drawnList.filter((one) => !one.selected), ...drawnList.filter((one) => one.selected)].map((one) => one.shape).join('');
	const labelText = drawnList.map((one) => one.label).join('');

	const noteText = (data.noteList ?? []).map((note) => {
		const x = xGet(note.at[1]);
		const y = yGet(note.at[0]);
		const color = note.color ?? NOTE_COLOR_DEFAULT;
		const markPx = (note.symbolSize ?? MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT) * cellPx;
		const mark = note.symbol ? markDraw(note.symbol, x, y, markPx, color) : '';
		const words = note.text ? noteWordsDraw(note, x, y, cellPx, color) : '';
		return el('g', { 'data-note-id': note.id }, mark + words);
	}).join('');

	// the legend: the styles that say what they mean, a swatch and the words, in rows as wide as the board
	const legendEntryList = isLegendShown ? (data.styleList ?? []).filter((style) => style.label) : [];
	let legendText = '';
	let legendHeight = 0;
	const boardOuterWidth = boardWidth + inset * 2;
	if (legendEntryList.length) {
		const fontPx = 12.5 * legendScale;
		const swatchWidth = 18 * legendScale;
		const swatchHeight = 14 * legendScale;
		const gapSwatch = 6 * legendScale;
		const gapColumn = 16 * legendScale;
		const gapRow = 6 * legendScale;
		const rowHeight = Math.max(swatchHeight, fontPx * 1.3);
		const top = boardHeight + inset * 2 + 10 * legendScale;
		let x = 0;
		let row = 0;
		const entryList = [];
		for (const style of legendEntryList) {
			const width = swatchWidth + gapSwatch + textWidthEm(style.label) * fontPx;
			if (x > 0 && x + width > boardOuterWidth) {
				x = 0;
				row += 1;
			}
			entryList.push({ style, x, row });
			x += width + gapColumn;
		}
		legendHeight = 10 * legendScale + (row + 1) * rowHeight + row * gapRow + 2;
		legendText = entryList.map(({ style, x: left, row: rowIndex }) => {
			const middle = top + rowIndex * (rowHeight + gapRow) + rowHeight / 2;
			const swatchTop = middle - swatchHeight / 2;
			const borderWidth = 1.5 * legendScale;
			const radius = style.radius ? 5 * legendScale : 2 * legendScale;
			let patternFill = '';
			if (style.pattern) {
				const id = `${idPrefix}-swatch-${styleIndexById.get(style.id)}`;
				defList.push(patternDefGet(id, style, 18 * legendScale));
				patternFill = el('rect', { x: left, y: swatchTop, width: swatchWidth, height: swatchHeight, rx: radius, fill: `url(#${id})` });
			}
			return el('g', { 'data-legend-id': style.id }, [
				el('rect', { x: left, y: swatchTop, width: swatchWidth, height: swatchHeight, rx: radius, fill: style.fill ?? FILL_DEFAULT }),
				patternFill,
				el('rect', { x: left + borderWidth / 2, y: swatchTop + borderWidth / 2, width: swatchWidth - borderWidth, height: swatchHeight - borderWidth, rx: Math.max(0, radius - borderWidth / 2), fill: 'none', stroke: style.border ?? GROUP_BORDER, 'stroke-width': borderWidth, ...borderDashGet(style.borderLine, borderWidth) }),
				el('text', { x: left + swatchWidth + gapSwatch, y: middle + BASELINE_FROM_MIDDLE_EM * fontPx, 'font-size': fontPx, 'font-weight': 400, fill: LEGEND_TEXT_COLOR }, xmlEscape(style.label)),
			].join(''));
		}).join('');
	}

	if (isOffUsed) defList.push(el('filter', { id: `${idPrefix}-off` }, el('feColorMatrix', { type: 'saturate', values: 0.25 })));
	const boardClipId = `${idPrefix}-board`;
	defList.push(el('clipPath', { id: boardClipId }, el('rect', { x: inset, y: inset, width: boardWidth, height: boardHeight, rx: Math.max(0, 6 - inset) })));

	const width = round(boardOuterWidth);
	const height = round(boardHeight + inset * 2 + legendHeight);
	const title = option.title ?? data.label;
	const text = [
		'<?xml version="1.0" encoding="UTF-8"?>\n',
		`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${xmlEscape(FONT_FAMILY)}">`,
		title ? el('title', {}, xmlEscape(title)) : '',
		el('defs', {}, defList.join('')),
		isGround ? el('rect', { x: 0.5, y: 0.5, width: boardOuterWidth - 1, height: boardHeight + inset * 2 - 1, rx: 6, fill: background, stroke: BOARD_BORDER, 'stroke-width': 1 }) : '',
		el('g', { 'clip-path': `url(#${boardClipId})` }, shapeText + labelText + lineText + noteText),
		legendText,
		'</svg>\n',
	].join('');
	return { text, width, height, board: { left: inset, top: inset, cellWidth: cellPx, cellHeight: cellHeightPx } };
}
