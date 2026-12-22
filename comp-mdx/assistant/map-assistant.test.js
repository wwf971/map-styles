import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMapBlockStore } from '../map-block/MapBlockStore';
import { mapBlockDataNewBuild, mapBlockDataNormalize, mapBlockDataTextBuild } from '../map-block/MapBlockData';
import { stageLineRangeOfRect, stageZoomOfRange } from '../map-block/MapBlockStageView';
import { mapAssistantChangeApply, mapAssistantReadBuild, mapAssistantShapeProblemGet } from './map-assistant-change.js';
import { mapAssistantConfirmModeRead } from './map-assistant-confirm.js';
import { MAP_ASSISTANT_SYSTEM_TEXT, mapAssistantContextTextGet, mapAssistantToolListBuild } from './map-assistant-tool.js';

// ---------- an editor that is no page: maps in memory, each with a store of the editor ----------
function hostMake() {
	const state = { place: 'home', shownId: '', mapList: [], deletedList: [], savedList: [], stage: null, count: 0 };
	const mapAdd = (data) => {
		state.count += 1;
		const map = { id: `m${state.count}`, store: createMapBlockStore(data), fromName: '' };
		map.store.setMode('edit');
		state.mapList.unshift(map);
		return map;
	};
	const mapGet = (id) => state.mapList.find((map) => map.id === id) ?? null;
	const host = {
		state,
		mapAdd,
		placeGet: () => (state.place === 'map' && mapGet(state.shownId) ? 'map' : 'home'),
		mapListGet: () => state.mapList.map((map) => ({ id: map.id, name: map.store.data.label, isShown: state.place === 'map' && map.id === state.shownId, isDirty: map.store.isDirty, timeSaved: 0, fromName: map.fromName })),
		templateListGet: () => [{ id: 'template:|us-state', name: 'United States by state' }],
		mapShownIdGet: () => state.shownId,
		mapDataGet: (id) => mapGet(id)?.store.data ?? null,
		mapStoreGet: (id) => mapGet(id)?.store ?? null,
		drawingGet: () => null,
		mapOpen: (id) => {
			if (!mapGet(id)) return { code: -3, message: `there is no map with the id ${id}` };
			state.shownId = id;
			state.place = 'map';
			return { code: 0 };
		},
		homeOpen: () => { state.place = 'home'; return { code: 0 }; },
		mapCreate: ({ name, from, data }) => {
			const base = from === 'data' ? data : from === 'blank' ? mapBlockDataNewBuild('New map') : from === 'template:|us-state' ? mapBlockDataNewBuild('United States by state') : mapGet(from)?.store.data;
			if (!base) return { code: -3, message: `there is no map or template with the id ${from}` };
			const map = mapAdd({ ...mapBlockDataNormalize(base), ...(name ? { label: name } : {}) });
			state.shownId = map.id;
			state.place = 'map';
			return { code: 0, data: { id: map.id } };
		},
		mapDelete: (id) => {
			if (!mapGet(id)) return { code: -3, message: 'none' };
			state.deletedList.push(id);
			state.mapList = state.mapList.filter((map) => map.id !== id);
			if (state.shownId === id) state.shownId = state.mapList[0]?.id ?? '';
			return { code: 0 };
		},
		mapSave: (id) => { state.savedList.push(id); mapGet(id).store.markSaved(); return { code: 0 }; },
		stageGet: () => state.stage,
	};
	return host;
}

// the tools over an editor, what each is asked about first, and the pictures they answer
function toolsMake({ askedSet = new Set(['delete', 'create']) } = {}) {
	const host = hostMake();
	const shotList = [];
	const toolList = mapAssistantToolListBuild({
		host,
		confirm: { isAsked: (kind) => askedSet.has(kind) },
		pictureAnswer: (value, imageList) => ({ value, imageList }),
		shotRender: async (svg) => { shotList.push(svg); return 'data:image/png;base64,AAAA'; },
	});
	const tool = (name) => toolList.find((one) => one.name === name);
	const run = (name, args = {}) => tool(name).run(args);
	return { host, toolList, tool, run, shotList, askedSet };
}

