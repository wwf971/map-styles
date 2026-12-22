import { useEffect, useMemo, useState } from 'react';
import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';
import { Download } from 'lucide-react';
import { SegmentedControl } from '@wwf971/react-comp-misc';
import { MAP_SINGLE_FLAVOR_LIST, MAP_SINGLE_KIND_LIST, mapSingleFileBuild } from './map-single-build.js';
import { mapSingleCompile } from './map-single-compile.js';
import { MAP_SINGLE_SOURCE_BY_NAME } from './map-single-source.js';
import { mapBlockWord } from '../map-block-word';
import { mapBlockDataDrawnGet } from '../MapBlockResolve';
import { TileMap } from './MapSingleView.jsx';
import { TileMap as TileMapMobx, TileMapStore } from './MapSingleViewMobx.jsx';
import { TileMapSelect } from './MapSingleSelect.jsx';
import { TileMapSelect as TileMapSelectMobx, TileMapSelectStore } from './MapSingleSelectMobx.jsx';
import './MapSingle.css';

// A map as one file (doc/map-block-single.md): the component running, what it is made as (a
// selector or the map shown; state in React or in a MobX store), and the file itself, to
// download or to copy. What runs here is the source the file is put together from.
//
//   <MapSinglePanel store={store} mapData={mapData} mapKey="jp-prefecture" />
//   <MapSinglePreview mapData={mapData} kind="select" flavor="react" />      the component alone
//
//   store     a MapSingleStore: the kind and the flavor chosen, what is selected in the preview
//   mapData   the map (MapBlockData.ts); mapKey: what the file is named after
//   drawing   how its objects are drawn (MapBlockDrawing.ts), compiled into the file; absent: plainly

export class MapSingleStore {
	kind = 'select';
	flavor = 'react';
	// what the preview of a selector has selected, as the component reports it
	selectedIdList = [];
	// "Copied", "Downloaded", or why not, for a moment
	message = '';

	constructor({ kind, flavor } = {}) {
		if (MAP_SINGLE_KIND_LIST.some((one) => one.id === kind)) this.kind = kind;
		if (MAP_SINGLE_FLAVOR_LIST.some((one) => one.id === flavor)) this.flavor = flavor;
		makeAutoObservable(this, {}, { autoBind: true });
	}

	kindSet(kind) {
		this.kind = kind;
	}

	flavorSet(flavor) {
		this.flavor = flavor;
	}

	selectedIdListSet(idList) {
		this.selectedIdList = [...idList];
	}

	messageSet(message) {
		this.message = message;
		if (message) setTimeout(() => this.messageSet(''), 1800);
	}
}

// the map made ready to draw, and the stores of the previews over a store: one per map
function usePreview(mapData, drawing) {
	return useMemo(() => {
		const map = mapSingleCompile(mapData, { drawing });
		return { map, selectStore: new TileMapSelectStore([], map), viewStore: new TileMapStore([]) };
	}, [mapData, drawing]);
}

// The component running, as the file gives it: of the kind and the flavor asked for. A selector
// reports its selection (onSelect); the map shown marks what it is told to (highlightedIdList).
export const MapSinglePreview = observer(function MapSinglePreview({ mapData, drawing = null, kind = 'select', flavor = 'react', selectedIdList, onSelect, className = '' }) {
	const preview = usePreview(mapData, drawing);
	const [selectedOwn, selectedOwnSet] = useState([]);
	const idList = selectedIdList ?? selectedOwn;
	const select = (idListNext) => {
		selectedOwnSet(idListNext);
		onSelect?.(idListNext);
	};
	if (kind === 'view') {
		if (flavor === 'mobx') return <TileMapMobx store={preview.viewStore} map={preview.map} className={className} />;
		return <TileMap map={preview.map} className={className} />;
	}
	if (flavor === 'mobx') return <MapSingleSelectMobxPreview preview={preview} onSelect={select} className={className} />;
	return <TileMapSelect map={preview.map} value={idList} onChange={select} className={className} />;
});

// the selector over a store: what the store holds is reported as it changes
const MapSingleSelectMobxPreview = observer(function MapSingleSelectMobxPreview({ preview, onSelect, className }) {
	const store = preview.selectStore;
	const idList = store.selectedIdList;
	const idKey = idList.join('|');
	useEffect(() => { onSelect?.(idList); }, [idKey]); // eslint-disable-line react-hooks/exhaustive-deps
	return <TileMapSelectMobx store={store} map={preview.map} className={className} />;
});

