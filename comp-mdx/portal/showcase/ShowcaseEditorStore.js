import { comparer, makeAutoObservable, observable, reaction, runInAction } from 'mobx';
import { createMapBlockStore } from '../../map-block/MapBlockStore';
import { mapBlockDataNewBuild, mapBlockDataNormalize, mapBlockDataTextBuild, mapBlockDataTextParse } from '../../map-block/MapBlockData';
import { MAP_BLOCK_KIND_MAP, mapBlockAssetListGet } from '../../map-block/MapBlockObject.js';
import { KEEP_PLACE_ACCOUNT, KEEP_PLACE_BROWSER } from '../../keep/map-styles-keep.js';

// The maps a reader makes in the editor of the portal Showcase (doc/map-styles-showcase.md#the-editor):
// drafts, each a map of its own, started blank or from a copy of a map of the page. A draft is
// taken home as data, as a component in one file, or as an image.
//
//   draft   { id, place, text (the map, tight json), from: { object, map, name } | null, timeCreated, timeChanged }
//
// WHERE A DRAFT IS KEPT (draft.place, doc/map-styles-keep.md) is one of two places, and each draft
// says which:
//   browser   in this browser only (its local storage): nothing of it is sent anywhere to be kept.
//             The only place of a page that is a static site, and of whoever is not signed in
//   account   for the account the reader acts as: an asset of kind map in the partition `real`
//             ("My maps") of the object providing the portal, where the page keeps that partition
//             at a storage point it reaches itself (the product: the storage service of the backend,
//             a space of the account). There again on every device the account signs in on, and
//             what another page of the account changes is taken in here
// Which places there are is the page's and the session's, never typed by the reader:
//   a page without that storage point            browser
//   a page with it, nobody signed in             browser (the account is offered: signing in opens it)
//   a page with it, a person signed in           both: the maps of this browser beside the account's.
//                                                a new map is the account's
//   a page with it, used through a shared link   the maps of that account alone
//
// A DRAFT MOVES FROM ONE PLACE TO THE OTHER (draftMove), for a person signed in: it is written where
// it goes first, and taken away where it was only once that is done, so it is kept in one place
// alone afterwards and never in none. The draft, its editor and the steps of undo are the same
// before and after: what the page holds is what goes on being used, nothing is read back from the
// place it went to. A move cut short (the page closed in the middle) leaves the map in both places:
// read again, the copy of the browser gives way when the two are the same, and is listed as a map
// of its own when they differ.
//
// Each draft shown gets a store of the editor (MapBlockStore), made when it is first shown and kept
// for the visit, so that undo, and changes not saved yet, are still there after another draft was
// looked at. A change is the editor's until it is saved (Save, Ctrl/⌘+S): the draft keeps the map as
// last saved, and only that is kept. Revert takes the editor back to it.
//
// WHO ONLY READS (the account is acted as through a link that only reads, or its partition cannot
// be written now) sees the maps of the account, each in the editor without its ways to change it:
// every function that would keep something for the account does nothing then, whatever calls it.
//
//   new ShowcaseEditorStore({ service?, accessGet?, isLinkGet? })
//     service     the api of the object providing the portal (config.objectFrontend); without it
//                 the maps are kept in the browser
//     accessGet   () -> full | edit | read | none: what the reader may do as the account they act
//                 as (the auth layer of the page). none: nobody is acted as
//     isLinkGet   () -> the account is acted as through a link somebody shared

const STORAGE_KEY = 'map-styles.showcase.draftList';
// the draft shown, of either place
const STORAGE_KEY_SHOWN = 'map-styles.showcase.shown';
// a draft whose text is longer is not kept in the browser (a map is some kilobytes)
const DRAFT_TEXT_MAX = 400_000;

export const DRAFT_PLACE_BROWSER = KEEP_PLACE_BROWSER;
export const DRAFT_PLACE_ACCOUNT = KEEP_PLACE_ACCOUNT;
// the partition of the object the maps of an account are the assets of
export const DRAFT_PARTITION = 'real';
// what a storage point the page reaches itself says of where its driver runs
const DRIVER_PLACE_PAGE = 'page';
const FROM_SELF = '-';
const OBJECT_REF_PREFIX = 'frontend:';

