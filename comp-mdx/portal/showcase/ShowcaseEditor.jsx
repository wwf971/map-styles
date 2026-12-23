import { useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Check, Copy, Download, History, House, LoaderCircle, Pencil, Trash2, X } from 'lucide-react';
import { DocMenu, docMenuEntryBuild, docMenuSeparatorBuild, timeTextDisplay } from '@wwf971/react-doc';
import { MapBlockEditor } from '../../map-block/MapBlockEditor';
import { mapBlockDataTextBuild } from '../../map-block/MapBlockData';
import { MapBlockSelect } from '../../map-block/MapBlockSelect.jsx';
import { MapBlockDownloadButton } from '../../map-block/image/MapBlockDownloadButton.jsx';
import { MapAssistant } from '../../assistant/MapAssistant.jsx';
import { KeepPlaceMark, keepPlaceIconGet } from '../../keep/KeepPlaceMark.jsx';
import { KeepPlaceSwitch } from '../../keep/KeepPlaceSwitch.jsx';
import { KEEP_PLACE_ACCOUNT, KEEP_PLACE_BROWSER, keepPlaceMoveLabelGet, keepPlaceMoveSaysGet } from '../../keep/map-styles-keep.js';
import { fileDownload } from '../../map-block/image/map-block-image-browser.js';
import { demoDrawingGet, demoMapRead, draftFileKeyGet, draftFromNameGet, editorTemplateListGet, mapAspectGet } from './showcase-map.js';
import { showcaseMapFactListGet } from './showcase-plan.js';
import { MOVE_REFUSAL_ACCOUNT_READ_ONLY, MOVE_REFUSAL_MOVING, MOVE_REFUSAL_SIGNED_OUT, MOVE_REFUSAL_STORAGE_NONE } from './ShowcaseEditorStore.js';
import { ShowcaseVersionButton, ShowcaseVersionDialog } from './ShowcaseVersion.jsx';
import { t, tData } from '../../i18n/map-styles-i18n.js';

// The editor of the portal Showcase (doc/map-styles-showcase.md#the-editor): a topic of its own, where
// the reader makes maps rather than looks at them. Beside it, Home and the reader's maps (drafts, each
// kept in this browser or for the account the reader acts as, and marked with which:
// ShowcaseEditorStore.js, doc/map-styles-keep.md); in it, Home, or the map chosen, in the editor of
// block maps.
// Home has two parts: the templates a map is started from (a blank grid, or a copy of a map of the
// page), and the maps the reader made.
//
//   ┌ beside ─────────────┐ ┌ Home ──────────────────────────────────────────────────────┐
//   │ ⌂ Home              │ │ Templates     [ + blank ] [ map ] [ map ] [ map ] …         │
//   │ Your maps           │ │ Your maps     Open a file…                                  │
//   │   旅の記録 • ☁ 18:05 │ │               [ 旅の記録 • ⋯ ] [ Map 1 ⋯ ]                  │
//   │   Map 1     ▣ 17:40 │ │                                                             │
//   │ where they are kept │ │   or the map chosen: [▣ This browser | ☁ Your account]      │
//   └─────────────────────┘ │   • Unsaved changes  Revert  Save │ Component…  Download     │
//                           └─────────────────────────────────────────────────────────────┘
//
// WHERE A MAP IS KEPT is said beside it wherever it is listed (a drive: this browser only; a cloud:
// the account), and, on a page that has accounts, is a switch in the head of the map: a person
// signed in moves the map to the other place by it, or by the menu of the map. A visitor who
// presses the account there is asked to sign in.
//
// The assistant of the editor (assistant/MapAssistant.jsx, doc/map-assistant.md) stands last in the
// row, beside the editor, while it is shown (the button of the bar of the page), or floats over it.
//
// A change is the editor's until Save (or Ctrl/⌘+S): • marks a map with changes not saved, Revert
// takes it back to the map as saved, and leaving the page with such a map is asked about first.
// Every Save keeps the map as a version: how many there are stands after the time of the last save,
// under the name of the map, and a press on it (or Versions… of the menu of a map) lists them, to
// look at one and to switch to it (ShowcaseVersion.jsx, doc/map-styles-showcase.md#versions).
// A map is taken home, as it is in the editor, as data (its json, which Open a file… reads back),
// as a component in one file (the topic of components, with this map), or as an image.
//
// WHO ONLY READS (editor.isReadOnly: the account is acted as through a link that only reads) is shown
// the maps of the account and each of them in the editor without its ways to change it: no template
// to start from, no file opened, no Save, no Duplicate, no Delete. Taking a map home stays.

