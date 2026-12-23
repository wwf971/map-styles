import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observable, runInAction } from 'mobx';
import { mapBlockDataNewBuild, mapBlockDataTextBuild } from '../../map-block/MapBlockData.ts';
import {
	DRAFT_PARTITION_ACCOUNT, DRAFT_PARTITION_BROWSER, MOVE_REFUSAL_SIGNED_OUT, MOVE_REFUSAL_STORAGE_NONE, ShowcaseEditorStore,
	VERSION_REFUSAL_CURRENT, VERSION_REFUSAL_NOT_CURRENT, VERSION_REFUSAL_NOT_KEPT, VERSION_REFUSAL_READ_ONLY,
	draftFromOfPathList, draftPathListBuild, draftTimeMsOf,
} from './ShowcaseEditorStore.js';

// The maps of the editor of the portal (doc/map-styles-showcase.md#the-editor), where they are kept
// (doc/map-styles-keep.md): the assets of two partitions of the object providing the portal,
// `browser` (kept in the browser) and `real` (kept for the account), each with its versions. The
// object is played here by what the store asks of it.

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const mapText = (label) => mapBlockDataTextBuild(mapBlockDataNewBuild(label), 'tight');
const labelOfText = (text) => JSON.parse(text).label;

// the object providing the portal, as the store asks it: its partitions with how each is kept, its
// assets with their versions, and the writes, each noted in callList
//   isBound        the partition real is kept at a storage point the page reaches (the product)
//   isBrowserKept  the object has a partition kept in the browser
function objectFake({ isBound = true, isBrowserKept = true, status = 'found' } = {}) {
	const state = observable({ status, isBound, isBrowserKept, isPersistent: true, assetList: [], reason: '', moveReason: '', sequence: 0 }, {}, { deep: true });
	const callList = [];
	const ok = (data) => ({ code: 0, message: '', data });
	const assetGet = (key) => state.assetList.find((asset) => asset.key === key);
	const timeNext = () => {
		state.sequence += 1;
		return `20261211_10${String(state.sequence).padStart(2, '0')}0000+09`;
	};
	const versionAdd = (asset, text, note) => {
		const versionId = `${asset.key}-v${asset.versionList.length + 1}-${state.sequence}`;
		asset.versionList.push({ versionId, time: timeNext(), note, text, versionIdPrevList: asset.headId ? [asset.headId] : [] });
		asset.headId = versionId;
	};
	// an asset as the object answers it: its record, and its item with the versions as the store keeps them
	const assetView = (asset) => ({
		key: asset.key, kind: asset.kind, name: asset.name, pathList: asset.pathList, partition: asset.partition, status: 'found',
		item: {
			timeCreated: asset.timeCreated, versionIdHead: asset.headId, eventList: [],
			versionList: asset.versionList.map((one) => ({ versionId: one.versionId, time: one.time, note: one.note, versionIdPrevList: one.versionIdPrevList })),
		},
	});
	const assetMake = ({ key, kind = 'map', name, pathList, partition, text, note = '', more = {} }) => {
		const asset = { key, kind, name, pathList, partition, timeCreated: timeNext(), versionList: [], headId: '', textStatus: 'done', ...more };
		state.assetList.push(asset);
		versionAdd(assetGet(key), text, note);
	};
	const service = {
		get object() { return { status: state.status }; },
		get partitionList() {
			return [
				{ id: 'example', isDefault: true, storage: { place: 'local', driverPlace: 'server' } },
				{ id: DRAFT_PARTITION_ACCOUNT, storage: state.isBound ? { place: 'remote', driverPlace: 'page' } : { place: 'local', driverPlace: 'server' } },
				...(state.isBrowserKept ? [{ id: DRAFT_PARTITION_BROWSER, storage: { place: 'browser', driverPlace: 'page', isPersistent: state.isPersistent } }] : []),
			];
		},
		assetList: (kind) => state.assetList.filter((asset) => !kind || asset.kind === kind).map(assetView),
		assetGet: (key) => (assetGet(key) ? assetView(assetGet(key)) : undefined),
		assetTextGet: (key, option = {}) => {
			const asset = assetGet(key);
			const version = asset?.versionList.find((one) => one.versionId === (option.versionId ?? asset.headId));
			return version ? { status: asset.textStatus, text: version.text } : { status: 'error', message: 'none' };
		},
		assetVersionList: (key) => (assetGet(key)?.versionList ?? []).map((one, index) => ({ versionId: one.versionId, number: index + 1, alias: '', time: one.time, note: one.note, isLocked: false, isHead: one.versionId === assetGet(key).headId, size: one.text.length })),
		partitionWriteUnavailableReasonGet: (partition) => (partition === DRAFT_PARTITION_ACCOUNT ? state.reason : ''),
		assetCreate: async (input) => {
			callList.push(['create', input.key, input.partition, input.pathList, input.name]);
			if (assetGet(input.key)) return { code: -1, message: `the object has an asset of the key ${input.key} already` };
			runInAction(() => assetMake({ key: input.key, kind: input.kind, name: input.name, pathList: input.pathList, partition: input.partition, text: input.text, note: input.note }));
			return ok({ key: input.key });
		},
		assetWrite: async (key, text, option = {}) => {
			callList.push(['write', key, option.mode ?? '']);
			runInAction(() => {
				const asset = assetGet(key);
				if (option.mode === 'newVersion') versionAdd(asset, text, option.note ?? '');
				else Object.assign(asset.versionList.find((one) => one.versionId === asset.headId), { text, note: option.note ?? '' });
			});
			return ok({});
		},
		assetMetaSet: async (key, change) => {
			callList.push(['meta', key, change.name]);
			return ok({});
		},
		assetRemove: async (key) => {
			callList.push(['remove', key]);
			runInAction(() => { state.assetList.splice(state.assetList.findIndex((asset) => asset.key === key), 1); });
			return ok({});
		},
		assetVersionCheckout: async (key, versionId) => {
			callList.push(['checkout', key, assetGet(key).versionList.findIndex((one) => one.versionId === versionId) + 1]);
			runInAction(() => { assetGet(key).headId = versionId; });
			return ok({});
		},
		assetVersionDelete: async (key, versionId) => {
			callList.push(['versionDelete', key]);
			runInAction(() => {
				const asset = assetGet(key);
				asset.versionList.splice(asset.versionList.findIndex((one) => one.versionId === versionId), 1);
			});
			return ok({});
		},
		assetPartitionMoveUnavailableReasonGet: () => state.moveReason,
		// the asset in the other partition, its versions with it, its paths under that partition
		assetPartitionMove: async (key, partitionTo) => {
			callList.push(['move', key, partitionTo]);
			runInAction(() => {
				const asset = assetGet(key);
				asset.pathList = asset.pathList.map((path) => path.replace(`/${asset.partition}/`, `/${partitionTo}/`));
				asset.partition = partitionTo;
			});
			return ok({ key, partitionTo });
		},
	};
	// an asset the object holds from before the page
	const assetPut = (key, label, more = {}) => runInAction(() => assetMake({
		key, name: label, pathList: more.pathList ?? [`/${more.partition ?? DRAFT_PARTITION_ACCOUNT}/map/${key}`], partition: more.partition ?? DRAFT_PARTITION_ACCOUNT, text: mapText(label), note: 'made in the editor', more: more.more,
	}));
	return { state, service, callList, assetPut, assetGet };
}

