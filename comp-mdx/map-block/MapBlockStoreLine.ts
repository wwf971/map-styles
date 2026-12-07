import type { MapBlockStore } from './MapBlockStore'
import {
	MAP_BLOCK_NOTE_PLACE_LIST,
	classListNormalize,
	linePointAtSet,
	linePointListNormalize,
	type GridPoint,
	type MapBlockLine,
	type MapBlockLinePoint,
	type MapBlockNotePlace,
} from './MapBlockData'
import { compLabelNew } from './MapBlockStoreTree'

// Lines (doc/map-block-line.md): a line drawn point after point with the tool Line, its key
// points moved, added, removed and named, the line moved as a whole. Every key point is a point
// of the grid: a pointer is rounded to the nearest crossing of two grid lines. A line says where
// it runs and what its points are called; how it is drawn is not its business (MapBlockDrawing.ts).

const ok = (data?: Record<string, unknown>) => ({ code: 0, ...(data ? { data } : {}) })
const refuse = (message: string) => ({ code: -1, message })

// the point of the grid nearest to a pointer (a line may run along the edge of the grid)
function gridPointGet(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number): GridPoint {
	const grid = store.data.grid
	return [
		Math.min(grid.rowEnd + 1, Math.max(grid.rowStart, Math.round(pointerGridRow))),
		Math.min(grid.colEnd + 1, Math.max(grid.colStart, Math.round(pointerGridCol))),
	]
}

function lineGet(store: MapBlockStore, lineId: string): MapBlockLine | null {
	const line = store.componentById.get(lineId)
	return line?.kind === 'line' ? line : null
}

// ---------- the tool Line ----------

export function lineDrawPointAdd(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number) {
	const draw = store.editState.lineDraw
	const point = gridPointGet(store, pointerGridRow, pointerGridCol)
	const pointLast = draw.pointList[draw.pointList.length - 1]
	if (pointLast && pointLast[0] === point[0] && pointLast[1] === point[1]) return ok()
	draw.pointList.push(point)
	draw.pointerPoint = point
	return ok()
}

export function lineDrawPointerMove(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number) {
	store.editState.lineDraw.pointerPoint = gridPointGet(store, pointerGridRow, pointerGridCol)
}

export function lineDrawPointRemoveLast(store: MapBlockStore) {
	store.editState.lineDraw.pointList.pop()
}

export function lineDrawCancel(store: MapBlockStore) {
	store.editState.lineDraw.pointList = []
	store.editState.lineDraw.pointerPoint = null
}

// the points so far made a line: it is selected, and the tool Select is back for its points
export function lineDrawCommit(store: MapBlockStore) {
	const pointList = linePointListNormalize(store.editState.lineDraw.pointList)
	if (pointList.length < 2) return refuse('A line needs two points at least')
	lineDrawCancel(store)
	const result = lineCreate(store, pointList)
	store.editState.tool = 'select'
	return result
}

export function lineCreate(store: MapBlockStore, pointList: MapBlockLinePoint[]) {
	const id = (() => {
		for (;;) {
			const idNext = Math.random().toString(36).slice(2, 10)
			if (/^[a-z]/.test(idNext) && !store.componentById.has(idNext)) return idNext
		}
	})()
	const line: MapBlockLine = { id, kind: 'line', label: compLabelNew(store, 'Line'), pointList }
	store.dataChange(() => {
		store.data.compList.push(line)
	})
	store.selectEditComponent(id)
	return ok({ componentId: id })
}

// ---------- the key points of a line ----------

function pointListChange(store: MapBlockStore, lineId: string, change: (pointList: MapBlockLinePoint[]) => MapBlockLinePoint[] | string) {
	const line = lineGet(store, lineId)
	if (!line) return refuse('Line not found')
	const result = change(line.pointList.map((point) => [...point] as MapBlockLinePoint))
	if (typeof result === 'string') return refuse(result)
	const pointList = linePointListNormalize(result)
	if (pointList.length < 2) return refuse('A line keeps two points at least')
	store.dataChange(() => {
		line.pointList = pointList
	})
	return ok()
}

