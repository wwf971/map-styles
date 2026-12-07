import { useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Copy, FileJson, House, Trash2 } from 'lucide-react';
import { DocMenu, docMenuEntryBuild, docMenuSeparatorBuild, timeTextDisplay } from '@wwf971/react-doc';
import { MapBlockEditor } from '../../map-block/MapBlockEditor';
import { mapBlockDataTextBuild } from '../../map-block/MapBlockData';
import { MapBlockSelect } from '../../map-block/MapBlockSelect.jsx';
import { MapBlockImageButtons } from '../../map-block/image/MapBlockImageButtons.jsx';
import { fileDownload } from '../../map-block/image/map-block-image-browser.js';
import { demoDrawingGet, demoMapChoiceListGet, demoMapRead, draftFileKeyGet, mapAspectGet } from './showcase-map.js';
import { showcaseMapFactListGet } from './showcase-plan.js';
import { t, tData } from '../../i18n/map-styles-i18n.js';

// The editor of the portal Showcase (doc/map-styles-showcase.md#the-editor): a topic of its own, where
// the reader makes maps rather than looks at them. Beside it, Home and the reader's maps (drafts kept
// in this browser, ShowcaseEditorStore.js); in it, Home, or the map chosen, in the editor of block maps.
// Home has two parts: the templates a map is started from (a blank grid, or a copy of a map of the
// page), and the maps the reader made.
//
//   ┌ beside ─────────────┐ ┌ Home ──────────────────────────────────────────────────────┐
//   │ ⌂ Home              │ │ Templates     [ + blank ] [ map ] [ map ] [ map ] …         │
//   │ Your maps           │ │ Your maps     Open a file…                                  │
//   │   旅の記録 •  18:05  │ │               [ 旅の記録 • ⋯ ] [ Map 1 ⋯ ]                  │
//   │   Map 1      17:40  │ │                                                             │
//   │ kept in this browser│ │   or the map chosen: • Unsaved changes  Revert  Save │       │
//   └─────────────────────┘ │   Component…  Data │ PNG  SVG, then the editor              │
//                           └─────────────────────────────────────────────────────────────┘
//
// A change is the editor's until Save (or Ctrl/⌘+S): • marks a map with changes not saved, Revert
// takes it back to the map as saved, and leaving the page with such a map is asked about first.
// A map is taken home, as it is in the editor, as data (its json, which Open a file… reads back),
// as a component in one file (the topic of components, with this map), or as an image.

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
		</section>
	);
});

// a map of the reader's shown in the editor
function draftOpen(page, draftId) {
	page.editor.draftShow(draftId);
	page.store.editorHomeSet(false);
}

// the menu of a map of the reader's (⋯, or a right click on it): one, wherever the map is listed
function useDraftMenu(editor) {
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
		if (id === 'duplicate') editor.draftDuplicate(draftId);
		if (id === 'data') draftDataDownload(editor, draftId);
		if (id === 'delete') editor.draftDelete(draftId);
	};
	const menuNode = menu ? (
		<DocMenu
			point={menu.point}
			anchorElement={menu.anchorElement}
			itemList={[
				docMenuEntryBuild('duplicate', Copy, t('Duplicate')),
				docMenuEntryBuild('data', FileJson, t('Download as data (.json)')),
				docMenuSeparatorBuild('rule'),
				docMenuEntryBuild('delete', Trash2, t('Delete'), { isDanger: true }),
			]}
			onChoose={menuChoose}
			onClose={() => menuSet(null)}
		/>
	) : null;
	return { menuOpen, menuNode };
}

// ---------- beside: Home, and the reader's maps ----------