// the local storage of a browser, for one test: what the store remembers in it is read back
async function withBrowserStorage(run) {
	const byKey = new Map();
	globalThis.localStorage = {
		getItem: (key) => (byKey.has(key) ? byKey.get(key) : null),
		setItem: (key, value) => { byKey.set(key, String(value)); },
		removeItem: (key) => { byKey.delete(key); },
	};
	try {
		await run(byKey);
	} finally {
		delete globalThis.localStorage;
	}
}

const placeListOf = (store) => store.draftList.map((draft) => [store.labelOf(draft), draft.place]).sort();
const partitionOf = (fake, key) => fake.assetGet(key)?.partition;

test('which places there are is what the page says of its partitions, and who is acted as', async () => {
	// a page with nothing to keep maps in: they last for the visit, in this browser
	const plain = new ShowcaseEditorStore();
	assert.deepEqual([plain.isReady, plain.isAccountOffered, plain.isAccountOpen, plain.placeNew, plain.isStorageAvailable], [true, false, false, 'browser', false]);
	// a page that keeps a partition in the browser and none for an account (the public site)
	const site = new ShowcaseEditorStore({ service: objectFake({ isBound: false }).service });
	assert.deepEqual([site.isAccountOffered, site.placeNew, site.isStorageAvailable], [false, 'browser', true]);
	// a page with both, a person signed in: both, a new map the account's
	const signedIn = new ShowcaseEditorStore({ service: objectFake().service });
	assert.deepEqual([signedIn.isAccountOffered, signedIn.isAccountOpen, signedIn.isBrowserShown, signedIn.placeNew, signedIn.isMoveOffered], [true, true, true, 'account', true]);
	// nobody signed in: this browser alone, the account offered
	const access = observable.box('none');
	const visitor = new ShowcaseEditorStore({ service: objectFake().service, accessGet: () => access.get() });
	assert.deepEqual([visitor.isAccountOffered, visitor.isAccountOpen, visitor.placeNew, visitor.isReadOnly, visitor.isMoveOffered], [true, false, 'browser', false, false]);
	// signing in opens the account, signing out closes it
	runInAction(() => access.set('full'));
	assert.deepEqual([visitor.isAccountOpen, visitor.placeNew], [true, 'account']);
	runInAction(() => access.set('none'));
	assert.deepEqual([visitor.isAccountOpen, visitor.placeNew], [false, 'browser']);
	// through a shared link: the maps of that account alone
	const linked = new ShowcaseEditorStore({ service: objectFake().service, accessGet: () => 'edit', isLinkGet: () => true });
	assert.deepEqual([linked.isBrowserShown, linked.placeNew, linked.isMoveOffered], [false, 'account', false]);
	// an object still being read says nothing yet
	const late = objectFake({ status: 'loading' });
	const store = new ShowcaseEditorStore({ service: late.service });
	assert.equal(store.isReady, false);
	runInAction(() => { late.state.status = 'found'; });
	assert.deepEqual([store.isReady, store.isAccountOpen], [true, true]);
	// a browser that gives the page no database: the maps of the browser last for the visit
	const volatile = objectFake({ isBound: false });
	runInAction(() => { volatile.state.isPersistent = false; });
	assert.equal(new ShowcaseEditorStore({ service: volatile.service }).isStorageAvailable, false);
});

