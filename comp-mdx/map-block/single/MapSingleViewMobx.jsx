import React from 'react';
import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';
import { TILE_MAP } from './map-single-data.js';
import { TileMapDraw } from './MapSingleDraw.jsx';

// What the map shows marked, kept in a store: anything that changes it (a list beside the map, a
// search) is seen on the map at once, since the component observes it.
//
//   const store = new TileMapStore(['tokyo']);
//   <TileMap store={store} />
//   store.highlightSet(['osaka', 'kyoto']);
export class TileMapStore {
	highlightedIdSet = new Set();

	constructor(highlightedIdList = []) {
		this.highlightedIdSet = new Set(highlightedIdList);
		makeAutoObservable(this, {}, { autoBind: true });
	}

	get highlightedIdList() {
		return Array.from(this.highlightedIdSet);
	}

	highlightSet(idList) {
		this.highlightedIdSet = new Set(idList);
	}

	highlightToggle(id) {
		if (this.highlightedIdSet.has(id)) this.highlightedIdSet.delete(id);
		else this.highlightedIdSet.add(id);
	}

	highlightClear() {
		this.highlightedIdSet.clear();
	}
}

// The map, shown, following its store.
//
//   store   a TileMapStore; none: the map shows nothing marked
//   map     another map made ready to draw, in place of the one of this file
export const TileMap = observer(function TileMap({ store, map = TILE_MAP, className, style }) {
	return <TileMapDraw map={map} selectedIdSet={store ? new Set(store.highlightedIdSet) : undefined} className={className} style={style} />;
});