// the least width of the list of maps and the editor together, beside the assistant: narrower, the
// assistant floats over the editor instead (250 the list, 14 the gap, 500 the editor)
const ASSISTANT_MAIN_WIDTH_MIN = 764;

// the size of the labels of a map drawn small that names none: in cells
const LABEL_SIZE_FALLBACK = 0.29;

export const ShowcaseEditor = observer(function ShowcaseEditor({ page }) {
	const { editor, topic } = page;
	const draft = editor.draftShown;
	const isHome = page.store.isEditorHome || !draft;
	// the page left (closed, reloaded) while a map has changes not saved: the browser asks first
	useEffect(() => {
		const handleBeforeUnload = (event) => {
			if (!editor.isAnyDirty()) return;
			event.preventDefault();
			event.returnValue = '';
		};
		window.addEventListener('beforeunload', handleBeforeUnload);
		return () => window.removeEventListener('beforeunload', handleBeforeUnload);
	}, [editor]);
	return (
		<section className="map-showcase-editor" aria-label={tData(topic, 'label')}>
			<ShowcaseEditorSide page={page} isHome={isHome} />
			<div className="map-showcase-editor-main">
				{isHome ? <ShowcaseEditorHome page={page} /> : <ShowcaseEditorDraft key={draft.id} page={page} draft={draft} />}
			</div>
			{/* the assistant of the editor (doc/map-assistant.md): beside the editor, or floating over it */}
			<MapAssistant assistant={page.assistant} config={{ mainWidthMin: ASSISTANT_MAIN_WIDTH_MIN }} />
			{/* the versions of the map the reader asked them of, in a dialog of the page */}
			<ShowcaseVersionDialog page={page} />
		</section>
	);
});

// a map of the reader's shown in the editor
function draftOpen(page, draftId) {
	page.editor.draftShow(draftId);
	page.store.editorHomeSet(false);
}

// the menu of a map of the reader's (⋯, or a right click on it): one, wherever the map is listed
function useDraftMenu(page) {
	const { editor } = page;
	const [menu, menuSet] = useState(null);
	const menuOpen = (draftOne, event) => {
		event.preventDefault();
		event.stopPropagation();
		menuSet({ draftId: draftOne.id, point: { x: event.clientX, y: event.clientY }, anchorElement: event.currentTarget });
	};
	const menuChoose = (id) => {
		const draftId = menu?.draftId;
		menuSet(null);
		if (!draftId) return;
		if (id === 'rename') {
			// its name typed where it stands, in the head of the editor: the map is shown first
			draftOpen(page, draftId);
			editor.renameStart(draftId);
		}
		if (id === 'duplicate') editor.draftDuplicate(draftId);
		if (id === 'version') {
			// the versions are of the map shown: it is shown first
			draftOpen(page, draftId);
			editor.versionOpen(draftId);
		}
		if (id === 'data') draftDataDownload(editor, draftId);
		if (id === 'delete') editor.draftDelete(draftId);
		if (id === 'move') draftPlaceAsk(page, draftId, placeOtherOf(editor.draftGet(draftId)?.place));
	};
	const draftOfMenu = menu ? editor.draftGet(menu.draftId) : null;
	const isReadOnly = draftOfMenu ? editor.isReadOnlyOf(draftOfMenu.id) : editor.isReadOnly;
	// to the other place: offered where the page has accounts and the maps of this browser are
	// listed; what keeps it from being done now is said on the entry
	const placeTo = placeOtherOf(draftOfMenu?.place);
	const isMoveListed = Boolean(draftOfMenu) && editor.isAccountOffered && editor.isBrowserShown && (editor.isMoveOffered || placeTo === KEEP_PLACE_ACCOUNT);
	const moveRefusal = draftOfMenu ? editor.moveRefusalGet(draftOfMenu.id, placeTo) : '';
	// a visitor is asked to sign in by the entry itself: it stays pressable
	const moveReason = moveRefusal && moveRefusal !== MOVE_REFUSAL_SIGNED_OUT ? moveRefusalWordGet(editor, moveRefusal) : '';
	const moveEntryList = isMoveListed ? [
		docMenuEntryBuild('move', keepPlaceIconGet(placeTo), keepPlaceMoveLabelGet(placeTo), { reason: moveReason, title: moveRefusal === MOVE_REFUSAL_SIGNED_OUT ? t('Sign in first: a map is kept for an account once you are signed in.') : keepPlaceMoveSaysGet(placeTo), isBusy: moveRefusal === MOVE_REFUSAL_MOVING }),
	] : [];
	// the versions of the map: looked at by who only reads too; a map that is not kept has none
	const versionEntry = docMenuEntryBuild('version', History, t('Versions…'), { reason: draftOfMenu && editor.versionListOf(draftOfMenu.id).length === 0 ? t('This map is not kept yet, so it has no versions.') : '' });
	const menuNode = menu ? (
		<DocMenu
			point={menu.point}
			anchorElement={menu.anchorElement}
			itemList={isReadOnly ? [
				// a map that is only read is still copied, where a copy can be kept
				...(editor.isReadOnly ? [] : [docMenuEntryBuild('duplicate', Copy, t('Duplicate'))]),
				versionEntry,
				docMenuEntryBuild('data', Download, t('Download as data (.json)')),
			] : [
				docMenuEntryBuild('rename', Pencil, t('Rename')),
				docMenuEntryBuild('duplicate', Copy, t('Duplicate')),
				versionEntry,
				docMenuEntryBuild('data', Download, t('Download as data (.json)')),
				...(moveEntryList.length ? [docMenuSeparatorBuild('rule-move'), ...moveEntryList] : []),
				docMenuSeparatorBuild('rule'),
				docMenuEntryBuild('delete', Trash2, t('Delete'), { isDanger: true, reason: moveRefusal === MOVE_REFUSAL_MOVING ? t('It is being moved') : '' }),
			]}
			onChoose={menuChoose}
			onClose={() => menuSet(null)}
		/>
	) : null;
	return { menuOpen, menuNode };
}

