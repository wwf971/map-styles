import { MAP_BLOCK_TRANSFORM_TYPE_LIST, mapBlockDataNormalize, shapeCellRectGet, shapeShift } from '../map-block/MapBlockData';
import { polygonArea, polygonLineBoxGet, polygonProblemGet } from '../map-block/MapBlockGeom';

// A block map changed by a list of operations (doc/map-assistant.md#changing-a-map): what the
// assistant of the editor writes a map with. Pure: a map in (as data), a map out, and a report of
// what was done and what looks wrong; the store of the editor takes the map out as ONE change, which
// undo takes back (MapBlockStore.dataReplace).
//
//   mapAssistantChangeApply(mapData, operationList) -> { code, message, data: { data, report } }
//     code 0    every operation was applied: data is the map after them (normalized, as the store
//               keeps a map), report says what changed
//     code -1   an operation is wrong: NOTHING is applied, message names the operation (by its place
//               in the list, from 1) and what is wrong with it
//
//   report  { operationCount, idMadeList, warningList, count: { block, group, line, transform, note, style } }
//             idMadeList   the ids given to components, styles and notes that came without one
//             warningList  what is applied but looks wrong: a shape outside the grid, a child of a
//                          group that does not exist, a style named that the map has not, a small
//                          rectangle whose corners were made round by extra points
//
// THE OPERATIONS (each { op, … }). An id is any text unique in the map; a component put without one
// gets one.
//
//   mapSet            { label?, description?, grid?: { rowStart?, rowEnd?, colStart?, colEnd?, cellAspectRatio? },
//                       view?: { mapWidthMax?, backgroundColor?, labelSize?, isLegendShown?, groupGreyedIdList? } }
//                     what the map says of itself, its grid and how it is shown: only the keys given change
//   componentPut      { component, groupId?, before? }   a component added, or replaced whole when its id
//                     is there already. groupId: it is put into that group (at its end). before: the id of
//                     the component it is drawn before (under); absent: last (over the others)
//   componentPatch    { id, patch }   some keys of a component changed; a key set to null is taken away.
//                     the kind and the id never change
//   componentRemove   { id, isContentRemoved? }   a component removed; a group with isContentRemoved takes
//                     what it holds with it, else what it holds stays
//   componentShift    { idList, rowDelta, colDelta }   shapes (and the key points of lines) moved by whole
//                     cells; a group moves with what it holds
//   stylePut          { style }            a style added, or replaced whole
//   styleRemove       { id }               a style removed; blocks naming it are drawn without it
//   notePut           { note }             a note added, or replaced whole
//   noteRemove        { id }
//   mapReplace        { data }             the whole map replaced by another (the format: doc/map-block-data.md)
//
// A shape is checked before it is written: a rectangle is whole cells with its start not after its
// end; a polygon is three points at least on grid lines, its border not crossing itself
// (polygonProblemGet). The map as a whole is then normalized as every map read is; a component that
// normalizing would drop (it has no shape) is refused here, with the reason, rather than lost.

export const MAP_ASSISTANT_OPERATION_LIST = ['mapSet', 'componentPut', 'componentPatch', 'componentRemove', 'componentShift', 'stylePut', 'styleRemove', 'notePut', 'noteRemove', 'mapReplace'];
const KIND_LIST = ['block', 'group', 'line', 'transform'];
const OPERATION_COUNT_MAX = 2000;

class ChangeProblem extends Error {}

const fail = (text) => { throw new ChangeProblem(text); };
const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const clone = (value) => JSON.parse(JSON.stringify(value));

function idNew(isTaken) {
	for (;;) {
		const id = Math.random().toString(36).slice(2, 10);
		if (/^[a-z]/.test(id) && !isTaken(id)) return id;
	}
}

