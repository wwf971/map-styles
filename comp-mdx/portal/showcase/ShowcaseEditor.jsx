import { useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Copy, FileJson, Trash2 } from 'lucide-react';
import { DocMenu, docMenuEntryBuild, docMenuSeparatorBuild, timeTextDisplay } from '@wwf971/react-doc';
import { MapBlockEditor } from '../../map-block/MapBlockEditor';
import { mapBlockDataTextBuild } from '../../map-block/MapBlockData';
import { MapBlockSelect } from '../../map-block/MapBlockSelect.jsx';
import { MapBlockImageButtons } from '../../map-block/image/MapBlockImageButtons.jsx';
import { fileDownload } from '../../map-block/image/map-block-image-browser.js';
import { demoMapChoiceListGet, demoMapRead, draftFileKeyGet, mapAspectGet } from './showcase-map.js';
import { showcaseMapFactListGet } from './showcase-plan.js';
import { t, tData } from '../../i18n/map-styles-i18n.js';

// The editor of the portal Showcase (doc/map-styles-showcase.md#the-editor): a topic of its own, where
// the reader makes maps rather than looks at them. Beside it, the reader's maps (drafts kept in this
// browser, ShowcaseEditorStore.js); in it, the one shown, in the editor of block maps, or the choice
// of how to start a new one: blank, or from a copy of any map of the page.
//
//   ┌ the reader's maps ─┐ ┌ the map shown ─────────────── Component…  Data  PNG  SVG ┐
//   │ + New map          │ │  the editor (MapBlockEditor): tools, the map, its config  │
//   │ Open a file…       │ │                                                           │
//   │ ▸ 旅の記録   18:05  │ │                                                           │
//   │   Map 1     17:40  │ │                                                           │
//   │ kept in this browser│ │                                                           │
//   └────────────────────┘ └───────────────────────────────────────────────────────────┘
//
// A map is taken home as data (its json, which Open a file… reads back), as a component in one
// file (the topic of components, with this map), or as an image.

// the size of the labels of a map drawn small that names none: in cells
const LABEL_SIZE_FALLBACK = 0.29;

export const ShowcaseEditor = observer(function ShowcaseEditor({ page }) {
	const { editor, topic } = page;
	const draft = editor.draftShown;
	const isPicking = page.store.isEditorPicking || !draft;
	return (
		<section className="map-showcase-editor" aria-label={tData(topic, 'label')}>
			<ShowcaseEditorSide page={page} isPicking={isPicking} />
			<div className="map-showcase-editor-main">
				{isPicking ? <ShowcaseEditorStart page={page} /> : <ShowcaseEditorDraft key={draft.id} page={page} draft={draft} />}
			</div>
		</section>
	);
});

// ---------- the reader's maps ----------