// the place a map is not kept in
function placeOtherOf(place) {
	return place === KEEP_PLACE_ACCOUNT ? KEEP_PLACE_BROWSER : KEEP_PLACE_ACCOUNT;
}

// why a map does not move now, in the language shown
function moveRefusalWordGet(editor, refusal) {
	if (refusal === MOVE_REFUSAL_SIGNED_OUT) return t('Sign in first: a map is kept for an account once you are signed in.');
	if (refusal === MOVE_REFUSAL_MOVING) return t('It is being moved');
	if (refusal === MOVE_REFUSAL_ACCOUNT_READ_ONLY) return t('The maps of the account cannot be changed now: {reason}', { reason: editor.accountReadOnlyReason || t('it only reads') });
	if (refusal === MOVE_REFUSAL_STORAGE_NONE) return t('This browser keeps nothing for this page: the map stays with your account.');
	// what the storage of the page says of the move, in its own words
	return refusal;
}

// the reader asks for a map to be kept in the other place: moved, for a person signed in; a
// visitor is asked to sign in first, and presses again once signed in
function draftPlaceAsk(page, draftId, placeTo) {
	const { editor } = page;
	const refusal = editor.moveRefusalGet(draftId, placeTo);
	if (refusal === MOVE_REFUSAL_SIGNED_OUT) {
		page.account?.signIn?.(t('Sign in to keep your maps for your account. The maps of this browser stay here until you move them.'));
		return;
	}
	if (refusal) return;
	void editor.draftMove(draftId, placeTo);
}

// the mark of where a map is kept, beside it in a list: a spinner while it is on its way
const DraftPlaceMark = observer(function DraftPlaceMark({ editor, draft, size = 13 }) {
	if (editor.movingToOf(draft.id)) {
		return <span className="map-styles-keep-mark" title={editor.movingToOf(draft.id) === KEEP_PLACE_ACCOUNT ? t('Moving to your account…') : t('Moving to this browser…')}><LoaderCircle className="map-styles-keep-spin" size={size} aria-hidden="true" /></span>;
	}
	return <KeepPlaceMark place={draft.place} size={size} />;
});

// ---------- beside: Home, and the reader's maps ----------