test('the paths of the asset of a map lie under its partition, and say what it was copied from', () => {
	assert.deepEqual(draftPathListBuild('abc', null), ['/real/map/abc']);
	assert.deepEqual(draftPathListBuild('abc', null, 'browser'), ['/browser/map/abc']);
	assert.deepEqual(draftPathListBuild('abc', { object: 'frontend:w65il1ops1t', map: 'jp-kanto', name: 'Kanto' }), ['/real/map/abc', '/real/from/w65il1ops1t/jp-kanto/abc']);
	assert.deepEqual(draftPathListBuild('abc', { object: '', map: 'tokyo-rail' }, 'browser'), ['/browser/map/abc', '/browser/from/-/tokyo-rail/abc']);
	assert.deepEqual(draftFromOfPathList(['/real/map/abc', '/real/from/w65il1ops1t/jp-kanto/abc']), { object: 'frontend:w65il1ops1t', map: 'jp-kanto', name: '' });
	assert.deepEqual(draftFromOfPathList(['/browser/map/abc', '/browser/from/-/tokyo-rail/abc']), { object: '', map: 'tokyo-rail', name: '' });
	assert.equal(draftFromOfPathList(['/real/map/abc']), null);
	assert.equal(draftTimeMsOf('20261207_10300000+09'), Date.UTC(2026, 11, 7, 1, 30, 0));
	assert.equal(draftTimeMsOf(''), 0);
});

test('the maps of the account are its drafts, made, saved and deleted where it keeps them', async () => {
	const fake = objectFake();
	fake.assetPut('kanto', 'Kanto', { pathList: ['/real/map/kanto', '/real/from/w65il1ops1t/jp-kanto/kanto'] });
	// a map of another partition (an example of the page) is no map of the reader's
	fake.assetPut('shapes', 'Shapes', { partition: 'example' });
	const store = new ShowcaseEditorStore({ service: fake.service });
	assert.deepEqual(store.draftList.map((draft) => [draft.id, store.labelOf(draft)]), [['kanto', 'Kanto']]);
	assert.deepEqual(store.draftList[0].from, { object: 'frontend:w65il1ops1t', map: 'jp-kanto', name: '' });
	assert.equal(store.isReadOnly, false);
	assert.equal(store.isLoading, false);

	const id = store.draftAdd(mapBlockDataNewBuild('Tohoku'), { object: '', map: 'tokyo-rail', name: 'Tokyo' });
	assert.equal(store.draftIdShown, id);
	assert.deepEqual(store.draftList.map((draft) => draft.id), [id, 'kanto']);
	await settle();
	assert.deepEqual(fake.callList[0], ['create', id, 'real', ['/real/map/' + id, `/real/from/-/tokyo-rail/${id}`], 'Tohoku']);
	// still one draft of it, now that the object has its asset
	assert.deepEqual(store.draftList.map((draft) => draft.id), [id, 'kanto']);
	assert.equal(store.keepProblem, null);

	const editorStore = store.editorStoreGet(id);
	assert.equal(editorStore.config.mode, 'edit');
	editorStore.dataReplace({ ...editorStore.data, label: 'North' });
	assert.equal(store.isDirtyOf(id), true);
	store.draftSave(id);
	await settle();
	// a save is a new version of its asset, and the asset is listed by the name of its map
	assert.deepEqual(fake.callList.slice(1), [['write', id, 'newVersion'], ['meta', id, 'North']]);
	assert.equal(fake.service.assetTextGet(id).text, store.draftGet(id).text);
	assert.equal(store.isDirtyOf(id), false);
	// nothing changed since: Save keeps nothing again
	store.draftSave(id);
	await settle();
	assert.equal(fake.callList.length, 3);

	store.draftDelete(id);
	await settle();
	assert.deepEqual(fake.callList.at(-1), ['remove', id]);
	assert.deepEqual(store.draftList.map((draft) => draft.id), ['kanto']);
	// brought back as an asset of its own
	store.draftDeleteUndo();
	await settle();
	const [, idAgain] = fake.callList.at(-1);
	assert.equal(fake.callList.at(-1)[0], 'create');
	assert.notEqual(idAgain, id);
	assert.deepEqual(store.draftList.map((draft) => draft.id).sort(), [idAgain, 'kanto'].sort());
});

