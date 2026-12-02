import React from 'react';
import { TILE_MAP } from './map-single-data.js';
import { TileMapDraw } from './MapSingleDraw.jsx';

// The map, shown.
//
//   <TileMap />
//   <TileMap highlightedIdList={['tokyo', 'osaka']} className="my-map" />
//
//   highlightedIdList   blocks drawn marked (the ids are those of the map: TILE_MAP.shapeList)
//   map                 another map made ready to draw, in place of the one of this file
export function TileMap({ highlightedIdList, map = TILE_MAP, className, style }) {
	const selectedIdSet = highlightedIdList ? new Set(highlightedIdList) : undefined;
	return <TileMapDraw map={map} selectedIdSet={selectedIdSet} className={className} style={style} />;
}