const ShowcaseEditorSide = observer(function ShowcaseEditorSide({ page, isHome }) {
	const { editor, topic } = page;
	const { menuOpen, menuNode } = useDraftMenu(page);
	return (
		<aside className="map-showcase-editor-side">
			<header className="map-showcase-editor-side-head">
				<h2 className="map-showcase-editor-side-title">{tData(topic, 'title') || tData(topic, 'label')}</h2>
				{topic.text ? <p className="map-showcase-editor-side-text">{tData(topic, 'text')}</p> : null}
			</header>
			<button
				type="button"
				className={`map-showcase-editor-row is-home ${isHome ? 'is-selected' : ''}`}
				aria-current={isHome}
				title={t('The templates to start a map from, and the maps you made')}
				onClick={() => page.store.editorHomeSet(true)}
			>
				<House size={15} aria-hidden="true" className="map-showcase-editor-row-icon" />
				<span className="map-showcase-editor-row-name">{t('Home')}</span>
			</button>
			<div className="map-showcase-side-label">{mapsLabelGet(page)}</div>
			<ul className="map-showcase-editor-list" aria-label={mapsLabelGet(page)}>
				{editor.draftList.length === 0 ? <li className="map-showcase-editor-list-empty">{editor.isLoading || !editor.isReady ? t('Reading the maps…') : editor.isReadOnly ? t('This account has no map yet.') : t('None yet: start one from a template on Home.')}</li> : null}
				{editor.draftList.map((draftOne) => {
					const isShown = !isHome && draftOne.id === editor.draftIdShown;
					return (
						<li key={draftOne.id}>
							<button
								type="button"
								className={`map-showcase-editor-row ${isShown ? 'is-selected' : ''}`}
								aria-current={isShown}
								onClick={() => draftOpen(page, draftOne.id)}
								onContextMenu={(event) => menuOpen(draftOne, event)}
							>
								<span className="map-showcase-editor-row-name">{editor.labelOf(draftOne) || t('Untitled map')}</span>
								{editor.isDirtyOf(draftOne.id) ? <span className="map-showcase-dirty-dot" title={t('Unsaved changes')} aria-label={t('Unsaved changes')} /> : null}
								<DraftPlaceMark editor={editor} draft={draftOne} size={12} />
								<span className="map-showcase-editor-row-time">{timeTextDisplay(draftOne.timeChanged, { isYearShown: false })}</span>
							</button>
							<button type="button" className="map-showcase-editor-row-more" aria-label={t('More of {name}', { name: editor.labelOf(draftOne) })} title={editor.isReadOnlyOf(draftOne.id) ? t('Versions, download') : t('Rename, duplicate, versions, download, delete')} onClick={(event) => menuOpen(draftOne, event)}>⋯</button>
						</li>
					);
				})}
			</ul>
			{editor.draftDeleted ? (
				<p className="map-showcase-editor-undo" role="status">
					<span>{t('Deleted {name}.', { name: mapLabelOfText(editor.draftDeleted.draft.text) })}</span>
					<button type="button" className="map-showcase-text-button" onClick={editor.draftDeleteUndo}>{t('Undo')}</button>
				</p>
			) : null}
			{editor.keepProblem ? (
				<p className="map-showcase-editor-problem" role="alert">
					{editor.keepProblem.kind === 'move'
						? t('{name} was not moved: {message}', { name: editor.draftGet(editor.keepProblem.draftId) ? editor.labelOf(editor.draftGet(editor.keepProblem.draftId)) || t('Untitled map') : t('The map'), message: moveRefusalWordGet(editor, editor.keepProblem.message) })
						: editor.keepProblem.kind === 'version' ? t('The versions were not changed: {message}', { message: editor.keepProblem.message })
							: t('Not kept: {message}', { message: editor.keepProblem.message })}
				</p>
			) : null}
			<KeptNote page={page} />
			{menuNode}
		</aside>
	);
});

// what the maps of the editor are called: the reader's own, or, where the reader acts as an account
// through a link somebody shared, that account's
function mapsLabelGet(page) {
	const account = page.account;
	return account?.isLink ? t('Maps of {name}', { name: account.name || t('this account') }) : t('Your maps');
}

// why the maps of the account are not changed now, in the language shown: the link only reads,
// else what the page says of the place they are kept at (its own words)
function readOnlyWordGet(editor) {
	return editor.accessGet() === 'read' ? t('This link only reads: the maps are shown, not changed') : editor.accountReadOnlyReason || editor.readOnlyReason;
}