test('a map written by another page of the account is taken in, unless it has changes not saved here', async () => {
	const fake = objectFake();
	fake.assetPut('a', 'First');
	fake.assetPut('b', 'Second');
	const store = new ShowcaseEditorStore({ service: fake.service });
	store.draftShow('a');
	store.draftShow('b');
	const editorB = store.editorStoreGet('b');
	editorB.dataReplace({ ...editorB.data, label: 'Second, changed here' });
	runInAction(() => {
		fake.assetGet('a').versionList[0].text = mapText('First, elsewhere');
		fake.assetGet('b').versionList[0].text = mapText('Second, elsewhere');
	});
	assert.equal(store.labelOf(store.draftGet('a')), 'First, elsewhere');
	assert.equal(store.isDirtyOf('a'), false);
	// what is being changed here stays
	assert.equal(store.labelOf(store.draftGet('b')), 'Second, changed here');
	assert.equal(store.isDirtyOf('b'), true);
	// one removed elsewhere leaves the list
	runInAction(() => { fake.state.assetList.splice(0, 1); });
	assert.deepEqual(store.draftList.map((draft) => draft.id), ['b']);
});

test('who only reads makes, saves and deletes nothing, and changes no version', async () => {
	const fake = objectFake();
	fake.assetPut('a', 'First');
	const store = new ShowcaseEditorStore({ service: fake.service, accessGet: () => 'read', isLinkGet: () => true });
	assert.equal(store.isReadOnly, true);
	assert.equal(store.draftAdd(mapBlockDataNewBuild('New')), '');
	assert.equal(store.draftFromText(mapText('From a file'), 'x.json').code, -8);
	store.draftShow('a');
	assert.equal(store.editorStoreGet('a').config.mode, 'display');
	store.draftSave('a');
	store.draftDelete('a');
	// its versions are looked at, and not changed
	const [version] = store.versionListOf('a');
	assert.equal(store.versionRead('a', version.versionId).data.label, 'First');
	assert.equal(store.versionRefusalGet('a'), VERSION_REFUSAL_READ_ONLY);
	assert.equal((await store.versionLabelSet('a', version.versionId, 'mine')).code, -8);
	await settle();
	assert.deepEqual(fake.callList, []);
	assert.deepEqual(store.draftList.map((draft) => draft.id), ['a']);
	// a partition of a person signed in that cannot be written now: its maps are only read, and say
	// why; a new map is kept in this browser meanwhile
	const closed = objectFake();
	closed.assetPut('a', 'First');
	runInAction(() => { closed.state.reason = 'the storage is not reached'; });
	const storeClosed = new ShowcaseEditorStore({ service: closed.service });
	assert.equal(storeClosed.accountReadOnlyReason, 'the storage is not reached');
	assert.equal(storeClosed.isReadOnlyOf('a'), true);
	assert.deepEqual([storeClosed.isReadOnly, storeClosed.placeNew], [false, 'browser']);
});

test('what a place does not keep is said, the map stays in the page, and Save asks again', async () => {
	const fake = objectFake();
	const create = fake.service.assetCreate;
	fake.service.assetCreate = async () => ({ code: -10, message: 'the space is full' });
	const store = new ShowcaseEditorStore({ service: fake.service });
	const id = store.draftAdd(mapBlockDataNewBuild('Kept nowhere'));
	await settle();
	assert.deepEqual(store.keepProblem, { draftId: id, message: 'the space is full', kind: 'keep' });
	// another map of the account arrives: the one that was not kept is still listed
	fake.assetPut('other', 'Other');
	assert.deepEqual(placeListOf(store), [['Kept nowhere', 'account'], ['Other', 'account']]);
	// it has no versions, and none is changed
	assert.deepEqual(store.versionListOf(id), []);
	assert.equal(store.versionRefusalGet(id), VERSION_REFUSAL_NOT_KEPT);
	// the place takes it now: Save asks it again, with nothing changed in the editor, and makes its
	// asset of the map as it is
	fake.service.assetCreate = create;
	assert.deepEqual([store.isUnkeptOf(id), store.isDirtyOf(id)], [true, false]);
	store.draftSave(id);
	await settle();
	assert.deepEqual([store.keepProblem, store.isUnkeptOf(id)], [null, false]);
	assert.equal(labelOfText(fake.service.assetTextGet(id).text), 'Kept nowhere');
	assert.equal(store.versionListOf(id).length, 1);
	// from then on a save is a version, as for any map
	const editorStore = store.editorStoreGet(id);
	editorStore.dataReplace({ ...editorStore.data, label: 'Kept now' });
	store.draftSave(id);
	await settle();
	assert.equal(labelOfText(fake.service.assetTextGet(id).text), 'Kept now');
	assert.equal(store.versionListOf(id).length, 2);
});

// ---------- maps of this browser beside those of the account, and moving between the two ----------