// what is wrong with a shape, '' when it is one
export function mapAssistantShapeProblemGet(shape) {
	if (!isObject(shape)) return 'a shape is { type: "rect", rowStart, rowEnd, colStart, colEnd } or { type: "polygon", pointList }';
	if (shape.type === 'rect') {
		for (const key of ['rowStart', 'rowEnd', 'colStart', 'colEnd']) {
			if (!Number.isInteger(shape[key])) return `${key} of a rectangle is a whole number (the index of a cell)`;
		}
		if (shape.rowStart > shape.rowEnd) return 'rowStart of a rectangle is not after its rowEnd (both are cells, both included)';
		if (shape.colStart > shape.colEnd) return 'colStart of a rectangle is not after its colEnd (both are cells, both included)';
		return '';
	}
	if (shape.type === 'polygon') {
		if (!Array.isArray(shape.pointList) || shape.pointList.some((point) => !Array.isArray(point) || point.length < 2)) return 'pointList of a polygon is a list of points [row, col] on grid lines';
		const problem = polygonProblemGet(shape.pointList.map((point) => [Number(point[0]), Number(point[1])]));
		return problem ? `the polygon is not valid: ${problem}` : '';
	}
	return `a shape is of the type rect or polygon, not ${JSON.stringify(shape.type)}`;
}

// what is wrong with a component as it is about to be written, '' when nothing is
function componentProblemGet(component) {
	if (!isObject(component)) return 'a component is an object';
	if (!KIND_LIST.includes(component.kind)) return `the kind of a component is one of ${KIND_LIST.join(', ')}`;
	if (component.kind === 'block') return component.shape === undefined ? 'a block needs a shape' : mapAssistantShapeProblemGet(component.shape);
	if (component.kind === 'group') {
		if (component.shape !== undefined && component.shape !== null) {
			const problem = mapAssistantShapeProblemGet(component.shape);
			if (problem) return problem;
		}
		if (component.childIdList !== undefined && !Array.isArray(component.childIdList)) return 'childIdList of a group is a list of ids';
		return '';
	}
	if (component.kind === 'line') {
		if (!Array.isArray(component.pointList) || component.pointList.length < 2) return 'a line needs a pointList of two key points at least, each [row, col] or [row, col, name]';
		if (component.pointList.some((point) => !Array.isArray(point) || !Number.isFinite(Number(point[0])) || !Number.isFinite(Number(point[1])))) return 'a key point of a line is [row, col] or [row, col, name], on grid lines';
		return '';
	}
	if (!MAP_BLOCK_TRANSFORM_TYPE_LIST.includes(component.type)) return `the type of a transform is one of ${MAP_BLOCK_TRANSFORM_TYPE_LIST.join(', ')}`;
	return '';
}

// the group holding a component, or null
function groupOfGet(data, componentId) {
	return data.compList.find((component) => component.kind === 'group' && Array.isArray(component.childIdList) && component.childIdList.includes(componentId)) ?? null;
}

// every component a group holds, through the groups it holds
function groupContentIdListGet(data, groupId, seenSet = new Set()) {
	const group = data.compList.find((component) => component.id === groupId);
	if (!group || group.kind !== 'group' || seenSet.has(groupId)) return [];
	seenSet.add(groupId);
	const idList = [];
	for (const childId of group.childIdList ?? []) {
		idList.push(childId);
		idList.push(...groupContentIdListGet(data, childId, seenSet));
	}
	return idList;
}

