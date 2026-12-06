import { makeAutoObservable, observable } from 'mobx';
import { createMapBlockStore } from '../../map-block/MapBlockStore';
import { mapBlockDataNewBuild, mapBlockDataNormalize, mapBlockDataTextBuild, mapBlockDataTextParse } from '../../map-block/MapBlockData';

// The maps a reader makes in the editor of the portal Showcase (doc/map-styles-showcase.md#the-editor):
// drafts, each a map of its own, started blank or from a copy of a map of the page, and kept in this
// browser only (the page is a static site: nothing is written anywhere else). A draft is taken home
// as data, as a component in one file, or as an image.
//
//   draft   { id, text (the map, tight json), from: { object, map, name } | null, timeCreated, timeChanged }
//
// Each draft shown gets a store of the editor (MapBlockStore), made when it is first shown and kept
// for the visit, so that undo, and changes not saved yet, are still there after another draft was
// looked at. A change is the editor's until it is saved (Save, Ctrl/⌘+S): the draft keeps the map as
// last saved, and only that reaches the browser. Revert takes the editor back to it.

const STORAGE_KEY = 'map-styles.showcase.draftList';
// a draft whose text is longer is not kept in the browser (a map is some kilobytes)
const DRAFT_TEXT_MAX = 400_000;

const idNew = () => {
	for (;;) {
		const id = Math.random().toString(36).slice(2, 12);
		if (/^[a-z]/.test(id)) return id;
	}
};

function storageRead() {
	try {
		const text = globalThis.localStorage?.getItem(STORAGE_KEY);
		if (!text) return { draftList: [], draftIdShown: '', isAvailable: Boolean(globalThis.localStorage) };
		const stored = JSON.parse(text);
		const draftList = (Array.isArray(stored?.draftList) ? stored.draftList : [])
			.filter((draft) => typeof draft?.id === 'string' && typeof draft.text === 'string' && mapBlockDataTextParse(draft.text).code === 0)
			.map((draft) => ({ id: draft.id, text: draft.text, from: draft.from ?? null, timeCreated: Number(draft.timeCreated) || Date.now(), timeChanged: Number(draft.timeChanged) || Date.now() }));
		return { draftList, draftIdShown: typeof stored?.draftIdShown === 'string' ? stored.draftIdShown : '', isAvailable: true };
	} catch {
		return { draftList: [], draftIdShown: '', isAvailable: false };
	}
}

// a label no draft has yet: the label itself, else the label and a number
export function draftLabelFree(label, labelList) {
	const labelSet = new Set(labelList);
	if (!labelSet.has(label)) return label;
	for (let index = 2; ; index += 1) {
		if (!labelSet.has(`${label} ${index}`)) return `${label} ${index}`;
	}
}

export class ShowcaseEditorStore {
	draftList = [];
	draftIdShown = '';
	// the browser keeps the drafts (false: they last for this visit only)
	isStorageAvailable = true;
	// the draft deleted last, which can be brought back while the page is open
	draftDeleted = null;
	// the stores of the editor by draft, made as a draft is shown (an action, never while drawing), so
	// that what lists a draft sees its store arrive and then whether it has changes not saved
	editorStoreById = new Map();

	constructor() {
		const stored = storageRead();
		this.draftList = stored.draftList;
		this.draftIdShown = stored.draftList.some((draft) => draft.id === stored.draftIdShown) ? stored.draftIdShown : stored.draftList[0]?.id ?? '';
		this.isStorageAvailable = stored.isAvailable;
		makeAutoObservable(this, { editorStoreById: observable.shallow }, { autoBind: true });
		if (this.draftIdShown) this.editorStoreEnsure(this.draftIdShown);
	}

	get draftShown() {
		return this.draftList.find((draft) => draft.id === this.draftIdShown) ?? null;
	}

	draftGet(draftId) {
		return this.draftList.find((draft) => draft.id === draftId) ?? null;
	}

	// the map of a draft as it is now: the editor's when it is open, else as kept
	dataGet(draftId) {
		const editorStore = this.editorStoreById.get(draftId);
		if (editorStore) return editorStore.data;
		const draft = this.draftGet(draftId);
		if (!draft) return null;
		const read = mapBlockDataTextParse(draft.text);
		return read.code === 0 ? read.data : null;
	}

	// the store of the editor of a draft (made when the draft was shown)
	editorStoreGet(draftId) {
		return this.editorStoreById.get(draftId) ?? null;
	}

	// the store of the editor of a draft, made the first time the draft is shown
	editorStoreEnsure(draftId) {
		const draft = this.draftGet(draftId);
		if (!draft) return null;
		let editorStore = this.editorStoreById.get(draftId);
		if (editorStore) return editorStore;
		const read = mapBlockDataTextParse(draft.text);
		editorStore = createMapBlockStore(read.code === 0 ? read.data : mapBlockDataNewBuild('Map'));
		editorStore.setMode('edit');
		this.editorStoreById.set(draftId, editorStore);
		return editorStore;
	}

	// the editor of a draft has changes not saved
	isDirtyOf(draftId) {
		return this.editorStoreById.get(draftId)?.isDirty === true;
	}

	// some draft has changes not saved (asked when the page is left)
	isAnyDirty() {
		return [...this.editorStoreById.values()].some((editorStore) => editorStore.isDirty);
	}

