import { mapBlockDataDrawnGet } from '../map-block/MapBlockResolve';
import { shapePointListGet } from '../map-block/MapBlockData';

// The land under an icon map (doc/icon-map.md#the-map): the block map the points of the items are on,
// read as polygons in its cells (every block and group with a shape), its notes, and the box the map
// lies in; without a base map, the box of the items with a margin.

export function iconMapLandGet(baseMap) {
	if (!baseMap) return null;
	const drawn = mapBlockDataDrawnGet(baseMap);
	const { grid } = drawn;
	const ratio = grid.cellAspectRatio.height / grid.cellAspectRatio.width;
	const pointText = ([row, col]) => `${col - grid.colStart},${(row - grid.rowStart) * ratio}`;
	const polygonList = drawn.compList
		.filter((component) => component.shape && !component.isHidden)
		.map((component) => shapePointListGet(component.shape).map(pointText).join(' '));
	return {
		width: grid.colEnd - grid.colStart + 1,
		height: (grid.rowEnd - grid.rowStart + 1) * ratio,
		ratio,
		rowStart: grid.rowStart,
		colStart: grid.colStart,
		polygonList,
		noteList: (drawn.noteList ?? []).map((note) => ({ ...note, x: note.at[1] - grid.colStart, y: (note.at[0] - grid.rowStart) * ratio })),
	};
}

export function iconMapBoxGet(land, iconSet, iconSize) {
	if (land) return { x: 0, y: 0, width: land.width, height: land.height };
	const atList = iconSet.itemList.filter((item) => item.at).map((item) => item.at);
	if (!atList.length) return null;
	const rowList = atList.map((at) => at[0]);
	const colList = atList.map((at) => at[1]);
	return { x: Math.min(...colList) - iconSize, y: Math.min(...rowList) - iconSize, width: Math.max(...colList) - Math.min(...colList) + iconSize * 2, height: Math.max(...rowList) - Math.min(...rowList) + iconSize * 2 };
}

// the point of an item on the map, in the units of the box
export const iconMapPointGet = (land, at) => (land ? { x: at[1] - land.colStart, y: (at[0] - land.rowStart) * land.ratio } : { x: at[1], y: at[0] });
