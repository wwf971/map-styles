import { useState } from 'react';
import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';
import { ObjectFrontendMode } from '@wwf971/react-doc';
import { MapBlockLegend } from '../../map-block/MapBlockRender';
import { mapBlockDataDrawnGet } from '../../map-block/MapBlockResolve';
import { MapBlockSelect } from '../../map-block/MapBlockSelect.jsx';
import { MapBlockImageButtons } from '../../map-block/image/MapBlockImageButtons.jsx';
import { MAP_SINGLE_FLAVOR_LIST, MAP_SINGLE_KIND_LIST } from '../../map-block/single/map-single-build.js';
import { MapSinglePanel, MapSinglePreview, MapSingleStore } from '../../map-block/single/MapSinglePanel.jsx';
import { demoMapChoiceListGet, demoMapRead, demoServiceGet, mapAspectGet } from './showcase-map.js';
import { showcaseDemoOfVariant, showcaseMapFactListGet, showcaseVariantGet } from './showcase-plan.js';
import { t, tData } from '../../i18n/map-styles-i18n.js';

// One demonstration of the portal Showcase (doc/map-styles-showcase.md#the-demonstrations), drawn
// by its kind, as a card of the ring or enlarged:
//
//   map         a map: looked at on its card; enlarged, selected in, with what it is beside it. A
//               map drawn more than one way (variantList) has a switch of its variants, on the card
//               and enlarged; what is selected stays selected where the variants share their blocks
//   component   a map as one file: the component running on its card; enlarged, what it is made
//               as, the file, and the download
//   editor      the way into the editor (the topic of kind editor): its map on the card; enlarged,
//               the editor opens with a copy of it (MapStylesShowcase.jsx: demoFocus)
//   mode        a mode of a frontend object, as a document would place it
//
// What shows a map offers it as an image too, enlarged (PNG, SVG: map-block/image/).
//
// A card shows the thing itself, never a picture of it; it takes no press of its own until it is
// enlarged (the card is pressed as a whole), but for the switch of variants of the card in the middle.

// the size of the labels of a map that names none, where the map is drawn small: in cells
const LABEL_SIZE_FALLBACK = 0.29;

// it is told only whether it is enlarged: coming to the middle of the ring or leaving it changes
// nothing of what it shows, so it is not drawn again while the ring turns
export const ShowcaseDemo = observer(function ShowcaseDemo({ page, demo, isFocused }) {
	const Demo = demo.kind === 'component' ? ShowcaseDemoComponent : demo.kind === 'editor' ? ShowcaseDemoEditor : demo.kind === 'mode' ? ShowcaseDemoMode : ShowcaseDemoMap;
	return (
		<div className={`map-showcase-demo ${isFocused ? 'is-focused' : ''}`}>
			<Demo page={page} demo={demo} isFocused={isFocused} />
		</div>
	);
});

// what a card says under what it shows: a line of what it is, its title, a sentence
function ShowcaseCaption({ kicker, title, text }) {
	return (
		<footer className="map-showcase-caption">
			{kicker ? <span className="map-showcase-kicker">{kicker}</span> : null}
			<strong className="map-showcase-caption-title">{title}</strong>
			{text ? <span className="map-showcase-caption-text">{text}</span> : null}
		</footer>
	);
}

// a thing drawn as large as its place allows, keeping its shape (the width over the height)
function ShowcaseFit({ aspect, children }) {
	return (
		<div className="map-showcase-fit" style={{ '--fit-aspect': aspect }}>
			<div className="map-showcase-fit-inner">{children}</div>
		</div>
	);
}

function ShowcaseWait({ read }) {
	return <p className={`map-showcase-note ${read.status === 'error' ? 'is-error' : ''}`}>{read.status === 'error' ? read.message : t('Reading the map…')}</p>;
}

// ---------- a map ----------

class DemoMapState {
	blockSelectedIdList = [];

	constructor() {
		makeAutoObservable(this, {}, { autoBind: true });
	}

	select(blockIdList) {
		this.blockSelectedIdList = [...blockIdList];
	}
}