const ShowcaseEditorSide = observer(function ShowcaseEditorSide({ page, isPicking }) {
	const { editor, topic } = page;
	const fileInputRef = useRef(null);
	const [menu, menuSet] = useState(null);
	const [problem, problemSet] = useState('');
	const fileRead = async (event) => {
		const file = event.target.files?.[0];
		event.target.value = '';
		if (!file) return;
		const answer = editor.draftFromText(await file.text(), file.name);
		problemSet(answer.code === 0 ? '' : t('{name} is not a block map: {reason}', { name: file.name, reason: answer.message }));
		if (answer.code === 0) page.store.editorPickingSet(false);
	};
	const menuOpen = (draftOne, event) => {
		event.preventDefault();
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
	return (
		<aside className="map-showcase-editor-side">
			<header className="map-showcase-editor-side-head">
				<h2 className="map-showcase-editor-side-title">{tData(topic, 'title') || tData(topic, 'label')}</h2>
				{topic.text ? <p className="map-showcase-editor-side-text">{tData(topic, 'text')}</p> : null}
			</header>
			<div className="map-showcase-editor-side-action">
				<button type="button" className={`map-showcase-button is-primary ${isPicking ? 'is-current' : ''}`} onClick={() => page.store.editorPickingSet(true)} aria-pressed={isPicking}>{t('+ New map')}</button>
				<button type="button" className="map-showcase-button" title={t('A map downloaded as data before (.json), as a new map of yours')} onClick={() => fileInputRef.current?.click()}>{t('Open a file…')}</button>
				<input ref={fileInputRef} type="file" accept=".json,application/json" hidden onChange={fileRead} />
			</div>
			{problem ? <p className="map-showcase-editor-problem" role="alert">{problem}</p> : null}
			<div className="map-showcase-side-label">{t('Your maps')}</div>
			<ul className="map-showcase-editor-list" aria-label={t('Your maps')}>
				{editor.draftList.length === 0 ? <li className="map-showcase-editor-list-empty">{t('None yet: start one with + New map.')}</li> : null}
				{editor.draftList.map((draftOne) => {
					const isShown = !isPicking && draftOne.id === editor.draftIdShown;
					return (
						<li key={draftOne.id}>
							<button
								type="button"
								className={`map-showcase-editor-row ${isShown ? 'is-selected' : ''}`}
								aria-current={isShown}
								onClick={() => { editor.draftShow(draftOne.id); page.store.editorPickingSet(false); }}
								onContextMenu={(event) => menuOpen(draftOne, event)}
							>
								<span className="map-showcase-editor-row-name">{editor.labelOf(draftOne) || t('Untitled map')}</span>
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
			{menu ? (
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
			) : null}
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

// ---------- a new map: blank, or a copy of a map of the page ----------

// the maps offered to start from: the topic's templateList, else every map the page shows
function templateListGet(page) {
	const choiceList = demoMapChoiceListGet(page);
	if (!page.topic.templateList) return choiceList;
	return page.topic.templateList.map((ref) => choiceList.find((choice) => choice.object === ref.object && choice.map === ref.map) ?? { ...ref, demo: null, variant: null, name: '' });
}

const ShowcaseEditorStart = observer(function ShowcaseEditorStart({ page }) {
	const { editor } = page;
	const templateList = templateListGet(page);
	const blankCreate = () => {
		editor.draftBlankCreate(t('New map'));
		page.store.editorPickingSet(false);
	};
	return (
		<div className="map-showcase-editor-start">
			<header className="map-showcase-editor-start-head">
				<h2 className="map-showcase-side-title">{t('Start a map')}</h2>
				<p className="map-showcase-side-text">{t('From a blank grid, or from a copy of a map of this page to change as you like. The map it is copied from stays as it is.')}</p>
				{editor.draftShown ? <button type="button" className="map-showcase-text-button" onClick={() => page.store.editorPickingSet(false)}>{t('Back to {name}', { name: editor.labelOf(editor.draftShown) })}</button> : null}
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
		</div>
	);
});

const ShowcaseEditorTemplate = observer(function ShowcaseEditorTemplate({ page, template }) {
	const read = demoMapRead(page, { object: template.object, map: template.map });
	if (read.status !== 'done') return null;
	const mapData = read.data;
	const factList = showcaseMapFactListGet(mapData, t);
	const create = () => {
		page.editor.draftFromMap(mapData, { object: template.object, map: template.map, name: template.name || read.asset.name || template.map });
		page.store.editorPickingSet(false);
	};
	return (
		<ShowcaseEditorTile
			pictureStyle={{ '--demo-ground': mapData.view.backgroundColor, '--fit-aspect': mapAspectGet(mapData) }}
			picture={(
				<span className="map-showcase-editor-tile-map">
					<MapBlockSelect
						data={{ mapData, blockSelectedIdList: [] }}
						config={{ mode: 'display', mapWidthMax: 980, backgroundColor: 'transparent', labelSize: mapData.view.labelSize ? undefined : LABEL_SIZE_FALLBACK, isLegendHidden: true }}
					/>
				</span>
			)}
			name={template.name || mapData.label}
			fact={factList.slice(0, 3).join(' · ')}
			title={t('A copy of {name}, to change', { name: template.name || mapData.label })}
			onPress={create}
		/>
	);
});

// a way to start a map: a picture of it, its name, a line of what it is, all of it pressed as one
// (a map drawn in the picture has buttons of its own, so the press is a button laid over it)
function ShowcaseEditorTile({ className = '', picture, pictureStyle, name, fact, title, onPress }) {
	return (
		<li className={`map-showcase-editor-tile ${className}`}>
			<span className="map-showcase-editor-tile-picture" style={pictureStyle} aria-hidden="true">{picture}</span>
			<span className="map-showcase-editor-tile-name">{name}</span>
			{fact ? <span className="map-showcase-editor-tile-fact">{fact}</span> : null}
			<button type="button" className="map-showcase-editor-tile-hit" aria-label={name} title={title} onClick={onPress} />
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
	return (
		<div className="map-showcase-editor-draft" style={{ '--map-aspect': mapAspectGet(mapData) }}>
			<header className="map-showcase-editor-head">
				<div className="map-showcase-editor-head-words">
					<strong className="map-showcase-editor-head-name">{mapData.label || t('Untitled map')}</strong>
					<span className="map-showcase-editor-head-fact">
						{draft.from ? t('a copy of {name}', { name: draft.from.name || draft.from.map }) : t('your own')}
						{' · '}
						{t('changed {time}', { time: timeTextDisplay(draft.timeChanged, { isYearShown: false }) })}
					</span>
				</div>
				<div className="map-showcase-editor-head-action">
					<button type="button" className="map-showcase-button" title={t('This map as a React component in one file')} onClick={() => page.demoOfKindFocus('component', { draft: draft.id })}>{t('Component…')}</button>
					<button type="button" className="map-showcase-button" title={t('Its data, which Open a file… reads back')} onClick={() => draftDataDownload(editor, draft.id)}>{t('Data')}</button>
					<MapBlockImageButtons
						mapDataGet={() => editorStore.data}
						fileKey={fileKey}
						selectedIdListGet={() => (editorStore.config.mode === 'select' ? [...editorStore.selectedBlockIdsFinal] : [])}
						buttonClassName="map-showcase-button"
						className="map-showcase-image-buttons"
					/>
				</div>
			</header>
			<div className="map-showcase-editor-body">
				<MapBlockEditor store={editorStore} isEditAllowed />
			</div>
		</div>
	);
});
