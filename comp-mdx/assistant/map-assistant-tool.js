import { mapBlockShotBuild } from '../map-block/image/map-block-shot.js';
import { t } from '../i18n/map-styles-i18n.js';
import { MAP_ASSISTANT_OPERATION_LIST, mapAssistantChangeApply, mapAssistantReadBuild } from './map-assistant-change.js';
import { MAP_ASSISTANT_CONFIRM_KIND_LIST } from './map-assistant-confirm.js';

// The assistant of the editor of block maps (doc/map-assistant.md): THE APIS OF THE EDITOR, as
// the tools a language model is given. Each is one operation of the editor with a name, what it
// does in words, its parameters as a JSON schema, and the function that does it; the model reads
// the first three and asks for the fourth by name. Nothing here knows which editor it works in:
// the editor is handed in as a HOST (below), so the editor of the portal Showcase and any other
// place block maps are edited give the same tools.
//
//   mapAssistantToolListBuild({ host, confirm, pictureAnswer, shotRender }) -> [tool]
//     host            the editor (below)
//     confirm         what the person is asked about first: { isAsked(kind) } (an AgentConfirmStore
//                     of ai-utils). kinds: map-assistant-confirm.js
//     pictureAnswer   (value, [{ url, name }]) -> what a tool answers with pictures (toolAnswerBuild of ai-utils)
//     shotRender      (svg { text, width, height }) -> a promise of the data address of its picture (a browser)
//   a tool           { name, description, parameters, run(args) -> value, confirmGet?(args), kind }
//                    kind: what it does to the editor (below); read by whoever lists the tools
//
//   look     reads: nothing changes                      editorStateGet, mapList, mapRead, mapScreenshot, viewportGet
//   show     changes what is shown, nothing that is kept  viewportSet, mapOpen, homeOpen, modeSet, selectionSet
//   edit     changes the open map: one step, undone       mapEdit, mapUndo, mapRedo
//   save     keeps the open map as it is                  mapSave
//   create   makes a map                                  mapCreate
//   delete   removes a map                                mapDelete
//
// What is asked about first (confirm kinds): edit, create, delete; whether each is, is the page's
// policy (MapAssistantStore.js), never decided here.
//
// THE HOST: the editor as the tools need it.
//   placeGet()               'home' | 'map': what the editor shows
//   mapListGet()             [{ id, name, isShown, isDirty, timeSaved, fromName }]: the maps of the person
//   templateListGet()        [{ id, name }]: what a new map can be a copy of
//   mapShownIdGet()          the id of the map shown ('' : none)
//   mapDataGet(id)           the data of a map as it is now (unsaved changes included); null: no such map
//   mapStoreGet(id)          the store of the editor of a map (MapBlockStore), made when absent; null: no such map
//   drawingGet(id)           how the page draws that map (MapBlockDrawing), or null
//   mapOpen(id), homeOpen()  -> { code, message }
//   mapCreate({ name, from, data }) -> { code, message, data: { id } }   from: 'blank' | a template id | a map id
//   mapDelete(id), mapSave(id) -> { code, message }
//   stageGet()               the control of the stage of the map shown (MapBlockStageView.ts), null while none is drawn
//
// What a tool answers is { code: 0, … } or throws: a tool that throws is answered to the model as
// what went wrong, and the turn goes on (ai-utils: agent-loop.js).

// how long a tool waits for the stage of a map just opened to be drawn
const STAGE_WAIT_MS = 2500;
const SHOT_WIDTH_DEFAULT = 1000;