test('a shape is checked before it is written', () => {
	assert.equal(mapAssistantShapeProblemGet({ type: 'rect', rowStart: 1, rowEnd: 2, colStart: 3, colEnd: 3 }), '');
	assert.match(mapAssistantShapeProblemGet({ type: 'rect', rowStart: 3, rowEnd: 2, colStart: 1, colEnd: 1 }), /rowStart of a rectangle is not after its rowEnd/);
	assert.match(mapAssistantShapeProblemGet({ type: 'rect', rowStart: 1.5, rowEnd: 2, colStart: 1, colEnd: 1 }), /whole number/);
	assert.equal(mapAssistantShapeProblemGet({ type: 'polygon', pointList: [[1, 1], [1, 3], [3, 3], [3, 1]] }), '');
	assert.match(mapAssistantShapeProblemGet({ type: 'polygon', pointList: [[1, 1], [3, 3], [1, 3], [3, 1]] }), /crosses itself/);
	assert.match(mapAssistantShapeProblemGet({ type: 'circle' }), /rect or polygon/);
});

test('a map changed by operations: one step, all or none, with a report', () => {
	const map = mapBlockDataNewBuild('Change');
	const changed = mapAssistantChangeApply(map, [
		{ op: 'mapSet', label: 'Islands', grid: { rowEnd: 10, colEnd: 14 }, view: { backgroundColor: '#ffffff', isLegendShown: true } },
		{ op: 'stylePut', style: { id: 'sea', label: 'Sea', fill: '#cce5ff' } },
		{ op: 'componentPut', component: { id: 'north', kind: 'block', label: 'North', shape: { type: 'rect', rowStart: 6, rowEnd: 7, colStart: 2, colEnd: 4 }, styleId: 'sea' }, groupId: 'group-1' },
		{ op: 'componentPut', component: { kind: 'block', label: 'No id', shape: { type: 'polygon', pointList: [[8, 8], [8, 11], [10, 11]] } } },
		{ op: 'componentPatch', id: 'block-1', patch: { label: 'One', styleId: 'sea', labelDirection: 'vertical' } },
		{ op: 'componentShift', idList: ['group-1'], rowDelta: 1, colDelta: 0 },
		{ op: 'componentRemove', id: 'block-2' },
		{ op: 'notePut', note: { id: 'n1', text: 'Here', at: [2.5, 9], symbol: 'dot' } },
		{ op: 'componentPut', component: { id: 'river', kind: 'line', label: 'River', pointList: [[1, 9], [5, 9, 'Bridge'], [5, 13]] } },
	]);
	assert.equal(changed.code, 0, changed.message);
	const { data, report } = changed.data;
	assert.equal(data.label, 'Islands');
	assert.deepEqual([data.grid.rowStart, data.grid.rowEnd, data.grid.colStart, data.grid.colEnd], [1, 10, 1, 14]);
	assert.equal(data.view.isLegendShown, true);
	assert.equal(report.idMadeList.length, 1);
	assert.deepEqual(report.count, { block: 3, group: 1, line: 1, transform: 0, note: 1, style: 1 });
	const byId = new Map(data.compList.map((component) => [component.id, component]));
	// the group moved with what it holds: itself, block-1 (still its child), north (put into it)
	assert.deepEqual(byId.get('group-1').childIdList, ['block-1', 'north']);
	assert.deepEqual(byId.get('group-1').shape, { type: 'rect', rowStart: 2, rowEnd: 2, colStart: 1, colEnd: 2 });
	assert.deepEqual(byId.get('north').shape, { type: 'rect', rowStart: 7, rowEnd: 8, colStart: 2, colEnd: 4 });
	assert.deepEqual(byId.get('block-1'), { id: 'block-1', kind: 'block', label: 'One', shape: { type: 'rect', rowStart: 4, rowEnd: 5, colStart: 3, colEnd: 4 }, styleId: 'sea', labelDirection: 'vertical' });
	assert.equal(byId.has('block-2'), false);
	assert.deepEqual(byId.get('river').pointList, [[1, 9], [5, 9, 'Bridge'], [5, 13]]);
	assert.deepEqual(report.warningList, []);
	// the map given is not touched
	assert.equal(map.label, 'Change');
	assert.equal(map.compList.length, 3);

	// one wrong operation: nothing is applied, and it is named
	const refused = mapAssistantChangeApply(map, [
		{ op: 'mapSet', label: 'Never' },
		{ op: 'componentPut', component: { id: 'bad', kind: 'block', label: 'Bad', shape: { type: 'rect', rowStart: 5, rowEnd: 2, colStart: 1, colEnd: 1 } } },
	]);
	assert.equal(refused.code, -1);
	assert.match(refused.message, /^operation 2 \(componentPut\): the component bad: rowStart of a rectangle is not after its rowEnd.*Nothing was changed\.$/);
	assert.match(mapAssistantChangeApply(map, [{ op: 'paint' }]).message, /operation 1: op is one of/);
	assert.match(mapAssistantChangeApply(map, [{ op: 'componentPatch', id: 'nope', patch: {} }]).message, /there is no component nope/);
	assert.match(mapAssistantChangeApply(map, [{ op: 'componentPatch', id: 'block-1', patch: { kind: 'group' } }]).message, /the kind of a component never changes/);
	assert.match(mapAssistantChangeApply(map, [{ op: 'componentPut', component: { id: 'block-1', kind: 'group', label: 'x' } }]).message, /never changes its kind/);
	assert.match(mapAssistantChangeApply(map, [{ op: 'componentPut', component: { id: 'x', kind: 'block', label: 'x', shape: { type: 'rect', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 1 } }, groupId: 'nope' }]).message, /there is no group nope/);
	assert.equal(mapAssistantChangeApply(map, []).code, -1);

	// what is applied but looks wrong is said: a shape outside the grid, a style and a child that are not there
	const warned = mapAssistantChangeApply(map, [
		{ op: 'componentPut', component: { id: 'far', kind: 'block', label: 'Far', shape: { type: 'rect', rowStart: 20, rowEnd: 21, colStart: 1, colEnd: 2 }, styleId: 'none' } },
		{ op: 'componentPatch', id: 'group-1', patch: { childIdList: ['block-1', 'ghost'] } },
	]);
	assert.equal(warned.code, 0);
	assert.equal(warned.data.report.warningList.length, 3);
	assert.match(warned.data.report.warningList.join('\n'), /the group group-1 names what the map has not.*ghost/);
	assert.match(warned.data.report.warningList.join('\n'), /a style named by a block is not in the map.*far \(none\)/);
	assert.match(warned.data.report.warningList.join('\n'), /1 component lies outside the grid .*far/);

	// the whole map replaced; a group removed with what it holds
	const replaced = mapAssistantChangeApply(map, [{ op: 'mapReplace', data: { label: 'Other', grid: { rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 2 }, compList: [{ id: 'a', kind: 'block', label: 'A', shape: { type: 'rect', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 1 } }] } }]);
	assert.equal(replaced.data.data.label, 'Other');
	assert.deepEqual(replaced.data.data.compList.map((component) => component.id), ['a']);
	assert.match(mapAssistantChangeApply(map, [{ op: 'mapReplace', data: { compList: [{ kind: 'block', label: 'x' }] } }]).message, /a block needs a shape/);
	assert.deepEqual(mapAssistantChangeApply(map, [{ op: 'componentRemove', id: 'group-1', isContentRemoved: true }]).data.data.compList, []);
	assert.deepEqual(mapAssistantChangeApply(map, [{ op: 'componentRemove', id: 'group-1' }]).data.data.compList.map((component) => component.id), ['block-1', 'block-2']);
});