test('a visitor keeps maps in the partition of this browser; signed in, they stand beside the maps of the account, each saying its place', async () => {
	await withBrowserStorage(async () => {
		const fake = objectFake();
		fake.assetPut('cloud', 'In the cloud');
		const access = observable.box('none');
		const store = new ShowcaseEditorStore({ service: fake.service, accessGet: () => access.get() });
		const idLocal = store.draftAdd(mapBlockDataNewBuild('Drawn as a visitor'), { object: '', map: 'tokyo-rail', name: 'Tokyo' });
		assert.equal(store.draftGet(idLocal).place, 'browser');
		await settle();
		// an asset of the partition kept in the browser, with what it was copied from in its paths
		assert.deepEqual(fake.callList, [['create', idLocal, 'browser', ['/browser/map/' + idLocal, `/browser/from/-/tokyo-rail/${idLocal}`], 'Drawn as a visitor']]);
		assert.equal(store.moveRefusalGet(idLocal, 'account'), MOVE_REFUSAL_SIGNED_OUT);
		// the maps of the account are not there for a visitor
		assert.deepEqual(store.draftList.map((draft) => draft.id), [idLocal]);
		runInAction(() => access.set('full'));
		assert.deepEqual(placeListOf(store), [['Drawn as a visitor', 'browser'], ['In the cloud', 'account']]);
		// a new map of a person signed in is the account's; a copy of a map stays where the map is
		const idNewOne = store.draftAdd(mapBlockDataNewBuild('Drawn signed in'));
		assert.equal(store.draftGet(idNewOne).place, 'account');
		const idCopy = store.draftDuplicate(idLocal);
		assert.equal(store.draftGet(idCopy).place, 'browser');
		await settle();
		assert.deepEqual([partitionOf(fake, idNewOne), partitionOf(fake, idCopy)], ['real', 'browser']);
		// signed out again: the maps of the browser stay, those of the account leave the page
		runInAction(() => access.set('none'));
		assert.deepEqual(store.draftList.map((draft) => draft.place), ['browser', 'browser']);
		// another page of this browser reads the same maps, with what each was copied from
		const again = new ShowcaseEditorStore({ service: fake.service, accessGet: () => 'none' });
		assert.deepEqual(again.draftList.map((draft) => draft.id).sort(), [idLocal, idCopy].sort());
		assert.deepEqual(again.draftGet(idLocal).from, { object: '', map: 'tokyo-rail', name: '' });
		// and the map that was shown is the one shown
		assert.equal(again.draftIdShown, idCopy);
	});
});

test('a map of this browser written by another tab is taken in, and one deleted there leaves the list', async () => {
	const fake = objectFake({ isBound: false });
	fake.assetPut('mine', 'Mine', { partition: 'browser' });
	const store = new ShowcaseEditorStore({ service: fake.service });
	store.draftShow('mine');
	assert.deepEqual(placeListOf(store), [['Mine', 'browser']]);
	runInAction(() => { fake.assetGet('mine').versionList[0].text = mapText('Mine, in another tab'); });
	assert.equal(store.labelOf(store.draftGet('mine')), 'Mine, in another tab');
	fake.assetPut('second', 'Second', { partition: 'browser' });
	assert.equal(store.draftList.length, 2);
	runInAction(() => { fake.state.assetList.splice(0, 1); });
	assert.deepEqual(placeListOf(store), [['Second', 'browser']]);
});

test('a map moves to the account and back with its versions: kept in one place alone, its editor and its undo the same', async () => {
	await withBrowserStorage(async (byKey) => {
		const fake = objectFake();
		const store = new ShowcaseEditorStore({ service: fake.service });
		const id = store.draftAdd(mapBlockDataNewBuild('Mine'), { object: '', map: 'tokyo-rail', name: 'Tokyo' }, 'browser');
		assert.equal(store.draftGet(id).place, 'browser');
		const draft = store.draftGet(id);
		const editorStore = store.editorStoreGet(id);
		// saved twice: three versions with the one it was made with
		for (const label of ['Mine, saved once', 'Mine, saved twice']) {
			editorStore.dataReplace({ ...editorStore.data, label });
			store.draftSave(id);
		}
		await settle();
		const versionIdList = store.versionListOf(id).map((one) => one.versionId);
		assert.equal(versionIdList.length, 3);
		// a change not saved yet stays in the editor through the move
		editorStore.dataReplace({ ...editorStore.data, label: 'Mine, being changed' });
		const textSaved = draft.text;
		fake.callList.length = 0;

		const moving = store.draftMove(id, 'account');
		assert.equal(store.movingToOf(id), 'account');
		// (remembered until it is answered)
		assert.deepEqual(JSON.parse(byKey.get('map-styles.showcase.moving')), { [id]: 'account' });
		const moved = await moving;
		assert.equal(moved.code, 0);
		assert.equal(store.movingToOf(id), '');
		assert.equal(byKey.has('map-styles.showcase.moving'), false);
		// its asset went whole: one call, the same versions in the other partition, its paths under it
		assert.deepEqual(fake.callList, [['move', id, 'real']]);
		assert.equal(partitionOf(fake, id), 'real');
		assert.deepEqual(fake.assetGet(id).pathList, ['/real/map/' + id, `/real/from/-/tokyo-rail/${id}`]);
		assert.deepEqual(store.versionListOf(id).map((one) => one.versionId), versionIdList);
		assert.equal(fake.service.assetTextGet(id).text, textSaved);
		// one draft, the same one, now the account's
		assert.deepEqual(store.draftList.map((one) => [one.id, one.place]), [[id, 'account']]);
		assert.equal(store.draftGet(id), draft);
		assert.equal(store.editorStoreGet(id), editorStore);
		assert.equal(store.isDirtyOf(id), true);
		// saved from here on where it is now, as one more version
		store.draftSave(id);
		await settle();
		assert.deepEqual(fake.callList.slice(1), [['write', id, 'newVersion'], ['meta', id, 'Mine, being changed']]);
		assert.equal(store.versionListOf(id).length, 4);

		const back = await store.draftMove(id, 'browser');
		assert.equal(back.code, 0);
		assert.deepEqual(fake.callList.at(-1), ['move', id, 'browser']);
		assert.deepEqual(store.draftList.map((one) => [one.id, one.place]), [[id, 'browser']]);
		assert.equal(store.draftGet(id), draft);
		assert.equal(store.editorStoreGet(id), editorStore);
		assert.equal(store.versionListOf(id).length, 4);
		assert.equal(store.keepProblem, null);
		// what the page held is what is kept: the map as saved in its editor
		assert.equal(draft.text, editorStore.dataTextTight);
		assert.equal(fake.service.assetTextGet(id).text, draft.text);
	});
});