// where the maps are kept, under their list: a sentence where there is one place, the two marks
// with what each means where a person signed in has maps in both
const KeptNote = observer(function KeptNote({ page }) {
	const { editor } = page;
	if (!editor.isBrowserShown) {
		// the maps of an account, through a link somebody shared
		return (
			<p className="map-showcase-editor-kept">
				{editor.isReadOnly ? t('You are looking at these maps through a link that only reads: nothing here is changed.') : t('Kept for this account: what you change here is changed for it.')}
			</p>
		);
	}
	if (!editor.isAccountOpen) {
		return (
			<p className="map-showcase-editor-kept">
				{editor.isStorageAvailable ? t('Kept in this browser only. Download a map to keep it elsewhere.') : t('This browser keeps nothing for this page: your maps last until it is closed.')}
				{editor.isAccountOffered ? <>{' '}<button type="button" className="map-showcase-text-button" onClick={() => page.account?.signIn?.(t('Sign in to keep your maps for your account. The maps of this browser stay here until you move them.'))}>{t('Sign in to keep maps for your account.')}</button></> : null}
			</p>
		);
	}
	return (
		<div className="map-showcase-editor-kept is-legend">
			<p><KeepPlaceMark place={KEEP_PLACE_BROWSER} size={12} /><span>{t('Kept in this browser only.')}</span></p>
			<p><KeepPlaceMark place={KEEP_PLACE_ACCOUNT} size={12} /><span>{editor.accountReadOnlyReason ? t('Kept for your account. It cannot be changed now: {reason}', { reason: readOnlyWordGet(editor) }) : t('Kept for your account: there again wherever you sign in.')}</span></p>
			<p>{t('A map moves from one to the other by its menu, or in its head.')}</p>
		</div>
	);
});

function mapLabelOfText(text) {
	try {
		return JSON.parse(text)?.label || t('Untitled map');
	} catch {
		return t('Untitled map');
	}
}

function draftDataDownload(editor, draftId) {
	const data = editor.dataGet(draftId);
	if (!data) return;
	fileDownload(mapBlockDataTextBuild(data, 'pretty'), `${draftFileKeyGet(data, editor.draftGet(draftId)?.from)}.json`, 'application/json;charset=utf-8');
}

// ---------- Home: the templates, and the maps the reader made ----------

const ShowcaseEditorHome = observer(function ShowcaseEditorHome({ page }) {
	const { editor } = page;
	const templateList = editorTemplateListGet(page);
	const fileInputRef = useRef(null);
	const [problem, problemSet] = useState('');
	const { menuOpen, menuNode } = useDraftMenu(page);
	const blankCreate = () => {
		editor.draftBlankCreate(t('New map'));
		page.store.editorHomeSet(false);
	};
	const fileRead = async (event) => {
		const file = event.target.files?.[0];
		event.target.value = '';
		if (!file) return;
		const answer = editor.draftFromText(await file.text(), file.name);
		problemSet(answer.code === 0 ? '' : t('{name} is not a block map: {reason}', { name: file.name, reason: answer.message }));
		if (answer.code === 0) page.store.editorHomeSet(false);
	};
	const isReadOnly = editor.isReadOnly;
	return (
		<div className="map-showcase-editor-home">
			{/* who only reads starts no map: the templates are not offered */}
			{isReadOnly ? null : (
			<section className="map-showcase-editor-home-part" aria-labelledby="map-showcase-editor-template">
				<header className="map-showcase-editor-home-head">
					<h2 id="map-showcase-editor-template" className="map-showcase-editor-home-title">{t('Templates')}</h2>
					<p className="map-showcase-editor-home-text">{t('A new map from a blank grid, or from a copy of a map of this page. The map copied from stays as it is.')}</p>
				</header>
				<ul className="map-showcase-editor-tile-list">
					<ShowcaseEditorTile
						className="is-blank"
						picture={<span className="map-showcase-editor-blank-mark">+</span>}
						name={t('Blank map')}
						fact={t('A grid of 12 × 8 cells, two blocks on it')}
						onPress={blankCreate}
					/>
					{templateList.map((template) => <ShowcaseEditorTemplate key={`${template.object}|${template.map}`} page={page} template={template} />)}
				</ul>
			</section>
			)}
			<section className="map-showcase-editor-home-part" aria-labelledby="map-showcase-editor-mine">
				<header className="map-showcase-editor-home-head">
					<div className="map-showcase-editor-home-title-row">
						<h2 id="map-showcase-editor-mine" className="map-showcase-editor-home-title">{mapsLabelGet(page)}</h2>
						{isReadOnly ? null : (
							<>
								<button type="button" className="map-showcase-button" title={t('A map downloaded as data before (.json), as a new map of yours')} onClick={() => fileInputRef.current?.click()}>{t('Open a file…')}</button>
								<input ref={fileInputRef} type="file" accept=".json,application/json" hidden onChange={fileRead} />
							</>
						)}
					</div>
					<p className="map-showcase-editor-home-text">
						{isReadOnly ? t('The maps of this account. Press one to look at it.')
							: !editor.isBrowserShown ? t('The maps of this account. Press one to edit it.')
								: editor.isAccountOpen ? t('The maps you made. Each says where it is kept: in this browser only, or for your account. Press one to edit it.')
									: t('The maps you made, kept in this browser. Press one to edit it.')}
					</p>
					{problem ? <p className="map-showcase-editor-problem" role="alert">{problem}</p> : null}
				</header>
				{editor.draftList.length === 0 ? (
					<p className="map-showcase-editor-home-empty">{editor.isLoading || !editor.isReady ? t('Reading the maps…') : isReadOnly ? t('This account has no map yet.') : t('None yet: start one from a template above.')}</p>
				) : (
					<ul className="map-showcase-editor-tile-list">
						{editor.draftList.map((draftOne) => <ShowcaseEditorDraftTile key={draftOne.id} page={page} draft={draftOne} onMenu={menuOpen} />)}
					</ul>
				)}
			</section>
			{menuNode}
		</div>
	);
});

