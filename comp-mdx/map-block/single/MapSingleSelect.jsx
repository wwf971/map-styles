import React, { useMemo, useState } from 'react';
import { TILE_MAP } from './map-single-data.js';
import { TileMapDraw } from './MapSingleDraw.jsx';
import { tileMapBoxMerge, tileMapIdListGet, tileMapPress, useTileMapBox } from './map-single-select.js';

// The map as a selector: press a block to take it or let it go, press a group to take all of
// it, drag a box over several (downward: what it touches; upward: what it holds whole; Shift
// adds, Ctrl or Cmd turns over).
//
//   <TileMapSelect onChange={(idList) => …} />                           keeps its selection itself
//   <TileMapSelect value={idList} onChange={idListSet} />                the selection kept by its parent
//
//   value            the ids of the blocks selected (those of the map: TILE_MAP.shapeList); given, the
//                    component shows it and only proposes changes
//   defaultValue     the selection it starts with, when it keeps its own
//   onChange         (idList): the selection, in the order of the map
//   disabledIdList   blocks drawn faded, which cannot be selected
//   map              another map made ready to draw, in place of the one of this file
export function TileMapSelect({ value, defaultValue = [], onChange, disabledIdList, map = TILE_MAP, className, style }) {
	const [valueOwn, valueOwnSet] = useState(defaultValue);
	const idList = value ?? valueOwn;
	const selectedIdSet = useMemo(() => new Set(idList), [idList]);
	// what cannot be selected: what the map greys out itself, and what the caller names
	const offIdSet = useMemo(() => new Set([...(map.offIdList ?? []), ...(disabledIdList ?? [])]), [map, disabledIdList]);
	const selectionSet = (idSet) => {
		const idListNext = tileMapIdListGet(map, idSet);
		if (value === undefined) valueOwnSet(idListNext);
		onChange?.(idListNext);
	};
	const { boardRef, boardProps, box } = useTileMapBox(map, offIdSet, (idTakenList, how) => selectionSet(tileMapBoxMerge(selectedIdSet, idTakenList, how)));
	return (
		<TileMapDraw
			map={map}
			selectedIdSet={selectedIdSet}
			offIdSet={offIdSet}
			onPress={(shape) => selectionSet(tileMapPress(selectedIdSet, offIdSet, shape))}
			boardRef={boardRef}
			boardProps={boardProps}
			className={className}
			style={style}
		>
			{box ? <div className={`tile-map-box ${box.isWhole ? 'is-whole' : ''}`} style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }} /> : null}
		</TileMapDraw>
	);
}