test('a move the page refuses leaves the map where it was, and says so', async () => {
	await withBrowserStorage(async (byKey) => {
		const fake = objectFake();
		fake.assetPut('cloud', 'In the cloud');
		const store = new ShowcaseEditorStore({ service: fake.service });
		const id = store.draftAdd(mapBlockDataNewBuild('Mine'), null, 'browser');
		await settle();
		const move = fake.service.assetPartitionMove;
		fake.service.assetPartitionMove = async () => ({ code: -10, message: 'the space is full' });
		const refused = await store.draftMove(id, 'account');
		assert.equal(refused.code, -10);
		assert.equal(store.draftGet(id).place, 'browser');
		assert.equal(partitionOf(fake, id), 'browser');
		assert.deepEqual(store.keepProblem, { draftId: id, message: 'the space is full', kind: 'move' });
		// answered: it is no move the page did not see end
		assert.equal(byKey.has('map-styles.showcase.moving'), false);
		fake.service.assetPartitionMove = move;
		// what the storage of the page says of the move is said before it is asked
		runInAction(() => { fake.state.moveReason = 'In the cloud is locked: it is unlocked first'; });
		assert.equal(store.moveRefusalGet('cloud', 'browser'), 'In the cloud is locked: it is unlocked first');
		assert.equal((await store.draftMove('cloud', 'browser')).code, -8);
		assert.equal(store.draftGet('cloud').place, 'account');
		runInAction(() => { fake.state.moveReason = ''; });
		// a browser that keeps nothing takes no map of the account
		runInAction(() => { fake.state.isPersistent = false; });
		assert.equal(store.moveRefusalGet('cloud', 'browser'), MOVE_REFUSAL_STORAGE_NONE);
	});
});

test('a move the page did not see end is asked again when the maps are read next, which finishes it', async () => {
	await withBrowserStorage(async (byKey) => {
		// the page was closed while two maps were on their way: each is still listed in one place
		byKey.set('map-styles.showcase.moving', JSON.stringify({ toAccount: 'account', toBrowser: 'browser', gone: 'account' }));
		const fake = objectFake();
		fake.assetPut('toAccount', 'On its way to the account', { partition: 'browser' });
		fake.assetPut('toBrowser', 'On its way to the browser', { partition: 'browser' });
		fake.assetPut('other', 'Another map');
		// a visitor moves nothing: the moves stay remembered
		const access = observable.box('none');
		const store = new ShowcaseEditorStore({ service: fake.service, accessGet: () => access.get() });
		await settle();
		assert.deepEqual(fake.callList, []);
		assert.equal(Object.keys(JSON.parse(byKey.get('map-styles.showcase.moving'))).length, 3);
		// signed in, both places read: each is asked again, where it was going
		runInAction(() => access.set('full'));
		await settle();
		await settle();
		assert.deepEqual(fake.callList.sort(), [['move', 'toAccount', 'real'], ['move', 'toBrowser', 'browser']]);
		assert.deepEqual(placeListOf(store), [['Another map', 'account'], ['On its way to the account', 'account'], ['On its way to the browser', 'browser']]);
		assert.equal(byKey.has('map-styles.showcase.moving'), false);
		assert.equal(store.keepProblem, null);
	});
});