const ShowcaseDemoMap = observer(function ShowcaseDemoMap({ page, demo, isFocused }) {
	const [state] = useState(() => new DemoMapState());
	const variant = showcaseVariantGet(demo, page.store.variantIdGet(page.topic.id, demo));
	const demoShown = showcaseDemoOfVariant(demo, variant);
	const read = demoMapRead(page, demoShown);
	if (read.status !== 'done') return <ShowcaseWait read={read} />;
	const mapData = read.data;
	const isSelect = isFocused && demo.interaction !== 'display';
	const factList = showcaseMapFactListGet(mapData, t);
	// the blocks as drawn: one selected may be a copy drawn by a transform
	const labelById = new Map(mapBlockDataDrawnGet(mapData).compList.map((component) => [component.id, component.label]));
	// what was selected in another variant, of the blocks this one has
	const selectedIdList = state.blockSelectedIdList.filter((id) => labelById.has(id));
	const text = tData(variant, 'text') || tData(demo, 'text');
	const switchVariant = demo.variantList ? <ShowcaseVariantSwitch page={page} demo={demo} variant={variant} /> : null;
	return (
		<>
			<div className="map-showcase-demo-main is-ground" style={{ '--demo-ground': mapData.view.backgroundColor }}>
				<ShowcaseFit aspect={mapAspectGet(mapData)} key={variant?.id ?? ''}>
					<MapBlockSelect
						data={{ mapData, blockSelectedIdList: selectedIdList }}
						config={{ mode: isSelect ? 'select' : 'display', mapWidthMax: 980, backgroundColor: 'transparent', labelSize: mapData.view.labelSize ? undefined : LABEL_SIZE_FALLBACK, isLegendHidden: true, drawing: read.drawing }}
						onEvent={(eventType, eventData) => { if (eventType === 'blockIdListSet') state.select(eventData.blockIdList); }}
					/>
				</ShowcaseFit>
				{!isFocused && switchVariant ? <div className="map-showcase-card-variant">{switchVariant}</div> : null}
			</div>
			{isFocused ? (
				<aside className="map-showcase-side">
					<span className="map-showcase-kicker">{factList.slice(0, 3).join(' · ')}</span>
					<h2 className="map-showcase-side-title">{tData(demo, 'title')}</h2>
					{switchVariant ? (
						<>
							{demo.text ? <p className="map-showcase-side-text">{tData(demo, 'text')}</p> : null}
							<div className="map-showcase-side-part">
								<span className="map-showcase-side-label">{t('Drawn as')}</span>
								{switchVariant}
								{variant.text ? <p className="map-showcase-side-text is-small">{tData(variant, 'text')}</p> : null}
							</div>
						</>
					) : text ? <p className="map-showcase-side-text">{text}</p> : null}
					<dl className="map-showcase-fact-list">
						<div><dt>{t('Its name')}</dt><dd>{mapData.label}</dd></div>
						{mapData.subject ? <div><dt>{t('A map of')}</dt><dd>{t(mapData.subject.variant ? '{area} by {unit}, drawn “{variant}”' : '{area} by {unit}', mapData.subject)}</dd></div> : null}
						<div><dt>{t('It holds')}</dt><dd>{factList.join(' · ')}</dd></div>
					</dl>
					{mapData.styleList?.some((style) => style.label) ? (
						<div className="map-showcase-side-part">
							<span className="map-showcase-side-label">{t('Its styles')}</span>
							<MapBlockLegend styleList={mapData.styleList} className="map-showcase-legend" />
						</div>
					) : null}
					{isSelect ? (
						<div className="map-showcase-side-part">
							<span className="map-showcase-side-label">
								{t('Selected')}
								{selectedIdList.length ? <button type="button" className="map-showcase-text-button" onClick={() => state.select([])}>{t('Clear')}</button> : null}
							</span>
							<p className="map-showcase-selected" aria-live="polite">
								{selectedIdList.length ? selectedIdList.map((id) => labelById.get(id) || id).join('、') : t('Press a block, press a group to take all of it, or drag a box: downward it takes what it touches, upward what it holds whole.')}
							</p>
						</div>
					) : null}
					<div className="map-showcase-side-action">
						<button type="button" className="map-showcase-button is-primary" onClick={() => page.demoOfKindFocus('component', { object: demoShown.object, map: read.asset.key })}>{t('Get it as a component')}</button>
						{page.editorOpen ? <button type="button" className="map-showcase-button" onClick={() => page.editorOpen({ object: demoShown.object, map: read.asset.key })}>{t('Open it in the editor')}</button> : null}
						<MapBlockImageButtons
							mapDataGet={() => mapData}
							drawing={read.drawing}
							fileKey={read.asset.key}
							selectedIdListGet={() => selectedIdList}
							label={t('Image')}
							buttonClassName="map-showcase-button"
							className="map-showcase-image-buttons"
						/>
					</div>
				</aside>
			) : <ShowcaseCaption kicker={factList.slice(0, 3).join(' · ')} title={tData(demo, 'title')} text={text} />}
		</>
	);
});

