import { comparer, makeAutoObservable, observable, reaction, runInAction, when } from 'mobx';
import { createMapBlockStore } from '../../map-block/MapBlockStore';
import { mapBlockDataNewBuild, mapBlockDataNormalize, mapBlockDataTextBuild, mapBlockDataTextParse } from '../../map-block/MapBlockData';
import { MAP_BLOCK_KIND_MAP, mapBlockAssetListGet } from '../../map-block/MapBlockObject.js';
import { KEEP_PLACE_ACCOUNT, KEEP_PLACE_BROWSER } from '../../keep/map-styles-keep.js';

// The maps a reader makes in the editor of the portal Showcase (doc/map-styles-showcase.md#the-editor):
// drafts, each a map of its own, started blank or from a copy of a map of the page. A draft is
// taken home as data, as a component in one file, or as an image.
//
//   draft   { id, place, isMade, text (the map as last saved, tight json), from: { object, map, name } | null,
//             timeCreated, timeChanged }
//
// WHERE A DRAFT IS KEPT (draft.place, doc/map-styles-keep.md) is one of two places, and each draft
// says which. BOTH PLACES ARE PARTITIONS of the object providing the portal, a draft being one
// asset of kind map (its key the id of the draft) in the partition of its place, so both are read
// and written through the same api of the object (config.objectFrontend), versions included:
//   browser   the partition `browser` ("This browser"), bound to the storage point of react-doc
//             that keeps a partition in the browser the page is open in (its IndexedDB): nothing
//             of it is sent anywhere. The only place of a page without accounts, and of whoever
//             is not signed in
//   account   the partition `real` ("My maps"), where the page keeps that partition at a storage
//             point it reaches as the person signed in (the product: the souko backend service
//             of the backend, the room of the app of the account). There again on every device the account signs in
//             on, and what another page of the account changes is taken in here
// Which places there are is the page's and the session's, never typed by the reader:
//   a page without the storage point of accounts   browser
//   a page with it, nobody signed in               browser (the account is offered: signing in opens it)
//   a page with it, a person signed in             both: the maps of this browser beside the account's.
//                                                  a new map is the account's
//   a page with it, used through a shared link     the maps of that account alone
// Where the page has no partition kept in a browser at all, the maps of the browser last for the
// visit, and the side says so.
//
// EVERY SAVE IS A VERSION (doc/map-styles-showcase.md#versions): Save writes the map as a new
// version of its asset, in both places, so the map as it was at any save is there to be looked at
// and switched to. Switching moves the head of the asset to a version (nothing is lost: the later
// versions stay, and the next Save goes on from the one switched to). A person labels the version
// they are on (its note), and deletes a version that is not the current one.
//
// A DRAFT MOVES FROM ONE PLACE TO THE OTHER (draftMove), for a person signed in, WITH ITS VERSIONS:
// the asset goes into the partition of the other place whole (react-doc: assetPartitionMove),
// written where it goes first and let go where it was only once that is done, so it is kept in
// one place alone afterwards and never in none. The draft, its editor and the steps of undo are the
// same before and after: what the page holds is what goes on being used. A move the page did not
// see end (closed in the middle) is remembered in this browser and asked again when the maps are
// read next, which finishes it.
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
//                 nothing is kept
//     accessGet   () -> full | edit | read | none: what the reader may do as the account they act
//                 as (the auth layer of the page). none: nobody is acted as
//     isLinkGet   () -> the account is acted as through a link somebody shared

// the draft shown, of either place
const STORAGE_KEY_SHOWN = 'map-styles.showcase.shown';
// the moves asked for and not answered yet, by the id of the draft: the place each goes to
const STORAGE_KEY_MOVING = 'map-styles.showcase.moving';
// where the maps of the browser were kept before they were assets of a partition: a list in the
// local storage, whole. Taken over into the partition once, then removed (legacyTake)
const STORAGE_KEY_LEGACY = 'map-styles.showcase.draftList';

export const DRAFT_PLACE_BROWSER = KEEP_PLACE_BROWSER;
export const DRAFT_PLACE_ACCOUNT = KEEP_PLACE_ACCOUNT;
// the partitions of the object the maps are the assets of, by the place they are kept in
export const DRAFT_PARTITION_BROWSER = 'browser';
export const DRAFT_PARTITION_ACCOUNT = 'real';
const PARTITION_BY_PLACE = { [DRAFT_PLACE_BROWSER]: DRAFT_PARTITION_BROWSER, [DRAFT_PLACE_ACCOUNT]: DRAFT_PARTITION_ACCOUNT };
const PLACE_LIST = [DRAFT_PLACE_BROWSER, DRAFT_PLACE_ACCOUNT];
const placeOtherOf = (place) => (place === DRAFT_PLACE_ACCOUNT ? DRAFT_PLACE_BROWSER : DRAFT_PLACE_ACCOUNT);
// what the storage of a partition says of where its data is, and of where its driver runs
// (react-doc: main/doc_page_impl_asset_storage.md#what-a-frontend-object-sees)
const STORAGE_PLACE_BROWSER = 'browser';
const DRIVER_PLACE_PAGE = 'page';
const FROM_SELF = '-';
const OBJECT_REF_PREFIX = 'frontend:';

// what the page says of a place: not known yet, no such place, nobody acted as, open
const PLACE_UNKNOWN = '';
const PLACE_NONE = 'none';
const PLACE_CLOSED = 'closed';
const PLACE_OPEN = 'open';

