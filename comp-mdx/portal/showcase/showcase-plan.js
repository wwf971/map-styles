// What the portal Showcase shows (doc/map-styles-showcase.md#the-plan): its topics, and under each
// the demonstrations that pass by. The plan is data of the portal (param.topicList in the
// portal.yaml of the object providing it), so a demonstration is added, moved or reworded without
// a line of code. This file reads it: what is right is kept, what is wrong is left out and said.
//
//   topicList:
//     - id: map                     # its name in the address: letters, digits, "-"
//       label: Maps                 # on the control switching the topics
//       title: An atlas of maps     # the line under the control
//       text: …                     # one or two sentences
//       demoList:
//         - id: jp-square           # its name in the address, unique in the topic
//           kind: map               # how it is drawn: map | component | editor | mode
//           title: …
//           text: …
//           object: frontend:w65…   # the object holding what it shows; absent: the one providing the portal
//           map: jp-prefecture-square      # kinds map, component, editor: the map, an asset reference
//           interaction: select     # kind map: select (default) | display
//           component: select       # kind component: select (default) | view
//           state: react            # kind component: react (default) | mobx
//           mapList: [shapes, …]    # kind editor: other maps offered beside it
//           mode: selector          # kind mode: a mode of the object; param: its parameters
//
// The place of the portal (config.portal.at) is the topic shown, and the demonstration enlarged
// when one is: /map, /map/jp-square.

export const SHOWCASE_DEMO_KIND_LIST = ['map', 'component', 'editor', 'mode'];
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

const textGet = (value) => (typeof value === 'string' ? value.trim() : '');

export function showcasePlanRead(param) {
	const problemList = [];
	const topicIdSet = new Set();
	const topicList = [];
	for (const [index, topicRaw] of (Array.isArray(param?.topicList) ? param.topicList : []).entries()) {
		const id = textGet(topicRaw?.id);
		if (!ID_PATTERN.test(id)) {
			problemList.push(`topic ${index + 1}: its id is letters, digits and "-" (${id || 'none given'})`);
			continue;
		}
		if (topicIdSet.has(id)) {
			problemList.push(`topic ${id}: its id is used twice`);
			continue;
		}
		topicIdSet.add(id);
		const demoIdSet = new Set();
		const demoList = [];
		for (const [demoIndex, demoRaw] of (Array.isArray(topicRaw.demoList) ? topicRaw.demoList : []).entries()) {
			const read = demoRead(demoRaw);
			const where = `topic ${id}, demonstration ${read.demo?.id || demoIndex + 1}`;
			if (read.problem) {
				problemList.push(`${where}: ${read.problem}`);
				continue;
			}
			if (demoIdSet.has(read.demo.id)) {
				problemList.push(`${where}: its id is used twice`);
				continue;
			}
			demoIdSet.add(read.demo.id);
			demoList.push(read.demo);
		}
		topicList.push({ id, label: textGet(topicRaw.label) || id, title: textGet(topicRaw.title), text: textGet(topicRaw.text), demoList });
	}
	const linkList = (Array.isArray(param?.linkList) ? param.linkList : [])
		.filter((one) => textGet(one?.label) && /^https?:\/\//.test(textGet(one?.url)))
		.map((one) => ({ label: textGet(one.label), url: textGet(one.url) }));
	return {
		title: textGet(param?.title),
		text: textGet(param?.text),
		topicList,
		linkList,
		problemList,
	};
}

function demoRead(demoRaw) {
	const id = textGet(demoRaw?.id);
	if (!ID_PATTERN.test(id)) return { problem: `its id is letters, digits and "-" (${id || 'none given'})` };
	const kind = textGet(demoRaw.kind) || 'map';
	const demo = { id, kind, title: textGet(demoRaw.title) || id, text: textGet(demoRaw.text), object: textGet(demoRaw.object) };
	if (!SHOWCASE_DEMO_KIND_LIST.includes(kind)) return { demo, problem: `its kind is one of ${SHOWCASE_DEMO_KIND_LIST.join(', ')} (${kind})` };
	if (kind === 'mode') {
		demo.mode = textGet(demoRaw.mode);
		demo.param = demoRaw.param && typeof demoRaw.param === 'object' ? demoRaw.param : {};
		return { demo };
	}
	demo.map = textGet(demoRaw.map);
	if (!demo.map) return { demo, problem: 'it names no map' };
	if (kind === 'map') demo.interaction = demoRaw.interaction === 'display' ? 'display' : 'select';
	if (kind === 'component') {
		demo.component = demoRaw.component === 'view' ? 'view' : 'select';
		demo.state = demoRaw.state === 'mobx' ? 'mobx' : 'react';
	}
	if (kind === 'editor') demo.mapList = Array.from(new Set([demo.map, ...(Array.isArray(demoRaw.mapList) ? demoRaw.mapList.map(textGet).filter(Boolean) : [])]));
	return { demo };
}

// the place of the portal read: the topic shown (the first where the place names none it has),
// and the demonstration enlarged, '' when none is
export function showcaseAtRead(at, plan) {
	const [topicIdAt = '', demoIdAt = ''] = String(at ?? '').replace(/^[#/]+/, '').split(/[/?#]/);
	const topic = plan.topicList.find((one) => one.id === topicIdAt) ?? plan.topicList[0] ?? null;
	if (!topic) return { topicId: '', demoId: '' };
	const demo = topic.id === topicIdAt ? topic.demoList.find((one) => one.id === demoIdAt) : null;
	return { topicId: topic.id, demoId: demo?.id ?? '' };
}

export function showcaseAtBuild(topicId, demoId = '') {
	if (!topicId) return '';
	return demoId ? `/${topicId}/${demoId}` : `/${topicId}`;
}

// the demonstration after or before another, around: the last is followed by the first
export function showcaseIndexStep(index, count, step) {
	if (count <= 0) return 0;
	return ((index + step) % count + count) % count;
}

// how far a card stands from the one in the middle, by the shorter way around the ring: with
// five demonstrations, the last stands just left of the first (-1), not four to its right
export function showcaseOffsetGet(index, indexActive, count) {
	if (count <= 0) return 0;
	let offset = (index - indexActive) % count;
	if (offset > count / 2) offset -= count;
	if (offset < -count / 2) offset += count;
	// two cards: the other one always to the right
	if (count === 2 && offset === -1) offset = 1;
	return offset;
}

// what a map is, in numbers a card shows: its blocks, its groups, its grid, and what it has more
export function showcaseMapFactListGet(mapData) {
	if (!mapData) return [];
	const blockCount = mapData.compList.filter((component) => component.kind === 'block').length;
	const groupCount = mapData.compList.length - blockCount;
	const polygonCount = mapData.compList.filter((component) => component.shape?.type === 'polygon').length;
	const rowCount = mapData.grid.rowEnd - mapData.grid.rowStart + 1;
	const colCount = mapData.grid.colEnd - mapData.grid.colStart + 1;
	const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;
	return [
		count(blockCount, 'block', 'blocks'),
		...(groupCount ? [count(groupCount, 'group', 'groups')] : []),
		`${colCount} × ${rowCount} cells`,
		...(polygonCount ? [count(polygonCount, 'polygon', 'polygons')] : []),
		...(mapData.styleList?.length ? [count(mapData.styleList.length, 'style', 'styles')] : []),
		...(mapData.noteList?.length ? [count(mapData.noteList.length, 'note', 'notes')] : []),
	];
}