// the variants of a demonstration of a map, one chip each: on a card (pressed there only while the
// card is in the middle: MapStylesShowcase.css) and enlarged
const ShowcaseVariantSwitch = observer(function ShowcaseVariantSwitch({ page, demo, variant }) {
	return (
		<div className="map-showcase-chip-list map-showcase-variant-switch" role="radiogroup" aria-label={t('Drawn as')}>
			{demo.variantList.map((one) => (
				<button
					key={one.id}
					type="button"
					role="radio"
					aria-checked={one.id === variant?.id}
					className={`map-showcase-chip ${one.id === variant?.id ? 'is-selected' : ''}`}
					title={tData(one, 'text') || undefined}
					onClick={(event) => {
						event.stopPropagation();
						page.variantShow(demo, one.id);
					}}
				>
					{tData(one, 'label')}
				</button>
			))}
		</div>
	);
});

// ---------- a map as one file ----------

const ShowcaseDemoComponent = observer(function ShowcaseDemoComponent({ page, demo, isFocused }) {
	const [single] = useState(() => new MapSingleStore({ kind: demo.component, flavor: demo.state }));
	const chosen = page.store.mapGet(page.topic.id, demo);
	// a map of another demonstration, or one of the reader's (a draft of the editor)
	const demoShown = chosen ? (chosen.draft ? { ...demo, draft: chosen.draft } : { ...demo, object: chosen.object, map: chosen.map }) : demo;
	const read = demoMapRead(page, demoShown);
	if (read.status !== 'done') return <ShowcaseWait read={read} />;
	const mapData = read.data;
	const kindLabel = t(MAP_SINGLE_KIND_LIST.find((one) => one.id === single.kind)?.label);
	const flavorLabel = t(MAP_SINGLE_FLAVOR_LIST.find((one) => one.id === single.flavor)?.label);
	if (!isFocused) {
		return (
			<>
				<div className="map-showcase-demo-main">
					<ShowcaseFit aspect={mapAspectGet(mapData)}>
						<MapSinglePreview mapData={mapData} drawing={read.drawing} kind={single.kind} flavor={single.flavor} />
					</ShowcaseFit>
					<span className="map-showcase-file-tag">{t('one .jsx file')}</span>
				</div>
				<ShowcaseCaption kicker={`${kindLabel} · ${flavorLabel}`} title={tData(demo, 'title')} text={tData(demo, 'text')} />
			</>
		);
	}
	const choiceList = demoMapChoiceListGet(page);
	const draftList = page.editor?.draftList ?? [];
	return (
		<div className="map-showcase-wide">
			<header className="map-showcase-wide-head">
				<div className="map-showcase-wide-words">
					<h2 className="map-showcase-side-title">{tData(demo, 'title')}</h2>
					{demo.text ? <p className="map-showcase-side-text">{tData(demo, 'text')}</p> : null}
				</div>
				<div className="map-showcase-pick">
					<label className="map-showcase-pick">
						<span className="map-showcase-side-label">{t('Of the map')}</span>
						<select
							className="map-showcase-select"
							value={demoShown.draft ? `draft|${demoShown.draft}` : `${demoShown.object || ''}|${demoShown.map}`}
							onChange={(event) => {
								const [object, map] = event.target.value.split('|');
								page.store.mapSet(page.topic.id, demo.id, object === 'draft' ? { draft: map } : { object, map });
							}}
						>
							<optgroup label={t('Maps of this page')}>
								{choiceList.map((choice) => <option key={`${choice.object}|${choice.map}`} value={`${choice.object}|${choice.map}`}>{choice.name}</option>)}
							</optgroup>
							{draftList.length > 0 ? (
								<optgroup label={t('Your maps')}>
									{draftList.map((draft) => <option key={draft.id} value={`draft|${draft.id}`}>{page.editor.labelOf(draft) || t('Untitled map')}</option>)}
								</optgroup>
							) : null}
						</select>
					</label>
					<MapBlockImageButtons
						mapDataGet={() => mapData}
						drawing={read.drawing}
						fileKey={read.asset.key}
						selectedIdListGet={() => (single.kind === 'select' ? single.selectedIdList : [])}
						label={t('Image')}
						buttonClassName="map-showcase-button"
						className="map-showcase-image-buttons"
					/>
				</div>
			</header>
			<div className="map-showcase-wide-body" style={{ '--map-single-aspect': mapAspectGet(mapData) }}>
				<MapSinglePanel store={single} mapData={mapData} mapKey={read.asset.key} drawing={read.drawing} />
			</div>
		</div>
	);
});

