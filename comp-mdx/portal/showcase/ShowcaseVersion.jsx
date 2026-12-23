import { useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { ArrowLeftRight, Check, Eye, History, LoaderCircle, Pencil, Trash2, X } from 'lucide-react';
import { DocMenu, DocTable, PanelPopup, docMenuEntryBuild, docMenuSeparatorBuild, timeTextDisplay } from '@wwf971/react-doc';
import { MapBlockSelect } from '../../map-block/MapBlockSelect.jsx';
import { demoDrawingGet, mapAspectGet } from './showcase-map.js';
import {
	VERSION_ORIGIN_MADE, VERSION_ORIGIN_TAKEN, VERSION_REFUSAL_CURRENT, VERSION_REFUSAL_MOVING, VERSION_REFUSAL_NOT_CURRENT, VERSION_REFUSAL_NOT_KEPT, VERSION_REFUSAL_READ_ONLY,
} from './ShowcaseEditorStore.js';
import { t } from '../../i18n/map-styles-i18n.js';

// The versions of a map of the reader's (doc/map-styles-showcase.md#versions): every Save keeps the
// map as a version of its asset, in this browser and for an account alike (ShowcaseEditorStore.js),
// and here they are listed, looked at, switched to, labelled and deleted.
//
//   ShowcaseVersionButton   in the head of a map, after the time it was last saved: how many versions it has
//   ShowcaseVersionDialog   the dialog of the versions of the map the store names (editor.versionDraftId)
//
//   ┌ Versions of 旅の記録 ───────────────────────────────────────────────────── ⤢ ✕ ┐
//   │ Version   Saved at         Label            │ [Earlier version] Version 2 · saved … │
//   │ 4 current 12-23 05:12 +09                   │                    Back to the current │
//   │ 3         12-23 05:10 +09  before the roads │ ┌──────────────────────────────────┐ │
//   │ 2         12-23 05:08 +09                   │ │   the map of that version,       │ │
//   │ 1         12-23 05:01 +09  as it was made   │ │   drawn to be looked at          │ │
//   │                                             │ └──────────────────────────────────┘ │
//   │ Every Save keeps a version. …               │ [Switch to this version] [Delete…]   │
//   └──────────────────────────────────────────────────────────────────────────────────┘
//
// The list is at the left, the latest first, the version in the editor marked; a press on a row
// looks at that version at the right: its map drawn as it was saved, marked as an earlier version
// or the current one, with the way back to the current. Under it, what is done with the version
// looked at: Switch to this version (the head of the asset moves: no version is lost, and the next
// Save goes on from it), Label (the current one), Delete (never the current one). Changes not saved
// in the editor when switching are asked about there, where the press was: saved as a version
// first, or given up. Nothing moves when a row is chosen: both parts keep their size.

// the size of the labels of a map drawn small that names none: in cells
const LABEL_SIZE_FALLBACK = 0.29;
const LABEL_LENGTH_MAX = 120;

// why a version is not changed now, in the language shown
function versionRefusalWordGet(refusal) {
	if (refusal === VERSION_REFUSAL_READ_ONLY) return t('These maps are only read here: their versions are looked at, not changed.');
	if (refusal === VERSION_REFUSAL_MOVING) return t('The map is being moved: its versions are changed once it is there.');
	if (refusal === VERSION_REFUSAL_NOT_KEPT) return t('This map is not kept yet, so it has no versions.');
	if (refusal === VERSION_REFUSAL_CURRENT) return t('It is the version in the editor.');
	if (refusal === VERSION_REFUSAL_NOT_CURRENT) return t('Only the version in the editor takes a label: switch to it first.');
	return refusal;
}

// what a version is, where nobody labelled it: as the map was made, as the browser kept it before,
// or made from another version than the one before it
function versionSaysGet(version) {
	const origin = version.origin === VERSION_ORIGIN_MADE ? t('as it was made') : version.origin === VERSION_ORIGIN_TAKEN ? t('as this browser kept it before') : '';
	const from = version.fromNumber ? t('from version {number}', { number: version.fromNumber }) : '';
	return [origin, from].filter(Boolean).join(' · ');
}

// In the head of a map, after the time it was last saved: how many versions the map has, pressed
// to list them. While the editor is on one that is not the latest (after a switch to an earlier
// version), which one of how many, in the color an earlier version is marked with. A map that is
// not kept has none, and nothing stands there. It is a part of the line of words under the name of
// the map, as high as that line, so that a save, which makes a version, moves nothing.
export const ShowcaseVersionButton = observer(function ShowcaseVersionButton({ editor, draft }) {
	const versionList = editor.versionListOf(draft.id);
	const count = versionList.length;
	if (count === 0) return null;
	const earlier = versionList[0].isCurrent ? null : versionList.find((one) => one.isCurrent);
	return (
		<button
			type="button"
			className={`map-showcase-version-button ${earlier ? 'is-earlier' : ''}`}
			title={earlier ? t('The editor is on version {number} of {count}: the next Save goes on from it. Press to see the versions.', { number: earlier.number, count })
				: t('The map as it was at every save: look at one, switch to it')}
			aria-label={earlier ? t('Versions: the editor is on version {number} of {count}', { number: earlier.number, count }) : t('Versions: {count}', { count })}
			onClick={() => editor.versionOpen(draft.id)}
		>
			<History size={12} aria-hidden="true" />
			<span className="map-showcase-version-count">{earlier ? `${earlier.number} / ${count}` : count}</span>
			<span className="map-showcase-version-word">{count === 1 ? t('version') : t('versions')}</span>
		</button>
	);
});

export const ShowcaseVersionDialog = observer(function ShowcaseVersionDialog({ page }) {
	const { editor } = page;
	const draft = editor.versionDraftId ? editor.draftGet(editor.versionDraftId) : null;
	return (
		<PanelPopup
			panelId="mapStylesVersion"
			title={draft ? t('Versions of {name}', { name: editor.labelOf(draft) || t('Untitled map') }) : ''}
			isOpen={Boolean(draft)}
			onClose={editor.versionClose}
			className="map-showcase-version-dialog"
			bodyClassName="map-showcase-version-dialog-body"
		>
			{draft ? <ShowcaseVersionBody key={draft.id} page={page} draft={draft} /> : null}
		</PanelPopup>
	);
});

const ShowcaseVersionBody = observer(function ShowcaseVersionBody({ page, draft }) {
	const { editor } = page;
	const versionList = editor.versionListOf(draft.id);
	const current = versionList.find((one) => one.isCurrent) ?? null;
	// the version looked at: the one chosen in the list, else the current one
	const [lookedId, lookedIdSet] = useState('');
	const looked = versionList.find((one) => one.versionId === lookedId) ?? current;
	// what is asked about the version looked at, under its map: switch (the editor has changes not
	// saved), delete, label; what is being done; what was said of the last thing done
	const [ask, askSet] = useState('');
	const [pending, pendingSet] = useState('');
	const [said, saidSet] = useState({ text: '', isProblem: false });
	const [menu, menuSet] = useState(null);
	const refusal = editor.versionRefusalGet(draft.id);
	const isDirty = editor.isDirtyOf(draft.id);

	const look = (versionId) => {
		if (pending) return;
		lookedIdSet(versionId);
		askSet('');
		saidSet({ text: '', isProblem: false });
	};
	// one change of the versions: said to be under way at once, until its answer is in the page
	const run = async (kind, work, saidDone) => {
		pendingSet(kind);
		askSet('');
		saidSet({ text: '', isProblem: false });
		const answer = await work();
		pendingSet('');
		if (answer?.code === 0) saidSet({ text: saidDone, isProblem: false });
		else saidSet({ text: t('Not done: {message}', { message: versionRefusalWordGet(answer?.message || '') }), isProblem: true });
		return answer;
	};
	const switchRun = (version, isSavedFirst) => run('switch', () => editor.versionSwitch(draft.id, version.versionId, { isSavedFirst }), t('Version {number} is in the editor now.', { number: version.number }));
	const switchAsk = (version) => {
		lookedIdSet(version.versionId);
		// changes not saved in the editor: asked about first, where the press was
		if (isDirty) askSet('switch');
		else void switchRun(version, false);
	};
	const deleteRun = (version) => run('delete', async () => {
		const answer = await editor.versionDelete(draft.id, version.versionId);
		if (answer?.code === 0) lookedIdSet('');
		return answer;
	}, t('Version {number} was deleted.', { number: version.number }));
	const labelRun = (version, label) => run('label', () => editor.versionLabelSet(draft.id, version.versionId, label), '');

	const columnList = [
		{
			id: 'number', label: t('Version'), width: 92, minWidth: 84,
			render: (row) => (
				<span className="map-showcase-version-cell-number">
					<span className="map-showcase-version-number">{row.number}</span>
					{row.isCurrent ? <span className="doc-badge-outline" data-primary="">{t('current')}</span> : null}
				</span>
			),
		},
		{ id: 'time', label: t('Saved at'), width: 122, minWidth: 96, render: (row) => <span className="map-showcase-version-time">{timeTextDisplay(row.timeSaved, { isYearShown: false })}</span> },
		{
			id: 'label', label: t('Label'), width: 178, minWidth: 80,
			render: (row) => (row.label
				? <span className="map-showcase-version-label" title={row.label}>{row.label}</span>
				: <span className="map-showcase-version-says" title={versionSaysGet(row)}>{versionSaysGet(row)}</span>),
		},
	];

	// the menu of a row (⋯, or a right click): what is done with that version, each entry saying why not
	const menuChoose = (id) => {
		const version = versionList.find((one) => one.versionId === menu?.versionId);
		menuSet(null);
		if (!version) return;
		lookedIdSet(version.versionId);
		saidSet({ text: '', isProblem: false });
		if (id === 'look') askSet('');
		if (id === 'switch') switchAsk(version);
		if (id === 'label') askSet('label');
		if (id === 'delete') askSet('delete');
	};
	const menuVersion = menu ? versionList.find((one) => one.versionId === menu.versionId) : null;
	const menuNode = menuVersion ? (
		<DocMenu
			point={menu.point}
			itemList={[
				docMenuEntryBuild('look', Eye, t('Look at it')),
				docMenuEntryBuild('switch', ArrowLeftRight, t('Switch to this version'), { reason: versionRefusalWordGet(refusal || (menuVersion.isCurrent ? VERSION_REFUSAL_CURRENT : '')) }),
				docMenuEntryBuild('label', Pencil, t('Label…'), { reason: versionRefusalWordGet(editor.versionLabelRefusalGet(draft.id, menuVersion.versionId)) }),
				docMenuSeparatorBuild('rule'),
				docMenuEntryBuild('delete', Trash2, t('Delete…'), { isDanger: true, reason: versionRefusalWordGet(editor.versionDeleteRefusalGet(draft.id, menuVersion.versionId)) }),
			]}
			onChoose={menuChoose}
			onClose={() => menuSet(null)}
		/>
	) : null;

	return (
		<div className="map-showcase-version" aria-busy={pending ? true : undefined}>
			<div className="map-showcase-version-side">
				<div className="map-showcase-version-table">
					<DocTable
						tableId="map-styles-version"
						isFill
						columnList={columnList}
						rowList={versionList}
						rowIdGet={(row) => row.versionId}
						rowIdChosen={looked?.versionId ?? ''}
						onRowClick={(row) => look(row.versionId)}
						onRowMenu={(row, point) => menuSet({ versionId: row.versionId, point })}
						emptyText={versionRefusalWordGet(VERSION_REFUSAL_NOT_KEPT)}
					/>
				</div>
				<p className="map-showcase-version-note">{t('Every Save keeps the map as a version. Switching to one loses nothing: the others stay listed, and the next Save goes on from the one you are on.')}</p>
			</div>
			{looked ? (
				<ShowcaseVersionLook
					key={looked.versionId}
					page={page} draft={draft} version={looked} versionCount={versionList.length} current={current}
					ask={ask} pending={pending} said={said} refusal={refusal} isDirty={isDirty}
					onBack={() => look(current?.versionId ?? '')}
					onAsk={askSet}
					onSwitch={switchAsk}
					onSwitchRun={switchRun}
					onDelete={deleteRun}
					onLabel={labelRun}
				/>
			) : <p className="map-showcase-version-none">{versionRefusalWordGet(VERSION_REFUSAL_NOT_KEPT)}</p>}
			{menuNode}
		</div>
	);
});

// One version looked at: what it is, its map drawn as it was saved, and what is done with it
const ShowcaseVersionLook = observer(function ShowcaseVersionLook({ page, draft, version, versionCount, current, ask, pending, said, refusal, isDirty, onBack, onAsk, onSwitch, onSwitchRun, onDelete, onLabel }) {
	const { editor } = page;
	const read = editor.versionRead(draft.id, version.versionId);
	const says = versionSaysGet(version);
	return (
		<section className={`map-showcase-version-look ${version.isCurrent ? 'is-current' : 'is-earlier'}`} aria-label={t('Version {number}', { number: version.number })}>
			<header className="map-showcase-version-look-head">
				<span className="map-showcase-version-mark">{version.isCurrent ? t('Current version') : t('Earlier version')}</span>
				<span className="map-showcase-version-look-words">
					<strong>{t('Version {number} of {count}', { number: version.number, count: versionCount })}</strong>
					<span>{t('saved {time}', { time: timeTextDisplay(version.timeSaved) })}</span>
					{version.label ? <span className="map-showcase-version-label" title={version.label}>{version.label}</span> : says ? <span>{says}</span> : null}
				</span>
				{/* the way back from an earlier version: it keeps its place while the current one is looked at */}
				<button type="button" className="map-showcase-text-button map-showcase-version-back" style={{ visibility: version.isCurrent || !current ? 'hidden' : 'visible' }} onClick={onBack}>
					{t('Back to the current version')}
				</button>
			</header>
			<div className="map-showcase-version-map" style={read.status === 'done' ? { '--demo-ground': read.data.view.backgroundColor } : undefined}>
				{read.status === 'done' ? (
					<div className="map-showcase-version-fit" style={{ '--fit-aspect': mapAspectGet(read.data) }}>
						<div className="map-showcase-version-fit-inner">
							<MapBlockSelect
								data={{ mapData: read.data, blockSelectedIdList: [] }}
								config={{ mode: 'display', mapWidthMax: 980, backgroundColor: 'transparent', labelSize: read.data.view.labelSize ? undefined : LABEL_SIZE_FALLBACK, isLegendHidden: true, drawing: demoDrawingGet(page, '', draft.from?.map ?? '') }}
							/>
						</div>
					</div>
				) : <p className={`map-showcase-version-wait ${read.status === 'error' ? 'is-problem' : ''}`}>{read.status === 'error' ? read.message : t('Reading the map…')}</p>}
			</div>
			<footer className="map-showcase-version-foot">
				{/* one line of what was said or is asked, one row of what is done: neither comes nor goes */}
				<p className={`map-showcase-version-said ${said.isProblem ? 'is-problem' : ''}`} role={said.isProblem ? 'alert' : 'status'}>
					{pending ? <><LoaderCircle className="map-styles-keep-spin" size={13} aria-hidden="true" />{pending === 'switch' ? t('Switching to version {number}…', { number: version.number }) : pending === 'delete' ? t('Deleting version {number}…', { number: version.number }) : t('Labelling version {number}…', { number: version.number })}</>
						: ask === 'switch' ? t('The editor has changes that are not saved. Switching puts version {number} in their place.', { number: version.number })
							: ask === 'delete' ? t('Delete version {number} for good? It is not brought back; the other versions stay.', { number: version.number })
								: said.text ? said.text
									: refusal ? versionRefusalWordGet(refusal)
										: version.isCurrent ? (isDirty ? t('The map as last saved. The editor has changes that are not saved yet: they are in no version.') : t('This is the version in the editor.'))
											: t('The map as it was saved then. Nothing is changed by looking at it.')}
				</p>
				<div className="map-showcase-version-action">
					{ask === 'label' && !pending ? (
						<ShowcaseVersionLabelField label={version.label} onSave={(label) => onLabel(version, label)} onCancel={() => onAsk('')} />
					) : ask === 'switch' && !pending ? (
						<>
							<button type="button" className="map-showcase-button is-primary" onClick={() => onSwitchRun(version, true)}>{t('Save them, then switch')}</button>
							<button type="button" className="map-showcase-button is-danger" onClick={() => onSwitchRun(version, false)}>{t('Switch without saving')}</button>
							<button type="button" className="map-showcase-button" onClick={() => onAsk('')}>{t('Cancel')}</button>
						</>
					) : ask === 'delete' && !pending ? (
						<>
							<button type="button" className="map-showcase-button is-danger" onClick={() => onDelete(version)}>{t('Delete version {number}', { number: version.number })}</button>
							<button type="button" className="map-showcase-button" onClick={() => onAsk('')}>{t('Cancel')}</button>
						</>
					) : version.isCurrent ? (
						<button type="button" className="map-showcase-button" disabled={Boolean(refusal) || Boolean(pending)} title={refusal ? versionRefusalWordGet(refusal) : t('A few words of your own for this version, to find it by later')} onClick={() => onAsk('label')}>
							<Pencil size={14} aria-hidden="true" />
							{version.label ? t('Change its label…') : t('Label…')}
						</button>
					) : (
						<>
							<button type="button" className="map-showcase-button is-primary" disabled={Boolean(refusal) || Boolean(pending)} title={refusal ? versionRefusalWordGet(refusal) : t('The editor takes this version. No version is lost: the later ones stay listed.')} onClick={() => onSwitch(version)}>
								{t('Switch to this version')}
							</button>
							<button type="button" className="map-showcase-button" disabled={Boolean(refusal) || Boolean(pending)} title={refusal ? versionRefusalWordGet(refusal) : t('Remove this version for good')} onClick={() => onAsk('delete')}>
								<Trash2 size={14} aria-hidden="true" />
								{t('Delete…')}
							</button>
						</>
					)}
				</div>
			</footer>
		</section>
	);
});

// the label of the version in the editor, typed where the buttons stand: Enter, ✓ or leaving the
// field keeps it (empty takes it away), Escape or ✕ leaves it as it was
function ShowcaseVersionLabelField({ label, onSave, onCancel }) {
	const [text, textSet] = useState(label || '');
	const fieldRef = useRef(null);
	const placeRef = useRef(null);
	const isDoneRef = useRef(false);
	useEffect(() => {
		requestAnimationFrame(() => fieldRef.current?.select());
	}, []);
	const finish = () => {
		if (isDoneRef.current) return;
		isDoneRef.current = true;
		if (text.trim() === (label || '')) onCancel();
		else onSave(text.trim());
	};
	const cancel = () => {
		isDoneRef.current = true;
		onCancel();
	};
	return (
		<span
			ref={placeRef}
			className="map-showcase-version-label-field"
			// leaving the field for anything but its own buttons keeps what was typed
			onBlur={(event) => {
				if (placeRef.current?.contains(event.relatedTarget)) return;
				finish();
			}}
		>
			<input
				ref={fieldRef}
				className="map-showcase-editor-name-field"
				value={text}
				maxLength={LABEL_LENGTH_MAX}
				placeholder={t('a few words, or empty for none')}
				aria-label={t('Label of the version')}
				autoFocus
				onChange={(event) => textSet(event.target.value)}
				onKeyDown={(event) => {
					if (event.nativeEvent.isComposing || event.keyCode === 229) return;
					if (event.key === 'Enter') {
						event.preventDefault();
						finish();
					}
					if (event.key === 'Escape') {
						// the field takes the key: the dialog stays
						event.preventDefault();
						event.stopPropagation();
						cancel();
					}
				}}
			/>
			<button type="button" className="map-showcase-icon-button is-primary" title={t('Keep the label (Enter)')} aria-label={t('Keep the label (Enter)')} onClick={finish}>
				<Check size={14} aria-hidden="true" />
			</button>
			<button type="button" className="map-showcase-icon-button" title={t('Leave it as it was (Esc)')} aria-label={t('Leave it as it was (Esc)')} onClick={cancel}>
				<X size={14} aria-hidden="true" />
			</button>
		</span>
	);
}