// what the page says of the account as a place: not known yet, no such place, nobody acted as, open
const ACCOUNT_UNKNOWN = '';
const ACCOUNT_NONE = 'none';
const ACCOUNT_CLOSED = 'closed';
const ACCOUNT_OPEN = 'open';

// why a draft does not move to a place now (moveRefusalGet): worded where it is shown
export const MOVE_REFUSAL_SIGNED_OUT = 'signedOut';
export const MOVE_REFUSAL_NO_ACCOUNT = 'noAccount';
export const MOVE_REFUSAL_MOVING = 'moving';
export const MOVE_REFUSAL_ACCOUNT_READ_ONLY = 'accountReadOnly';
export const MOVE_REFUSAL_STORAGE_NONE = 'storageNone';
export const MOVE_REFUSAL_TOO_LARGE = 'tooLarge';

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
			.map((draft) => ({ id: draft.id, place: DRAFT_PLACE_BROWSER, text: draft.text, from: draft.from ?? null, timeCreated: Number(draft.timeCreated) || Date.now(), timeChanged: Number(draft.timeChanged) || Date.now() }));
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

// The paths of the asset of a draft kept for an account: where it lies, and, for a copy of a map
// of the page, the map it is a copy of. An asset is found by its paths, so what it was copied from
// is one of them (/real/from/{object, or - for the object of the portal}/{map}/{id}) and comes back
// with the asset on another device: a copy is drawn as the page draws the map it came from.
export function draftPathListBuild(draftId, from) {
	const objectId = String(from?.object ?? '').replace(OBJECT_REF_PREFIX, '') || FROM_SELF;
	return [
		`/${DRAFT_PARTITION}/map/${draftId}`,
		...(from?.map ? [`/${DRAFT_PARTITION}/from/${objectId}/${from.map}/${draftId}`] : []),
	];
}

export function draftFromOfPathList(pathList) {
	const prefix = `/${DRAFT_PARTITION}/from/`;
	const path = (pathList ?? []).find((one) => typeof one === 'string' && one.startsWith(prefix));
	if (!path) return null;
	const [objectId, map] = path.slice(prefix.length).split('/');
	if (!objectId || !map) return null;
	return { object: objectId === FROM_SELF ? '' : `${OBJECT_REF_PREFIX}${objectId}`, map, name: '' };
}

// a time of an asset item (20261207_10300000+09: local, to 10 ms, its zone in hours) -> unix ms; 0 for none
export function draftTimeMsOf(time) {
	if (typeof time === 'number') return time;
	const match = /^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})(\d{2})?([+-]\d{2})?/.exec(String(time ?? ''));
	if (!match) return 0;
	const [, year, month, day, hour, minute, second, centi = '0', zone = '+00'] = match;
	return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour) - Number(zone), Number(minute), Number(second), Number(centi) * 10);
}

// when an asset item was made, and when it was last written (its last event, else its last version)
function itemTimeGet(item) {
	const timeCreated = draftTimeMsOf(item?.timeCreated);
	const lastOf = (list) => (Array.isArray(list) && list.length ? draftTimeMsOf(list[list.length - 1]?.time) : 0);
	return { timeCreated, timeChanged: Math.max(lastOf(item?.eventList), lastOf(item?.versionList), timeCreated) };
}

export class ShowcaseEditorStore {
	// the drafts kept in this browser, and those kept for the account: listed together (draftList)
	browserDraftList = [];
	accountDraftList = [];
	draftIdShown = '';
	// what the page says of the account as a place: '' until it says (the object is being read)
	accountState = ACCOUNT_UNKNOWN;
	// the maps of the account are being read
	isLoading = false;
	// the browser keeps the drafts (false: they last for this visit only)
	isStorageAvailable = true;
	// what was last not kept or not moved, and why (null when everything was): { draftId, message, kind: keep | move }
	keepProblem = null;
	// the drafts being moved to another place, by their id: the place each goes to
	movingById = new Map();
	// the draft deleted last, which can be brought back while the page is open
	draftDeleted = null;
	// the draft whose name is being typed in the head of the editor ('' when none)
	renameDraftId = '';
	// the stores of the editor by draft, made as a draft is shown (an action, never while drawing), so
	// that what lists a draft sees its store arrive and then whether it has changes not saved
	editorStoreById = new Map();
	// the control of the stage of the map drawn in the editor now (map-block/MapBlockStageView.ts):
	// what reads and sets its viewport by code (the assistant). null while no map is drawn
	stageControl = null;