// ---------- the way into the editor ----------

// on its card, the map it opens; enlarged, it is not: the editor opens instead, with a copy of it
const ShowcaseDemoEditor = observer(function ShowcaseDemoEditor({ page, demo, isFocused }) {
	const read = demoMapRead(page, demo);
	if (read.status !== 'done') return <ShowcaseWait read={read} />;
	const mapData = read.data;
	if (isFocused) return <p className="map-showcase-note">{t('Opening the editor…')}</p>;
	return (
		<>
			<div className="map-showcase-demo-main is-ground" style={{ '--demo-ground': mapData.view.backgroundColor }}>
				<ShowcaseFit aspect={mapAspectGet(mapData)}>
					<MapBlockSelect
						data={{ mapData, blockSelectedIdList: [] }}
						config={{ mode: 'display', mapWidthMax: 980, backgroundColor: 'transparent', labelSize: mapData.view.labelSize ? undefined : LABEL_SIZE_FALLBACK, isLegendHidden: true, drawing: read.drawing }}
					/>
				</ShowcaseFit>
				<span className="map-showcase-file-tag">{t('the editor')}</span>
			</div>
			<ShowcaseCaption kicker={t('Move · reshape · style · note')} title={tData(demo, 'title')} text={tData(demo, 'text')} />
		</>
	);
});

// ---------- a mode of a frontend object ----------

const ShowcaseDemoMode = observer(function ShowcaseDemoMode({ page, demo, isFocused }) {
	const service = demoServiceGet(page, demo);
	const mode = (
		<ObjectFrontendMode object={service.ref} mode={demo.mode || undefined} param={demo.param} docState={page.portal.docState} instanceKey={`showcase-${demo.id}`} />
	);
	if (!isFocused) {
		return (
			<>
				<div className={`map-showcase-demo-main is-mode ${demo.isFilled ? 'is-fill' : ''}`}>{mode}</div>
				<ShowcaseCaption kicker={t('A mode of a frontend object')} title={tData(demo, 'title')} text={tData(demo, 'text')} />
			</>
		);
	}
	return (
		<div className="map-showcase-wide">
			<header className="map-showcase-wide-head">
				<div className="map-showcase-wide-words">
					<h2 className="map-showcase-side-title">{tData(demo, 'title')}</h2>
					{demo.text ? <p className="map-showcase-side-text">{tData(demo, 'text')}</p> : null}
				</div>
			</header>
			<div className={`map-showcase-wide-body is-mode ${demo.isFilled ? 'is-fill' : 'is-scroll'}`}>{mode}</div>
		</div>
	);
});