const OPERATION_RUN = {
	mapSet(data, operation) {
		if (operation.label !== undefined) data.label = String(operation.label);
		if (operation.description !== undefined) {
			if (operation.description === null || operation.description === '') delete data.description;
			else data.description = String(operation.description);
		}
		if (operation.grid !== undefined) {
			if (!isObject(operation.grid)) fail('grid is an object { rowStart, rowEnd, colStart, colEnd, cellAspectRatio }');
			const grid = { ...data.grid, ...operation.grid };
			for (const key of ['rowStart', 'rowEnd', 'colStart', 'colEnd']) {
				if (!Number.isInteger(grid[key])) fail(`grid.${key} is a whole number (the index of a cell)`);
			}
			if (grid.rowStart > grid.rowEnd || grid.colStart > grid.colEnd) fail('the grid ends before it starts: rowStart <= rowEnd and colStart <= colEnd (cells, both ends included)');
			if ((grid.rowEnd - grid.rowStart + 1) * (grid.colEnd - grid.colStart + 1) > 250000) fail('the grid is too large: 250000 cells at most');
			data.grid = grid;
		}
		if (operation.view !== undefined) {
			if (!isObject(operation.view)) fail('view is an object { mapWidthMax, backgroundColor, labelSize, isLegendShown, groupGreyedIdList }');
			const view = { ...data.view };
			for (const [key, value] of Object.entries(operation.view)) {
				if (value === null) delete view[key];
				else view[key] = value;
			}
			if (view.backgroundColor !== undefined && !/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(String(view.backgroundColor))) fail('view.backgroundColor is a color #rrggbb or #rrggbbaa');
			data.view = view;
		}
	},

	componentPut(data, operation, report) {
		const component = isObject(operation.component) ? clone(operation.component) : fail('componentPut needs a component');
		const isTaken = (id) => data.compList.some((one) => one.id === id);
		if (component.id === undefined || component.id === null || component.id === '') {
			component.id = idNew(isTaken);
			report.idMadeList.push(component.id);
		}
		component.id = String(component.id);
		if (component.label === undefined) component.label = '';
		if (component.kind === 'group' && component.childIdList === undefined) component.childIdList = [];
		const problem = componentProblemGet(component);
		if (problem) fail(`the component ${component.id}: ${problem}`);
		const indexSame = data.compList.findIndex((one) => one.id === component.id);
		if (indexSame >= 0) {
			if (data.compList[indexSame].kind !== component.kind) fail(`the component ${component.id} is a ${data.compList[indexSame].kind}: a component never changes its kind (remove it, then put the new one)`);
			data.compList[indexSame] = component;
		} else if (operation.before !== undefined && operation.before !== null) {
			const index = data.compList.findIndex((one) => one.id === String(operation.before));
			if (index < 0) fail(`there is no component ${operation.before} to put it before`);
			data.compList.splice(index, 0, component);
		} else data.compList.push(component);
		if (operation.groupId !== undefined && operation.groupId !== null) {
			const group = data.compList.find((one) => one.id === String(operation.groupId));
			if (!group || group.kind !== 'group') fail(`there is no group ${operation.groupId} to put ${component.id} into`);
			if (group.id === component.id) fail('a group does not hold itself');
			const groupBefore = groupOfGet(data, component.id);
			if (groupBefore && groupBefore.id !== group.id) groupBefore.childIdList = groupBefore.childIdList.filter((id) => id !== component.id);
			if (!group.childIdList.includes(component.id)) group.childIdList.push(component.id);
		}
	},

	componentPatch(data, operation) {
		const index = data.compList.findIndex((one) => one.id === String(operation.id));
		if (index < 0) fail(`there is no component ${operation.id}`);
		if (!isObject(operation.patch)) fail('componentPatch needs a patch: the keys to change, null for a key to take away');
		const component = { ...data.compList[index] };
		for (const [key, value] of Object.entries(operation.patch)) {
			if (key === 'id' || key === 'kind') {
				if (value !== component[key]) fail(`the ${key} of a component never changes`);
				continue;
			}
			if (value === null) delete component[key];
			else component[key] = clone(value);
		}
		const problem = componentProblemGet(component);
		if (problem) fail(`the component ${component.id}: ${problem}`);
		data.compList[index] = component;
	},

	componentRemove(data, operation) {
		const id = String(operation.id);
		const component = data.compList.find((one) => one.id === id);
		if (!component) fail(`there is no component ${operation.id}`);
		const removeSet = new Set([id]);
		if (component.kind === 'group' && operation.isContentRemoved === true) for (const childId of groupContentIdListGet(data, id)) removeSet.add(childId);
		data.compList = data.compList.filter((one) => !removeSet.has(one.id));
		for (const one of data.compList) {
			if (one.kind === 'group') one.childIdList = (one.childIdList ?? []).filter((childId) => !removeSet.has(childId));
		}
	},

	componentShift(data, operation) {
		const rowDelta = operation.rowDelta ?? 0;
		const colDelta = operation.colDelta ?? 0;
		if (!Number.isInteger(rowDelta) || !Number.isInteger(colDelta)) fail('rowDelta and colDelta are whole numbers of cells');
		if (!Array.isArray(operation.idList) || operation.idList.length === 0) fail('componentShift needs an idList');
		const idSet = new Set();
		for (const idRaw of operation.idList) {
			const id = String(idRaw);
			if (!data.compList.some((one) => one.id === id)) fail(`there is no component ${id}`);
			idSet.add(id);
			for (const childId of groupContentIdListGet(data, id)) idSet.add(childId);
		}
		data.compList = data.compList.map((component) => {
			if (!idSet.has(component.id)) return component;
			if (component.kind === 'line') return { ...component, pointList: component.pointList.map((point) => [point[0] + rowDelta, point[1] + colDelta, ...point.slice(2)]) };
			if (!component.shape) return component;
			return { ...component, shape: shapeShift(component.shape, rowDelta, colDelta), ...(Array.isArray(component.labelAt) ? { labelAt: [component.labelAt[0] + rowDelta, component.labelAt[1] + colDelta] } : {}) };
		});
	},

	stylePut(data, operation, report) {
		const style = isObject(operation.style) ? clone(operation.style) : fail('stylePut needs a style');
		const styleList = data.styleList ?? [];
		if (style.id === undefined || style.id === null || style.id === '') {
			style.id = idNew((id) => styleList.some((one) => one.id === id));
			report.idMadeList.push(style.id);
		}
		style.id = String(style.id);
		for (const key of ['fill', 'border', 'textColor', 'patternColor']) {
			if (style[key] !== undefined && style[key] !== null && !/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(String(style[key]))) fail(`the style ${style.id}: ${key} is a color #rrggbb or #rrggbbaa`);
		}
		const index = styleList.findIndex((one) => one.id === style.id);
		if (index >= 0) styleList[index] = style;
		else styleList.push(style);
		data.styleList = styleList;
	},

	styleRemove(data, operation) {
		const id = String(operation.id);
		if (!(data.styleList ?? []).some((one) => one.id === id)) fail(`there is no style ${operation.id}`);
		data.styleList = data.styleList.filter((one) => one.id !== id);
		data.compList = data.compList.map((component) => {
			if (component.styleId !== id) return component;
			const { styleId: _styleId, ...rest } = component;
			return rest;
		});
	},

	notePut(data, operation, report) {
		const note = isObject(operation.note) ? clone(operation.note) : fail('notePut needs a note');
		const noteList = data.noteList ?? [];
		if (note.id === undefined || note.id === null || note.id === '') {
			note.id = idNew((id) => noteList.some((one) => one.id === id));
			report.idMadeList.push(note.id);
		}
		note.id = String(note.id);
		if (!Array.isArray(note.at) || note.at.length < 2 || !Number.isFinite(Number(note.at[0])) || !Number.isFinite(Number(note.at[1]))) fail(`the note ${note.id}: at is the point it stands at, [row, col] in grid lines`);
		const index = noteList.findIndex((one) => one.id === note.id);
		if (index >= 0) noteList[index] = note;
		else noteList.push(note);
		data.noteList = noteList;
	},

	noteRemove(data, operation) {
		const id = String(operation.id);
		if (!(data.noteList ?? []).some((one) => one.id === id)) fail(`there is no note ${operation.id}`);
		data.noteList = data.noteList.filter((one) => one.id !== id);
	},

	mapReplace(data, operation) {
		if (!isObject(operation.data)) fail('mapReplace needs data: the whole map');
		if (!Array.isArray(operation.data.compList)) fail('the map given has no compList');
		for (const component of operation.data.compList) {
			const problem = componentProblemGet(component);
			if (problem) fail(`the component ${component?.id ?? '(without an id)'} of the map given: ${problem}`);
			if (component.id === undefined || component.id === null || component.id === '') fail('a component of the map given has no id');
		}
		const next = clone(operation.data);
		for (const key of Object.keys(data)) delete data[key];
		Object.assign(data, next);
	},
};