test('a rounded box is four corners and a style with a radius; corners rounded by extra points are pointed out', () => {
	const base = mapBlockDataNewBuild('Stations');
	const box = [[2.83, 4.72], [2.83, 5.28], [3.17, 5.28], [3.17, 4.72]];
	const done = mapAssistantChangeApply(base, [
		{ op: 'stylePut', style: { id: 'station', fill: '#ffffff', border: '#333333', borderWidth: 0.06, radius: 0.08 } },
		{ op: 'componentPut', component: { id: 'box-a', kind: 'block', label: '', shape: { type: 'polygon', pointList: box }, styleId: 'station' } },
	]);
	assert.equal(done.code, 0);
	assert.deepEqual(done.data.data.compList.find((one) => one.id === 'box-a').shape.pointList, box);
	assert.deepEqual(done.data.report.warningList, []);
	// the same box with its corners cut by two points each, as a model drew it before it knew the radius
	const cut = [[2.91, 4.72], [2.85, 4.74], [2.83, 4.8], [2.83, 5.2], [2.85, 5.26], [2.91, 5.28], [3.09, 5.28], [3.15, 5.26], [3.17, 5.2], [3.17, 4.8], [3.15, 4.74], [3.09, 4.72]];
	const imitated = mapAssistantChangeApply(base, [{ op: 'componentPut', component: { id: 'box-b', kind: 'block', label: '', shape: { type: 'polygon', pointList: cut } } }]);
	assert.equal(imitated.code, 0);
	assert.equal(imitated.data.report.warningList.length, 1);
	assert.match(imitated.data.report.warningList[0], /box-b/);
	assert.match(imitated.data.report.warningList[0], /radius/);
	// an L of two cells is no rounded box
	const ell = mapAssistantChangeApply(base, [{ op: 'componentPut', component: { id: 'ell', kind: 'block', label: '', shape: { type: 'polygon', pointList: [[1, 1], [1, 3], [2, 3], [2, 2], [3, 2], [3, 1]] } } }]);
	assert.deepEqual(ell.data.report.warningList, []);
	// the instructions say how a rounded box is made
	assert.match(MAP_ASSISTANT_SYSTEM_TEXT, /ROUND CORNERS are a style's radius/);
});

test('a map as the assistant reads it: whole, a part, cut where it is long', () => {
	const map = mapBlockDataNewBuild('Read');
	const whole = mapAssistantReadBuild(map);
	assert.equal(whole.compList.length, 3);
	assert.deepEqual(whole.count, { block: 2, group: 1, line: 0, transform: 0, note: 0, style: 0 });
	assert.equal(whole.isPart, undefined);
	const part = mapAssistantReadBuild(map, { range: { rowStart: 3, rowEnd: 4, colStart: 5, colEnd: 6 } });
	assert.deepEqual(part.compList.map((component) => component.id), ['block-2']);
	assert.equal(part.isPart, true);
	assert.deepEqual(mapAssistantReadBuild(map, { kind: 'group' }).compList.map((component) => component.id), ['group-1']);
	assert.deepEqual(mapAssistantReadBuild(map, { idList: ['block-1'] }).compList.map((component) => component.id), ['block-1']);
	const cut = mapAssistantReadBuild(map, { sizeMax: 150 });
	assert.equal(cut.isCut, true);
	assert.match(cut.cutNote, /more components are not listed/);
});

test('what is asked about first, as a page says it', () => {
	assert.deepEqual(mapAssistantConfirmModeRead().modeByKind, { delete: 'enforced', create: 'asked', edit: 'free' });
	const read = mapAssistantConfirmModeRead({ delete: 'free', edit: 'always', paint: 'asked' });
	assert.deepEqual(read.modeByKind, { delete: 'free', create: 'asked', edit: 'free' });
	assert.equal(read.problemList.length, 2);
});

test('the viewport, in what the map counts in', () => {
	const grid = { rowStart: 1, rowEnd: 8, colStart: 1, colEnd: 12 };
	const mapRect = { left: 100, top: 50, width: 600, height: 400 };
	// a cell is 50 px: the rect covers the columns 3 to 5 and the rows 2 to 3, in lines
	assert.deepEqual(stageLineRangeOfRect(mapRect, { left: 200, top: 100, right: 350, bottom: 200 }, grid), { rowStart: 2, rowEnd: 4, colStart: 3, colEnd: 6 });
	// kept inside the map; none of it: null
	assert.deepEqual(stageLineRangeOfRect(mapRect, { left: 0, top: 0, right: 2000, bottom: 2000 }, grid), { rowStart: 1, rowEnd: 9, colStart: 1, colEnd: 13 });
	assert.equal(stageLineRangeOfRect(mapRect, { left: 800, top: 0, right: 900, bottom: 100 }, grid), null);
	// a part 4 x 2 cells with half a cell around it in a stage of 800 x 600, a cell 50 px at zoom 1
	assert.equal(stageZoomOfRange({ rowStart: 2, rowEnd: 4, colStart: 3, colEnd: 7 }, { width: 50, height: 50 }, { width: 800, height: 600 }), 3.2);
	assert.equal(stageZoomOfRange({ rowStart: 1, rowEnd: 9, colStart: 1, colEnd: 13 }, { width: 50, height: 50 }, { width: 100, height: 100 }), 0.4, 'not under the least zoom');
});

test('the tools of the editor: looking, showing, changing', async () => {
	const { host, toolList, run, shotList } = toolsMake();
	// every tool is named once, described, and has an object for its parameters
	assert.equal(new Set(toolList.map((tool) => tool.name)).size, toolList.length);
	for (const tool of toolList) {
		assert.match(tool.name, /^[A-Za-z][A-Za-z0-9_]*$/);
		assert.ok(tool.description.length > 40, tool.name);
		assert.equal(tool.parameters.type, 'object', tool.name);
		assert.ok(['look', 'show', 'edit', 'save', 'create', 'delete'].includes(tool.kind), tool.name);
	}
	assert.match(MAP_ASSISTANT_SYSTEM_TEXT, /GRID LINES/);

	// Home: nothing is open
	assert.deepEqual(await run('editorStateGet'), { place: 'home', mapCount: 0 });
	assert.throws(() => run('mapRead'), /no map is open/);
	assert.match(mapAssistantContextTextGet({ host, confirm: { isAsked: (kind) => kind === 'delete' } }), /^\[The editor now: the Home of the editor is shown.*0 maps of the person in all; the person is asked before: deleting a map\.\]$/);

	// a map made and opened
	const made = await run('mapCreate', { name: 'First' });
	assert.equal(made.id, 'm1');
	assert.equal(host.placeGet(), 'map');
	const state = await run('editorStateGet');
	assert.equal(state.map.name, 'First');
	assert.equal(state.mode, 'edit');
	assert.deepEqual(state.map.count, { block: 2, group: 1, line: 0, transform: 0, note: 0, style: 0 });
	assert.equal(state.viewport, null, 'no stage is drawn here');
	assert.match(mapAssistantContextTextGet({ host, confirm: { isAsked: () => false } }), /the map "First" \(id m1\) is open in the mode edit, tool select; 1 map of the person in all; the person is asked about nothing first/);

	// changed as one step, which undo takes back
	const edited = await run('mapEdit', { operationList: [
		{ op: 'componentPut', component: { id: 'c', kind: 'block', label: 'C', shape: { type: 'rect', rowStart: 6, rowEnd: 7, colStart: 1, colEnd: 2 } } },
		{ op: 'componentPatch', id: 'block-1', patch: { label: 'One' } },
	] });
	assert.equal(edited.isChanged, true);
	assert.equal(edited.isDirty, true);
	assert.equal(edited.count.block, 3);
	const store = host.mapStoreGet('m1');
	assert.equal(store.isUndoAvailable, true);
	assert.throws(() => run('mapEdit', { operationList: [{ op: 'componentRemove', id: 'nope' }] }), /operation 1 \(componentRemove\): there is no component nope\. Nothing was changed\./);
	assert.equal(store.data.compList.length, 4);
	await run('mapUndo');
	assert.equal(store.data.compList.length, 3);
	assert.equal(store.componentById.get('block-1').label, 'Block 1');
	await run('mapRedo');
	assert.equal(store.componentById.get('block-1').label, 'One');
	assert.throws(() => run('mapRedo'), /Nothing to redo/);

	// read, and looked at: a picture with its part
	const read = await run('mapRead', { kind: 'block' });
	assert.deepEqual(read.compList.map((component) => component.id), ['block-1', 'block-2', 'c']);
	const shot = await run('mapScreenshot', { range: { rowStart: 3, rowEnd: 5, colStart: 3, colEnd: 7 }, width: 500 });
	assert.deepEqual(shot.imageList, [{ url: 'data:image/png;base64,AAAA', name: 'First.png' }]);
	assert.deepEqual(shot.value.range, { rowStart: 3, rowEnd: 5, colStart: 3, colEnd: 7 });
	assert.equal(shot.value.width, 500);
	assert.match(shotList[0].text, /<svg/);
	await assert.rejects(() => run('mapScreenshot', { id: 'nope' }), /there is no map with the id nope/);

	// the mode, the selection
	assert.deepEqual(await run('selectionSet', { idList: ['block-1', 'c'] }), { code: 0, mode: 'edit', selectedIdList: ['block-1', 'c'] });
	await run('modeSet', { mode: 'select' });
	assert.deepEqual((await run('selectionSet', { idList: ['group-1'] })).selectedIdList.sort(), ['block-1', 'block-2']);
	assert.throws(() => run('selectionSet', { idList: ['ghost'] }), /not blocks drawn in this map: ghost/);
	await run('modeSet', { mode: 'display' });
	assert.throws(() => run('selectionSet', { idList: [] }), /nothing is selected in the mode display/);
	assert.deepEqual(await run('modeSet', { mode: 'edit', tool: 'rect' }), { code: 0, mode: 'edit', tool: 'rect' });

	// saved; another map, a copy; the list; back and forth
	await run('mapSave');
	assert.deepEqual(host.state.savedList, ['m1']);
	const copy = await run('mapCreate', { from: 'm1', name: 'Second' });
	assert.equal(copy.id, 'm2');
	const drawn = await run('mapCreate', { data: { label: 'Drawn', grid: { rowStart: 1, rowEnd: 3, colStart: 1, colEnd: 3 }, compList: [{ id: 'a', kind: 'block', label: 'A', shape: { type: 'rect', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 5 } }] } });
	assert.match(drawn.warningList.join(' '), /outside the grid/);
	assert.throws(() => run('mapCreate', { data: { compList: [{ id: 'a', kind: 'block', label: 'A' }] } }), /a block needs a shape/);
	assert.throws(() => run('mapCreate', { from: 'nope' }), /there is no map or template with the id nope/);
	const listed = await run('mapList');
	assert.deepEqual(listed.mapList.map((map) => [map.id, map.name, map.isOpen]), [['m3', 'Drawn', true], ['m2', 'Second', false], ['m1', 'First', false]]);
	assert.deepEqual(listed.templateList, [{ id: 'template:|us-state', name: 'United States by state' }]);
	assert.equal((await run('mapOpen', { id: 'm1' })).opened.label, 'First');
	assert.throws(() => run('mapOpen', { id: 'nope' }), /there is no map with the id nope/);
	await run('homeOpen');
	assert.equal(host.placeGet(), 'home');
	assert.throws(() => run('mapEdit', { operationList: [{ op: 'mapSet', label: 'x' }] }), /no map is open/);
	// a map that is not open is still read and looked at by its id
	assert.equal((await run('mapRead', { id: 'm2' })).label, 'Second');
	assert.equal((await run('mapScreenshot', { id: 'm2' })).value.label, 'Second');

	// deleted
	assert.deepEqual(await run('mapDelete', { id: 'm2' }), { code: 0, deleted: { id: 'm2', name: 'Second' }, mapCount: 2, place: 'home' });
	assert.throws(() => run('mapDelete', { id: 'm2' }), /there is no map with the id m2/);
});

test('the viewport tools work through the stage of the map shown', async () => {
	const { host, run } = toolsMake();
	await run('mapCreate', { name: 'View' });
	const askedList = [];
	const viewport = { zoom: 1, center: [5, 7], lineRange: { rowStart: 2.4, rowEnd: 6.2, colStart: 3, colEnd: 9.5 }, isWhole: false, stage: { width: 800, height: 500 } };
	host.state.stage = {
		viewportGet: () => viewport,
		viewportSet: (change) => { askedList.push(['set', change]); return viewport; },
		rangeShow: (range) => { askedList.push(['range', range]); return viewport; },
		reset: () => { askedList.push(['reset']); return viewport; },
	};
	assert.equal(await run('viewportGet'), viewport);
	await run('viewportSet', { zoom: 2, center: { row: 3.5, col: 5.5 } });
	await run('viewportSet', { range: { rowStart: 2, rowEnd: 5 } });
	await run('viewportSet', { isReset: true });
	assert.deepEqual(askedList, [['set', { zoom: 2, center: [3.5, 5.5] }], ['range', { rowStart: 2, rowEnd: 5, colStart: 1, colEnd: 13 }], ['reset']]);
	await assert.rejects(() => run('viewportSet', {}), /say what to change/);
	// what the person sees, as a picture
	const shot = await run('mapScreenshot', { isViewOnly: true });
	assert.deepEqual(shot.value.range, viewport.lineRange);
	// no stage (Home): said
	await run('homeOpen');
	await assert.rejects(() => run('viewportGet'), /no map is open/);
});

test('what the person is asked about first: by the policy of the page, in words of the map', async () => {
	const { host, tool, run, askedSet } = toolsMake({ askedSet: new Set(['delete', 'create']) });
	await run('mapCreate', { name: 'Kanto' });
	// deleting: asked about, with the name of the map; a map that is not there asks nobody
	const confirmDelete = tool('mapDelete').confirmGet({ id: 'm1' });
	assert.equal(confirmDelete.kind, 'delete');
	assert.equal(confirmDelete.isDanger, true);
	assert.match(confirmDelete.title, /Kanto/);
	assert.equal(tool('mapDelete').confirmGet({ id: 'nope' }), null);
	// unsaved changes are said
	await run('mapEdit', { operationList: [{ op: 'mapSet', label: 'Kanto 2' }] });
	assert.match(tool('mapDelete').confirmGet({ id: 'm1' }).text, /changes that are not saved/);
	// making: asked about; changing: not, until the person switches it on
	assert.equal(tool('mapCreate').confirmGet({ name: 'X' }).kind, 'create');
	assert.equal(tool('mapEdit').confirmGet({ operationList: [{ op: 'mapSet' }] }), null);
	askedSet.add('edit');
	const confirmEdit = tool('mapEdit').confirmGet({ operationList: [{ op: 'mapSet' }, { op: 'componentPut' }, { op: 'componentPut' }] });
	assert.equal(confirmEdit.kind, 'edit');
	assert.match(confirmEdit.text, /mapSet × 1, componentPut × 2/);
	askedSet.delete('delete');
	assert.equal(tool('mapDelete').confirmGet({ id: 'm1' }), null);
	// the tools that only look or show ask nobody
	for (const name of ['editorStateGet', 'mapList', 'mapRead', 'mapScreenshot', 'viewportGet', 'viewportSet', 'mapOpen', 'homeOpen', 'modeSet', 'selectionSet']) assert.equal(tool(name).confirmGet, undefined, name);
	// what a store does with the same map: nothing, and no step
	const store = host.mapStoreGet('m1');
	const textBefore = mapBlockDataTextBuild(store.data, 'tight');
	assert.deepEqual(store.dataReplace(JSON.parse(textBefore)), { code: 0, data: { isChanged: false } });
});