// what the store itself says of a version it writes (the note of the version): a note that is none
// of these is a label a person gave
const NOTE_MADE = 'made in the editor';
const NOTE_SAVED = 'saved in the editor';
const NOTE_TAKEN = 'taken over from the list this browser kept';
// (a map made before the store said so itself has the words of the object layer)
const noteIsMade = (note) => note === NOTE_MADE || /^map of the frontend object /.test(note);
const noteIsOwn = (note) => note === '' || note === NOTE_SAVED || note === NOTE_TAKEN || noteIsMade(note);
// what a version is, where the store knows it (version.origin): the map as it was made, or as the
// list of the browser held it when it was taken over
export const VERSION_ORIGIN_MADE = 'made';
export const VERSION_ORIGIN_TAKEN = 'taken';

// why a draft does not move to a place now (moveRefusalGet): worded where it is shown. anything
// else is what the page says of the move, in its own words
export const MOVE_REFUSAL_SIGNED_OUT = 'signedOut';
export const MOVE_REFUSAL_NO_ACCOUNT = 'noAccount';
export const MOVE_REFUSAL_MOVING = 'moving';
export const MOVE_REFUSAL_ACCOUNT_READ_ONLY = 'accountReadOnly';
export const MOVE_REFUSAL_STORAGE_NONE = 'storageNone';

// why the versions of a draft are not changed now (versionRefusalGet): worded where it is shown
export const VERSION_REFUSAL_READ_ONLY = 'readOnly';
export const VERSION_REFUSAL_MOVING = 'moving';
export const VERSION_REFUSAL_NOT_KEPT = 'notKept';
export const VERSION_REFUSAL_CURRENT = 'current';
export const VERSION_REFUSAL_NOT_CURRENT = 'notCurrent';

const idNew = () => {
	for (;;) {
		const id = Math.random().toString(36).slice(2, 12);
		if (/^[a-z]/.test(id)) return id;
	}
};

const storageGet = (key) => {
	try {
		return globalThis.localStorage?.getItem(key) ?? null;
	} catch {
		return null;
	}
};

const storageSet = (key, value) => {
	try {
		if (value === null) globalThis.localStorage?.removeItem(key);
		else globalThis.localStorage?.setItem(key, value);
	} catch {
		// remembered for this visit only
	}
};

// the maps the local storage of this browser holds from before they were assets: null when it
// holds no such list
function legacyRead() {
	const text = storageGet(STORAGE_KEY_LEGACY);
	if (!text) return null;
	try {
		const stored = JSON.parse(text);
		return (Array.isArray(stored?.draftList) ? stored.draftList : [])
			.filter((draft) => typeof draft?.id === 'string' && typeof draft.text === 'string' && mapBlockDataTextParse(draft.text).code === 0)
			.map((draft) => ({ id: draft.id, text: draft.text, from: draft.from ?? null, timeCreated: Number(draft.timeCreated) || 0 }));
	} catch {
		return [];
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

// The paths of the asset of a draft: where it lies, and, for a copy of a map of the page, the map
// it is a copy of. An asset is found by its paths, so what it was copied from is one of them
// (/{partition}/from/{object, or - for the object of the portal}/{map}/{id}) and comes back with
// the asset on another device: a copy is drawn as the page draws the map it came from. Both begin
// with the partition, so a draft moved to the other place has them under that one
// (react-doc: a path under the partition an asset leaves is the same path under the one it goes to).
export function draftPathListBuild(draftId, from, partition = DRAFT_PARTITION_ACCOUNT) {
	const objectId = String(from?.object ?? '').replace(OBJECT_REF_PREFIX, '') || FROM_SELF;
	return [
		`/${partition}/map/${draftId}`,
		...(from?.map ? [`/${partition}/from/${objectId}/${from.map}/${draftId}`] : []),
	];
}

export function draftFromOfPathList(pathList) {
	for (const partition of Object.values(PARTITION_BY_PLACE)) {
		const prefix = `/${partition}/from/`;
		const path = (pathList ?? []).find((one) => typeof one === 'string' && one.startsWith(prefix));
		if (!path) continue;
		const [objectId, map] = path.slice(prefix.length).split('/');
		if (objectId && map) return { object: objectId === FROM_SELF ? '' : `${OBJECT_REF_PREFIX}${objectId}`, map, name: '' };
	}
	return null;
}

// a time of an asset item (20261207_10300000+09: local, to 10 ms, its zone in hours) -> unix ms; 0 for none
export function draftTimeMsOf(time) {
	if (typeof time === 'number') return time;
	const match = /^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})(\d{2})?([+-]\d{2})?/.exec(String(time ?? ''));
	if (!match) return 0;
	const [, year, month, day, hour, minute, second, centi = '0', zone = '+00'] = match;
	return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour) - Number(zone), Number(minute), Number(second), Number(centi) * 10);
}

// when a version of an asset item was last written: when it was made, or the last time it was
// rewritten in place (a map saved before every Save was a version, a label given)
function versionTimeMsOf(item, version) {
	let time = draftTimeMsOf(version?.time);
	for (const event of item?.eventList ?? []) {
		if (event?.eventType === 'updateInPlace' && event.versionId === version?.versionId) time = Math.max(time, draftTimeMsOf(event.time));
	}
	return time;
}