// a map drawn small in a tile, as it is shown, without a frame of its own
function TileMap({ mapData, drawing = null }) {
	return (
		<span className="map-showcase-editor-tile-map">
			<MapBlockSelect
				data={{ mapData, blockSelectedIdList: [] }}
				config={{ mode: 'display', mapWidthMax: 980, backgroundColor: 'transparent', labelSize: mapData.view.labelSize ? undefined : LABEL_SIZE_FALLBACK, isLegendHidden: true, drawing }}
			/>
		</span>
	);
}

const ShowcaseEditorTemplate = observer(function ShowcaseEditorTemplate({ page, template }) {
	const read = demoMapRead(page, { object: template.object, map: template.map });
	if (read.status !== 'done') return null;
	const mapData = read.data;
	const factList = showcaseMapFactListGet(mapData, t);
	const create = () => {
		page.editor.draftFromMap(mapData, { object: template.object, map: template.map, name: template.name || read.asset.name || template.map });
		page.store.editorHomeSet(false);
	};
	return (
		<ShowcaseEditorTile
			pictureStyle={{ '--demo-ground': mapData.view.backgroundColor, '--fit-aspect': mapAspectGet(mapData) }}
			picture={<TileMap mapData={mapData} drawing={read.drawing} />}
			name={template.name || mapData.label}
			fact={factList.slice(0, 3).join(' · ')}
			title={t('A copy of {name}, to change', { name: template.name || mapData.label })}
			onPress={create}
		/>
	);
});

const ShowcaseEditorDraftTile = observer(function ShowcaseEditorDraftTile({ page, draft, onMenu }) {
	const { editor } = page;
	const mapData = editor.dataGet(draft.id);
	if (!mapData) return null;
	const name = mapData.label || t('Untitled map');
	const isDirty = editor.isDirtyOf(draft.id);
	const isReadOnly = editor.isReadOnlyOf(draft.id);
	return (
		<ShowcaseEditorTile
			pictureStyle={{ '--demo-ground': mapData.view.backgroundColor, '--fit-aspect': mapAspectGet(mapData) }}
			picture={<TileMap mapData={mapData} drawing={demoDrawingGet(page, '', draft.from?.map ?? '')} />}
			name={isDirty ? <>{name}<span className="map-showcase-dirty-dot" title={t('Unsaved changes')} aria-label={t('Unsaved changes')} /></> : name}
			label={name}
			fact={<><DraftPlaceMark editor={editor} draft={draft} size={12} />{isDirty ? t('unsaved changes') : t('saved {time}', { time: timeTextDisplay(draft.timeChanged, { isYearShown: false }) })}</>}
			title={isReadOnly ? t('Look at {name}', { name }) : t('Edit {name}', { name })}
			onPress={() => draftOpen(page, draft.id)}
			onContextMenu={(event) => onMenu(draft, event)}
			more={<button type="button" className="map-showcase-editor-tile-more" aria-label={t('More of {name}', { name })} title={isReadOnly ? t('Versions, download') : t('Rename, duplicate, versions, download, delete')} onClick={(event) => onMenu(draft, event)}>⋯</button>}
		/>
	);
});

// a tile: a picture, a name, a line of what it is, all of it pressed as one (a map drawn in the
// picture has buttons of its own, so the press is a button laid over it); more: a button over that
function ShowcaseEditorTile({ className = '', picture, pictureStyle, name, label, fact, title, onPress, onContextMenu, more }) {
	return (
		<li className={`map-showcase-editor-tile ${className}`} onContextMenu={onContextMenu}>
			<span className="map-showcase-editor-tile-picture" style={pictureStyle} aria-hidden="true">{picture}</span>
			<span className="map-showcase-editor-tile-name">{name}</span>
			{fact ? <span className="map-showcase-editor-tile-fact">{fact}</span> : null}
			<button type="button" className="map-showcase-editor-tile-hit" aria-label={label ?? name} title={title} onClick={onPress} />
			{more}
		</li>
	);
}

