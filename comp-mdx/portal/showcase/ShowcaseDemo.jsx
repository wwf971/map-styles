import { useEffect, useMemo, useState } from 'react';
import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';
import { ObjectFrontendMode } from '@wwf971/react-doc';
import { MapBlockEditor } from '../../map-block/MapBlockEditor';
import { mapBlockAssetListGet, mapBlockAssetRead } from '../../map-block/MapBlockObject.js';
import { MapBlockLegend } from '../../map-block/MapBlockRender';
import { MapBlockSelect } from '../../map-block/MapBlockSelect.jsx';
import { createMapBlockStore } from '../../map-block/MapBlockStore';
import { MAP_SINGLE_FLAVOR_LIST, MAP_SINGLE_KIND_LIST } from '../../map-block/single/map-single-build.js';
import { MapSinglePanel, MapSinglePreview, MapSingleStore } from '../../map-block/single/MapSinglePanel.jsx';
import { showcaseMapFactListGet } from './showcase-plan.js';

// One demonstration of the portal Showcase (doc/map-styles-showcase.md#the-demonstrations), drawn
// by its kind, as a card of the ring or enlarged:
//
//   map         a map: looked at on its card; enlarged, selected in, with what it is beside it
//   component   a map as one file: the component running on its card; enlarged, what it is made
//               as, the file, and the download
//   editor      the editor on a copy of a map kept in the page: nothing is written
//   mode        a mode of a frontend object, as a document would place it
//
// A card shows the thing itself, never a picture of it; it takes no press of its own until it is
// enlarged (the card is pressed as a whole).

// the size of the labels of a map that names none, where the map is drawn small: in cells
const LABEL_SIZE_FALLBACK = 0.29;

// the api of the object a demonstration names, or of the one providing the portal
function demoServiceGet(page, demo) {
	return demo.object ? page.service.otherGet(demo.object) : page.service;
}

// the map of a demonstration: { status, data, asset, service, message }
function demoMapRead(page, demo, mapRef = demo.map) {
	const service = demoServiceGet(page, demo);
	const asset = service?.assetGet?.(mapRef);
	if (!asset) {
		// no such map, or the object not read yet: only an object that is read can say which
		const objectStatus = service?.object?.status;
		const isObjectRead = objectStatus === 'done' || objectStatus === 'error' || objectStatus === 'missing';
		return { status: isObjectRead ? 'error' : 'loading', message: `No map ${mapRef} in ${service?.object?.name || demo.object || 'the object'}`, service };
	}
	const read = mapBlockAssetRead(service, asset.key);
	return { ...read, asset, service };
}

const mapAspectGet = (mapData) => {
	const grid = mapData.grid;
	return ((grid.colEnd - grid.colStart + 1) * grid.cellAspectRatio.width) / ((grid.rowEnd - grid.rowStart + 1) * grid.cellAspectRatio.height);
};