	constructor({ service = null, accessGet, isLinkGet } = {}) {
		this.service = service;
		this.accessGet = typeof accessGet === 'function' ? accessGet : () => 'full';
		this.isLinkGet = typeof isLinkGet === 'function' ? isLinkGet : () => false;
		// the drafts whose asset is being made (not in the object yet), and those being written:
		// what the object says of them meanwhile is not taken in
		this.makingIdSet = new Set();
		this.writingCountById = new Map();
		this.keepChainById = new Map();
		this.disposeList = [];
		this.accountDispose = null;
		makeAutoObservable(this, {
			service: false, accessGet: false, isLinkGet: false, makingIdSet: false, writingCountById: false, keepChainById: false, disposeList: false, accountDispose: false,
			editorStoreById: observable.shallow, stageControl: false,
		}, { autoBind: true });
		// the drafts of this browser, and the draft that was shown
		const stored = storageRead();
		this.browserDraftList = stored.draftList;
		this.isStorageAvailable = stored.isAvailable;
		this.draftIdShown = this.shownRememberedGet() || stored.draftIdShown;
		// the account, once the object says how its partition is kept, and whenever somebody signs in or out
		this.disposeList.push(reaction(() => this.accountAsked, (state) => this.accountStateTake(state), { fireImmediately: true }));
		// what another tab of this browser kept is taken in
		if (typeof globalThis.addEventListener === 'function' && typeof globalThis.removeEventListener === 'function') {
			const storageHandle = (event) => {
				if (event.key === STORAGE_KEY) this.browserTake(storageRead());
			};
			globalThis.addEventListener('storage', storageHandle);
			this.disposeList.push(() => globalThis.removeEventListener('storage', storageHandle));
		}
	}

	dispose() {
		for (const dispose of this.disposeList) dispose();
		this.disposeList = [];
		this.accountDispose?.();
		this.accountDispose = null;
	}

	stageControlSet(control) {
		this.stageControl = control;
	}

	// ------------------------------------------------------------ where they are kept

	// what the page says of the account as a place: '' while the object is not read yet
	get accountAsked() {
		const service = this.service;
		if (!service) return ACCOUNT_NONE;
		const status = service.object?.status;
		if (status !== 'found') return status === 'missing' || status === 'error' ? ACCOUNT_NONE : ACCOUNT_UNKNOWN;
		const partition = (service.partitionList ?? []).find((one) => one.id === DRAFT_PARTITION);
		if (partition?.storage?.driverPlace !== DRIVER_PLACE_PAGE) return ACCOUNT_NONE;
		const access = this.accessGet();
		return access === 'full' || access === 'edit' || access === 'read' ? ACCOUNT_OPEN : ACCOUNT_CLOSED;
	}

	// the page has said where the maps are kept
	get isReady() {
		return this.accountState !== ACCOUNT_UNKNOWN;
	}

	// the page has accounts to keep maps for (somebody may have to sign in first)
	get isAccountOffered() {
		return this.accountState === ACCOUNT_OPEN || this.accountState === ACCOUNT_CLOSED;
	}

	// an account is acted as: its maps are listed
	get isAccountOpen() {
		return this.accountState === ACCOUNT_OPEN;
	}

	// the maps of this browser are listed: not while the tab uses an account through a shared link
	get isBrowserShown() {
		return !this.isLinkGet();
	}