// ---------- the map shown, in the editor ----------

// the name of the map, in the head: a pencil beside it (or a double click on it, or Rename of the
// menu of the map) makes it a field where it stands. Enter, ✓ or leaving the field names the map so
// (a change like any other: Save keeps it); Escape or ✕ leaves the name as it was
const ShowcaseEditorName = observer(function ShowcaseEditorName({ editor, draftId, label, isReadOnly }) {
	const isRenaming = !isReadOnly && editor.renameDraftId === draftId;
	const [text, textSet] = useState('');
	const [problem, problemSet] = useState('');
	const fieldRef = useRef(null);
	const placeRef = useRef(null);
	useEffect(() => {
		if (!isRenaming) return;
		textSet(label || '');
		problemSet('');
		// the whole name selected, to be typed over
		requestAnimationFrame(() => fieldRef.current?.select());
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isRenaming]);
	// another map shown, or the editor gone: no name is being typed any more
	useEffect(() => () => {
		if (editor.renameDraftId === draftId) editor.renameEnd();
	}, [editor, draftId]);
	const finish = () => {
		const name = text.trim();
		if (name === (label || '')) {
			editor.renameEnd();
			return;
		}
		const answer = editor.draftRename(draftId, name);
		if (answer?.code !== 0) {
			problemSet(answer?.message || t('A map needs a name'));
			fieldRef.current?.focus();
			return;
		}
		editor.renameEnd();
	};
	if (!isRenaming) {
		return (
			<span className="map-showcase-editor-name">
				<strong className="map-showcase-editor-head-name" title={label || undefined} onDoubleClick={isReadOnly ? undefined : () => editor.renameStart(draftId)}>{label || t('Untitled map')}</strong>
				{isReadOnly ? null : (
					<button type="button" className="map-showcase-icon-button" title={t('Rename the map')} aria-label={t('Rename the map')} onClick={() => editor.renameStart(draftId)}>
						<Pencil size={14} aria-hidden="true" />
					</button>
				)}
			</span>
		);
	}
	return (
		<span
			ref={placeRef}
			className="map-showcase-editor-name is-renaming"
			// leaving the field for anything but its own buttons names the map. (the pencil that opened
			// the field leaves the page as the field comes, focused: its blur is not the field's)
			onBlur={(event) => {
				if (!placeRef.current?.contains(event.target) || placeRef.current.contains(event.relatedTarget)) return;
				finish();
			}}
		>
			<input
				ref={fieldRef}
				className="map-showcase-editor-name-field"
				value={text}
				aria-label={t('Name of the map')}
				aria-invalid={problem ? 'true' : undefined}
				autoFocus
				onChange={(event) => {
					textSet(event.target.value);
					if (problem) problemSet('');
				}}
				onKeyDown={(event) => {
					if (event.nativeEvent.isComposing || event.keyCode === 229) return;
					if (event.key === 'Enter') {
						event.preventDefault();
						finish();
					}
					if (event.key === 'Escape') {
						event.preventDefault();
						event.stopPropagation();
						editor.renameEnd();
					}
				}}
			/>
			<button type="button" className="map-showcase-icon-button is-primary" title={t('Rename (Enter)')} aria-label={t('Rename (Enter)')} onClick={finish}>
				<Check size={14} aria-hidden="true" />
			</button>
			<button type="button" className="map-showcase-icon-button" title={t('Keep the name (Esc)')} aria-label={t('Keep the name (Esc)')} onClick={() => editor.renameEnd()}>
				<X size={14} aria-hidden="true" />
			</button>
			{problem ? <span className="map-showcase-editor-name-problem" role="alert">{problem}</span> : null}
		</span>
	);
});

