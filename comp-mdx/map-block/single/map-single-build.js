import { mapSingleCompile } from './map-single-compile.js';

// One file holding a whole component (doc/map-block-single.md): the map made ready to draw, the
// look, the drawing and, for a selector, the selecting. The file is put together from the source
// of the component as the package itself runs it: each part is a module of this folder, and a
// file is those parts one after another with what joins them as modules taken away (the imports
// from one another, the word export). So what is downloaded is what the page shows running.
//
//   mapSingleFileBuild({ mapData, mapKey, kind, flavor, sourceByName }) -> { fileName, text, componentName, importList }
//     kind     view (the map shown) | select (the map as a selector)
//     flavor   react (state in the component) | mobx (state in a store, the component an observer)
//     sourceByName   the text of each part by its file name (map-single-source.js reads them in
//                    the page; a test reads the files)

export const MAP_SINGLE_KIND_LIST = [
	{ id: 'select', label: 'Selector', description: 'the map with selecting: press, a group at once, a dragged box' },
	{ id: 'view', label: 'Map', description: 'the map shown, with blocks marked on request' },
];

export const MAP_SINGLE_FLAVOR_LIST = [
	{ id: 'react', label: 'React', description: 'state in the component, imports react only' },
	{ id: 'mobx', label: 'React + MobX', description: 'state in a store, the component an observer' },
];

// the parts of a file in their order, and what the file exports: by kind and flavor
const PLAN_BY_ID = {
	'view.react': { partList: ['map-single-css.js', 'MapSingleDraw.jsx', 'MapSingleView.jsx'], componentName: 'TileMap', exportList: ['TileMap', 'TILE_MAP'] },
	'view.mobx': { partList: ['map-single-css.js', 'MapSingleDraw.jsx', 'MapSingleViewMobx.jsx'], componentName: 'TileMap', exportList: ['TileMap', 'TileMapStore', 'TILE_MAP'] },
	'select.react': { partList: ['map-single-css.js', 'MapSingleDraw.jsx', 'map-single-select.js', 'MapSingleSelect.jsx'], componentName: 'TileMapSelect', exportList: ['TileMapSelect', 'TILE_MAP'] },
	'select.mobx': { partList: ['map-single-css.js', 'MapSingleDraw.jsx', 'map-single-select.js', 'MapSingleSelectMobx.jsx'], componentName: 'TileMapSelect', exportList: ['TileMapSelect', 'TileMapSelectStore', 'TILE_MAP'] },
};

export const MAP_SINGLE_PART_NAME_LIST = Array.from(new Set(Object.values(PLAN_BY_ID).flatMap((plan) => plan.partList)));

export function mapSinglePlanGet(kind, flavor) {
	return PLAN_BY_ID[`${kind}.${flavor}`] ?? null;
}

export function mapSingleFileBuild({ mapData, mapKey = 'map', kind = 'select', flavor = 'react', sourceByName = {}, drawing = null }) {
	const plan = mapSinglePlanGet(kind, flavor);
	if (!plan) return { code: -1, message: `no component of kind ${kind} and flavor ${flavor}` };
	const partMissing = plan.partList.find((name) => typeof sourceByName[name] !== 'string');
	if (partMissing) return { code: -1, message: `the source of ${partMissing} is not given` };
	const map = mapSingleCompile(mapData, { drawing });
	const partList = plan.partList.map((name) => partRead(sourceByName[name]));
	const importList = importListMerge(partList.flatMap((part) => part.importList));
	const fileName = `${fileNameSegment(mapKey)}.${kind === 'select' ? 'select' : 'map'}${flavor === 'mobx' ? '.mobx' : ''}.jsx`;
	const text = [
		headBuild({ map, plan, importList, kind, fileName }),
		importList.map((one) => one.text).join('\n'),
		'',
		'// The map, made ready to draw: every shape with its box in percent of the board (at), a polygon',
		'// with its outline (clip, ring), a block with the look of its style or of its group (style).',
		mapTextBuild(map),
		'',
		partList.map((part) => part.body).join('\n\n'),
		'',
		`export { ${plan.exportList.join(', ')} };`,
		`export default ${plan.componentName};`,
		'',
	].join('\n');
	return { code: 0, fileName, text, componentName: plan.componentName, importList: importList.map((one) => one.from) };
}

// a part read as a piece of a file: the packages it imports, and its text without the lines
// that only join the modules (an import, the word export before a declaration)
function partRead(source) {
	const importList = [];
	const lineList = [];
	for (const line of String(source).replace(/\r\n/g, '\n').split('\n')) {
		const importMatch = /^import\s+(.+?)\s+from\s+'([^']+)';?\s*$/.exec(line);
		if (importMatch) {
			if (!importMatch[2].startsWith('.')) importList.push({ clause: importMatch[1], from: importMatch[2] });
			continue;
		}
		lineList.push(line.replace(/^export\s+(?=(?:function|const|class)\s)/, ''));
	}
	return { importList, body: lineList.join('\n').trim() };
}

// the imports of the parts as one line a package: its default name, then its named ones in order
function importListMerge(importList) {
	const byFrom = new Map();
	for (const { clause, from } of importList) {
		if (!byFrom.has(from)) byFrom.set(from, { nameDefault: '', nameSet: new Set() });
		const entry = byFrom.get(from);
		const named = /\{([^}]*)\}/.exec(clause);
		for (const name of (named ? named[1] : '').split(',').map((one) => one.trim()).filter(Boolean)) entry.nameSet.add(name);
		const nameDefault = clause.replace(/\{[^}]*\}/, '').replace(/,/g, '').trim();
		if (nameDefault) entry.nameDefault = nameDefault;
	}
	return Array.from(byFrom, ([from, entry]) => {
		const nameList = Array.from(entry.nameSet).sort();
		const clause = [entry.nameDefault, nameList.length ? `{ ${nameList.join(', ')} }` : ''].filter(Boolean).join(', ');
		return { from, text: `import ${clause} from '${from}';` };
	});
}

function headBuild({ map, plan, importList, kind, fileName }) {
	const blockCount = map.shapeList.filter((shape) => shape.kind === 'block').length;
	const groupCount = map.shapeList.length - blockCount;
	return [
		`// ${map.label || 'A block map'}`,
		'//',
		`// A block map as one React component: ${kind === 'select' ? 'a selector' : 'the map shown'}, with its ${blockCount} block${blockCount === 1 ? '' : 's'}${groupCount ? ` in ${groupCount} group${groupCount === 1 ? '' : 's'}` : ''}.`,
		`// Everything is in this file: the map, its look and the component. It imports ${importList.map((one) => one.from).join(', ')}.`,
		'//',
		`//   import ${plan.componentName} from './${fileName}';`,
		`//   <${plan.componentName} />`,
		'//',
		'// Made with map-styles: https://github.com/wwf971/map-styles',
		'',
	].join('\n');
}

// the map as text: its own values one per line, then one line per shape, note and legend entry,
// so that a shape is found and changed by hand
function mapTextBuild(map) {
	const listBuild = (key, list) => (list.length === 0 ? [`\t${key}: [],`] : [`\t${key}: [`, ...list.map((item) => `\t\t${JSON.stringify(item)},`), '\t],']);
	return [
		'const TILE_MAP = {',
		...['label', 'cols', 'aspect', 'widthMax', 'background', 'labelSize'].map((key) => `\t${key}: ${JSON.stringify(map[key])},`),
		...listBuild('shapeList', map.shapeList),
		...listBuild('noteList', map.noteList),
		...listBuild('legendList', map.legendList),
		'};',
	].join('\n');
}

function fileNameSegment(text) {
	return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'map';
}