export const MapSinglePanel = observer(function MapSinglePanel({ store, mapData, mapKey = 'map', drawing = null }) {
	const built = useMemo(
		() => mapSingleFileBuild({ mapData, mapKey, kind: store.kind, flavor: store.flavor, sourceByName: MAP_SINGLE_SOURCE_BY_NAME, drawing }),
		[mapData, mapKey, store.kind, store.flavor, drawing],
	);
	const isSelect = store.kind === 'select';
	const labelById = useMemo(() => new Map((mapData ? mapBlockDataDrawnGet(mapData).compList : []).map((component) => [component.id, component.label])), [mapData]);
	const lineCount = built.code === 0 ? built.text.split('\n').length : 0;
	const sizeText = built.code === 0 ? `${(new Blob([built.text]).size / 1024).toFixed(1)} KB` : '';
	const optionListOf = (list) => list.map((one) => ({ value: one.id, label: mapBlockWord(one.label) }));

	const download = () => {
		if (built.code !== 0) return;
		const url = URL.createObjectURL(new Blob([built.text], { type: 'text/javascript;charset=utf-8' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = built.fileName;
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 2000);
		store.messageSet(mapBlockWord('Downloaded'));
	};
	const copy = async () => {
		if (built.code !== 0) return;
		try {
			await navigator.clipboard.writeText(built.text);
			store.messageSet(mapBlockWord('Copied'));
		} catch {
			store.messageSet(mapBlockWord('The browser did not allow copying'));
		}
	};

	// the shape of the map, its width over its height: the preview is as large as its place allows
	const grid = mapData?.grid;
	const aspect = grid ? ((grid.colEnd - grid.colStart + 1) * (grid.cellAspectRatio?.width || 1)) / ((grid.rowEnd - grid.rowStart + 1) * (grid.cellAspectRatio?.height || 1)) : 1.2;

	return (
		<div className="map-single-panel" style={{ '--map-single-aspect': aspect }}>
			<div className="map-single-stage">
				<div className="map-single-preview">
					<MapSinglePreview mapData={mapData} drawing={drawing} kind={store.kind} flavor={store.flavor} selectedIdList={store.flavor === 'react' ? store.selectedIdList : undefined} onSelect={store.selectedIdListSet} />
				</div>
				{isSelect ? (
					<div className="map-single-readout" aria-live="polite">
						<span className="map-single-readout-name">{store.flavor === 'mobx' ? 'store.selectedIdList' : 'onChange'}</span>
						<span className="map-single-readout-value">
							{store.selectedIdList.length ? store.selectedIdList.map((id) => labelById.get(id) || id).join('、') : mapBlockWord('nothing selected: press a block, a group, or drag a box')}
						</span>
					</div>
				) : null}
			</div>
			<div className="map-single-side">
				<div className="map-single-option">
					<span className="map-single-option-label">{mapBlockWord('Made as')}</span>
					<SegmentedControl
						data={{ valueSelected: store.kind, options: optionListOf(MAP_SINGLE_KIND_LIST) }}
						config={{ color: '#1c2430', widthMode: 'auto' }}
						onEvent={(_eventName, eventData) => { if (eventData?.valueSelected) store.kindSet(eventData.valueSelected); }}
					/>
				</div>
				<div className="map-single-option">
					<span className="map-single-option-label">{mapBlockWord('State in')}</span>
					<SegmentedControl
						data={{ valueSelected: store.flavor, options: optionListOf(MAP_SINGLE_FLAVOR_LIST) }}
						config={{ color: '#1c2430', widthMode: 'auto' }}
						onEvent={(_eventName, eventData) => { if (eventData?.valueSelected) store.flavorSet(eventData.valueSelected); }}
					/>
				</div>
				{built.code !== 0 ? <p className="map-single-problem" role="alert">{built.message}</p> : (
					<>
						<div className="map-single-file">
							<span className="map-single-file-name">{built.fileName}</span>
							<span className="map-single-file-fact">{mapBlockWord('{lineCount} lines · {size} · imports {importList}', { lineCount, size: sizeText, importList: built.importList.join(', ') })}</span>
						</div>
						<div className="map-single-action">
							<button type="button" className="map-single-button is-primary" onClick={download}><Download size={15} strokeWidth={2.2} aria-hidden="true" />{mapBlockWord('Download the file')}</button>
							<button type="button" className="map-single-button" onClick={copy}>{mapBlockWord('Copy')}</button>
							<span className="map-single-message" role="status">{store.message}</span>
						</div>
						<pre className="map-single-code" tabIndex={0} aria-label={mapBlockWord('The file {name}', { name: built.fileName })}>{built.text}</pre>
					</>
				)}
			</div>
		</div>
	);
});
