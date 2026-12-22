import { mapBlockAssetRead, mapBlockDrawingRead } from '../../map-block/MapBlockObject.js';
import { t, tData } from '../../i18n/map-styles-i18n.js';

// The maps of the portal Showcase as its parts read them (doc/map-styles-showcase.md): a map a
// demonstration names (an asset of a frontend object), or a map of the reader's (a draft of the
// editor, ShowcaseEditorStore.js).
//
//   a reference   { object, map }   an asset of the object (object '' or absent: the object providing the portal)
//                 { draft }         a draft of the editor, by its id

// the api of the object a demonstration names, or of the one providing the portal
export function demoServiceGet(page, demo) {
	return demo.object ? page.service.otherGet(demo.object) : page.service;
}

// how a map is drawn on the page (map-block/MapBlockDrawing.ts): the drawing the demonstration
// names, else the one the page gives the map (plan.drawingByMap, by the key of the map). The
// drawings are assets of the object providing the portal: the page is what shows the maps, so the
// page says how. null: plainly (none named, "-", or not read yet)
export function demoDrawingGet(page, drawingRef, mapKey) {
	const ref = drawingRef || page.plan?.drawingByMap?.[mapKey] || '';
	// "-": none on purpose (the map as it is by itself)
	return ref && ref !== '-' ? mapBlockDrawingRead(page.service, ref).data : null;
}

// the map of a demonstration: { status, data, asset, service, drawing, message }; a draft is read from the editor
export function demoMapRead(page, demo, mapRef = demo.map) {
	if (demo.draft) {
		const data = page.editor.dataGet(demo.draft);
		if (!data) return { status: 'error', message: t('That map of yours was deleted'), service: null };
		const from = page.editor.draftGet(demo.draft)?.from;
		// a copy of a map of the page is drawn as that map is
		return { status: 'done', data, asset: { key: draftFileKeyGet(data, from) }, service: null, draftId: demo.draft, drawing: demoDrawingGet(page, demo.drawing, from?.map ?? '') };
	}
	const service = demoServiceGet(page, demo);
	const asset = service?.assetGet?.(mapRef);
	if (!asset) {
		// no such map, or the object not read yet: only an object that is read can say which
		const objectStatus = service?.object?.status;
		const isObjectRead = objectStatus === 'done' || objectStatus === 'error' || objectStatus === 'missing';
		return { status: isObjectRead ? 'error' : 'loading', message: t('No map {map} in {object}', { map: mapRef, object: service?.object?.name || demo.object || t('the object') }), service };
	}
	const read = mapBlockAssetRead(service, asset.key);
	return { ...read, asset, service, drawing: demoDrawingGet(page, demo.drawing, asset.key) };
}

// a map's name as a file name (of its data, its component, its image): the latin letters and digits
// of its label, else the fallback
export function mapFileKeyGet(label, fallback = 'map') {
	const key = String(label ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
	return /[a-z]/.test(key) ? key : fallback;
}

// the file name of a draft of the editor: of its label, else of the map it was copied from, else my-map
export function draftFileKeyGet(data, from) {
	return mapFileKeyGet(data?.label, from?.map || 'my-map');
}

// what the map a draft was copied from is called: as it was named when the copy was made, else (a
// draft kept for an account comes back with what it was copied from, not with its name) as the page
// names that map now, else its key
export function draftFromNameGet(page, from) {
	if (!from) return '';
	if (from.name) return from.name;
	const choice = demoMapChoiceListGet(page).find((one) => one.object === (from.object || '') && one.map === from.map);
	return choice?.name || from.map;
}

// its width over its height
export function mapAspectGet(mapData) {
	const grid = mapData.grid;
	return ((grid.colEnd - grid.colStart + 1) * grid.cellAspectRatio.width) / ((grid.rowEnd - grid.rowStart + 1) * grid.cellAspectRatio.height);
}

// every map a demonstration of the page shows, a variant counting as one: { object, map, demo,
// variant?, name } in the order of the plan, each once. Its name is the title of a demonstration of
// the map itself (kind map, with its variant); a demonstration of another kind (a component, the way
// into the editor) is titled for what it does, so a map shown only there is named as it names itself
export function demoMapChoiceListGet(page) {
	const choiceList = [];
	const add = (object, map, demo, variant = null) => {
		if (!map) return;
		const isOfMap = demo.kind === 'map';
		const name = !isOfMap ? '' : variant ? `${tData(demo, 'title')} · ${tData(variant, 'label')}` : tData(demo, 'title');
		const choiceSame = choiceList.find((choice) => choice.object === object && choice.map === map);
		if (choiceSame) {
			if (isOfMap && !choiceSame.isOfMap) Object.assign(choiceSame, { demo, variant, name, isOfMap });
			return;
		}
		choiceList.push({ object, map, demo, variant, name, isOfMap });
	};
	for (const topic of page.plan.topicList) {
		for (const demo of topic.demoList) {
			if (demo.variantList) for (const variant of demo.variantList) add(variant.object || demo.object || '', variant.map, demo, variant);
			else add(demo.object || '', demo.map, demo);
		}
	}
	for (const choice of choiceList) {
		if (!choice.name) choice.name = demoServiceGet(page, { object: choice.object })?.assetGet?.(choice.map)?.name || choice.map;
	}
	return choiceList;
}

// the maps the editor offers to start a map from (doc/map-styles-showcase.md#the-editor): the
// templateList of the topic of kind editor, else every map the page shows
export function editorTemplateListGet(page) {
	const choiceList = demoMapChoiceListGet(page);
	const topic = page.topic?.kind === 'editor' ? page.topic : page.plan.topicList.find((one) => one.kind === 'editor');
	if (!topic?.templateList) return choiceList;
	return topic.templateList.map((ref) => choiceList.find((choice) => choice.object === ref.object && choice.map === ref.map) ?? { ...ref, demo: null, variant: null, name: '' });
}