export const ShowcaseDemo = observer(function ShowcaseDemo({ page, demo, isActive, isFocused }) {
	const Demo = demo.kind === 'component' ? ShowcaseDemoComponent : demo.kind === 'editor' ? ShowcaseDemoEditor : demo.kind === 'mode' ? ShowcaseDemoMode : ShowcaseDemoMap;
	return (
		<div className={`map-showcase-demo ${isFocused ? 'is-focused' : ''}`}>
			<Demo page={page} demo={demo} isActive={isActive} isFocused={isFocused} />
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
	return <p className={`map-showcase-note ${read.status === 'error' ? 'is-error' : ''}`}>{read.status === 'error' ? read.message : 'Reading the map…'}</p>;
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
	const read = demoMapRead(page, demo);
	if (read.status !== 'done') return <ShowcaseWait read={read} />;
	const mapData = read.data;
	const isSelect = isFocused && demo.interaction !== 'display';
	const factList = showcaseMapFactListGet(mapData);
	const labelById = new Map(mapData.compList.map((component) => [component.id, component.label]));
	// the other drawings of the same thing: the maps of the object with the same area and unit
	const variantList = mapData.subject ? mapBlockAssetListGet(read.service)
		.filter((asset) => asset.key !== read.asset.key)
		.map((asset) => ({ asset, read: mapBlockAssetRead(read.service, asset.key) }))
		.filter((one) => one.read.status === 'done' && one.read.data.subject?.area === mapData.subject.area && one.read.data.subject?.unit === mapData.subject.unit)
		: [];
	const demoOfMapFind = (mapKey) => page.topic.demoList.find((one) => one.kind === 'map' && (one.object || '') === (demo.object || '') && one.map === mapKey);
	return (
		<>
			<div className="map-showcase-demo-main is-ground" style={{ '--demo-ground': mapData.view.backgroundColor }}>
				<ShowcaseFit aspect={mapAspectGet(mapData)}>
					<MapBlockSelect
						data={{ mapData, blockSelectedIdList: state.blockSelectedIdList }}
						config={{ mode: isSelect ? 'select' : 'display', mapWidthMax: 980, backgroundColor: 'transparent', labelSize: mapData.view.labelSize ? undefined : LABEL_SIZE_FALLBACK, isLegendHidden: true }}
						onEvent={(eventType, eventData) => { if (eventType === 'blockIdListSet') state.select(eventData.blockIdList); }}
					/>
				</ShowcaseFit>
			</div>
			{isFocused ? (
				<aside className="map-showcase-side">
					<span className="map-showcase-kicker">{factList.slice(0, 3).join(' · ')}</span>
					<h2 className="map-showcase-side-title">{demo.title}</h2>
					{demo.text ? <p className="map-showcase-side-text">{demo.text}</p> : null}
					<dl className="map-showcase-fact-list">
						<div><dt>Its name</dt><dd>{mapData.label}</dd></div>
						{mapData.subject ? <div><dt>A map of</dt><dd>{`${mapData.subject.area} by ${mapData.subject.unit}${mapData.subject.variant ? `, drawn “${mapData.subject.variant}”` : ''}`}</dd></div> : null}
						<div><dt>It holds</dt><dd>{factList.join(' · ')}</dd></div>
					</dl>
					{mapData.styleList?.some((style) => style.label) ? (
						<div className="map-showcase-side-part">
							<span className="map-showcase-side-label">Its styles</span>
							<MapBlockLegend styleList={mapData.styleList} className="map-showcase-legend" />
						</div>
					) : null}
					{variantList.length > 0 ? (
						<div className="map-showcase-side-part">
							<span className="map-showcase-side-label">Drawn otherwise</span>
							<div className="map-showcase-chip-list">
								{variantList.map(({ asset, read: readOne }) => {
									const demoOther = demoOfMapFind(asset.key);
									return demoOther
										? <button key={asset.key} type="button" className="map-showcase-chip" onClick={() => page.demoFocus(demoOther)}>{readOne.data.subject.variant || asset.key}</button>
										: <span key={asset.key} className="map-showcase-chip is-plain">{readOne.data.subject.variant || asset.key}</span>;
								})}
							</div>
						</div>
					) : null}
					{isSelect ? (
						<div className="map-showcase-side-part">
							<span className="map-showcase-side-label">
								Selected
								{state.blockSelectedIdList.length ? <button type="button" className="map-showcase-text-button" onClick={() => state.select([])}>Clear</button> : null}
							</span>
							<p className="map-showcase-selected" aria-live="polite">
								{state.blockSelectedIdList.length ? state.blockSelectedIdList.map((id) => labelById.get(id) || id).join('、') : 'Press a block, press a group to take all of it, or drag a box: downward it takes what it touches, upward what it holds whole.'}
							</p>
						</div>
					) : null}
					<div className="map-showcase-side-action">
						<button type="button" className="map-showcase-button is-primary" onClick={() => page.demoOfKindFocus('component', { object: demo.object, map: read.asset.key })}>Get it as a component</button>
						<button type="button" className="map-showcase-button" onClick={() => page.demoOfKindFocus('editor', { object: demo.object, map: read.asset.key })}>Open it in the editor</button>
					</div>
				</aside>
			) : <ShowcaseCaption kicker={factList.slice(0, 3).join(' · ')} title={demo.title} text={demo.text} />}
		</>
	);
});

// ---------- a map as one file ----------

// the maps a demonstration offers to choose from: every map a demonstration of the page shows
function demoMapChoiceListGet(page) {
	const choiceList = [];
	for (const topic of page.plan.topicList) {
		for (const one of topic.demoList) {
			if (!one.map || choiceList.some((choice) => choice.object === (one.object || '') && choice.map === one.map)) continue;
			choiceList.push({ object: one.object || '', map: one.map, title: one.title });
		}
	}
	return choiceList;
}

const ShowcaseDemoComponent = observer(function ShowcaseDemoComponent({ page, demo, isFocused }) {
	const [single] = useState(() => new MapSingleStore({ kind: demo.component, flavor: demo.state }));
	const chosen = page.store.mapGet(page.topic.id, demo);
	const demoShown = chosen ? { ...demo, object: chosen.object, map: chosen.map } : demo;
	const read = demoMapRead(page, demoShown);
	if (read.status !== 'done') return <ShowcaseWait read={read} />;
	const mapData = read.data;
	const kindLabel = MAP_SINGLE_KIND_LIST.find((one) => one.id === single.kind)?.label;
	const flavorLabel = MAP_SINGLE_FLAVOR_LIST.find((one) => one.id === single.flavor)?.label;
	if (!isFocused) {
		return (
			<>
				<div className="map-showcase-demo-main">
					<ShowcaseFit aspect={mapAspectGet(mapData)}>
						<MapSinglePreview mapData={mapData} kind={single.kind} flavor={single.flavor} />
					</ShowcaseFit>
					<span className="map-showcase-file-tag">one .jsx file</span>
				</div>
				<ShowcaseCaption kicker={`${kindLabel} · ${flavorLabel}`} title={demo.title} text={demo.text} />
			</>
		);
	}
	const choiceList = demoMapChoiceListGet(page);
	return (
		<div className="map-showcase-wide">
			<header className="map-showcase-wide-head">
				<div className="map-showcase-wide-words">
					<h2 className="map-showcase-side-title">{demo.title}</h2>
					{demo.text ? <p className="map-showcase-side-text">{demo.text}</p> : null}
				</div>
				<label className="map-showcase-pick">
					<span className="map-showcase-side-label">Of the map</span>
					<select
						className="map-showcase-select"
						value={`${demoShown.object || ''}|${demoShown.map}`}
						onChange={(event) => {
							const [object, map] = event.target.value.split('|');
							page.store.mapSet(page.topic.id, demo.id, { object, map });
						}}
					>
						{choiceList.map((choice) => <option key={`${choice.object}|${choice.map}`} value={`${choice.object}|${choice.map}`}>{choice.title}</option>)}
					</select>
				</label>
			</header>
			<div className="map-showcase-wide-body" style={{ '--map-single-aspect': mapAspectGet(mapData) }}>
				<MapSinglePanel store={single} mapData={mapData} mapKey={read.asset.key} />
			</div>
		</div>
	);
});

// ---------- the editor, on a copy ----------

// the editor store of a demonstration: a copy of the map, drawn as wide as the place allows
function useEditorCopy(mapData, widthMax) {
	const [copy, copySet] = useState(null);
	useEffect(() => {
		if (!mapData) return;
		const store = createMapBlockStore({ ...JSON.parse(JSON.stringify(mapData)), view: { ...mapData.view, mapWidthMax: widthMax } });
		store.setMode('edit');
		copySet({ store, mapData });
	}, [mapData]); // eslint-disable-line react-hooks/exhaustive-deps
	return copy?.mapData === mapData ? copy.store : null;
}

const ShowcaseDemoEditor = observer(function ShowcaseDemoEditor({ page, demo, isFocused }) {
	const chosen = page.store.mapGet(page.topic.id, demo);
	const demoShown = chosen ? { ...demo, object: chosen.object ?? demo.object, map: chosen.map } : demo;
	const read = demoMapRead(page, demoShown);
	const mapData = read.status === 'done' ? read.data : null;
	const [resetCount, resetCountSet] = useState(0);
	// the copy is as wide as lets the whole map be seen in a window of this height
	const widthMax = useMemo(() => {
		if (!mapData || typeof window === 'undefined') return 620;
		return Math.max(360, Math.min(900, Math.round((window.innerHeight - 400) * mapAspectGet(mapData))));
	}, [mapData]);
	const mapDataCopied = useMemo(() => (mapData ? { ...mapData } : null), [mapData, resetCount]); // eslint-disable-line react-hooks/exhaustive-deps
	const editorStore = useEditorCopy(isFocused ? mapDataCopied : null, widthMax);
	if (read.status !== 'done') return <ShowcaseWait read={read} />;
	if (!isFocused) {
		return (
			<>
				<div className="map-showcase-demo-main is-ground" style={{ '--demo-ground': mapData.view.backgroundColor }}>
					<ShowcaseFit aspect={mapAspectGet(mapData)}>
						<MapBlockSelect
							data={{ mapData, blockSelectedIdList: [] }}
							config={{ mode: 'display', mapWidthMax: 980, backgroundColor: 'transparent', labelSize: mapData.view.labelSize ? undefined : LABEL_SIZE_FALLBACK, isLegendHidden: true }}
						/>
					</ShowcaseFit>
					<span className="map-showcase-file-tag">the editor</span>
				</div>
				<ShowcaseCaption kicker="Move · reshape · style · note" title={demo.title} text={demo.text} />
			</>
		);
	}
	const mapList = [demo.map, ...(demo.mapList ?? [])].filter((mapRef, index, list) => list.indexOf(mapRef) === index);
	const service = demoServiceGet(page, demo);
	return (
		<div className="map-showcase-wide">
			<header className="map-showcase-wide-head">
				<div className="map-showcase-wide-words">
					<h2 className="map-showcase-side-title">{demo.title}</h2>
					<p className="map-showcase-side-text">{demo.text}</p>
				</div>
				<div className="map-showcase-pick">
					{chosen?.object === undefined || chosen.object === demo.object ? (
						<div className="map-showcase-chip-list">
							{mapList.map((mapRef) => (
								<button
									key={mapRef}
									type="button"
									className={`map-showcase-chip ${demoShown.map === mapRef && (demoShown.object || '') === (demo.object || '') ? 'is-selected' : ''}`}
									onClick={() => page.store.mapSet(page.topic.id, demo.id, { object: demo.object, map: mapRef })}
								>
									{service?.assetGet?.(mapRef)?.name || mapRef}
								</button>
							))}
						</div>
					) : null}
					<button type="button" className="map-showcase-button" disabled={!editorStore?.isDirty} title={editorStore?.isDirty ? 'The map as it was' : 'Nothing was changed yet'} onClick={() => resetCountSet((value) => value + 1)}>Start over</button>
				</div>
			</header>
			<div className="map-showcase-wide-body is-scroll">
				{editorStore ? <MapBlockEditor store={editorStore} isEditAllowed /> : <p className="map-showcase-note">Opening the editor…</p>}
			</div>
		</div>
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
				<div className="map-showcase-demo-main is-mode">{mode}</div>
				<ShowcaseCaption kicker="A mode of a frontend object" title={demo.title} text={demo.text} />
			</>
		);
	}
	return (
		<div className="map-showcase-wide">
			<header className="map-showcase-wide-head">
				<div className="map-showcase-wide-words">
					<h2 className="map-showcase-side-title">{demo.title}</h2>
					{demo.text ? <p className="map-showcase-side-text">{demo.text}</p> : null}
				</div>
			</header>
			<div className="map-showcase-wide-body is-scroll is-mode">{mode}</div>
		</div>
	);
});