	// the map of the editor as the draft's: kept in the browser, the time of the save its time
	draftSave(draftId) {
		const draft = this.draftGet(draftId);
		const editorStore = this.editorStoreById.get(draftId);
		if (!draft || !editorStore) return;
		const text = editorStore.dataTextTight;
		editorStore.markSaved(text);
		if (draft.text === text) return;
		draft.text = text;
		draft.timeChanged = Date.now();
		this.persist();
	}

	// the editor back to the map as last saved (the steps of undo go with it, as in a document)
	draftRevert(draftId) {
		const draft = this.draftGet(draftId);
		const editorStore = this.editorStoreById.get(draftId);
		if (!draft || !editorStore) return;
		const read = mapBlockDataTextParse(draft.text);
		if (read.code === 0) editorStore.setData(read.data);
	}

	draftShow(draftId) {
		if (!this.draftGet(draftId)) return;
		this.draftIdShown = draftId;
		this.editorStoreEnsure(draftId);
		this.persist();
	}

	// a new draft, first in the list and shown
	draftAdd(mapData, from = null) {
		const data = mapBlockDataNormalize(mapData);
		data.label = draftLabelFree(data.label || 'Map', this.draftList.map((draft) => this.labelOf(draft)));
		const now = Date.now();
		const draft = { id: idNew(), text: mapBlockDataTextBuild(data, 'tight'), from, timeCreated: now, timeChanged: now };
		this.draftList.unshift(draft);
		this.draftIdShown = draft.id;
		this.editorStoreEnsure(draft.id);
		this.draftDeleted = null;
		this.persist();
		return draft.id;
	}

	// a blank map: a grid with a group and two blocks on it, so that there is something to move at once
	draftBlankCreate(label) {
		return this.draftAdd(mapBlockDataNewBuild(label));
	}

	// a copy of a map of the page. Opened again from the same map, the draft made from it before is
	// shown while nothing was changed in it, so that looking twice does not make two
	draftFromMap(mapData, from) {
		const text = mapBlockDataTextBuild(mapBlockDataNormalize(mapData), 'tight');
		const draftSame = this.draftList.find((draft) => draft.from && from && draft.from.object === from.object && draft.from.map === from.map && this.textUnchanged(draft, text));
		if (draftSame) {
			this.draftShow(draftSame.id);
			return draftSame.id;
		}
		return this.draftAdd(mapData, from);
	}

	// a draft as made from a map: the same map, but for the label a draft may have been given to tell it apart
	textUnchanged(draft, textFrom) {
		const read = mapBlockDataTextParse(draft.text);
		const readFrom = mapBlockDataTextParse(textFrom);
		if (read.code !== 0 || readFrom.code !== 0) return false;
		return mapBlockDataTextBuild({ ...read.data, label: '' }, 'tight') === mapBlockDataTextBuild({ ...readFrom.data, label: '' }, 'tight');
	}

	// a map read from a file of the reader's (its json): { code, message? }
	draftFromText(text, fileName = '') {
		const read = mapBlockDataTextParse(text);
		if (read.code !== 0) return { code: -1, message: read.message || 'Not a block map' };
		if (!read.data.label && fileName) read.data.label = fileName.replace(/\.json$/i, '');
		this.draftAdd(read.data, null);
		return { code: 0 };
	}

	draftDuplicate(draftId) {
		const data = this.dataGet(draftId);
		const draft = this.draftGet(draftId);
		if (!data || !draft) return;
		this.draftAdd(data, draft.from);
	}

	draftDelete(draftId) {
		const index = this.draftList.findIndex((draft) => draft.id === draftId);
		if (index < 0) return;
		// what Undo brings back is the map as saved: changes not saved go with the deletion
		const [draft] = this.draftList.splice(index, 1);
		this.draftDeleted = { draft: { ...draft }, index };
		this.editorStoreById.delete(draftId);
		if (this.draftIdShown === draftId) this.draftIdShown = this.draftList[Math.min(index, this.draftList.length - 1)]?.id ?? '';
		if (this.draftIdShown) this.editorStoreEnsure(this.draftIdShown);
		this.persist();
	}

	draftDeleteUndo() {
		if (!this.draftDeleted) return;
		const { draft, index } = this.draftDeleted;
		this.draftList.splice(Math.min(index, this.draftList.length), 0, draft);
		this.draftIdShown = draft.id;
		this.editorStoreEnsure(draft.id);
		this.draftDeleted = null;
		this.persist();
	}

	draftDeletedForget() {
		this.draftDeleted = null;
	}

	// what a draft is called: the label of its map
	labelOf(draft) {
		const editorStore = this.editorStoreById.get(draft.id);
		if (editorStore) return editorStore.data.label;
		const read = mapBlockDataTextParse(draft.text);
		return read.code === 0 ? read.data.label : '';
	}

	persist() {
		const draftList = this.draftList.filter((draft) => draft.text.length <= DRAFT_TEXT_MAX);
		try {
			globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify({ draftList, draftIdShown: this.draftIdShown }));
			this.isStorageAvailable = Boolean(globalThis.localStorage);
		} catch {
			this.isStorageAvailable = false;
		}
	}
}
