import { MAP_BLOCK_NOTE_SIZE_DEFAULT, MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT, mapBlockDataNormalize, shapeCellRectGet, shapeIsPolygon } from '../MapBlockData';
import { polygonLabelPointGet, polygonRoundedPointListGet } from '../MapBlockGeom';
import { mapBlockDataDrawnGet } from '../MapBlockResolve';
import { drawingBlockStyleGet, mapBlockDrawingNormalize, mapBlockLineDrawBuild } from '../MapBlockDrawing';

// A block map made ready to draw (doc/map-block-single.md#the-compiled-map): what the component of
// a single file draws from. Everything a drawing needs is worked out here, once, so that the file
// carries no geometry and no rules of the format: every shape has its box in percent of the map,
// a polygon its outline as a clip path and as the points of its border, a label its point, a
// block the fill and the border of its style or of its group. The component only places them.
//
//   mapSingleCompile(mapData) -> {
//     label, cols, aspect, widthMax, background, labelSize,
//     shapeList [{ id, kind, label, at [left, top, width, height], blockIdList? (a group),
//                  groupId? (a block), clip?, ring?, labelAt?, isVertical?, style?, ringStyle? }],
//     noteList  [{ id, text, at [left, top], place, symbol?, style }],
//     legendList [{ id, label, style }],
//     offIdList? [id]   the blocks of the groups the map greys out: faded, never selected
//     lineList? [{ d, color, width, cap, dash? }]   the strokes of the lines, paths in percent of the board
//     markList? [{ at, shape, size, fill, stroke, strokeWidth }], nameList? [{ text, at, place, isDown?, style }]
//                       the marks and the names of the named points of the lines
//   }
//
// Lengths of styles and notes stay in cells: the component turns them into the width of a cell
// of the map as drawn (--tile-map-cell), as the page's own render does.

// the fills of the groups in turn, where a group names none (MapBlock.css: .map-block-color-…)
const GROUP_FILL_LIST = ['#bceee0', '#f3e889', '#f2a391', '#ee8cad', '#b994d1', '#8a91d9'];
// the size of the labels of a map that names none, in cells: three letters fit a cell
const LABEL_SIZE_DEFAULT = 0.3;

const percent = (value) => Math.round(value * 10000) / 10000;
const cellLength = (cells) => `calc(var(--tile-map-cell) * ${cells})`;

