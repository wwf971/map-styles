import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observable, runInAction } from 'mobx';
import { mapBlockDataNewBuild, mapBlockDataTextBuild } from '../../map-block/MapBlockData.ts';
import { DRAFT_PARTITION, MOVE_REFUSAL_SIGNED_OUT, ShowcaseEditorStore, draftFromOfPathList, draftPathListBuild, draftTimeMsOf } from './ShowcaseEditorStore.js';

// The maps of the editor of the portal (doc/map-styles-showcase.md#the-editor), where they are kept
// for an account: the assets of the partition `real` of the object providing the portal. The object
// is played here by what the store asks of it.

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const mapText = (label) => mapBlockDataTextBuild(mapBlockDataNewBuild(label), 'tight');

function objectFake({ isBound = true, status = 'found' } = {}) {
	const state = observable({ status, isBound, assetList: [], reason: '' }, {}, { deep: true });
	const callList = [];
	const assetGet = (key) => state.assetList.find((asset) => asset.key === key);
	const service = {
		get object() { return { status: state.status }; },
		get partitionList() { return [{ id: 'example', isDefault: true, storage: null }, { id: DRAFT_PARTITION, storage: state.isBound ? { driverPlace: 'page' } : { driverPlace: 'server' } }]; },
		assetList: (kind) => state.assetList.filter((asset) => !kind || asset.kind === kind),
		assetTextGet: (key) => { const asset = assetGet(key); return asset ? { status: asset.textStatus, text: asset.text } : { status: 'error', message: 'none' }; },
		partitionWriteUnavailableReasonGet: () => state.reason,
		assetCreate: async (input) => {
			callList.push(['create', input.key, input.partition, input.pathList, input.name]);
			runInAction(() => state.assetList.push({ key: input.key, kind: input.kind, name: input.name, pathList: input.pathList, partition: input.partition, status: 'found', item: { timeCreated: '20261211_10000000+09' }, text: input.text, textStatus: 'done' }));
			return { code: 0, message: '', data: { key: input.key } };
		},
		assetWrite: async (key, text) => {
			callList.push(['write', key]);
			runInAction(() => { assetGet(key).text = text; });
			return { code: 0, message: '' };
		},
		assetMetaSet: async (key, change) => {
			callList.push(['meta', key, change.name]);
			return { code: 0, message: '' };
		},
		assetRemove: async (key) => {
			callList.push(['remove', key]);
			runInAction(() => { state.assetList.splice(state.assetList.findIndex((asset) => asset.key === key), 1); });
			return { code: 0, message: '' };
		},
	};
	const assetPut = (key, label, more = {}) => runInAction(() => state.assetList.push({
		key, kind: 'map', name: label, pathList: [`/${DRAFT_PARTITION}/map/${key}`], partition: DRAFT_PARTITION, status: 'found',
		item: { timeCreated: '20261210_10000000+09', versionList: [{ time: '20261210_12000000+09' }] }, text: mapText(label), textStatus: 'done', ...more,
	}));
	return { state, service, callList, assetPut, assetGet };
}

test('which places there are is what the page says of the partition, and who is acted as', async () => {
	// a page without the storage point: this browser alone
	const plain = new ShowcaseEditorStore();
	assert.deepEqual([plain.isReady, plain.isAccountOffered, plain.isAccountOpen, plain.placeNew], [true, false, false, 'browser']);
	assert.equal(new ShowcaseEditorStore({ service: objectFake({ isBound: false }).service }).isAccountOffered, false);
	// a page with it, a person signed in: both, a new map the account's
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
});

test('the paths of a map kept for an account say what it was copied from', () => {
	assert.deepEqual(draftPathListBuild('abc', null), ['/real/map/abc']);
	assert.deepEqual(draftPathListBuild('abc', { object: 'frontend:w65il1ops1t', map: 'jp-kanto', name: 'Kanto' }), ['/real/map/abc', '/real/from/w65il1ops1t/jp-kanto/abc']);
	assert.deepEqual(draftPathListBuild('abc', { object: '', map: 'tokyo-rail' }), ['/real/map/abc', '/real/from/-/tokyo-rail/abc']);
	assert.deepEqual(draftFromOfPathList(['/real/map/abc', '/real/from/w65il1ops1t/jp-kanto/abc']), { object: 'frontend:w65il1ops1t', map: 'jp-kanto', name: '' });
	assert.deepEqual(draftFromOfPathList(['/real/map/abc', '/real/from/-/tokyo-rail/abc']), { object: '', map: 'tokyo-rail', name: '' });
	assert.equal(draftFromOfPathList(['/real/map/abc']), null);
	assert.equal(draftTimeMsOf('20261207_10300000+09'), Date.UTC(2026, 11, 7, 1, 30, 0));
	assert.equal(draftTimeMsOf(''), 0);
});