const ShowcaseEditorDraft = observer(function ShowcaseEditorDraft({ page, draft }) {
	const { editor } = page;
	const editorStore = editor.editorStoreGet(draft.id);
	if (!editorStore) return null;
	const mapData = editorStore.data;
	const fileKey = draftFileKeyGet(mapData, draft.from);
	// a copy of a map of the page is drawn as the page draws that map (showcase-map.js)
	const drawing = demoDrawingGet(page, '', draft.from?.map ?? '');
	const isDirty = editorStore.isDirty;
	const isReadOnly = editor.isReadOnlyOf(draft.id);
	// its place did not take the map (said beside the list): Save asks again, changed or not
	const isUnkept = editor.isUnkeptOf(draft.id);
	const movingTo = editor.movingToOf(draft.id);
	const isAccountPlace = draft.place === KEEP_PLACE_ACCOUNT;
	// where the map is kept is a switch where the reader may have maps in both places (a page that
	// has accounts, the maps of this browser listed); elsewhere there is one place, and a mark says it
	const isPlaceSwitched = editor.isAccountOffered && editor.isBrowserShown;
	const save = () => editor.draftSave(draft.id);
	// Ctrl/⌘+S anywhere in the map's part of the page saves it (not the browser's saving of the page)
	const handleKeyDown = (event) => {
		if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
		event.preventDefault();
		save();
	};
	return (
		<div className="map-showcase-editor-draft" onKeyDown={handleKeyDown}>
			<header className="map-showcase-editor-head">
				<div className="map-showcase-editor-head-words">
					<ShowcaseEditorName editor={editor} draftId={draft.id} label={mapData.label} isReadOnly={isReadOnly} />
					<span className="map-showcase-editor-head-fact">
						{draft.from ? t('a copy of {name}', { name: draftFromNameGet(page, draft.from) }) : page.account?.isLink ? t('made here') : t('your own')}
						{' · '}
						{t('saved {time}', { time: timeTextDisplay(draft.timeChanged, { isYearShown: false }) })}
						{/* the versions of the map, after the time of the save that made the last one */}
						<ShowcaseVersionButton editor={editor} draft={draft} />
						{isPlaceSwitched ? null : <>{' · '}<KeepPlaceMark place={draft.place} size={12} isLabelShown /></>}
					</span>
				</div>
				<div className="map-showcase-editor-head-action">
					{isPlaceSwitched ? (
						<KeepPlaceSwitch
							place={draft.place}
							movingTo={movingTo}
							label={t('Where this map is kept')}
							titleByPlace={editor.isAccountOpen ? {} : { [KEEP_PLACE_ACCOUNT]: t('Sign in to keep this map for your account.') }}
							onAsk={(placeTo) => draftPlaceAsk(page, draft.id, placeTo)}
						/>
					) : null}
					{isReadOnly ? (
						<div className="map-showcase-save">
							<span className="map-showcase-save-state" role="status" title={readOnlyWordGet(editor)}>{t('Read only')}</span>
						</div>
					) : (
						<div className="map-showcase-save">
							<span className={`map-showcase-save-state ${isDirty || isUnkept ? 'is-dirty' : ''}`} role="status">
								{isDirty || isUnkept ? <span className="map-showcase-dirty-dot" aria-hidden="true" /> : null}
								{isDirty ? t('Unsaved changes') : isUnkept ? t('Not kept yet') : t('Saved')}
							</span>
							<button type="button" className="map-showcase-button" disabled={!isDirty} title={isDirty ? t('Back to the map as last saved') : t('No changes since the last save')} onClick={() => editor.draftRevert(draft.id)}>{t('Revert')}</button>
							<button type="button" className="map-showcase-button is-primary" disabled={(!isDirty && !isUnkept) || movingTo !== ''} title={movingTo ? t('The map is being moved: save it once it is there') : isDirty || isUnkept ? (isAccountPlace ? t('Keep the map for the account, as a new version (Ctrl+S)') : t('Keep the map in this browser, as a new version (Ctrl+S)')) : t('No changes since the last save')} onClick={save}>{t('Save')}</button>
						</div>
					)}
					<button type="button" className="map-showcase-button" title={t('This map as a React component in one file')} onClick={() => page.demoOfKindFocus('component', { draft: draft.id })}>{t('Component…')}</button>
					<MapBlockDownloadButton
						mapDataGet={() => editorStore.data}
						dataGet={() => editor.dataGet(draft.id)}
						drawing={drawing}
						fileKey={fileKey}
						selectedIdListGet={() => (editorStore.config.mode === 'select' ? [...editorStore.selectedBlockIdsFinal] : [])}
						buttonClassName="map-showcase-button"
						className="map-showcase-download"
					/>
				</div>
			</header>
			<div className="map-showcase-editor-body">
				<MapBlockEditor store={editorStore} isEditAllowed={!isReadOnly} editUnavailableReason={isReadOnly ? readOnlyWordGet(editor) : ''} isFilled drawing={drawing} onStage={editor.stageControlSet} />
			</div>
		</div>
	);
});