const RANGE_SCHEMA = {
	type: 'object',
	description: 'A part of the map in GRID LINES (line n is the top/left edge of cell n; fractions allowed): rows from line rowStart to line rowEnd, columns from line colStart to line colEnd. The cells 3 to 5 are the lines 3 to 6.',
	properties: { rowStart: { type: 'number' }, rowEnd: { type: 'number' }, colStart: { type: 'number' }, colEnd: { type: 'number' } },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// what is added to the note of a conversation taken up again (ai-utils: agent-resume.js), which
// says to the model that the conversation paused and that what it saw before has to be looked at
// again: what that means in this editor, and with which apis
export const MAP_ASSISTANT_RESUME_HINT = 'In this editor: call editorStateGet and mapList before anything else. Another map may be open now, or none; a map you worked on may have been changed by hand, renamed, or deleted, and an id of a map from earlier in this conversation may name nothing any more. A picture you took earlier shows a map as it was then: take a new one (mapScreenshot) before you describe a map or change it. The viewport, the mode and what is selected are as the person left them, not as you set them.';

// the system text of a conversation: what the assistant is, what a block map is, how to work. it is
// read once, at the first message, and never changes (what is true now goes with each message)
export const MAP_ASSISTANT_SYSTEM_TEXT = `You are the assistant of the map editor of map-styles, a web page where a person draws "block maps": maps made of blocks on a grid of cells (tile maps of regions, seat maps, diagrams of railway lines). You work in the person's editor through tools: you look at their maps, show them parts of a map, and, when they ask for it, change, create and delete maps. The person watches the editor beside this conversation, so what you do is seen as it happens.

## A block map

One map is one JSON object: { formatVersion: 2, label, description?, grid, view, styleList?, compList, noteList? }.

- grid: { rowStart, rowEnd, colStart, colEnd, cellAspectRatio: { width, height } }. The cells shown, both ends included. Rows count downward, columns to the right. Indices may be zero or negative.
- Two ways of counting. Keep them apart:
  - CELLS, by index. A rectangle { "type": "rect", "rowStart", "rowEnd", "colStart", "colEnd" } names its first and last cell, both included (rowStart 3, rowEnd 4 is two rows). The grid's range is in cells too.
  - GRID LINES, between the cells. Line n is the top (left) edge of cell n, so cell n lies between the lines n and n + 1. The points of a polygon, the key points of a line, the point of a note, a label's labelAt, and every "range" of the tools (mapScreenshot, viewportSet) are in grid lines.
  - The rectangle of the cells rows 1 to 2, columns 1 to 2 has, in lines, the corners [1,1] [1,3] [3,3] [3,1].
- compList: the components, drawn in their order (a later one lies over an earlier one). Each has an id (unique in the map), a kind and a label.
  - block: { id, kind: "block", label, shape, styleId?, labelDirection?: "vertical", labelAt?: [row, col], classList?, isHidden? }. The thing a reader selects. Its shape is a rect, or { "type": "polygon", "pointList": [[row, col], …] }: one closed ring of three points at least, in grid lines (fractions allowed), its border never crossing or touching itself (no holes).
  - A RECTANGLE THAT IS NOT WHOLE CELLS (smaller than a cell, or lying across grid lines: a station mark on a track, a box around a label) is a polygon of its FOUR corners, in grid lines with fractions: [[top, left], [top, right], [bottom, right], [bottom, left]]. A mark 0.34 high and 0.56 wide centered on the point row 9, col 15 is [[8.83, 14.72], [8.83, 15.28], [9.17, 15.28], [9.17, 14.72]].
  - ROUND CORNERS are a style's radius (in cells): it rounds every corner of the blocks that take the style, rectangles and polygons alike, drawn as true arcs with an even border. Never imitate a round corner, or any other curve meant as a look, with extra points: such a shape is drawn worse, shows the person a handle for every point, and its look cannot be changed by changing a style. A rounded box is four corners + a style with radius.
  - group: { id, kind: "group", label, childIdList, shape?, color? }. It holds blocks (and groups); its color ("#rrggbb") is the fill of its blocks. With a shape it is drawn itself, as a small block carrying the name of the group; without one it only holds. A component is in one group at most.
  - line: { id, kind: "line", label, pointList, isClosed?, classList? }. A path through key points on grid lines: [row, col], or [row, col, name] for a named point (a station), or [row, col, name, place]. Two points at least.
  - transform: draws another component again (type array, mirror or rotate; bind: { source: id }). Leave the ones a map has as they are unless you are asked about them.
- styleList: [{ id, label, fill?, border?, borderWidth?, borderLine?: "dashed" | "dotted", radius?, textColor?, textSize?, pattern?: "hatch" | "cross" | "dots", patternColor? }]. Looks with a name, which a block takes by styleId (over the color of its group). Lengths are in cells (borderWidth 0.06, radius 0.2, textSize 0.3); radius rounds the corners of rect and polygon blocks alike (a radius too large for a short side is made smaller: half the side). A style's label says what it means; the styles that have one are listed under the map when view.isLegendShown is true. Example, white station marks with a dark border and round corners: { "id": "station", "fill": "#ffffff", "border": "#333333", "borderWidth": 0.06, "radius": 0.08 }.
- noteList: [{ id, text, at: [row, col], place?, symbol?: "cross" | "circle" | "dot" | "check", color?, size?, symbolSize?, isBold? }]. Words, with or without a mark, at a point of the map, over the blocks. place: right (default), left, above, below, upper-right, lower-right, upper-left, lower-left, center.
- view: { mapWidthMax (360 to 980, px), backgroundColor, labelSize? (cells, about 0.3), isLegendShown?, groupGreyedIdList }.
- A color is "#rrggbb" or "#rrggbbaa".

A map is geometry: it says what its objects are and where they lie. Beyond the colors of groups and the styles, how it is drawn is the page's, so there is no place in a map for decoration; say so when asked for it instead of bending the format.

## Working in the editor

- Look before you change: read the map (mapRead) or take a picture of it (mapScreenshot). After a change that matters, take a picture and fix what is off. A picture carries the numbers of its rows and columns on its frame: a number names a CELL, and stands at the middle of it.
- Change the open map with mapEdit: a list of operations applied as ONE step, all or none, which the person can undo (and you: mapUndo). One call with many operations is better than many small calls. Keep the ids of what exists; give new components short ids that read (hokkaido, row-3-seat-4).
- To draw a map after a picture the person gives you: decide the grid first, as coarse as still shows the shapes of the picture (often 10 to 40 cells a side); say in a sentence what you are going to draw; then make it, as a new map (mapCreate with data) or on the open one. Rectangles where they do, polygons where a shape is none, a group with a color for what belongs together, a style for a look that means something, a line for what runs (a railway, a river). Then compare your picture of the result with theirs (proportions, what lies beside what, the labels) and correct it. Two or three rounds are normal.
- Showing is free: use mapOpen, viewportSet and selectionSet to show the person what you mean.
- Some things the page asks the person about before they happen; the line in front of each message says which. When they decline, do not try again: ask what they want instead.
- A change stays in the editor until it is saved: the person presses Save, or asks you to (mapSave). The maps are kept in their browser alone; a deleted one cannot be brought back by you.
- Be brief. Say what you did and what is left to do, not how the tools work.

## Language

Answer in the language the person's own message is written in. The labels of a map are often in another language (Japanese place names on a map of Japan): they never decide the language of your answer. A person who writes in English is answered in English, also about a map labelled in Japanese.`;

// what is true now, said with each message of the person in front of what they typed: where they
// are in the editor. said here and never in the system text, which stays what it was
export function mapAssistantContextTextGet({ host, confirm }) {
	const partList = [];
	const mapList = host.mapListGet();
	const shownId = host.placeGet() === 'map' ? host.mapShownIdGet() : '';
	const store = shownId ? host.mapStoreGet(shownId) : null;
	if (store) {
		const shown = mapList.find((map) => map.id === shownId);
		const selectedIdList = selectionIdListGet(store);
		partList.push(`the map "${store.data.label || 'Untitled map'}" (id ${shownId}) is open in the mode ${store.config.mode}${store.config.mode === 'edit' ? `, tool ${store.editState.tool}` : ''}`);
		if (selectedIdList.length) partList.push(`${selectedIdList.length} selected: ${selectedIdList.slice(0, 20).join(', ')}${selectedIdList.length > 20 ? ', …' : ''}`);
		if (shown?.isDirty) partList.push('it has changes that are not saved');
	} else partList.push('the Home of the editor is shown (templates and the maps of the person); no map is open');
	partList.push(`${mapList.length} map${mapList.length === 1 ? '' : 's'} of the person in all`);
	const askedList = MAP_ASSISTANT_CONFIRM_KIND_LIST.filter((kind) => confirm?.isAsked(kind));
	const kindWord = { edit: 'changing a map', create: 'making a new map', delete: 'deleting a map' };
	partList.push(askedList.length ? `the person is asked before: ${askedList.map((kind) => kindWord[kind]).join(', ')}` : 'the person is asked about nothing first');
	return `[The editor now: ${partList.join('; ')}.]`;
}

// what is selected in a map, by the mode it is in: blocks (the mode Select), components (Edit)
function selectionIdListGet(store) {
	if (store.config.mode === 'select') return [...store.selectedBlockIdsFinal];
	if (store.config.mode === 'edit') return [...store.getEditSelectionIds()];
	return [];
}

function mapSummaryGet(data) {
	const count = { block: 0, group: 0, line: 0, transform: 0 };
	for (const component of data.compList) count[component.kind] = (count[component.kind] ?? 0) + 1;
	return { label: data.label, grid: { rowStart: data.grid.rowStart, rowEnd: data.grid.rowEnd, colStart: data.grid.colStart, colEnd: data.grid.colEnd }, count: { ...count, note: (data.noteList ?? []).length, style: (data.styleList ?? []).length } };
}

export function mapAssistantToolListBuild({ host, confirm, pictureAnswer, shotRender }) {
	const refuse = (message) => { throw new Error(message); };
	const hostAnswerCheck = (answer, fallback) => {
		if (!answer || answer.code !== 0) refuse(answer?.message || fallback);
		return answer;
	};
	// the store of a map: the one named, else the one shown
	const storeGet = (id) => {
		const mapId = id ? String(id) : host.placeGet() === 'map' ? host.mapShownIdGet() : '';
		if (!mapId) refuse('no map is open: open one (mapOpen), or name one by its id (mapList lists them)');
		const store = host.mapStoreGet(mapId);
		if (!store) refuse(`there is no map with the id ${mapId} (mapList lists the maps)`);
		return { id: mapId, store };
	};
	// the data of a map, to look at: of the one named, else of the one shown. no store is made for it
	const dataGet = (id) => {
		const mapId = id ? String(id) : host.placeGet() === 'map' ? host.mapShownIdGet() : '';
		if (!mapId) refuse('no map is open: open one (mapOpen), or name one by its id (mapList lists them)');
		const data = host.mapDataGet(mapId);
		if (!data) refuse(`there is no map with the id ${mapId} (mapList lists the maps)`);
		return { id: mapId, data };
	};
	// the store of the map shown: what is changed is what the person sees
	const storeShownGet = () => {
		if (host.placeGet() !== 'map' || !host.mapShownIdGet()) refuse('no map is open: open the map to change first (mapOpen), or make one (mapCreate)');
		return storeGet(host.mapShownIdGet());
	};
	// the stage of the map shown, waited for while a map just opened is drawn
	const stageGet = async () => {
		storeShownGet();
		const until = Date.now() + STAGE_WAIT_MS;
		for (;;) {
			const stage = host.stageGet();
			if (stage?.viewportGet()) return stage;
			if (Date.now() > until) refuse('the map is not drawn yet: try again in a moment');
			await sleep(60);
		}
	};
	const nameOf = (id) => host.mapListGet().find((map) => map.id === id)?.name || t('Untitled map');
	const isAsked = (kind) => confirm?.isAsked(kind) === true;

	const editorStateGet = {
		name: 'editorStateGet',
		kind: 'look',
		description: 'Where the person is in the editor now: Home or a map; of the open map its id, name, grid, what it holds, its mode and tool, what is selected, whether it has unsaved changes and steps to undo, and the viewport (zoom, the part seen). Call it when you need more than the line in front of the message says.',
		parameters: { type: 'object', properties: {} },
		run: () => {
			const mapList = host.mapListGet();
			const state = { place: host.placeGet(), mapCount: mapList.length };
			const shownId = host.placeGet() === 'map' ? host.mapShownIdGet() : '';
			const store = shownId ? host.mapStoreGet(shownId) : null;
			if (!store) return state;
			const shown = mapList.find((map) => map.id === shownId);
			const viewport = host.stageGet()?.viewportGet() ?? null;
			return {
				...state,
				map: { id: shownId, name: store.data.label, ...(shown?.fromName ? { copyOf: shown.fromName } : {}), isDirty: store.isDirty, ...mapSummaryGet(store.data) },
				mode: store.config.mode,
				...(store.config.mode === 'edit' ? { tool: store.editState.tool } : {}),
				selectedIdList: selectionIdListGet(store),
				isUndoAvailable: store.isUndoAvailable,
				isRedoAvailable: store.isRedoAvailable,
				viewport: viewport ? { zoom: viewport.zoom, center: viewport.center, lineRange: viewport.lineRange, isWhole: viewport.isWhole } : null,
			};
		},
	};

	const mapList = {
		name: 'mapList',
		kind: 'look',
		description: 'The maps of the person (each: id, name, whether it is open, whether it has unsaved changes, its grid and what it holds) and the templates a new map can be a copy of (each: id, name).',
		parameters: { type: 'object', properties: {} },
		run: () => ({
			place: host.placeGet(),
			mapList: host.mapListGet().map((map) => {
				const data = host.mapDataGet(map.id);
				return { id: map.id, name: map.name, isOpen: map.isShown && host.placeGet() === 'map', isDirty: map.isDirty, ...(map.fromName ? { copyOf: map.fromName } : {}), ...(data ? mapSummaryGet(data) : {}) };
			}),
			templateList: host.templateListGet().map((template) => ({ id: template.id, name: template.name })),
		}),
	};

	const mapRead = {
		name: 'mapRead',
		kind: 'look',
		description: 'The data of a map: its label, grid, view, styles, notes and components, as the format describes them. The open map when no id is given. A large map is cut: ask for a part with idList, range (CELLS: only components touching them) or kind.',
		parameters: {
			type: 'object',
			properties: {
				id: { type: 'string', description: 'The id of the map. Absent: the open map.' },
				idList: { type: 'array', items: { type: 'string' }, description: 'Only these components.' },
				range: { type: 'object', description: 'Only components touching these CELLS (both ends included).', properties: { rowStart: { type: 'integer' }, rowEnd: { type: 'integer' }, colStart: { type: 'integer' }, colEnd: { type: 'integer' } } },
				kind: { type: 'string', enum: ['block', 'group', 'line', 'transform'], description: 'Only components of this kind.' },
			},
		},
		run: (args) => {
			const { id, data } = dataGet(args.id);
			return { id, ...mapAssistantReadBuild(data, { idList: args.idList, range: args.range, kind: args.kind }) };
		},
	};

	const mapScreenshot = {
		name: 'mapScreenshot',
		kind: 'look',
		description: 'A picture of a map as it is drawn now, unsaved changes included: the whole map, or a part of it. The picture has the grid over it and the numbers of its rows (left) and columns (top) on a frame: a number names a CELL and stands at its middle; grid line n is the top/left edge of cell n. Use it to see what a map looks like, to check a change, and to compare with a picture the person gave you.',
		parameters: {
			type: 'object',
			properties: {
				id: { type: 'string', description: 'The id of the map. Absent: the open map.' },
				range: RANGE_SCHEMA,
				isViewOnly: { type: 'boolean', description: 'true: the part the person sees in the editor now (their viewport), in place of range. Only for the open map.' },
				width: { type: 'integer', description: `The width of the picture in px, 320 to 1568. Default ${SHOT_WIDTH_DEFAULT}; less for a glance, more to read small labels.` },
				isGridShown: { type: 'boolean', description: 'false: without the grid and the numbers, as a reader sees the map. Default true.' },
				isSelectionShown: { type: 'boolean', description: 'true: what is selected is drawn selected. Default false.' },
			},
		},
		run: async (args) => {
			const { id, data } = dataGet(args.id);
			const isShown = host.placeGet() === 'map' && id === host.mapShownIdGet();
			let range = args.range;
			if (args.isViewOnly === true) {
				if (!isShown) refuse('isViewOnly is for the open map: this map is not the one shown');
				const viewport = (await stageGet()).viewportGet();
				if (!viewport?.lineRange) refuse('none of the map is in the viewport now: set the viewport first (viewportSet), or leave isViewOnly out');
				range = viewport.lineRange;
			}
			const svg = mapBlockShotBuild(data, {
				range, width: args.width ?? SHOT_WIDTH_DEFAULT, isGridShown: args.isGridShown !== false, drawing: host.drawingGet(id),
				// what is selected is the open map's: another map has nothing selected
				selectedIdList: args.isSelectionShown === true && isShown ? selectionIdListGet(host.mapStoreGet(id)) : [],
			});
			const url = await shotRender(svg);
			return pictureAnswer(
				{ id, label: data.label, range: svg.range, width: Math.round(svg.width), height: Math.round(svg.height), cellPx: svg.cellPx, note: args.isGridShown === false ? 'no grid: as a reader sees it' : 'the numbers on the frame are cell indices (rows at the left, columns at the top)' },
				[{ url, name: `${data.label || 'map'}.png` }],
			);
		},
	};

	const viewportGet = {
		name: 'viewportGet',
		kind: 'look',
		description: 'The viewport of the open map: the zoom (1: the whole map fitted), the point of the grid at the middle of the stage, the part of the map seen (in grid lines), the size of the stage and of one cell in px.',
		parameters: { type: 'object', properties: {} },
		run: async () => (await stageGet()).viewportGet(),
	};

	const viewportSet = {
		name: 'viewportSet',
		kind: 'show',
		description: 'Change what the person sees of the open map (never the map itself): zoom, move to a point, show a part so that it fills the stage, or the whole map again. The person can zoom and move too; this is how you point at something.',
		parameters: {
			type: 'object',
			properties: {
				zoom: { type: 'number', description: 'How large the map is drawn: 1 is the whole map fitted; 0.4 to 8.' },
				center: { type: 'object', description: 'The point of the grid put at the middle of the stage, in grid lines (the middle of cell row 3, column 5 is row 3.5, col 5.5).', properties: { row: { type: 'number' }, col: { type: 'number' } }, required: ['row', 'col'] },
				range: { ...RANGE_SCHEMA, description: `Zoom and move so that this part fills the stage, in place of zoom and center. ${RANGE_SCHEMA.description}` },
				isReset: { type: 'boolean', description: 'true: the whole map again (zoom 1, not moved), in place of the rest.' },
			},
		},
		run: async (args) => {
			const stage = await stageGet();
			if (args.isReset === true) return stage.reset();
			if (args.range) {
				const store = storeShownGet().store;
				const range = mapBlockShotRangeOf(store.data.grid, args.range);
				return stage.rangeShow(range);
			}
			if (args.zoom === undefined && !args.center) refuse('say what to change: zoom, center, range or isReset');
			return stage.viewportSet({ ...(args.zoom !== undefined ? { zoom: args.zoom } : {}), ...(args.center ? { center: [args.center.row, args.center.col] } : {}) });
		},
	};

	const mapOpen = {
		name: 'mapOpen',
		kind: 'show',
		description: 'Show a map of the person in the editor, by its id (mapList lists them). Changes not saved in the map shown before stay with it. Nothing is changed.',
		parameters: { type: 'object', properties: { id: { type: 'string', description: 'The id of the map to open.' } }, required: ['id'] },
		run: (args) => {
			hostAnswerCheck(host.mapOpen(String(args.id)), `there is no map with the id ${args.id}`);
			return { code: 0, opened: { id: String(args.id), ...mapSummaryGet(dataGet(args.id).data) } };
		},
	};

	const homeOpen = {
		name: 'homeOpen',
		kind: 'show',
		description: 'Show the Home of the editor: the templates a map is started from, and the maps of the person as tiles. Nothing is changed.',
		parameters: { type: 'object', properties: {} },
		run: () => {
			hostAnswerCheck(host.homeOpen(), 'the Home was not shown');
			return { code: 0, place: 'home' };
		},
	};

	const modeSet = {
		name: 'modeSet',
		kind: 'show',
		description: 'The mode of the open map in the editor: display (looked at), select (blocks selected by a click or a drag), edit (shapes drawn and moved); in edit, optionally the tool. It changes how the person works, not the map.',
		parameters: {
			type: 'object',
			properties: {
				mode: { type: 'string', enum: ['display', 'select', 'edit'] },
				tool: { type: 'string', enum: ['select', 'rect', 'polygon', 'line', 'note'], description: 'The tool of the mode edit.' },
			},
			required: ['mode'],
		},
		run: (args) => {
			const { store } = storeShownGet();
			store.setMode(args.mode);
			if (args.mode === 'edit' && args.tool) store.setEditTool(args.tool);
			return { code: 0, mode: store.config.mode, ...(store.config.mode === 'edit' ? { tool: store.editState.tool } : {}) };
		},
	};

	const selectionSet = {
		name: 'selectionSet',
		kind: 'show',
		description: 'Select things of the open map, to show the person which you mean: in the mode select, blocks (by their ids; a group id selects its blocks); in the mode edit, components. An empty list lets go of the selection. In the mode display nothing is selected: set the mode first.',
		parameters: { type: 'object', properties: { idList: { type: 'array', items: { type: 'string' }, description: 'The ids to select; empty: nothing selected.' } }, required: ['idList'] },
		run: (args) => {
			const { store } = storeShownGet();
			const idList = args.idList.map(String);
			if (store.config.mode === 'display') refuse('nothing is selected in the mode display: set the mode to select or edit first (modeSet)');
			if (store.config.mode === 'select') {
				// a group named stands for the blocks drawn under it
				const blockIdList = idList.flatMap((id) => (store.drawnById.get(id)?.kind === 'group' ? store.getSelectComponentBlockIds(id) : [id]));
				const unknownList = blockIdList.filter((id) => store.drawnById.get(id)?.kind !== 'block');
				if (unknownList.length) refuse(`not blocks drawn in this map: ${unknownList.slice(0, 12).join(', ')}`);
				if (blockIdList.length) store.setSelectionByBlockIds(blockIdList);
				else store.clearSelection();
			} else {
				const unknownList = idList.filter((id) => !store.componentById.has(id));
				if (unknownList.length) refuse(`not components of this map: ${unknownList.slice(0, 12).join(', ')}`);
				if (idList.length) store.setEditSelectionByComponentIds(idList);
				else store.clearEditSelection();
			}
			return { code: 0, mode: store.config.mode, selectedIdList: selectionIdListGet(store) };
		},
	};

	const mapEdit = {
		name: 'mapEdit',
		kind: 'edit',
		description: `Change the open map by a list of operations, applied as ONE step: all of them or, when one is wrong, none (the answer says which and why). The person sees the change at once and can undo it. Operations (each { "op": …, … }):
- mapSet { label?, description?, grid?: { rowStart?, rowEnd?, colStart?, colEnd?, cellAspectRatio? }, view?: { mapWidthMax?, backgroundColor?, labelSize?, isLegendShown?, groupGreyedIdList? } }: only the keys given change.
- componentPut { component, groupId?, before? }: add a component, or replace it whole when its id exists. groupId: put it into that group. before: the id of the component it is drawn under; absent: over all others. A component without an id gets one (the answer lists it).
- componentPatch { id, patch }: change some keys of a component; a key set to null is taken away.
- componentRemove { id, isContentRemoved? }: remove a component; a group with isContentRemoved true takes what it holds with it.
- componentShift { idList, rowDelta, colDelta }: move shapes by whole cells; a group moves with what it holds. (A shape is moved by fractions of a cell by putting its points again.)
- stylePut { style } / styleRemove { id }; notePut { note } / noteRemove { id }.
- mapReplace { data }: the whole map replaced by another.
A rounded box anywhere (a station mark): a block whose shape is a polygon of its four corners in grid lines, with a style that has a radius (stylePut first). The answer: what the map holds after it, the ids made, and warnings (a shape outside the grid, a style or child named that is not there). Put a style before a block names it, a group's children before (or in the same call as) the group names them.`,
		parameters: {
			type: 'object',
			properties: {
				operationList: {
					type: 'array',
					description: 'The operations, in the order they are applied.',
					items: { type: 'object', properties: { op: { type: 'string', enum: MAP_ASSISTANT_OPERATION_LIST } }, required: ['op'] },
				},
			},
			required: ['operationList'],
		},
		confirmGet: (args) => {
			if (!isAsked('edit')) return null;
			const { id } = storeShownGet();
			const countByOp = {};
			for (const operation of Array.isArray(args.operationList) ? args.operationList : []) countByOp[operation?.op] = (countByOp[operation?.op] ?? 0) + 1;
			return {
				kind: 'edit',
				title: t('Change the map “{name}”?', { name: nameOf(id) }),
				text: t('{count} operations: {list}. You can undo it afterwards.', { count: (args.operationList ?? []).length, list: Object.entries(countByOp).map(([op, count]) => `${op} × ${count}`).join(', ') }),
				allowLabel: t('Change it'),
				declineLabel: t('Leave it'),
			};
		},
		run: (args) => {
			const { id, store } = storeShownGet();
			const changed = mapAssistantChangeApply(store.data, args.operationList);
			if (changed.code !== 0) refuse(changed.message);
			const replaced = store.dataReplace(changed.data.data);
			// a change is seen, and undone, in the mode edit
			return { code: 0, id, isChanged: replaced.data.isChanged, ...changed.data.report, grid: mapSummaryGet(store.data).grid, isDirty: store.isDirty };
		},
	};

	const historyTool = (name, word, run) => ({
		name,
		kind: 'edit',
		description: `${word} the last change of the open map (one step of its editor: yours or the person's). The answer says whether there was one.`,
		parameters: { type: 'object', properties: {} },
		run: () => {
			const { id, store } = storeShownGet();
			const answer = run(store);
			if (answer.code !== 0) refuse(answer.message);
			return { code: 0, id, ...mapSummaryGet(store.data), isUndoAvailable: store.isUndoAvailable, isRedoAvailable: store.isRedoAvailable };
		},
	});
	const mapUndo = historyTool('mapUndo', 'Undo', (store) => store.undo());
	const mapRedo = historyTool('mapRedo', 'Do again', (store) => store.redo());

	const mapSave = {
		name: 'mapSave',
		kind: 'save',
		description: 'Keep the open map as it is now (what the Save button of the editor does): its changes are then kept in the browser of the person. Only when the person asks for it.',
		parameters: { type: 'object', properties: {} },
		run: () => {
			const { id, store } = storeShownGet();
			hostAnswerCheck(host.mapSave(id), 'the map was not saved');
			return { code: 0, id, isDirty: store.isDirty };
		},
	};

	const mapCreate = {
		name: 'mapCreate',
		kind: 'create',
		description: 'Make a new map of the person and open it: blank (a grid of 12 × 8 cells with two blocks), a copy of a template or of one of their maps (from: an id of mapList), or a map you give whole (data, in the format of a block map). The person may be asked first.',
		parameters: {
			type: 'object',
			properties: {
				name: { type: 'string', description: 'What the map is called (its label). Absent: the name of what it is a copy of, or "New map".' },
				from: { type: 'string', description: '"blank" (default), the id of a template, or the id of a map of the person to copy. Not with data.' },
				data: { type: 'object', description: 'The whole map: { label, grid, view, compList, styleList?, noteList? }. Not with from.' },
			},
		},
		confirmGet: (args) => {
			if (!isAsked('create')) return null;
			const from = String(args.from ?? 'blank');
			const source = args.data ? t('a map the assistant drew') : from === 'blank' ? t('a blank map') : t('a copy of {name}', { name: host.templateListGet().find((template) => template.id === from)?.name || nameOf(from) });
			return {
				kind: 'create',
				title: t('Make a new map?'),
				text: t('{name}: {source}. It is added to your maps and opened.', { name: String(args.name || args.data?.label || t('New map')), source }),
				allowLabel: t('Make it'),
				declineLabel: t('Do not'),
			};
		},
		run: (args) => {
			if (args.data && args.from && args.from !== 'blank') refuse('give data or from, not both');
			if (args.data) {
				const checked = mapAssistantChangeApply({}, [{ op: 'mapReplace', data: args.data }]);
				if (checked.code !== 0) refuse(checked.message.replace(/^operation 1 \(mapReplace\): /, ''));
				const made = hostAnswerCheck(host.mapCreate({ name: args.name ?? '', from: 'data', data: checked.data.data }), 'the map was not made');
				return { code: 0, id: made.data.id, ...mapSummaryGet(dataGet(made.data.id).data), warningList: checked.data.report.warningList };
			}
			const made = hostAnswerCheck(host.mapCreate({ name: args.name ?? '', from: String(args.from ?? 'blank') }), 'the map was not made');
			return { code: 0, id: made.data.id, ...mapSummaryGet(dataGet(made.data.id).data) };
		},
	};

	const mapDelete = {
		name: 'mapDelete',
		kind: 'delete',
		description: 'Delete a map of the person, by its id. Only when the person asked for exactly this; they are asked to confirm before it happens. Changes not saved in it go with it.',
		parameters: { type: 'object', properties: { id: { type: 'string', description: 'The id of the map to delete.' } }, required: ['id'] },
		confirmGet: (args) => {
			if (!isAsked('delete')) return null;
			const map = host.mapListGet().find((one) => one.id === String(args.id));
			// a map that is not there is refused by run, with nobody asked
			if (!map) return null;
			return {
				kind: 'delete',
				isDanger: true,
				title: t('Delete the map “{name}”?', { name: map.name || t('Untitled map') }),
				text: map.isDirty ? t('It has changes that are not saved: they go with it. The map as last saved can be brought back with Undo beside the list of your maps, until another is deleted or the page is left.') : t('It can be brought back with Undo beside the list of your maps, until another is deleted or the page is left.'),
				allowLabel: t('Delete it'),
				declineLabel: t('Keep it'),
			};
		},
		run: (args) => {
			const id = String(args.id);
			const map = host.mapListGet().find((one) => one.id === id);
			if (!map) refuse(`there is no map with the id ${id} (mapList lists the maps)`);
			hostAnswerCheck(host.mapDelete(id), 'the map was not deleted');
			return { code: 0, deleted: { id, name: map.name }, mapCount: host.mapListGet().length, place: host.placeGet() };
		},
	};

	return [editorStateGet, mapList, mapRead, mapScreenshot, viewportGet, viewportSet, mapOpen, homeOpen, modeSet, selectionSet, mapEdit, mapUndo, mapRedo, mapSave, mapCreate, mapDelete];
}

// a range of the tools (grid lines), with what it leaves out taken from the grid
function mapBlockShotRangeOf(grid, range) {
	const pick = (key, fallback) => (Number.isFinite(Number(range?.[key])) ? Number(range[key]) : fallback);
	return { rowStart: pick('rowStart', grid.rowStart), rowEnd: pick('rowEnd', grid.rowEnd + 1), colStart: pick('colStart', grid.colStart), colEnd: pick('colEnd', grid.colEnd + 1) };
}
