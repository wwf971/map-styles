import React, { useState } from 'react';
import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';
import { TILE_MAP } from './map-single-data.js';
import { TileMapDraw } from './MapSingleDraw.jsx';
import { tileMapBoxMerge, tileMapIdListGet, tileMapPress, useTileMapBox } from './map-single-select.js';

// The selection of the map, kept in a store: the map shows it and changes it, and anything else
// reading the store (a list of what is selected, a count, a form) follows by observing it.
//
//   const store = new TileMapSelectStore(['tokyo']);
//   <TileMapSelect store={store} />
//   store.selectedIdList            the ids selected, in the order of the map
//   store.selectionSet(['osaka'])   the selection changed from outside
export class TileMapSelectStore {
	map = TILE_MAP;
	selectedIdSet = new Set();
	disabledIdSet = new Set();

	constructor(selectedIdList = [], map = TILE_MAP) {
		this.map = map;
		this.selectedIdSet = new Set(selectedIdList);
		// what the map greys out itself cannot be selected
		this.disabledIdSet = new Set(map.offIdList ?? []);
		makeAutoObservable(this, { map: false }, { autoBind: true });
	}

	get selectedIdList() {
		return tileMapIdListGet(this.map, this.selectedIdSet);
	}

	get selectedLabelList() {
		return this.map.shapeList.filter((shape) => shape.kind === 'block' && this.selectedIdSet.has(shape.id)).map((shape) => shape.label);
	}

	selectionSet(idList) {
		this.selectedIdSet = new Set(idList);
	}

	selectionClear() {
		this.selectedIdSet = new Set();
	}

	disabledSet(idList) {
		this.disabledIdSet = new Set([...(this.map.offIdList ?? []), ...idList]);
	}

	// a block or a group pressed on the map
	press(shape) {
		this.selectedIdSet = tileMapPress(this.selectedIdSet, this.disabledIdSet, shape);
	}

	// a box dragged over the map
	boxTake(idTakenList, how) {
		this.selectedIdSet = tileMapBoxMerge(this.selectedIdSet, idTakenList, how);
	}
}

// The map as a selector over a store: press a block to take it or let it go, press a group to
// take all of it, drag a box over several (downward: what it touches; upward: what it holds
// whole; Shift adds, Ctrl or Cmd turns over).
//
//   store   a TileMapSelectStore; none: the component makes one of its own
//   map     another map made ready to draw, in place of the one of this file (give the same to the store)
export const TileMapSelect = observer(function TileMapSelect({ store: storeGiven, map = TILE_MAP, className, style }) {
	const [storeOwn] = useState(() => new TileMapSelectStore([], map));
	const store = storeGiven ?? storeOwn;
	const { boardRef, boardProps, box } = useTileMapBox(map, store.disabledIdSet, store.boxTake);
	return (
		<TileMapDraw
			map={map}
			selectedIdSet={new Set(store.selectedIdSet)}
			offIdSet={new Set(store.disabledIdSet)}
			onPress={store.press}
			boardRef={boardRef}
			boardProps={boardProps}
			className={className}
			style={style}
		>
			{box ? <div className={`tile-map-box ${box.isWhole ? 'is-whole' : ''}`} style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }} /> : null}
		</TileMapDraw>
	);
});