// when an asset item was made, and when the map it holds now was saved (its head version)
function itemTimeGet(item) {
	const timeCreated = draftTimeMsOf(item?.timeCreated);
	const versionList = Array.isArray(item?.versionList) ? item.versionList : [];
	const head = versionList.find((one) => one?.versionId === item?.versionIdHead) ?? versionList[versionList.length - 1];
	return { timeCreated, timeChanged: versionTimeMsOf(item, head) || timeCreated };
}

export class ShowcaseEditorStore {
	// the drafts by the place they are kept in: listed together (draftList)
	draftListByPlace = { [DRAFT_PLACE_BROWSER]: [], [DRAFT_PLACE_ACCOUNT]: [] };
	draftIdShown = '';
	// what the page says of each place: '' until it says (the object is being read)
	placeStateByPlace = { [DRAFT_PLACE_BROWSER]: PLACE_UNKNOWN, [DRAFT_PLACE_ACCOUNT]: PLACE_UNKNOWN };
	// the maps of a place are being read
	loadingByPlace = { [DRAFT_PLACE_BROWSER]: false, [DRAFT_PLACE_ACCOUNT]: false };
	// the maps the browser kept as a list are being taken over into its partition
	isTakingOver = false;
	// what was last not kept, not moved or not done to a version, and why (null when everything
	// was): { draftId, message, kind: keep | move | version }
	keepProblem = null;
	// the drafts being moved to another place, by their id: the place each goes to
	movingById = new Map();
	// the draft deleted last, which can be brought back while the page is open
	draftDeleted = null;
	// the draft whose name is being typed in the head of the editor ('' when none)
	renameDraftId = '';
	// the draft whose versions are shown, in their dialog ('' when none)
	versionDraftId = '';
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
		this.placeDisposeByPlace = {};
		// the maps of versions read, by their text: the same text gives the same map back
		this.versionDataByText = new Map();
		// the moves found in the list of this browser and asked again in this visit
		this.moveResumedIdSet = new Set();
		this.isLegacyTaken = false;
		makeAutoObservable(this, {
			service: false, accessGet: false, isLinkGet: false, makingIdSet: false, writingCountById: false, keepChainById: false, disposeList: false, placeDisposeByPlace: false,
			versionDataByText: false, moveResumedIdSet: false, isLegacyTaken: false,
			editorStoreById: observable.shallow, stageControl: false,
		}, { autoBind: true });
		this.draftIdShown = String(storageGet(STORAGE_KEY_SHOWN) ?? '');
		// each place, once the object says how its partition is kept, and whenever somebody signs in or out
		for (const place of PLACE_LIST) {
			this.disposeList.push(reaction(() => this.placeAskedGet(place), (state) => this.placeStateTake(place, state), { fireImmediately: true }));
		}
	}

	dispose() {
		for (const dispose of this.disposeList) dispose();
		this.disposeList = [];
		for (const place of PLACE_LIST) this.placeDisposeByPlace[place]?.();
		this.placeDisposeByPlace = {};
	}

	stageControlSet(control) {
		this.stageControl = control;
	}

	// ------------------------------------------------------------ where they are kept

	// how the object keeps the partition of a place (undefined: it has none, or is not read yet)
	storageOf(place) {
		return (this.service?.partitionList ?? []).find((one) => one.id === PARTITION_BY_PLACE[place])?.storage;
	}

	// what the page says of a place: '' while the object is not read yet
	//   browser   there where its partition is kept in the browser the page is open in
	//   account   there where its partition is kept at a storage point the page reaches itself, for
	//             somebody: open while an account is acted as
	placeAskedGet(place) {
		const service = this.service;
		if (!service) return PLACE_NONE;
		const status = service.object?.status;
		if (status !== 'found') return status === 'missing' || status === 'error' ? PLACE_NONE : PLACE_UNKNOWN;
		const storage = this.storageOf(place);
		if (place === DRAFT_PLACE_BROWSER) return storage?.place === STORAGE_PLACE_BROWSER ? PLACE_OPEN : PLACE_NONE;
		if (storage?.driverPlace !== DRIVER_PLACE_PAGE || storage.place === STORAGE_PLACE_BROWSER) return PLACE_NONE;
		const access = this.accessGet();
		return access === 'full' || access === 'edit' || access === 'read' ? PLACE_OPEN : PLACE_CLOSED;
	}

	// the partition of a place is read and written now
	placeIsOpen(place) {
		return this.placeStateByPlace[place] === PLACE_OPEN;
	}

	// the page has said where the maps are kept
	get isReady() {
		return PLACE_LIST.every((place) => this.placeStateByPlace[place] !== PLACE_UNKNOWN);
	}

	// the maps are being read (of either place, or taken over from the list the browser kept)
	get isLoading() {
		return PLACE_LIST.some((place) => this.loadingByPlace[place]) || this.isTakingOver;
	}

	// the page has accounts to keep maps for (somebody may have to sign in first)
	get isAccountOffered() {
		const state = this.placeStateByPlace[DRAFT_PLACE_ACCOUNT];
		return state === PLACE_OPEN || state === PLACE_CLOSED;
	}

	// an account is acted as: its maps are listed
	get isAccountOpen() {
		return this.placeIsOpen(DRAFT_PLACE_ACCOUNT);
	}

	// the maps of this browser are listed: not while the tab uses an account through a shared link
	get isBrowserShown() {
		return !this.isLinkGet();
	}

	// the browser keeps the maps of its place (false: they last for this visit only): the page has
	// a partition kept in the browser, the browser gives it a database, and it can be written
	get isStorageAvailable() {
		if (!this.placeIsOpen(DRAFT_PLACE_BROWSER)) return false;
		if (this.storageOf(DRAFT_PLACE_BROWSER)?.isPersistent === false) return false;
		return !this.service?.partitionWriteUnavailableReasonGet?.(DRAFT_PARTITION_BROWSER);
	}

	// the drafts listed: those of this browser and those of the account, the latest made first
	get draftList() {
		const list = [...(this.isBrowserShown ? this.draftListByPlace[DRAFT_PLACE_BROWSER] : []), ...this.draftListByPlace[DRAFT_PLACE_ACCOUNT]];
		return list.sort((a, b) => b.timeCreated - a.timeCreated || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
	}

	// why nothing is kept for the account now ('' when it is, and when no account is acted as): the
	// account is only read, or its partition cannot be written
	get accountReadOnlyReason() {
		if (!this.isAccountOpen) return '';
		if (this.accessGet() === 'read') return 'This link only reads';
		return this.service?.partitionWriteUnavailableReasonGet?.(DRAFT_PARTITION_ACCOUNT) || '';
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

	placeStateTake(place, state) {
		if (!state || state === this.placeStateByPlace[place]) return;
		const wasOpen = this.placeIsOpen(place);
		this.placeStateByPlace[place] = state;
		if (state === PLACE_OPEN && !wasOpen) {
			// a map made before the page said where it is kept (the object was still being read) is kept now
			for (const draft of this.draftListByPlace[place]) if (!draft.isMade) this.placeCreate(draft);
			// the maps of the partition, taken in as the object reads them, and again whenever it says
			// something else of them (another tab of the browser, another page of the account wrote one)
			this.loadingByPlace[place] = true;
			this.placeDisposeByPlace[place] = reaction(() => this.placeReadGet(place), (read) => this.placeTake(place, read), { fireImmediately: true, equals: comparer.structural });
		} else if (state !== PLACE_OPEN && wasOpen) {
			// nobody is acted as any more (signed out, the link left): the maps of the place leave the page
			this.placeDisposeByPlace[place]?.();
			this.placeDisposeByPlace[place] = null;
			for (const draft of this.draftListByPlace[place]) this.editorStoreById.delete(draft.id);
			this.draftListByPlace[place] = [];
			this.loadingByPlace[place] = false;
			for (const [draftId, placeTo] of [...this.movingById]) if (placeTo === place || !this.draftGet(draftId)) this.movingById.delete(draftId);
			if (this.draftDeleted?.draft.place === place) this.draftDeleted = null;
			if (this.versionDraftId && !this.draftGet(this.versionDraftId)) this.versionDraftId = '';
			this.keepProblem = null;
		}
		this.shownEnsure();
	}

	// the draft shown is one of those listed, and has its editor: the one remembered, else the first.
	// while the maps are being read, a draft remembered may still be among them
	shownEnsure() {
		if (!this.draftGet(this.draftIdShown)) {
			if (this.isLoading || !this.isReady) return;
			this.draftIdShown = this.draftList[0]?.id ?? '';
		}
		if (this.draftIdShown) this.editorStoreEnsure(this.draftIdShown);
	}

	// ------------------------------------------------- the maps of a place, read

	// what the object holds of a place now: whether its partition is still being read, and each map
	// of it, with its text as far as it is read
	placeReadGet(place) {
		const service = this.service;
		const remoteStatus = this.storageOf(place)?.remote?.status;
		return {
			isReading: remoteStatus === 'idle' || remoteStatus === 'loading',
			assetList: mapBlockAssetListGet(service, PARTITION_BY_PLACE[place]).filter((asset) => asset.status === 'found').map((asset) => {
				const read = service.assetTextGet(asset.key);
				return {
					id: asset.key, pathList: [...(asset.pathList ?? [])], status: read.status,
					text: read.status === 'done' ? read.text : '',
					...itemTimeGet(asset.item),
				};
			}),
		};
	}

	placeTake(place, { isReading, assetList }) {
		const assetById = new Map(assetList.map((asset) => [asset.id, asset]));
		const placeOther = placeOtherOf(place);
		const draftList = [];
		// the drafts there are, as the object has them now; one being made or moved here is as the page has it
		for (const draft of this.draftListByPlace[place]) {
			const asset = assetById.get(draft.id);
			assetById.delete(draft.id);
			if (this.movingById.has(draft.id)) {
				draftList.push(draft);
				continue;
			}
			if (!asset) {
				// not kept yet (being made, or its place did not take it): as the page has it. kept before and
				// gone now: removed elsewhere, or moved to the other place by another tab
				if (!draft.isMade || this.makingIdSet.has(draft.id)) draftList.push(draft);
				else if (!this.draftListByPlace[placeOther].some((one) => one.id === draft.id)) this.editorStoreById.delete(draft.id);
				continue;
			}
			draft.isMade = true;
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
		// those the object has and the list has not: read whole. one being moved to this place here
		// is still the other's until the move is done
		const addList = [...assetById.values()]
			.filter((asset) => !this.movingById.has(asset.id) && asset.status === 'done' && mapBlockDataTextParse(asset.text).code === 0)
			.map((asset) => ({ id: asset.id, place, isMade: true, text: asset.text, from: draftFromOfPathList(asset.pathList), timeCreated: asset.timeCreated || Date.now(), timeChanged: asset.timeChanged || Date.now() }));
		this.draftListByPlace[place] = [...draftList, ...addList];
		this.loadingByPlace[place] = isReading || assetList.some((asset) => asset.status === 'loading');
		if (!this.loadingByPlace[place]) {
			if (place === DRAFT_PLACE_BROWSER) void this.legacyTake();
			this.moveResume();
		}
		if (this.versionDraftId && !this.draftGet(this.versionDraftId)) this.versionDraftId = '';
		this.shownEnsure();
	}

	// ------------------------------------------------- the maps the browser kept as a list, taken over

	// Before the maps of the browser were assets of a partition, they were one list in its local
	// storage. Found there, they are made assets of the partition once, each under its id (the one
	// shown stays the one shown), the oldest first so that they are listed in the order they were
	// made in; then the list is removed. One that was not taken leaves the list where it is: the
	// rest is taken the next time. Where the browser gives the page no database, they are taken for
	// the visit and the list stays, so that nothing kept is given up for something that is not
	async legacyTake() {
		if (this.isLegacyTaken || !this.service || !this.placeIsOpen(DRAFT_PLACE_BROWSER)) return;
		if (this.service.partitionWriteUnavailableReasonGet?.(DRAFT_PARTITION_BROWSER)) return;
		this.isLegacyTaken = true;
		const legacyList = legacyRead();
		if (legacyList === null) return;
		const isKept = this.storageOf(DRAFT_PLACE_BROWSER)?.isPersistent !== false;
		this.isTakingOver = legacyList.length > 0;
		let isWhole = true;
		for (const legacy of [...legacyList].sort((a, b) => a.timeCreated - b.timeCreated)) {
			const held = this.draftGetAny(legacy.id);
			// taken before (another tab, a takeover that stopped): not again. another map under its id
			// by now (a move of before, cut short): it comes in under an id of its own
			if (held && held.text === legacy.text) continue;
			const draft = { id: held || this.service.assetGet?.(legacy.id) ? idNew() : legacy.id, place: DRAFT_PLACE_BROWSER, text: legacy.text, from: legacy.from };
			const input = { ...this.assetInputOf(draft), note: NOTE_TAKEN };
			const made = await this.keepRun(draft.id, (service) => service.assetCreate(input), { isMaking: true });
			// made by another tab in the same moment: it is there, which is what was asked
			if (made?.code !== 0 && !this.service.assetGet?.(draft.id)) isWhole = false;
		}
		runInAction(() => {
			if (isWhole && isKept) storageSet(STORAGE_KEY_LEGACY, null);
			this.isTakingOver = false;
			this.shownEnsure();
		});
	}

	// ------------------------------------------------- kept where they are kept

	// one thing kept for a draft, after what was asked for it before: the asset of a draft is made
	// before it is written, and written before it is removed. What fails is said (keepProblem), and
	// the draft stays as it is here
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

	// the asset of a draft, as it is made in the partition of its place
	assetInputOf(draft) {
		const partition = PARTITION_BY_PLACE[draft.place];
		return { key: draft.id, kind: MAP_BLOCK_KIND_MAP, name: this.labelOfText(draft.text) || draft.id, pathList: draftPathListBuild(draft.id, draft.from, partition), lang: 'json', text: draft.text, partition, note: NOTE_MADE };
	}

	// the asset of a draft made where the draft is kept: its first version, the map as it is made.
	// what the place does not take is said, and the draft stays in the page: Save asks again
	placeCreate(draft) {
		if (!this.placeIsOpen(draft.place)) return;
		// the map as it is now: what is saved while its asset is being made is written after it
		const input = this.assetInputOf(draft);
		void this.keepRun(draft.id, (service) => service.assetCreate(input), { isMaking: true }).then((made) => {
			if (made?.code === 0) runInAction(() => { draft.isMade = true; });
		});
	}

	// ------------------------------------------------- a draft moved to the other place

	// why a draft does not move to a place now: '' when it does (a MOVE_REFUSAL_*, else what the
	// page says of the move in its own words)
	moveRefusalGet(draftId, placeTo) {
		const draft = this.draftGet(draftId);
		if (!draft || draft.place === placeTo) return '';
		if (!this.isAccountOffered) return MOVE_REFUSAL_NO_ACCOUNT;
		if (!this.isMoveOffered) return this.isAccountOpen ? MOVE_REFUSAL_ACCOUNT_READ_ONLY : MOVE_REFUSAL_SIGNED_OUT;
		if (this.movingById.has(draftId)) return MOVE_REFUSAL_MOVING;
		if (this.accountReadOnlyReason) return MOVE_REFUSAL_ACCOUNT_READ_ONLY;
		if (placeTo === DRAFT_PLACE_BROWSER && !this.isStorageAvailable) return MOVE_REFUSAL_STORAGE_NONE;
		// what the storage of the page says of moving its asset (it is locked, a partition is being moved)
		if (draft.isMade && !this.makingIdSet.has(draftId) && this.placeIsOpen(draft.place)) {
			return this.service?.assetPartitionMoveUnavailableReasonGet?.(draftId, PARTITION_BY_PLACE[placeTo]) || '';
		}
		return '';
	}

	// the place a draft is being moved to ('' when it is not being moved)
	movingToOf(draftId) {
		return this.movingById.get(draftId) ?? '';
	}

	// a draft moved to the other place, with its versions -> { code, message }. Its asset goes into
	// the partition of that place whole, the current version the same one; changes not saved stay
	// in its editor, to be saved where the map is then. The draft and its editor are the same
	// afterwards: nothing is read back from where it went
	async draftMove(draftId, placeTo) {
		const draft = this.draftGet(draftId);
		if (!draft) return { code: -3, message: 'no such map' };
		if (draft.place === placeTo) return { code: 0, message: '' };
		const refusal = this.moveRefusalGet(draftId, placeTo);
		if (refusal) return { code: -8, message: refusal };
		this.movingById.set(draftId, placeTo);
		this.moveRemember(draftId, placeTo);
		if (this.keepProblem?.draftId === draftId) this.keepProblem = null;
		let result;
		try {
			// an asset moves whole (react-doc: assetPartitionMove); a map its place never took is made where it goes
			const input = this.assetInputOf({ ...draft, place: placeTo });
			result = draft.isMade && this.placeIsOpen(draft.place)
				? await this.keepRun(draftId, (service) => service.assetPartitionMove(draftId, PARTITION_BY_PLACE[placeTo]), { kind: 'move' })
				: await this.keepRun(draftId, (service) => service.assetCreate(input), { isMaking: true, kind: 'move' });
		} catch (error) {
			result = { code: -1, message: String(error?.message ?? error) };
		}
		runInAction(() => {
			this.movingById.delete(draftId);
			if (result?.code !== 0) {
				this.keepProblem = { draftId, message: result?.message || 'the map was not moved', kind: 'move' };
				return;
			}
			// the same draft, in the list of the place it went to (the object may have listed its asset
			// there already: the draft the page holds is the one kept)
			const placeFrom = draft.place;
			this.draftListByPlace[placeFrom] = this.draftListByPlace[placeFrom].filter((one) => one.id !== draftId);
			draft.place = placeTo;
			draft.isMade = true;
			this.draftListByPlace[placeTo] = [...this.draftListByPlace[placeTo].filter((one) => one.id !== draftId), draft];
		});
		// answered: the move is no longer one the page did not see end
		this.moveForget(draftId);
		return result?.code === 0 ? { code: 0, message: '' } : { code: result?.code ?? -1, message: result?.message || 'the map was not moved' };
	}

	// the moves asked for and not answered, as this browser remembers them: { [draftId]: placeTo }
	moveRememberedGet() {
		try {
			const held = JSON.parse(storageGet(STORAGE_KEY_MOVING) || '{}');
			return held && typeof held === 'object' && !Array.isArray(held) ? held : {};
		} catch {
			return {};
		}
	}

	moveRemember(draftId, placeTo) {
		storageSet(STORAGE_KEY_MOVING, JSON.stringify({ ...this.moveRememberedGet(), [draftId]: placeTo }));
	}

	moveForget(draftId) {
		const { [draftId]: _gone, ...rest } = this.moveRememberedGet();
		storageSet(STORAGE_KEY_MOVING, Object.keys(rest).length ? JSON.stringify(rest) : null);
	}

	// A move the page did not see end (it was closed in the middle) may have left the map in both
	// places: written where it went, not let go where it was. Once both places are read by a person
	// who moves maps, it is asked again, which finishes it (an asset that arrived whole is not
	// written again: the place it was in lets it go)
	moveResume() {
		if (!this.isMoveOffered || this.isLoading) return;
		for (const [draftId, placeTo] of Object.entries(this.moveRememberedGet())) {
			if (this.moveResumedIdSet.has(draftId) || this.movingById.has(draftId)) continue;
			this.moveResumedIdSet.add(draftId);
			const draft = this.draftGet(draftId);
			if (!draft || !PLACE_LIST.includes(placeTo)) {
				this.moveForget(draftId);
			} else if (draft.place !== placeTo) {
				void this.draftMove(draftId, placeTo);
			} else {
				// listed where it went already: what the place it was in still holds of it is let go
				void this.keepRun(draftId, (service) => service.assetPartitionMove(draftId, PARTITION_BY_PLACE[placeTo]), { kind: 'move' }).then(() => this.moveForget(draftId));
			}
		}
	}

	// ------------------------------------------------------------------- the drafts

	get draftShown() {
		return this.draftList.find((draft) => draft.id === this.draftIdShown) ?? null;
	}

	draftGet(draftId) {
		return this.draftList.find((draft) => draft.id === draftId) ?? null;
	}

	// a draft of either place, listed or not (the maps of the browser are not listed for a link)
	draftGetAny(draftId) {
		for (const place of PLACE_LIST) {
			const draft = this.draftListByPlace[place].find((one) => one.id === draftId);
			if (draft) return draft;
		}
		return null;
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

	// its place did not take the map when it was made (said as keepProblem), and nothing is asking
	// it now: the map is in the page alone, and Save asks its place again
	isUnkeptOf(draftId) {
		const draft = this.draftGet(draftId);
		return Boolean(draft) && !draft.isMade && this.placeIsOpen(draft.place) && (this.writingCountById.get(draftId) ?? 0) === 0 && this.keepProblem?.draftId === draftId;
	}

	// the map of the editor as the draft's: kept where the draft is kept as a NEW VERSION of its
	// asset, the one current from then on; the time of the save its time
	draftSave(draftId) {
		const draft = this.draftGet(draftId);
		const editorStore = this.editorStoreById.get(draftId);
		// a map on its way to another place is saved once it is there
		if (!draft || !editorStore || this.isReadOnlyOf(draftId) || this.movingById.has(draftId)) return;
		const labelBefore = this.labelOfText(draft.text);
		const text = editorStore.dataTextTight;
		editorStore.markSaved(text);
		if (draft.text === text && !this.isUnkeptOf(draftId)) return;
		if (draft.text !== text) {
			draft.text = text;
			draft.timeChanged = Date.now();
		}
		if (!this.placeIsOpen(draft.place)) return;
		// a map its place did not take when it was made is made now, as it is saved
		if (!draft.isMade && !this.makingIdSet.has(draftId)) {
			this.placeCreate(draft);
			return;
		}
		void this.keepRun(draftId, (service) => service.assetWrite(draftId, text, { note: NOTE_SAVED, mode: 'newVersion' }));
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
		const draft = { id: idNew(), place, isMade: false, text: mapBlockDataTextBuild(data, 'tight'), from, timeCreated: now, timeChanged: now };
		this.draftListByPlace[place].push(draft);
		this.draftIdShown = draft.id;
		this.editorStoreEnsure(draft.id);
		this.draftDeleted = null;
		this.persist();
		this.placeCreate(this.draftGet(draft.id));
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

	// a copy of a draft, kept where the draft is (in this browser for one of an account that is only
	// read): a map of its own, its first version the map copied as it is in the editor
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
	// which lists the map by its new name -> { code, message? }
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
		this.draftListByPlace[draft.place] = this.draftListByPlace[draft.place].filter((one) => one !== draft);
		this.draftDeleted = { draft: { ...draft }, index };
		this.editorStoreById.delete(draftId);
		if (this.versionDraftId === draftId) this.versionDraftId = '';
		if (this.draftIdShown === draftId) this.draftIdShown = this.draftList[Math.min(index, this.draftList.length - 1)]?.id ?? '';
		if (this.draftIdShown) this.editorStoreEnsure(this.draftIdShown);
		this.persist();
		if (this.placeIsOpen(draft.place) && (draft.isMade || this.makingIdSet.has(draftId))) void this.keepRun(draftId, (service) => service.assetRemove(draftId));
	}

	// the draft deleted last brought back: the map as last saved, as an asset of its own (the one
	// removed stays removed, and its earlier versions with it)
	draftDeleteUndo() {
		if (!this.draftDeleted) return;
		const { place } = this.draftDeleted.draft;
		if (place === DRAFT_PLACE_ACCOUNT ? !this.isAccountOpen || this.accountReadOnlyReason !== '' : !this.isBrowserShown) return;
		const draft = { ...this.draftDeleted.draft, id: idNew(), isMade: false };
		this.draftListByPlace[place].push(draft);
		this.draftIdShown = draft.id;
		this.editorStoreEnsure(draft.id);
		this.draftDeleted = null;
		this.persist();
		this.placeCreate(this.draftGet(draft.id));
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

	// what the browser remembers beside the maps: which draft is shown (the maps are written one by
	// one, where each is kept)
	persist() {
		storageSet(STORAGE_KEY_SHOWN, this.draftIdShown);
	}

	// ------------------------------------------------------------------- the versions of a draft
	// (doc/map-styles-showcase.md#versions) The versions are those of the asset of the draft, kept by
	// the asset layer of react-doc in both places: every Save made one, the head is the current one.

	// the versions of a draft shown, in their dialog; and the dialog closed
	versionOpen(draftId) {
		if (!this.draftGet(draftId)) return;
		this.draftShow(draftId);
		this.versionDraftId = draftId;
	}

	versionClose() {
		this.versionDraftId = '';
	}

	// the versions of a draft, the latest first: [{ versionId, number, timeSaved (ms), label,
	// isCurrent, origin, fromNumber, isLocked }]; [] for a map that is not kept (yet)
	//   number       its place among the versions there are (1 the first)
	//   label        what a person said of it ('' when nothing)
	//   origin       made: the map as it was made; taken: as the list of the browser held it; '' a save
	//   fromNumber   the number of the version it was made from, when that is not the one before it
	//                (a save after switching to an earlier version); 0 otherwise
	versionListOf(draftId) {
		const draft = this.draftGet(draftId);
		if (!draft?.isMade || !this.placeIsOpen(draft.place)) return [];
		const item = this.service?.assetGet?.(draftId)?.item;
		const list = this.service?.assetVersionList?.(draftId) ?? [];
		const metaById = new Map((item?.versionList ?? []).map((one) => [one.versionId, one]));
		const numberById = new Map(list.map((one) => [one.versionId, one.number]));
		return list.map((one, index) => {
			const prevId = metaById.get(one.versionId)?.versionIdPrevList?.[0] ?? '';
			const fromNumber = prevId && index > 0 && list[index - 1].versionId !== prevId ? numberById.get(prevId) ?? 0 : 0;
			return {
				versionId: one.versionId, number: one.number,
				timeSaved: versionTimeMsOf(item, { versionId: one.versionId, time: one.time }),
				label: noteIsOwn(one.note) ? '' : one.note,
				isCurrent: one.isHead, origin: noteIsMade(one.note) ? VERSION_ORIGIN_MADE : one.note === NOTE_TAKEN ? VERSION_ORIGIN_TAKEN : '', fromNumber, isLocked: one.isLocked,
			};
		}).reverse();
	}

	// the version a draft is on: the one in the editor, and written into by nothing but a label
	versionCurrentOf(draftId) {
		return this.versionListOf(draftId).find((one) => one.isCurrent) ?? null;
	}

	// the map of one version of a draft: { status: loading | done | error, data, text, message }.
	// read when it is asked for, like the map itself; the same text gives the same map back
	versionRead(draftId, versionId) {
		const read = this.service?.assetTextGet?.(draftId, { versionId }) ?? { status: 'error', message: 'nothing is kept here' };
		if (read.status !== 'done') return { status: read.status, data: null, text: '', message: read.message ?? '' };
		let parsed = this.versionDataByText.get(read.text);
		if (!parsed) {
			parsed = mapBlockDataTextParse(read.text);
			this.versionDataByText.set(read.text, parsed);
			if (this.versionDataByText.size > 24) this.versionDataByText.delete(this.versionDataByText.keys().next().value);
		}
		if (parsed.code !== 0) return { status: 'error', data: null, text: read.text, message: parsed.message ?? 'not a block map' };
		return { status: 'done', data: parsed.data, text: read.text, message: '' };
	}

	// why the versions of a draft are not changed now ('' when they are): a VERSION_REFUSAL_*
	versionRefusalGet(draftId) {
		const draft = this.draftGet(draftId);
		if (!draft?.isMade || !this.placeIsOpen(draft.place)) return VERSION_REFUSAL_NOT_KEPT;
		if (this.isReadOnlyOf(draftId)) return VERSION_REFUSAL_READ_ONLY;
		if (this.movingById.has(draftId)) return VERSION_REFUSAL_MOVING;
		return '';
	}

	// one change of the versions of a draft, after what was asked for the draft before -> { code, message }
	async versionRun(draftId, run) {
		const result = await this.keepRun(draftId, run, { kind: 'version' });
		return result?.code === 0 ? { code: 0, message: '' } : { code: result?.code ?? -1, message: result?.message || 'the version was not changed' };
	}

	// A draft switched to one of its versions: that version is the current one from then on, and the
	// map in the editor (its steps of undo start again). Nothing is lost by it: every version stays
	// listed, and the next Save makes a version from the one switched to. Changes not saved in the
	// editor are saved as a version first (isSavedFirst), or given up -> { code, message }
	async versionSwitch(draftId, versionId, { isSavedFirst = false } = {}) {
		const refusal = this.versionRefusalGet(draftId);
		if (refusal) return { code: -8, message: refusal };
		const draft = this.draftGet(draftId);
		const version = this.versionListOf(draftId).find((one) => one.versionId === versionId);
		if (!version) return { code: -3, message: 'no such version' };
		if (isSavedFirst) this.draftSave(draftId);
		// the version it is on, with nothing in the editor to give up: nothing to do
		if (version.isCurrent && !this.isDirtyOf(draftId)) return { code: 0, message: '' };
		try {
			await when(() => this.versionRead(draftId, versionId).status !== 'loading', { timeout: 30000 });
		} catch {
			return { code: -1, message: 'the version was not read' };
		}
		const read = this.versionRead(draftId, versionId);
		if (read.status !== 'done') return { code: -1, message: read.message || 'the version was not read' };
		const labelBefore = this.labelOfText(draft.text);
		const result = await this.versionRun(draftId, (service) => service.assetVersionCheckout(draftId, versionId));
		if (result.code !== 0) return result;
		runInAction(() => {
			draft.text = read.text;
			draft.timeChanged = version.timeSaved || draft.timeChanged;
			// loaded into its editor: the map counts as saved there
			this.editorStoreById.get(draftId)?.setData(read.data);
		});
		// the asset is listed by the label of its map
		const label = read.data.label;
		if (label && label !== labelBefore) void this.keepRun(draftId, (service) => service.assetMetaSet(draftId, { name: label }));
		return result;
	}

	// why a version is not labelled now ('' when it is). The label of a version is its note, which
	// both places keep; it is written into the version a draft is on, so an earlier version is
	// labelled before it is left. (The name a version may have beside its note, its alias, is kept
	// by neither place yet: react-doc main/doc_page_impl_TODO.md#asset-version-alias-remote)
	versionLabelRefusalGet(draftId, versionId) {
		const refusal = this.versionRefusalGet(draftId);
		if (refusal) return refusal;
		return this.versionCurrentOf(draftId)?.versionId === versionId ? '' : VERSION_REFUSAL_NOT_CURRENT;
	}

	// what a person says of the version a draft is on ('' takes it away) -> { code, message }
	versionLabelSet(draftId, versionId, label) {
		const refusal = this.versionLabelRefusalGet(draftId, versionId);
		if (refusal) return Promise.resolve({ code: -8, message: refusal });
		const draft = this.draftGet(draftId);
		const note = String(label ?? '').trim().slice(0, 120) || NOTE_SAVED;
		// the map as saved, written again in place with the label: the version stays the one it is
		return this.versionRun(draftId, (service) => service.assetWrite(draftId, draft.text, { note, mode: 'inPlace' }));
	}

	// why a version is not deleted now ('' when it is): the current one never is
	versionDeleteRefusalGet(draftId, versionId) {
		const refusal = this.versionRefusalGet(draftId);
		if (refusal) return refusal;
		return this.versionCurrentOf(draftId)?.versionId === versionId ? VERSION_REFUSAL_CURRENT : '';
	}

	// a version that is not the current one removed for good -> { code, message }
	versionDelete(draftId, versionId) {
		const refusal = this.versionDeleteRefusalGet(draftId, versionId);
		if (refusal) return Promise.resolve({ code: -8, message: refusal });
		return this.versionRun(draftId, (service) => service.assetVersionDelete(draftId, versionId));
	}
}