	// the drafts listed: those of this browser and those of the account, the latest made first
	get draftList() {
		const list = [...(this.isBrowserShown ? this.browserDraftList : []), ...this.accountDraftList];
		return list.sort((a, b) => b.timeCreated - a.timeCreated || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
	}

	// why nothing is kept for the account now ('' when it is, and when no account is acted as): the
	// account is only read, or its partition cannot be written
	get accountReadOnlyReason() {
		if (!this.isAccountOpen) return '';
		if (this.accessGet() === 'read') return 'This link only reads';
		return this.service?.partitionWriteUnavailableReasonGet?.(DRAFT_PARTITION) || '';
	}

	// where a new map is kept: for the account where one is acted as and takes it, else in this
	// browser; '' where nothing can be made (the maps of an account that is only read)
	get placeNew() {
		if (this.isAccountOpen && !this.accountReadOnlyReason) return DRAFT_PLACE_ACCOUNT;
		return this.isBrowserShown ? DRAFT_PLACE_BROWSER : '';
	}

	// why nothing is made here ('' when a map can be)
	get readOnlyReason() {
		return this.placeNew ? '' : this.accountReadOnlyReason || 'Nothing is kept here';
	}

	// nothing is made here: every map listed is only read
	get isReadOnly() {
		return this.placeNew === '';
	}

	// a draft is only read here: one of an account that is only read, or cannot be written now
	isReadOnlyOf(draftId) {
		const draft = this.draftGet(draftId);
		return Boolean(draft) && draft.place === DRAFT_PLACE_ACCOUNT && this.accountReadOnlyReason !== '';
	}

	// the reader moves maps between this browser and the account: a person signed in
	get isMoveOffered() {
		return this.isAccountOpen && this.isBrowserShown && this.accessGet() === 'full';
	}

	accountStateTake(state) {
		if (!state || state === this.accountState) return;
		const wasOpen = this.accountState === ACCOUNT_OPEN;
		this.accountState = state;
		if (state === ACCOUNT_OPEN && !wasOpen) {
			// the maps of the partition, taken in as the object reads them, and again whenever it says
			// something else of them (another page of the account wrote one)
			this.isLoading = true;
			this.accountDispose = reaction(() => this.accountAssetListGet(), (assetList) => this.accountTake(assetList), { fireImmediately: true, equals: comparer.structural });
		} else if (state !== ACCOUNT_OPEN && wasOpen) {
			// nobody is acted as any more (signed out, the link left): the maps of the account leave the page
			this.accountDispose?.();
			this.accountDispose = null;
			for (const draft of this.accountDraftList) this.editorStoreById.delete(draft.id);
			this.accountDraftList = [];
			this.isLoading = false;
			this.movingById.clear();
			if (this.draftDeleted?.draft.place === DRAFT_PLACE_ACCOUNT) this.draftDeleted = null;
			this.keepProblem = null;
		}
		this.shownEnsure();
	}

	// the draft shown is one of those listed, and has its editor: the one remembered, else the first.
	// while the maps of the account are being read, a draft remembered may still be among them
	shownEnsure() {
		if (!this.draftGet(this.draftIdShown)) {
			if (this.isLoading || !this.isReady) return;
			this.draftIdShown = this.draftList[0]?.id ?? '';
		}
		if (this.draftIdShown) this.editorStoreEnsure(this.draftIdShown);
	}

	// ------------------------------------------------- the maps of this browser, read again

	// what this browser keeps now, as another tab wrote it: taken in, but for a map with changes not
	// saved here and one being moved here
	browserTake(stored) {
		if (!stored.isAvailable) return;
		const heldById = new Map(this.browserDraftList.map((draft) => [draft.id, draft]));
		const nextList = stored.draftList.map((one) => {
			const held = heldById.get(one.id);
			if (!held) return one;
			heldById.delete(one.id);
			if (held.text !== one.text) {
				const editorStore = this.editorStoreById.get(held.id);
				if (!editorStore || !editorStore.isDirty) {
					held.text = one.text;
					held.timeChanged = one.timeChanged;
					const read = mapBlockDataTextParse(one.text);
					if (editorStore && read.code === 0) editorStore.setData(read.data);
				}
			}
			return held;
		});
		// those the browser keeps no more (deleted, or moved to the account, in another tab)
		for (const gone of heldById.values()) {
			if (this.movingById.has(gone.id)) nextList.push(gone);
			else if (!this.accountDraftList.some((draft) => draft.id === gone.id)) this.editorStoreById.delete(gone.id);
		}
		// one the account lists already is the account's
		this.browserDraftList = nextList.filter((one) => !this.accountDraftList.some((draft) => draft.id === one.id) || this.movingById.has(one.id));
		this.shownEnsure();
	}

	// ------------------------------------------------- the maps of the account, read

	// what the object holds now: each map of the partition, with its text as far as it is read
	accountAssetListGet() {
		const service = this.service;
		return mapBlockAssetListGet(service, DRAFT_PARTITION).filter((asset) => asset.status === 'found').map((asset) => {
			const read = service.assetTextGet(asset.key);
			return {
				id: asset.key, pathList: [...(asset.pathList ?? [])], status: read.status,
				text: read.status === 'done' ? read.text : '',
				...itemTimeGet(asset.item),
			};
		});
	}

	accountTake(assetList) {
		const assetById = new Map(assetList.map((asset) => [asset.id, asset]));
		const draftList = [];
		// the drafts there are, as the object has them now; one being made or moved here is as the page has it
		for (const draft of this.accountDraftList) {
			const asset = assetById.get(draft.id);
			assetById.delete(draft.id);
			if (this.movingById.has(draft.id)) {
				draftList.push(draft);
				continue;
			}
			if (!asset) {
				if (this.makingIdSet.has(draft.id)) draftList.push(draft);
				else this.editorStoreById.delete(draft.id);
				continue;
			}
			// written elsewhere: taken in, unless it is being written here, or has changes not saved here
			const isWritingHere = (this.writingCountById.get(draft.id) ?? 0) > 0;
			if (asset.status === 'done' && !isWritingHere && asset.text !== draft.text && mapBlockDataTextParse(asset.text).code === 0) {
				const editorStore = this.editorStoreById.get(draft.id);
				if (!editorStore || !editorStore.isDirty) {
					draft.text = asset.text;
					draft.timeChanged = asset.timeChanged || draft.timeChanged;
					// loaded into its editor: the map counts as saved there, and its steps of undo start again
					if (editorStore) editorStore.setData(mapBlockDataTextParse(asset.text).data);
				}
			}
			draftList.push(draft);
		}
		// those the object has and the list has not: read whole. one being moved to the account here
		// is still the browser's until the move is done
		const addList = [...assetById.values()]
			.filter((asset) => !this.movingById.has(asset.id) && asset.status === 'done' && mapBlockDataTextParse(asset.text).code === 0)
			.map((asset) => ({ id: asset.id, place: DRAFT_PLACE_ACCOUNT, text: asset.text, from: draftFromOfPathList(asset.pathList), timeCreated: asset.timeCreated || Date.now(), timeChanged: asset.timeChanged || Date.now() }));
		for (const added of addList) this.browserTwinResolve(added);
		this.accountDraftList = [...draftList, ...addList];
		this.isLoading = assetList.some((asset) => asset.status === 'loading');
		this.shownEnsure();
	}

	// a map the account has, that this browser keeps under the same id as well: a move that was cut
	// short. The same map: the copy of the browser gives way. Another map by now: the copy of the
	// browser is a map of its own from here on
	browserTwinResolve(accountDraft) {
		const index = this.browserDraftList.findIndex((draft) => draft.id === accountDraft.id);
		if (index < 0) return;
		const twin = this.browserDraftList[index];
		const editorStore = this.editorStoreById.get(twin.id);
		this.editorStoreById.delete(twin.id);
		if (twin.text === accountDraft.text && !editorStore?.isDirty) {
			this.browserDraftList.splice(index, 1);
			// the editor that was open on it goes on, on the map of the account
			if (editorStore) this.editorStoreById.set(accountDraft.id, editorStore);
		} else {
			const isShown = this.draftIdShown === twin.id;
			twin.id = idNew();
			if (editorStore) this.editorStoreById.set(twin.id, editorStore);
			if (isShown) this.draftIdShown = twin.id;
		}
		this.persist();
	}

	shownRememberedGet() {
		try {
			return String(globalThis.localStorage?.getItem(STORAGE_KEY_SHOWN) ?? '');
		} catch {
			return '';
		}
	}

	// ------------------------------------------------- the maps of the account, written

	// one thing kept at the account for a draft, after what was asked for it before: the asset of a
	// draft is made before it is written, and written before it is removed. What fails is said
	// (keepProblem), and the draft stays as it is here
	keepRun(draftId, run, { isMaking = false, kind = 'keep' } = {}) {
		if (isMaking) this.makingIdSet.add(draftId);
		this.writingCountById.set(draftId, (this.writingCountById.get(draftId) ?? 0) + 1);
		const step = async () => {
			let result;
			try {
				result = await run(this.service);
			} catch (error) {
				result = { code: -1, message: String(error?.message ?? error) };
			}
			runInAction(() => {
				if (isMaking) this.makingIdSet.delete(draftId);
				this.writingCountById.set(draftId, Math.max(0, (this.writingCountById.get(draftId) ?? 1) - 1));
				if (result?.code === 0) {
					if (this.keepProblem?.draftId === draftId) this.keepProblem = null;
				} else this.keepProblem = { draftId, message: result?.message || 'the map was not kept', kind };
			});
			return result;
		};
		const next = (this.keepChainById.get(draftId) ?? Promise.resolve()).then(step, step);
		this.keepChainById.set(draftId, next);
		return next;
	}

	// the asset of a draft, as it is made at the account
	assetInputOf(draft) {
		return { key: draft.id, kind: MAP_BLOCK_KIND_MAP, name: this.labelOfText(draft.text) || draft.id, pathList: draftPathListBuild(draft.id, draft.from), lang: 'json', text: draft.text, partition: DRAFT_PARTITION };
	}

	accountCreate(draft) {
		const input = { ...this.assetInputOf(draft), name: this.labelOf(draft) || draft.id };
		void this.keepRun(draft.id, (service) => service.assetCreate(input), { isMaking: true });
	}

	// ------------------------------------------------- a draft moved to the other place

	// why a draft does not move to a place now: '' when it does (a MOVE_REFUSAL_* otherwise)
	moveRefusalGet(draftId, placeTo) {
		const draft = this.draftGet(draftId);
		if (!draft || draft.place === placeTo) return '';
		if (!this.isAccountOffered) return MOVE_REFUSAL_NO_ACCOUNT;
		if (!this.isMoveOffered) return this.isAccountOpen ? MOVE_REFUSAL_ACCOUNT_READ_ONLY : MOVE_REFUSAL_SIGNED_OUT;
		if (this.movingById.has(draftId)) return MOVE_REFUSAL_MOVING;
		if (this.accountReadOnlyReason) return MOVE_REFUSAL_ACCOUNT_READ_ONLY;
		if (placeTo === DRAFT_PLACE_BROWSER) {
			if (!this.isStorageAvailable) return MOVE_REFUSAL_STORAGE_NONE;
			if (draft.text.length > DRAFT_TEXT_MAX) return MOVE_REFUSAL_TOO_LARGE;
		}
		return '';
	}

	// the place a draft is being moved to ('' when it is not being moved)
	movingToOf(draftId) {
		return this.movingById.get(draftId) ?? '';
	}

	// a draft moved to the other place -> { code, message }. It is the map as last saved that moves;
	// changes not saved stay in its editor, to be saved where the map is then. The draft and its
	// editor are the same afterwards: nothing is read back from where it went
	async draftMove(draftId, placeTo) {
		const draft = this.draftGet(draftId);
		if (!draft) return { code: -3, message: 'no such map' };
		if (draft.place === placeTo) return { code: 0, message: '' };
		const refusal = this.moveRefusalGet(draftId, placeTo);
		if (refusal) return { code: -8, message: refusal };
		this.movingById.set(draftId, placeTo);
		if (this.keepProblem?.draftId === draftId) this.keepProblem = null;
		let result;
		try {
			result = placeTo === DRAFT_PLACE_ACCOUNT ? await this.moveToAccount(draft) : await this.moveToBrowser(draft);
		} catch (error) {
			result = { code: -1, message: String(error?.message ?? error) };
		}
		runInAction(() => {
			this.movingById.delete(draftId);
			if (result.code !== 0) this.keepProblem = { draftId: draft.id, message: result.message || 'the map was not moved', kind: 'move' };
		});
		return result;
	}

	// to the account: its asset made of the map as saved, then the copy of the browser let go
	async moveToAccount(draft) {
		const made = await this.keepRun(draft.id, (service) => service.assetCreate(this.assetInputOf(draft)), { isMaking: true, kind: 'move' });
		if (made?.code !== 0) return { code: made?.code ?? -1, message: made?.message || 'the account did not take the map' };
		runInAction(() => {
			const index = this.browserDraftList.indexOf(draft);
			if (index >= 0) this.browserDraftList.splice(index, 1);
			draft.place = DRAFT_PLACE_ACCOUNT;
			// the object may have listed its asset already: the draft the page holds is the one kept
			this.accountDraftList = [...this.accountDraftList.filter((one) => one.id !== draft.id), draft];
			this.persist();
		});
		return { code: 0, message: '' };
	}

	// to this browser: kept here first, then its asset removed at the account
	async moveToBrowser(draft) {
		if (!this.browserWrite([...this.browserDraftList, draft])) return { code: -1, message: MOVE_REFUSAL_STORAGE_NONE };
		const removed = await this.keepRun(draft.id, (service) => service.assetRemove(draft.id), { kind: 'move' });
		if (removed?.code !== 0) {
			// still the account's: what the browser was given of it is taken back
			this.browserWrite(this.browserDraftList);
			return { code: removed?.code ?? -1, message: removed?.message || 'the account did not let the map go' };
		}
		runInAction(() => {
			this.accountDraftList = this.accountDraftList.filter((one) => one !== draft);
			draft.place = DRAFT_PLACE_BROWSER;
			if (!this.browserDraftList.includes(draft)) this.browserDraftList.push(draft);
			this.persist();
		});
		return { code: 0, message: '' };
	}

	// ------------------------------------------------------------------- the drafts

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

	// the store of the editor of a draft, made the first time the draft is shown. a draft that is
	// only read gets it in the mode that shows the map
	editorStoreEnsure(draftId) {
		const draft = this.draftGet(draftId);
		if (!draft) return null;
		let editorStore = this.editorStoreById.get(draftId);
		if (editorStore) return editorStore;
		const read = mapBlockDataTextParse(draft.text);
		editorStore = createMapBlockStore(read.code === 0 ? read.data : mapBlockDataNewBuild('Map'));
		editorStore.setMode(this.isReadOnlyOf(draftId) ? 'display' : 'edit');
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

	// the map of the editor as the draft's: kept where the draft is kept, the time of the save its time
	draftSave(draftId) {
		const draft = this.draftGet(draftId);
		const editorStore = this.editorStoreById.get(draftId);
		// a map on its way to another place is saved once it is there
		if (!draft || !editorStore || this.isReadOnlyOf(draftId) || this.movingById.has(draftId)) return;
		const labelBefore = this.labelOfText(draft.text);
		const text = editorStore.dataTextTight;
		editorStore.markSaved(text);
		if (draft.text === text) return;
		draft.text = text;
		draft.timeChanged = Date.now();
		if (draft.place !== DRAFT_PLACE_ACCOUNT) {
			this.persist();
			return;
		}
		void this.keepRun(draftId, (service) => service.assetWrite(draftId, text, { note: 'saved in the editor' }));
		// the asset is listed by the label of its map
		const label = this.labelOfText(text);
		if (label && label !== labelBefore) void this.keepRun(draftId, (service) => service.assetMetaSet(draftId, { name: label }));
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

	// a new draft, shown ('' when nothing is made: who only reads makes none). kept where new maps
	// are (placeNew), or in the place said when that place takes maps
	draftAdd(mapData, from = null, placeAsked = '') {
		const place = placeAsked === DRAFT_PLACE_BROWSER && this.isBrowserShown ? DRAFT_PLACE_BROWSER : this.placeNew;
		if (!place) return '';
		const data = mapBlockDataNormalize(mapData);
		data.label = draftLabelFree(data.label || 'Map', this.draftList.map((draft) => this.labelOf(draft)));
		const now = Date.now();
		const draft = { id: idNew(), place, text: mapBlockDataTextBuild(data, 'tight'), from, timeCreated: now, timeChanged: now };
		if (place === DRAFT_PLACE_ACCOUNT) this.accountDraftList.push(draft);
		else this.browserDraftList.unshift(draft);
		this.draftIdShown = draft.id;
		this.editorStoreEnsure(draft.id);
		this.draftDeleted = null;
		this.persist();
		if (place === DRAFT_PLACE_ACCOUNT) this.accountCreate(this.draftGet(draft.id));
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
		if (this.isReadOnly) return { code: -8, message: this.readOnlyReason };
		const read = mapBlockDataTextParse(text);
		if (read.code !== 0) return { code: -1, message: read.message || 'Not a block map' };
		if (!read.data.label && fileName) read.data.label = fileName.replace(/\.json$/i, '');
		this.draftAdd(read.data, null);
		return { code: 0 };
	}

	// a copy of a draft, kept where the draft is (in this browser for one of an account that is only read)
	draftDuplicate(draftId) {
		const data = this.dataGet(draftId);
		const draft = this.draftGet(draftId);
		if (!data || !draft) return '';
		return this.draftAdd(data, draft.from, draft.place);
	}

	// the name of a draft typed in the head of the editor: begun (shown first), and ended
	renameStart(draftId) {
		if (this.isReadOnlyOf(draftId) || !this.draftGet(draftId)) return;
		this.draftShow(draftId);
		this.renameDraftId = draftId;
	}

	renameEnd() {
		this.renameDraftId = '';
	}

	// a draft named otherwise: a change of its map like any other (one step of undo), kept by Save,
	// which lists the map for the account by its new name -> { code, message? }
	draftRename(draftId, label) {
		if (this.isReadOnlyOf(draftId)) return { code: -8, message: this.accountReadOnlyReason };
		const editorStore = this.editorStoreEnsure(draftId);
		if (!editorStore) return { code: -1, message: 'no such map' };
		return editorStore.setMapConfigValue('label', label);
	}

	draftDelete(draftId) {
		const draft = this.draftGet(draftId);
		if (!draft || this.isReadOnlyOf(draftId) || this.movingById.has(draftId)) return;
		const index = this.draftList.indexOf(draft);
		// what Undo brings back is the map as saved: changes not saved go with the deletion
		if (draft.place === DRAFT_PLACE_ACCOUNT) this.accountDraftList = this.accountDraftList.filter((one) => one !== draft);
		else this.browserDraftList = this.browserDraftList.filter((one) => one !== draft);
		this.draftDeleted = { draft: { ...draft }, index };
		this.editorStoreById.delete(draftId);
		if (this.draftIdShown === draftId) this.draftIdShown = this.draftList[Math.min(index, this.draftList.length - 1)]?.id ?? '';
		if (this.draftIdShown) this.editorStoreEnsure(this.draftIdShown);
		this.persist();
		if (draft.place === DRAFT_PLACE_ACCOUNT) void this.keepRun(draftId, (service) => service.assetRemove(draftId));
	}

	draftDeleteUndo() {
		if (!this.draftDeleted) return;
		const { place } = this.draftDeleted.draft;
		const isAccount = place === DRAFT_PLACE_ACCOUNT;
		if (isAccount ? !this.isAccountOpen || this.accountReadOnlyReason !== '' : !this.isBrowserShown) return;
		// kept for an account, the map comes back as an asset of its own: the one removed stays removed
		const draft = isAccount ? { ...this.draftDeleted.draft, id: idNew() } : this.draftDeleted.draft;
		if (isAccount) this.accountDraftList.push(draft);
		else this.browserDraftList.push(draft);
		this.draftIdShown = draft.id;
		this.editorStoreEnsure(draft.id);
		this.draftDeleted = null;
		this.persist();
		if (isAccount) this.accountCreate(this.draftGet(draft.id));
	}

	draftDeletedForget() {
		this.draftDeleted = null;
	}

	// what a draft is called: the label of its map
	labelOf(draft) {
		const editorStore = this.editorStoreById.get(draft.id);
		if (editorStore) return editorStore.data.label;
		return this.labelOfText(draft.text);
	}

	labelOfText(text) {
		const read = mapBlockDataTextParse(text);
		return read.code === 0 ? read.data.label : '';
	}

	// the drafts of this browser written to its storage -> whether the browser took them
	browserWrite(draftList) {
		const keptList = draftList.filter((draft) => draft.text.length <= DRAFT_TEXT_MAX).map(({ id, text, from, timeCreated, timeChanged }) => ({ id, text, from, timeCreated, timeChanged }));
		try {
			if (!globalThis.localStorage) return false;
			globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify({ draftList: keptList, draftIdShown: this.draftIdShown }));
			return true;
		} catch {
			return false;
		}
	}

	// what the browser remembers: every draft kept in it, and which draft is shown (the maps of an
	// account are written one by one, where the account keeps them)
	persist() {
		try {
			globalThis.localStorage?.setItem(STORAGE_KEY_SHOWN, this.draftIdShown);
		} catch {
			// remembered for this visit only
		}
		this.isStorageAvailable = this.browserWrite(this.browserDraftList);
	}
}