// what is applied but looks wrong, in words
function warningListGet(data) {
	const warningList = [];
	const grid = data.grid;
	const outsideList = [];
	for (const component of data.compList) {
		const range = component.kind === 'line'
			? (() => {
				const rowList = component.pointList.map((point) => point[0]);
				const colList = component.pointList.map((point) => point[1]);
				// key points are on grid lines: the last line is one past the last cell
				return { rowStart: Math.min(...rowList), rowEnd: Math.max(...rowList) - 1, colStart: Math.min(...colList), colEnd: Math.max(...colList) - 1 };
			})()
			: shapeCellRectGet(component.shape);
		if (range && (range.rowStart < grid.rowStart || range.rowEnd > grid.rowEnd || range.colStart < grid.colStart || range.colEnd > grid.colEnd)) outsideList.push(component.id);
	}
	// a small rectangle with its corners cut by extra points: round corners imitated, where a style's
	// radius draws them (doc/map-block-style.md#styles). Many corners, a box of two cells at most,
	// every corner near the border of the box, and nearly the area of the box
	const roundImitationList = data.compList.filter((component) => {
		if (component.kind !== 'block' || component.shape?.type !== 'polygon' || component.shape.pointList.length < 8) return false;
		const box = polygonLineBoxGet(component.shape.pointList);
		const height = box.rowEnd - box.rowStart;
		const width = box.colEnd - box.colStart;
		if (height > 2 || width > 2) return false;
		const near = Math.min(height, width) / 4;
		const isNearBorder = component.shape.pointList.every(([row, col]) => Math.min(row - box.rowStart, box.rowEnd - row, col - box.colStart, box.colEnd - col) <= near + 1e-9);
		return isNearBorder && polygonArea(component.shape.pointList) >= height * width * 0.9;
	}).map((component) => component.id);
	if (roundImitationList.length) warningList.push(`${roundImitationList.length} small polygon${roundImitationList.length > 1 ? 's look' : ' looks'} like a rectangle whose corners were made round by extra points: ${roundImitationList.slice(0, 12).join(', ')}${roundImitationList.length > 12 ? ', …' : ''}. Make each a polygon of its four corners and give it a style with a radius: the radius rounds the corners of polygons too, drawn as true arcs with an even border.`);
	if (outsideList.length) warningList.push(`${outsideList.length} component${outsideList.length > 1 ? 's lie' : ' lies'} outside the grid (rows ${grid.rowStart}..${grid.rowEnd}, columns ${grid.colStart}..${grid.colEnd}) and ${outsideList.length > 1 ? 'are' : 'is'} cut or not seen: ${outsideList.slice(0, 12).join(', ')}${outsideList.length > 12 ? ', …' : ''}. Grow the grid (mapSet) or move ${outsideList.length > 1 ? 'them' : 'it'}.`);
	return warningList;
}