// option.drawing: how the objects of the map are drawn (MapBlockDrawing.ts), given by whoever
// asks for the file. It is compiled into the map: the file carries the look as plain values
export function mapSingleCompile(mapDataRaw, option = {}) {
	const drawing = option.drawing ? mapBlockDrawingNormalize(option.drawing) : null;
	// the map as drawn (MapBlockResolve.ts): hidden things left out, transforms drawn out
	const data = mapBlockDataDrawnGet(mapBlockDataNormalize(mapDataRaw));
	const grid = data.grid;
	const rowCount = grid.rowEnd - grid.rowStart + 1;
	const colCount = grid.colEnd - grid.colStart + 1;
	const styleById = new Map((data.styleList ?? []).map((style) => [style.id, style]));
	const groupList = data.compList.filter((component) => component.kind === 'group');
	const groupByBlockId = new Map(groupList.flatMap((group) => group.childIdList.map((blockId) => [blockId, group])));
	const groupFillGet = (group) => group.color || GROUP_FILL_LIST[groupList.indexOf(group) % GROUP_FILL_LIST.length];
	const rowScale = (grid.cellAspectRatio?.height || 1) / (grid.cellAspectRatio?.width || 1);
	const xGet = (col) => percent(((col - grid.colStart) / colCount) * 100);
	const yGet = (row) => percent(((row - grid.rowStart) / rowCount) * 100);

	const shapeList = data.compList.map((component) => {
		const range = shapeCellRectGet(component.shape);
		if (!range) return null;
		const width = range.colEnd - range.colStart + 1;
		const height = range.rowEnd - range.rowStart + 1;
		// a point of the map as a point of the box of this shape, in percent of the box
		const inBox = ([row, col]) => [percent(((col - range.colStart) / width) * 100), percent(((row - range.rowStart) / height) * 100)];
		const shape = {
			id: component.id,
			kind: component.kind,
			label: component.label,
			at: [xGet(range.colStart), yGet(range.rowStart), percent((width / colCount) * 100), percent((height / rowCount) * 100)],
		};
		const isPolygon = shapeIsPolygon(component.shape);
		// the style of a block: the one it names in the map, and over it what the drawing says of it
		const style = component.kind === 'group' ? null : drawingBlockStyleGet(drawing, component, component.styleId ? styleById.get(component.styleId) ?? null : null);
		if (isPolygon) {
			// its outline: its corners rounded by the radius of its style (MapBlockGeom.ts)
			const pointList = polygonRoundedPointListGet(component.shape.pointList, style?.radius, rowScale).map(inBox);
			shape.clip = `polygon(${pointList.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
			shape.ring = pointList.map(([x, y]) => `${x},${y}`).join(' ');
		}
		if (component.kind === 'group') {
			shape.blockIdList = component.childIdList.filter((blockId) => data.compList.some((one) => one.id === blockId && one.kind === 'block'));
			shape.style = { backgroundColor: groupFillGet(component) };
			return shape;
		}
		const group = groupByBlockId.get(component.id);
		if (group) shape.groupId = group.id;
		const labelPoint = component.labelAt ?? (isPolygon ? polygonLabelPointGet(component.shape.pointList) : null);
		if (labelPoint) shape.labelAt = inBox(labelPoint);
		if (component.labelDirection === 'vertical') shape.isVertical = true;
		const look = styleCompile(style, isPolygon);
		if (!style?.fill && group) look.style.backgroundColor = groupFillGet(group);
		if (Object.keys(look.style).length > 0) shape.style = look.style;
		if (Object.keys(look.ringStyle).length > 0) shape.ringStyle = look.ringStyle;
		return shape;
	}).filter(Boolean);

	const noteList = (data.noteList ?? []).map((note) => ({
		id: note.id,
		text: note.text,
		at: [xGet(note.at[1]), yGet(note.at[0])],
		place: note.place ?? 'right',
		...(note.symbol ? { symbol: note.symbol } : {}),
		style: {
			...(note.color ? { color: note.color } : {}),
			...(note.isBold ? { fontWeight: 800 } : {}),
			'--tile-map-note': note.size ?? MAP_BLOCK_NOTE_SIZE_DEFAULT,
			'--tile-map-mark': note.symbol ? note.symbolSize ?? MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT : 0,
		},
	}));

	// the lines: strokes as paths in percent of the board, a mark on every named point, its name
	const lineDraw = mapBlockLineDrawBuild(data, drawing);
	const lineList = lineDraw.strokeList.map((stroke) => ({
		d: `M${stroke.pointList.map(([row, col]) => `${xGet(col)} ${yGet(row)}`).join('L')}${stroke.isClosed ? 'Z' : ''}`,
		color: stroke.color,
		width: stroke.width,
		cap: stroke.cap,
		...(stroke.dash ? { dash: stroke.dash } : {}),
	}));
	const markList = lineDraw.markList.map((mark) => ({ at: [xGet(mark.at[1]), yGet(mark.at[0])], shape: mark.shape, size: mark.size, fill: mark.fill, stroke: mark.stroke, strokeWidth: mark.strokeWidth }));
	const nameList = lineDraw.textList.map((text) => ({
		text: text.text,
		at: [xGet(text.at[1]), yGet(text.at[0])],
		place: text.place,
		...(text.isDown ? { isDown: true } : {}),
		style: { color: text.color, ...(text.isBold ? { fontWeight: 800 } : {}), '--tile-map-note': text.size, '--tile-map-mark': text.gap * 2, ...(text.halo ? { '--tile-map-halo': text.halo } : {}) },
	}));

	// the blocks of the groups the map greys out: drawn faded, never selected
	const groupGreyedIdSet = new Set(data.view.groupGreyedIdList ?? []);
	const offIdList = [...new Set(groupList.filter((group) => groupGreyedIdSet.has(group.id)).flatMap((group) => group.childIdList))];

	const legendList = data.view.isLegendShown === true
		? (data.styleList ?? []).filter((style) => style.label).map((style) => ({ id: style.id, label: style.label, style: swatchStyleGet(style) }))
		: [];

	return {
		label: data.label,
		cols: colCount,
		aspect: `${percent(colCount * grid.cellAspectRatio.width)} / ${percent(rowCount * grid.cellAspectRatio.height)}`,
		widthMax: data.view.mapWidthMax,
		background: data.view.backgroundColor,
		labelSize: data.view.labelSize ?? LABEL_SIZE_DEFAULT,
		shapeList,
		noteList,
		legendList,
		...(offIdList.length > 0 ? { offIdList } : {}),
		...(lineList.length > 0 ? { lineList, markList, nameList } : {}),
	};
}

// a style as the css of a block: of the block itself, and of the ring of a polygon, whose border
// is a line drawn over it (twice as wide: the half outside the polygon is cut away)
function styleCompile(style, isPolygon) {
	const look = { style: {}, ringStyle: {} };
	if (!style) return look;
	if (style.fill) look.style.backgroundColor = style.fill;
	if (style.textColor) look.style.color = style.textColor;
	if (style.textSize) look.style.fontSize = cellLength(style.textSize);
	if (style.pattern) Object.assign(look.style, patternStyleGet(style, 'var(--tile-map-cell)'));
	if (isPolygon) {
		if (style.border) look.ringStyle.stroke = style.border;
		if (style.borderWidth) look.ringStyle.strokeWidth = cellLength(style.borderWidth * 2);
		if (style.borderLine === 'dashed') look.ringStyle.strokeDasharray = '8 6';
		if (style.borderLine === 'dotted') look.ringStyle.strokeDasharray = '2 5';
		return look;
	}
	if (style.border) look.style.borderColor = style.border;
	if (style.borderWidth) look.style.borderWidth = `max(1px, ${cellLength(style.borderWidth)})`;
	if (style.borderLine) look.style.borderStyle = style.borderLine;
	if (style.radius) look.style.borderRadius = cellLength(style.radius);
	return look;
}

function swatchStyleGet(style) {
	return {
		...(style.fill ? { backgroundColor: style.fill } : {}),
		...(style.border ? { borderColor: style.border } : {}),
		...(style.borderLine ? { borderStyle: style.borderLine } : {}),
		...(style.radius ? { borderRadius: 5 } : {}),
		...(style.pattern ? patternStyleGet(style, '18px') : {}),
	};
}

// lines or dots over the fill, their pitch a part of a cell (of `unit`)
function patternStyleGet(style, unit) {
	const color = style.patternColor ?? '#64748b';
	const line = `calc(${unit} * 0.045)`;
	const pitch = `calc(${unit} * 0.2)`;
	const stripe = (angle) => `repeating-linear-gradient(${angle}, ${color} 0 ${line}, transparent ${line} ${pitch})`;
	if (style.pattern === 'hatch') return { backgroundImage: stripe('-45deg') };
	if (style.pattern === 'cross') return { backgroundImage: `${stripe('-45deg')}, ${stripe('45deg')}` };
	return { backgroundImage: `radial-gradient(circle, ${color} calc(${unit} * 0.05), transparent calc(${unit} * 0.06))`, backgroundSize: `calc(${unit} * 0.25) calc(${unit} * 0.25)` };
}