const ShowcaseEditorSide = observer(function ShowcaseEditorSide({ page, isHome }) {
	const { editor, topic } = page;
	const { menuOpen, menuNode } = useDraftMenu(editor);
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
			<div className="map-showcase-side-label">{t('Your maps')}</div>
			<ul className="map-showcase-editor-list" aria-label={t('Your maps')}>
				{editor.draftList.length === 0 ? <li className="map-showcase-editor-list-empty">{t('None yet: start one from a template on Home.')}</li> : null}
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
								<span className="map-showcase-editor-row-time">{timeTextDisplay(draftOne.timeChanged, { isYearShown: false })}</span>
							</button>
							<button type="button" className="map-showcase-editor-row-more" aria-label={t('More of {name}', { name: editor.labelOf(draftOne) })} title={t('Duplicate, download, delete')} onClick={(event) => menuOpen(draftOne, event)}>⋯</button>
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
			<p className="map-showcase-editor-kept">
				{editor.isStorageAvailable ? t('Kept in this browser only. Download a map to keep it elsewhere.') : t('This browser keeps nothing for this page: your maps last until it is closed.')}
			</p>
			{menuNode}
		</aside>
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

// the maps offered to start from: the topic's templateList, else every map the page shows
function templateListGet(page) {
	const choiceList = demoMapChoiceListGet(page);
	if (!page.topic.templateList) return choiceList;
	return page.topic.templateList.map((ref) => choiceList.find((choice) => choice.object === ref.object && choice.map === ref.map) ?? { ...ref, demo: null, variant: null, name: '' });
}

const ShowcaseEditorHome = observer(function ShowcaseEditorHome({ page }) {
	const { editor } = page;
	const templateList = templateListGet(page);
	const fileInputRef = useRef(null);
	const [problem, problemSet] = useState('');
	const { menuOpen, menuNode } = useDraftMenu(editor);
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
	return (
		<div className="map-showcase-editor-home">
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
			<section className="map-showcase-editor-home-part" aria-labelledby="map-showcase-editor-mine">
				<header className="map-showcase-editor-home-head">
					<div className="map-showcase-editor-home-title-row">
						<h2 id="map-showcase-editor-mine" className="map-showcase-editor-home-title">{t('Your maps')}</h2>
						<button type="button" className="map-showcase-button" title={t('A map downloaded as data before (.json), as a new map of yours')} onClick={() => fileInputRef.current?.click()}>{t('Open a file…')}</button>
						<input ref={fileInputRef} type="file" accept=".json,application/json" hidden onChange={fileRead} />
					</div>
					<p className="map-showcase-editor-home-text">{t('The maps you made, kept in this browser. Press one to edit it.')}</p>
					{problem ? <p className="map-showcase-editor-problem" role="alert">{problem}</p> : null}
				</header>
				{editor.draftList.length === 0 ? (
					<p className="map-showcase-editor-home-empty">{t('None yet: start one from a template above.')}</p>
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
	return (
		<ShowcaseEditorTile
			pictureStyle={{ '--demo-ground': mapData.view.backgroundColor, '--fit-aspect': mapAspectGet(mapData) }}
			picture={<TileMap mapData={mapData} drawing={demoDrawingGet(page, '', draft.from?.map ?? '')} />}
			name={isDirty ? <>{name}<span className="map-showcase-dirty-dot" title={t('Unsaved changes')} aria-label={t('Unsaved changes')} /></> : name}
			label={name}
			fact={isDirty ? t('unsaved changes') : t('saved {time}', { time: timeTextDisplay(draft.timeChanged, { isYearShown: false }) })}
			title={t('Edit {name}', { name })}
			onPress={() => draftOpen(page, draft.id)}
			onContextMenu={(event) => onMenu(draft, event)}
			more={<button type="button" className="map-showcase-editor-tile-more" aria-label={t('More of {name}', { name })} title={t('Duplicate, download, delete')} onClick={(event) => onMenu(draft, event)}>⋯</button>}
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

const ShowcaseEditorDraft = observer(function ShowcaseEditorDraft({ page, draft }) {
	const { editor } = page;
	const editorStore = editor.editorStoreGet(draft.id);
	if (!editorStore) return null;
	const mapData = editorStore.data;
	const fileKey = draftFileKeyGet(mapData, draft.from);
	// a copy of a map of the page is drawn as the page draws that map (showcase-map.js)
	const drawing = demoDrawingGet(page, '', draft.from?.map ?? '');
	const isDirty = editorStore.isDirty;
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
					<strong className="map-showcase-editor-head-name">{mapData.label || t('Untitled map')}</strong>
					<span className="map-showcase-editor-head-fact">
						{draft.from ? t('a copy of {name}', { name: draft.from.name || draft.from.map }) : t('your own')}
						{' · '}
						{t('saved {time}', { time: timeTextDisplay(draft.timeChanged, { isYearShown: false }) })}
					</span>
				</div>
				<div className="map-showcase-editor-head-action">
					<div className="map-showcase-save">
						<span className={`map-showcase-save-state ${isDirty ? 'is-dirty' : ''}`} role="status">
							{isDirty ? <span className="map-showcase-dirty-dot" aria-hidden="true" /> : null}
							{isDirty ? t('Unsaved changes') : t('Saved')}
						</span>
						<button type="button" className="map-showcase-button" disabled={!isDirty} title={isDirty ? t('Back to the map as last saved') : t('No changes since the last save')} onClick={() => editor.draftRevert(draft.id)}>{t('Revert')}</button>
						<button type="button" className="map-showcase-button is-primary" disabled={!isDirty} title={isDirty ? t('Keep the changes in this browser (Ctrl+S)') : t('No changes since the last save')} onClick={save}>{t('Save')}</button>
					</div>
					<button type="button" className="map-showcase-button" title={t('This map as a React component in one file')} onClick={() => page.demoOfKindFocus('component', { draft: draft.id })}>{t('Component…')}</button>
					<button type="button" className="map-showcase-button" title={t('Its data, which Open a file… reads back')} onClick={() => draftDataDownload(editor, draft.id)}>{t('Data')}</button>
					<MapBlockImageButtons
						mapDataGet={() => editorStore.data}
						drawing={drawing}
						fileKey={fileKey}
						selectedIdListGet={() => (editorStore.config.mode === 'select' ? [...editorStore.selectedBlockIdsFinal] : [])}
						buttonClassName="map-showcase-button"
						className="map-showcase-image-buttons"
					/>
				</div>
			</header>
			<div className="map-showcase-editor-body">
				<MapBlockEditor store={editorStore} isEditAllowed isFilled drawing={drawing} />
			</div>
		</div>
	);
});