function countGet(data) {
	const count = { block: 0, group: 0, line: 0, transform: 0, note: (data.noteList ?? []).length, style: (data.styleList ?? []).length };
	for (const component of data.compList) count[component.kind] = (count[component.kind] ?? 0) + 1;
	return count;
}

export function mapAssistantChangeApply(mapData, operationList) {
	if (!Array.isArray(operationList) || operationList.length === 0) return { code: -1, message: 'operationList is a list of operations, one at least', data: null };
	if (operationList.length > OPERATION_COUNT_MAX) return { code: -1, message: `${operationList.length} operations are too many at once: ${OPERATION_COUNT_MAX} at most`, data: null };
	const data = clone(mapBlockDataNormalize(mapData));
	const report = { operationCount: operationList.length, idMadeList: [], warningList: [] };
	for (const [index, operation] of operationList.entries()) {
		const run = isObject(operation) ? OPERATION_RUN[operation.op] : null;
		if (!run) return { code: -1, message: `operation ${index + 1}: op is one of ${MAP_ASSISTANT_OPERATION_LIST.join(', ')}. Nothing was changed.`, data: null };
		try {
			run(data, operation, report);
		} catch (error) {
			if (!(error instanceof ChangeProblem)) throw error;
			return { code: -1, message: `operation ${index + 1} (${operation.op}): ${error.message}. Nothing was changed.`, data: null };
		}
	}
	// ids that came twice in the list of components would lose one silently when the map is read
	const idSeenSet = new Set();
	for (const component of data.compList) {
		if (idSeenSet.has(component.id)) return { code: -1, message: `two components have the id ${component.id}. Nothing was changed.`, data: null };
		idSeenSet.add(component.id);
	}
	// what a group names and the map has not is let go by the reading: said, not hidden
	for (const component of data.compList) {
		if (component.kind !== 'group') continue;
		const missingList = (component.childIdList ?? []).filter((childId) => !idSeenSet.has(String(childId)));
		if (missingList.length) report.warningList.push(`the group ${component.id} names what the map has not, which was let go: ${missingList.slice(0, 12).join(', ')}`);
	}
	const next = mapBlockDataNormalize(data);
	// the same for a style a block names
	const styleIdSet = new Set((next.styleList ?? []).map((style) => style.id));
	const styleMissingList = data.compList.filter((component) => typeof component.styleId === 'string' && component.styleId && !styleIdSet.has(component.styleId)).map((component) => `${component.id} (${component.styleId})`);
	if (styleMissingList.length) report.warningList.push(`a style named by a block is not in the map and was let go: ${styleMissingList.slice(0, 12).join(', ')}. Put the style first (stylePut), then name it.`);
	const droppedList = data.compList.filter((component) => !next.compList.some((one) => one.id === component.id)).map((component) => component.id);
	if (droppedList.length) return { code: -1, message: `the map would lose components that do not read (${droppedList.slice(0, 12).join(', ')}): each needs an id and, a block, a valid shape. Nothing was changed.`, data: null };
	report.warningList.push(...warningListGet(next));
	report.count = countGet(next);
	return { code: 0, message: '', data: { data: next, report } };
}

