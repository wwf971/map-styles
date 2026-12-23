import { mapBlockDataNormalize } from '../map-block/MapBlockData';
import { demoDrawingGet, demoMapRead, editorTemplateListGet } from '../portal/showcase/showcase-map.js';
import { t } from '../i18n/map-styles-i18n.js';

// The editor of the portal Showcase as the assistant works in it (doc/map-assistant.md#the-host):
// the host the tools are built over (map-assistant-tool.js). Its maps are the drafts of the reader,
// each kept in this browser or for the account (portal/showcase/ShowcaseEditorStore.js); what the editor shows is the state
// of the portal (ShowcaseStore.isEditorHome, the draft shown).
//
//   mapAssistantHostShowcaseBuild(pageGet) -> host
//     pageGet   () -> the page of the portal as it is now ({ editor, store, plan, service, topic })
//
// A template is named `template:{object}|{map}`; a map of the reader by the id of its draft.

const TEMPLATE_PREFIX = 'template:';

export function mapAssistantHostShowcaseBuild(pageGet) {
	const editorGet = () => pageGet().editor;
	const templateListGet = () => editorTemplateListGet(pageGet()).map((template) => ({ id: `${TEMPLATE_PREFIX}${template.object ?? ''}|${template.map}`, name: template.name || template.map, object: template.object ?? '', map: template.map }));
	const shownIs = (id) => !pageGet().store.isEditorHome && editorGet().draftIdShown === id;
	const host = {
		placeGet: () => (pageGet().store.isEditorHome || !editorGet().draftShown ? 'home' : 'map'),
		mapListGet: () => editorGet().draftList.map((draft) => ({
			id: draft.id,
			name: editorGet().labelOf(draft) || '',
			isShown: shownIs(draft.id),
			isDirty: editorGet().isDirtyOf(draft.id),
			timeSaved: draft.timeChanged,
			fromName: draft.from?.name || draft.from?.map || '',
		})),
		templateListGet: () => templateListGet().map(({ id, name }) => ({ id, name })),
		mapShownIdGet: () => editorGet().draftIdShown,
		mapDataGet: (id) => editorGet().dataGet(id),
		mapStoreGet: (id) => editorGet().editorStoreEnsure(id),
		// a copy of a map of the page is drawn as the page draws that map
		drawingGet: (id) => demoDrawingGet(pageGet(), '', editorGet().draftGet(id)?.from?.map ?? ''),
		mapOpen: (id) => {
			if (!editorGet().draftGet(id)) return { code: -3, message: `there is no map with the id ${id}` };
			editorGet().draftShow(id);
			pageGet().store.editorHomeSet(false);
			return { code: 0 };
		},
		homeOpen: () => {
			pageGet().store.editorHomeSet(true);
			return { code: 0 };
		},
		mapCreate: ({ name = '', from = 'blank', data = null }) => {
			const editor = editorGet();
			let id = '';
			if (from === 'data') {
				if (!data) return { code: -1, message: 'no map was given' };
				id = editor.draftAdd({ ...data, label: name || data.label || t('New map') }, null);
			} else if (from === 'blank' || !from) {
				id = editor.draftBlankCreate(name || t('New map'));
			} else if (from.startsWith(TEMPLATE_PREFIX)) {
				const template = templateListGet().find((one) => one.id === from);
				if (!template) return { code: -3, message: `there is no template ${from} (mapList lists the templates)` };
				const read = demoMapRead(pageGet(), { object: template.object, map: template.map });
				if (read.status !== 'done') return { code: -4, message: read.status === 'loading' ? `the template ${template.name} is still being read: try again in a moment` : read.message || `the template ${template.name} was not read` };
				const origin = { object: template.object, map: read.asset.key, name: template.name };
				// with a name of its own it is a new map; without one, the copy made before is shown while unchanged
				id = name ? editor.draftAdd({ ...mapBlockDataNormalize(read.data), label: name }, origin) : editor.draftFromMap(read.data, origin);
			} else {
				const draft = editor.draftGet(from);
				const dataFrom = editor.dataGet(from);
				if (!draft || !dataFrom) return { code: -3, message: `there is no map or template with the id ${from} (mapList lists both)` };
				id = name ? editor.draftAdd({ ...mapBlockDataNormalize(dataFrom), label: name }, draft.from) : editor.draftDuplicate(from);
			}
			if (!id) return { code: -1, message: 'the map was not made' };
			pageGet().store.editorHomeSet(false);
			return { code: 0, data: { id } };
		},
		mapDelete: (id) => {
			if (!editorGet().draftGet(id)) return { code: -3, message: `there is no map with the id ${id}` };
			editorGet().draftDelete(id);
			return { code: 0 };
		},
		mapSave: (id) => {
			if (!editorGet().draftGet(id)) return { code: -3, message: `there is no map with the id ${id}` };
			editorGet().draftSave(id);
			return { code: 0 };
		},
		stageGet: () => editorGet().stageControl,
	};
	return host;
}