export function linePointSet(store: MapBlockStore, lineId: string, index: number, pointerGridRow: number, pointerGridCol: number) {
	const [row, col] = gridPointGet(store, pointerGridRow, pointerGridCol)
	return pointListChange(store, lineId, (pointList) => {
		if (!pointList[index]) return 'Point not found'
		pointList[index] = linePointAtSet(pointList[index], row, col)
		return pointList
	})
}

// a new key point before the one of an index
export function linePointInsert(store: MapBlockStore, lineId: string, index: number, pointerGridRow: number, pointerGridCol: number) {
	const point = gridPointGet(store, pointerGridRow, pointerGridCol)
	return pointListChange(store, lineId, (pointList) => {
		if (index < 1 || index > pointList.length) return 'Point not found'
		if (pointList.some(([row, col]) => row === point[0] && col === point[1])) return 'The line has a point there already'
		pointList.splice(index, 0, point)
		return pointList
	})
}

export function linePointRemove(store: MapBlockStore, lineId: string, index: number) {
	return pointListChange(store, lineId, (pointList) => {
		if (!pointList[index]) return 'Point not found'
		pointList.splice(index, 1)
		return pointList
	})
}

// the name of a key point ('' takes it away), and where the name stands from the point
export function linePointNameSet(store: MapBlockStore, lineId: string, index: number, nameRaw: string) {
	const name = nameRaw.trim()
	return pointListChange(store, lineId, (pointList) => {
		const point = pointList[index]
		if (!point) return 'Point not found'
		pointList[index] = !name ? [point[0], point[1]] : point[3] ? [point[0], point[1], name, point[3]] : [point[0], point[1], name]
		return pointList
	})
}

export function linePointPlaceSet(store: MapBlockStore, lineId: string, index: number, place: string) {
	if (!MAP_BLOCK_NOTE_PLACE_LIST.includes(place as MapBlockNotePlace)) return refuse('Unknown place')
	return pointListChange(store, lineId, (pointList) => {
		const point = pointList[index]
		if (!point?.[2]) return 'Name the point first: the place is where its name stands'
		pointList[index] = [point[0], point[1], point[2], place as MapBlockNotePlace]
		return pointList
	})
}

// the line moved as a whole, by whole cells
export function lineMove(store: MapBlockStore, lineId: string, rowDelta: number, colDelta: number) {
	if (!Number.isInteger(rowDelta) || !Number.isInteger(colDelta)) return refuse('A line moves by whole cells')
	if (rowDelta === 0 && colDelta === 0) return ok()
	return pointListChange(store, lineId, (pointList) => pointList.map((point) => linePointAtSet(point, point[0] + rowDelta, point[1] + colDelta)))
}

export function lineClosedSet(store: MapBlockStore, lineId: string, isClosed: boolean) {
	const line = lineGet(store, lineId)
	if (!line) return refuse('Line not found')
	if ((line.isClosed === true) === isClosed) return ok()
	if (isClosed && line.pointList.length < 3) return refuse('A loop needs three points at least')
	store.dataChange(() => {
		if (isClosed) line.isClosed = true
		else delete line.isClosed
	})
	return ok()
}

// the classes of a block or a line: what a drawing goes by. written as words, parted by spaces
export function compClassListSet(store: MapBlockStore, componentId: string, text: string) {
	const component = store.componentById.get(componentId)
	if (!component || (component.kind !== 'line' && component.kind !== 'block')) return refuse('Only a block and a line have classes')
	const classList = classListNormalize(text)
	if ((component.classList ?? []).join(' ') === classList.join(' ')) return ok()
	store.dataChange(() => {
		if (classList.length > 0) component.classList = classList
		else delete component.classList
	})
	return ok()
}

// the points of a line at a change of density: a point of the grid moves as a corner of a
// polygon does. halving is exact for odd lines only; any other point goes to the nearest coarser one
export function lineDensityScale(line: MapBlockLine, factor: 2 | 0.5) {
	const at = (value: number) => (factor === 2 ? value * 2 - 1 : Math.round((value + 1) / 2))
	line.pointList = linePointListNormalize(line.pointList.map((point) => linePointAtSet(point, at(point[0]), at(point[1]))))
}

export function lineDensityIsHalvable(line: MapBlockLine) {
	return line.pointList.every(([row, col]) => Math.abs(row % 2) === 1 && Math.abs(col % 2) === 1)
}