// A map as the assistant reads it (doc/map-assistant.md#reading-a-map): the whole of it, or the part
// asked for, never more than a model should be handed at once.
//   option.idList   only these components
//   option.range    only the components touching these cells { rowStart, rowEnd, colStart, colEnd }
//   option.kind     only components of this kind
//   option.sizeMax  the most characters the components may take (40000): what does not fit is left
//                   out and said (isCut, with how to ask for the rest)
export function mapAssistantReadBuild(mapData, option = {}) {
	const data = mapBlockDataNormalize(mapData);
	const sizeMax = option.sizeMax ?? 40000;
	const idSet = Array.isArray(option.idList) && option.idList.length ? new Set(option.idList.map(String)) : null;
	const range = isObject(option.range) ? option.range : null;
	const touches = (component) => {
		if (!range) return true;
		const box = component.kind === 'line'
			? { rowStart: Math.min(...component.pointList.map((point) => point[0])), rowEnd: Math.max(...component.pointList.map((point) => point[0])), colStart: Math.min(...component.pointList.map((point) => point[1])), colEnd: Math.max(...component.pointList.map((point) => point[1])) }
			: shapeCellRectGet(component.shape);
		if (!box) return false;
		return box.rowEnd >= (range.rowStart ?? -Infinity) && box.rowStart <= (range.rowEnd ?? Infinity) && box.colEnd >= (range.colStart ?? -Infinity) && box.colStart <= (range.colEnd ?? Infinity);
	};
	const pickedList = data.compList.filter((component) => (!idSet || idSet.has(component.id)) && (!option.kind || component.kind === option.kind) && touches(component));
	const compList = [];
	let size = 0;
	for (const component of pickedList) {
		size += JSON.stringify(component).length + 1;
		if (size > sizeMax) break;
		compList.push(component);
	}
	const isFiltered = Boolean(idSet || range || option.kind);
	return {
		formatVersion: data.formatVersion,
		label: data.label,
		...(data.description ? { description: data.description } : {}),
		...(data.subject ? { subject: data.subject } : {}),
		grid: data.grid,
		view: data.view,
		...(data.styleList?.length ? { styleList: data.styleList } : {}),
		count: countGet(data),
		compList,
		...(data.noteList?.length && !isFiltered ? { noteList: data.noteList } : {}),
		...(isFiltered ? { isPart: true, partCount: pickedList.length } : {}),
		...(compList.length < pickedList.length ? { isCut: true, cutNote: `${pickedList.length - compList.length} more components are not listed: ask for them by idList, by range (cells) or by kind` } : {}),
	};
}