test('the maps a browser kept as a list before are taken over into its partition once, then the list is removed', async () => {
	await withBrowserStorage(async (byKey) => {
		const legacyKey = 'map-styles.showcase.draftList';
		byKey.set(legacyKey, JSON.stringify({ draftList: [
			{ id: 'newer', text: mapText('Drawn later'), from: null, timeCreated: 9, timeChanged: 9 },
			{ id: 'older', text: mapText('Drawn first'), from: { object: '', map: 'tokyo-rail', name: 'Tokyo' }, timeCreated: 5, timeChanged: 7 },
			{ id: 'broken', text: 'not a map', from: null, timeCreated: 1, timeChanged: 1 },
		], draftIdShown: 'older' }));
		byKey.set('map-styles.showcase.shown', 'older');
		const fake = objectFake({ isBound: false });
		const store = new ShowcaseEditorStore({ service: fake.service });
		assert.equal(store.isLoading, true);
		await settle();
		await settle();
		// each an asset of the partition under its id, the oldest made first; what is no map is left out
		assert.deepEqual(fake.callList, [
			['create', 'older', 'browser', ['/browser/map/older', '/browser/from/-/tokyo-rail/older'], 'Drawn first'],
			['create', 'newer', 'browser', ['/browser/map/newer'], 'Drawn later'],
		]);
		assert.deepEqual(store.draftList.map((draft) => [draft.id, store.labelOf(draft), draft.place]), [['newer', 'Drawn later', 'browser'], ['older', 'Drawn first', 'browser']]);
		assert.deepEqual([store.isLoading, store.draftIdShown, byKey.has(legacyKey)], [false, 'older', false]);
		assert.equal(store.versionListOf('older')[0].origin, 'taken');
		// the next page of this browser finds no list, and takes nothing over
		fake.callList.length = 0;
		const again = new ShowcaseEditorStore({ service: fake.service });
		await settle();
		assert.deepEqual(fake.callList, []);
		assert.equal(again.draftList.length, 2);
	});
	// a takeover that stopped halfway (the browser took one, and not the next): the list stays, and
	// the next page takes the rest without making the first again
	await withBrowserStorage(async (byKey) => {
		const legacyKey = 'map-styles.showcase.draftList';
		byKey.set(legacyKey, JSON.stringify({ draftList: [
			{ id: 'one', text: mapText('One'), from: null, timeCreated: 1, timeChanged: 1 },
			{ id: 'two', text: mapText('Two'), from: null, timeCreated: 2, timeChanged: 2 },
		] }));
		const fake = objectFake({ isBound: false });
		const create = fake.service.assetCreate;
		fake.service.assetCreate = async (input) => (input.key === 'two' ? { code: -10, message: 'the browser is full' } : create(input));
		const store = new ShowcaseEditorStore({ service: fake.service });
		await settle();
		await settle();
		assert.deepEqual([store.draftList.map((draft) => draft.id), byKey.has(legacyKey), store.keepProblem?.message], [['one'], true, 'the browser is full']);
		fake.service.assetCreate = create;
		fake.callList.length = 0;
		const again = new ShowcaseEditorStore({ service: fake.service });
		await settle();
		await settle();
		assert.deepEqual(fake.callList.map((call) => call.slice(0, 2)), [['create', 'two']]);
		assert.deepEqual([again.draftList.map((draft) => draft.id).sort(), byKey.has(legacyKey)], [['one', 'two'], false]);
	});
	// a browser that gives the page no database: the maps are taken for the visit, and the list stays
	await withBrowserStorage(async (byKey) => {
		const legacyKey = 'map-styles.showcase.draftList';
		byKey.set(legacyKey, JSON.stringify({ draftList: [{ id: 'one', text: mapText('One'), from: null, timeCreated: 1, timeChanged: 1 }] }));
		const fake = objectFake({ isBound: false });
		runInAction(() => { fake.state.isPersistent = false; });
		const store = new ShowcaseEditorStore({ service: fake.service });
		await settle();
		await settle();
		assert.deepEqual([store.draftList.map((draft) => draft.id), byKey.has(legacyKey)], [['one'], true]);
	});
});

// ---------- versions (doc/map-styles-showcase.md#versions) ----------