test('the maps of the account are its drafts, made, saved and deleted where it keeps them', async () => {
	const fake = objectFake();
	fake.assetPut('kanto', 'Kanto', { pathList: ['/real/map/kanto', '/real/from/w65il1ops1t/jp-kanto/kanto'] });
	// a map of another partition (an example of the page) is no map of the reader's
	runInAction(() => fake.state.assetList.push({ key: 'shapes', kind: 'map', name: 'Shapes', pathList: ['/example/map/shapes'], partition: 'example', status: 'found', item: {}, text: mapText('Shapes'), textStatus: 'done' }));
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
	assert.deepEqual(fake.callList.slice(1), [['write', id], ['meta', id, 'North']]);
	assert.equal(fake.assetGet(id).text, store.draftGet(id).text);
	assert.equal(store.isDirtyOf(id), false);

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
		fake.assetGet('a').text = mapText('First, elsewhere');
		fake.assetGet('b').text = mapText('Second, elsewhere');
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

test('who only reads makes, saves and deletes nothing', async () => {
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

test('what the account does not keep is said', async () => {
	const fake = objectFake();
	fake.service.assetCreate = async () => ({ code: -10, message: 'the space is full' });
	const store = new ShowcaseEditorStore({ service: fake.service });
	const id = store.draftAdd(mapBlockDataNewBuild('Kept nowhere'));
	await settle();
	assert.deepEqual(store.keepProblem, { draftId: id, message: 'the space is full', kind: 'keep' });
});

// ---------- maps of this browser beside those of the account, and moving between the two ----------

// the local storage of a browser, for one test: what the store keeps in it is read back
function browserStorageFake() {
	const byKey = new Map();
	const storage = {
		getItem: (key) => (byKey.has(key) ? byKey.get(key) : null),
		setItem: (key, value) => { byKey.set(key, String(value)); },
		removeItem: (key) => { byKey.delete(key); },
	};
	const keptIdList = () => (JSON.parse(byKey.get('map-styles.showcase.draftList') || '{"draftList":[]}').draftList ?? []).map((draft) => draft.id);
	return { storage, keptIdList, byKey };
}

async function withBrowserStorage(run) {
	const browser = browserStorageFake();
	globalThis.localStorage = browser.storage;
	try {
		await run(browser);
	} finally {
		delete globalThis.localStorage;
	}
}

test('a visitor keeps maps in this browser; signed in, they stand beside the maps of the account, each saying its place', async () => {
	await withBrowserStorage(async (browser) => {
		const fake = objectFake();
		fake.assetPut('cloud', 'In the cloud');
		const access = observable.box('none');
		const store = new ShowcaseEditorStore({ service: fake.service, accessGet: () => access.get() });
		const idLocal = store.draftAdd(mapBlockDataNewBuild('Drawn as a visitor'));
		assert.equal(store.draftGet(idLocal).place, 'browser');
		assert.deepEqual(browser.keptIdList(), [idLocal]);
		assert.deepEqual(fake.callList, []);
		assert.equal(store.moveRefusalGet(idLocal, 'account'), MOVE_REFUSAL_SIGNED_OUT);
		// the maps of the account are not there for a visitor
		assert.deepEqual(store.draftList.map((draft) => draft.id), [idLocal]);
		runInAction(() => access.set('full'));
		assert.deepEqual(store.draftList.map((draft) => [draft.id, draft.place]), [[idLocal, 'browser'], ['cloud', 'account']]);
		// a new map of a person signed in is the account's; a copy of a map stays where the map is
		const idNewOne = store.draftAdd(mapBlockDataNewBuild('Drawn signed in'));
		assert.equal(store.draftGet(idNewOne).place, 'account');
		const idCopy = store.draftDuplicate(idLocal);
		assert.equal(store.draftGet(idCopy).place, 'browser');
		await settle();
		assert.deepEqual(browser.keptIdList().sort(), [idLocal, idCopy].sort());
		// signed out again: the maps of the browser stay, those of the account leave the page
		runInAction(() => access.set('none'));
		assert.deepEqual(store.draftList.map((draft) => draft.place), ['browser', 'browser']);
		// another page of this browser reads the same maps
		const again = new ShowcaseEditorStore({ service: fake.service, accessGet: () => 'none' });
		assert.deepEqual(again.draftList.map((draft) => draft.id).sort(), [idLocal, idCopy].sort());
	});
});

test('a map moves to the account and back: kept in one place alone, its editor and its undo the same', async () => {
	await withBrowserStorage(async (browser) => {
		const fake = objectFake();
		const store = new ShowcaseEditorStore({ service: fake.service });
		const id = store.draftAdd(mapBlockDataNewBuild('Mine'), { object: '', map: 'tokyo-rail', name: 'Tokyo' }, 'browser');
		assert.equal(store.draftGet(id).place, 'browser');
		const draft = store.draftGet(id);
		const editorStore = store.editorStoreGet(id);
		// a change not saved yet stays in the editor through the move
		editorStore.dataReplace({ ...editorStore.data, label: 'Mine, being changed' });
		const textSaved = draft.text;

		const moving = store.draftMove(id, 'account');
		assert.equal(store.movingToOf(id), 'account');
		const moved = await moving;
		assert.equal(moved.code, 0);
		assert.equal(store.movingToOf(id), '');
		assert.deepEqual(fake.callList, [['create', id, 'real', ['/real/map/' + id, `/real/from/-/tokyo-rail/${id}`], 'Mine']]);
		assert.equal(fake.assetGet(id).text, textSaved);
		// one draft, the same one, now the account's; nothing of it left in the browser
		assert.deepEqual(store.draftList.map((one) => [one.id, one.place]), [[id, 'account']]);
		assert.equal(store.draftGet(id), draft);
		assert.equal(store.editorStoreGet(id), editorStore);
		assert.equal(store.isDirtyOf(id), true);
		assert.deepEqual(browser.keptIdList(), []);
		// saved from here on where it is now
		store.draftSave(id);
		await settle();
		assert.deepEqual(fake.callList.slice(1), [['write', id], ['meta', id, 'Mine, being changed']]);

		const back = await store.draftMove(id, 'browser');
		assert.equal(back.code, 0);
		assert.deepEqual(fake.callList.at(-1), ['remove', id]);
		assert.deepEqual(store.draftList.map((one) => [one.id, one.place]), [[id, 'browser']]);
		assert.equal(store.draftGet(id), draft);
		assert.equal(store.editorStoreGet(id), editorStore);
		assert.deepEqual(browser.keptIdList(), [id]);
		assert.equal(JSON.parse(browser.byKey.get('map-styles.showcase.draftList')).draftList[0].text, draft.text);
		assert.equal(store.keepProblem, null);
		// what the page held is what is kept: the map as saved in its editor
		assert.equal(draft.text, editorStore.dataTextTight);
	});
});

test('a move the destination refuses leaves the map where it was, and says so', async () => {
	await withBrowserStorage(async (browser) => {
		const fake = objectFake();
		fake.assetPut('cloud', 'In the cloud');
		const store = new ShowcaseEditorStore({ service: fake.service });
		const id = store.draftAdd(mapBlockDataNewBuild('Mine'), null, 'browser');
		const create = fake.service.assetCreate;
		fake.service.assetCreate = async () => ({ code: -10, message: 'the space is full' });
		const refused = await store.draftMove(id, 'account');
		assert.equal(refused.code, -10);
		assert.equal(store.draftGet(id).place, 'browser');
		assert.deepEqual(browser.keptIdList(), [id]);
		assert.deepEqual(store.keepProblem, { draftId: id, message: 'the space is full', kind: 'move' });
		fake.service.assetCreate = create;
		// the account does not let a map go: it stays the account's, and the browser keeps none of it
		fake.service.assetRemove = async () => ({ code: -5, message: 'the storage is not reached' });
		const kept = await store.draftMove('cloud', 'browser');
		assert.equal(kept.code, -5);
		assert.equal(store.draftGet('cloud').place, 'account');
		assert.deepEqual(browser.keptIdList(), [id]);
	});
});

test('a move cut short is mended when the maps are read again', async () => {
	await withBrowserStorage(async (browser) => {
		// the page closed after the account took the map and before the browser let it go
		const text = mapText('Half moved');
		browser.storage.setItem('map-styles.showcase.draftList', JSON.stringify({ draftList: [
			{ id: 'same', text, from: null, timeCreated: 5, timeChanged: 5 },
			{ id: 'other', text: mapText('Changed in the browser since'), from: null, timeCreated: 4, timeChanged: 6 },
		], draftIdShown: 'same' }));
		const fake = objectFake();
		fake.assetPut('same', 'Half moved');
		fake.assetPut('other', 'As the account has it');
		const store = new ShowcaseEditorStore({ service: fake.service });
		// the same map: once, the account's. another map by now: both, the browser's under an id of its own
		const list = store.draftList.map((draft) => [store.labelOf(draft), draft.place]).sort();
		assert.deepEqual(list, [['As the account has it', 'account'], ['Changed in the browser since', 'browser'], ['Half moved', 'account']]);
		assert.equal(new Set(store.draftList.map((draft) => draft.id)).size, 3);
		assert.equal(browser.keptIdList().length, 1);
	});
});