test('every save is a version: listed the latest first, looked at, switched to, gone on from, labelled and deleted', async () => {
	for (const place of ['browser', 'account']) {
		const fake = objectFake();
		const store = new ShowcaseEditorStore({ service: fake.service });
		const id = store.draftAdd(mapBlockDataNewBuild('Version one'), null, place === 'browser' ? 'browser' : '');
		assert.equal(store.draftGet(id).place, place);
		const editorStore = store.editorStoreGet(id);
		const saveAs = async (label) => {
			editorStore.dataReplace({ ...editorStore.data, label });
			store.draftSave(id);
			await settle();
		};
		await saveAs('Version two');
		await saveAs('Version three');
		// the latest first, the current one marked, the first as the map was made
		const list = store.versionListOf(id);
		assert.deepEqual(list.map((one) => [one.number, one.isCurrent, one.origin, one.label, one.fromNumber]), [[3, true, '', '', 0], [2, false, '', '', 0], [1, false, 'made', '', 0]]);
		assert.ok(list.every((one) => one.timeSaved > 0));
		assert.equal(store.versionCurrentOf(id).number, 3);
		// an earlier one is looked at: its map, the editor as it was
		const [, second, first] = list;
		assert.equal(store.versionRead(id, first.versionId).data.label, 'Version one');
		assert.equal(store.versionRead(id, second.versionId).data.label, 'Version two');
		assert.equal(store.labelOf(store.draftGet(id)), 'Version three');

		// switched to: the head moves, the editor shows it as saved, every version stays listed
		fake.callList.length = 0;
		const switched = await store.versionSwitch(id, first.versionId);
		assert.equal(switched.code, 0);
		await settle();
		assert.deepEqual(fake.callList, [['checkout', id, 1], ['meta', id, 'Version one']]);
		assert.deepEqual([store.labelOf(store.draftGet(id)), store.isDirtyOf(id), labelOfText(store.draftGet(id).text)], ['Version one', false, 'Version one']);
		assert.deepEqual(store.versionListOf(id).map((one) => [one.number, one.isCurrent]), [[3, false], [2, false], [1, true]]);
		assert.equal(store.draftGet(id).timeChanged, first.timeSaved);
		// the next save goes on from the one switched to: a new version, made from the first
		await saveAs('Version four');
		assert.deepEqual(store.versionListOf(id).map((one) => [one.number, one.isCurrent, one.fromNumber]), [[4, true, 1], [3, false, 0], [2, false, 0], [1, false, 0]]);

		// changes not saved in the editor when switching: saved as a version first, so nothing is lost
		editorStore.dataReplace({ ...editorStore.data, label: 'Version five, not saved' });
		fake.callList.length = 0;
		assert.equal((await store.versionSwitch(id, second.versionId, { isSavedFirst: true })).code, 0);
		await settle();
		assert.deepEqual(fake.callList.map((call) => call.slice(0, 3)), [['write', id, 'newVersion'], ['meta', id, 'Version five, not saved'], ['checkout', id, 2], ['meta', id, 'Version two']]);
		assert.equal(store.versionListOf(id).length, 5);
		assert.equal(labelOfText(fake.service.assetTextGet(id, { versionId: store.versionListOf(id)[0].versionId }).text), 'Version five, not saved');
		assert.deepEqual([store.labelOf(store.draftGet(id)), store.isDirtyOf(id)], ['Version two', false]);
		// or given up: the editor takes the version, and no version is made of them
		editorStore.dataReplace({ ...editorStore.data, label: 'Thrown away' });
		assert.equal((await store.versionSwitch(id, first.versionId)).code, 0);
		assert.deepEqual([store.labelOf(store.draftGet(id)), store.isDirtyOf(id), store.versionListOf(id).length], ['Version one', false, 5]);

		// the version a map is on is labelled, in place: no version is made by it; an earlier one is not
		fake.callList.length = 0;
		assert.equal(store.versionLabelRefusalGet(id, first.versionId), '');
		assert.equal(store.versionLabelRefusalGet(id, second.versionId), VERSION_REFUSAL_NOT_CURRENT);
		assert.equal((await store.versionLabelSet(id, second.versionId, 'no')).code, -8);
		assert.equal((await store.versionLabelSet(id, first.versionId, '  before the roads  ')).code, 0);
		assert.deepEqual(fake.callList, [['write', id, 'inPlace']]);
		assert.deepEqual(store.versionListOf(id).map((one) => one.label), ['', '', '', '', 'before the roads']);
		assert.equal(store.versionListOf(id).length, 5);
		assert.equal(labelOfText(fake.service.assetTextGet(id).text), 'Version one');
		// taken away again: the version says what it is by itself
		assert.equal((await store.versionLabelSet(id, first.versionId, '')).code, 0);
		assert.equal(store.versionListOf(id).at(-1).label, '');

		// a version that is not the current one is deleted; the current one never
		assert.equal(store.versionDeleteRefusalGet(id, first.versionId), VERSION_REFUSAL_CURRENT);
		assert.equal((await store.versionDelete(id, first.versionId)).code, -8);
		assert.equal((await store.versionDelete(id, second.versionId)).code, 0);
		assert.deepEqual(store.versionListOf(id).map((one) => [one.number, one.isCurrent]), [[4, false], [3, false], [2, false], [1, true]]);
		// what the place refuses is said, and nothing changes
		fake.service.assetVersionCheckout = async () => ({ code: -9, message: 'the storage is not reached' });
		const refused = await store.versionSwitch(id, store.versionListOf(id)[0].versionId);
		assert.deepEqual([refused.code, refused.message], [-9, 'the storage is not reached']);
		assert.deepEqual(store.keepProblem, { draftId: id, message: 'the storage is not reached', kind: 'version' });
		assert.equal(store.labelOf(store.draftGet(id)), 'Version one');
	}
});

test('the versions of a map are shown in their dialog, which closes when the map leaves the list', async () => {
	const fake = objectFake();
	fake.assetPut('a', 'First');
	const store = new ShowcaseEditorStore({ service: fake.service });
	store.versionOpen('none');
	assert.equal(store.versionDraftId, '');
	store.versionOpen('a');
	assert.deepEqual([store.versionDraftId, store.draftIdShown], ['a', 'a']);
	store.draftDelete('a');
	assert.equal(store.versionDraftId, '');
});

test('on a page with no partition kept in a browser, the maps of the browser last for the visit and nothing is asked', async () => {
	const fake = objectFake({ isBound: false, isBrowserKept: false });
	const store = new ShowcaseEditorStore({ service: fake.service });
	const id = store.draftAdd(mapBlockDataNewBuild('For this visit'));
	const editorStore = store.editorStoreGet(id);
	editorStore.dataReplace({ ...editorStore.data, label: 'Saved for this visit' });
	store.draftSave(id);
	store.draftDelete(id);
	store.draftDeleteUndo();
	await settle();
	assert.deepEqual(fake.callList, []);
	assert.deepEqual([store.isStorageAvailable, store.draftList.length, store.labelOf(store.draftList[0])], [false, 1, 'Saved for this visit']);
	assert.deepEqual(store.versionListOf(store.draftList[0].id), []);
});
