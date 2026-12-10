import type { MapBlockStore } from './MapBlockStore'
import {
	MAP_BLOCK_NOTE_PLACE_LIST,
	classListNormalize,
	linePointAtSet,
	linePointDeltaClamp,
	linePointListNormalize,
	type GridPoint,
	type MapBlockLine,
	type MapBlockLinePoint,
	type MapBlockNotePlace,
} from './MapBlockData'
import { compLabelNew } from './MapBlockStoreTree'

// Lines (doc/map-block-line.md): a line drawn point after point with the tool Line, its key
// points selected, moved, added, removed and named, the line moved as a whole. Every key point is
// a point of the grid: a pointer is rounded to the nearest crossing of two grid lines. A line says
// where it runs and what its points are called; how it is drawn is not its business
// (MapBlockDrawing.ts).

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
	return linePointSelectKeptIfSameCount(store, lineId, () => pointListChange(store, lineId, (pointList) => {
		if (!pointList[index]) return 'Point not found'
		pointList[index] = linePointAtSet(pointList[index], row, col)
		return pointList
	}))
}

// the key points of indexList moved together, by whole cells, every one kept on the grid
export function linePointListMove(store: MapBlockStore, lineId: string, indexList: readonly number[], rowDelta: number, colDelta: number) {
	if (!Number.isInteger(rowDelta) || !Number.isInteger(colDelta)) return refuse('Key points move by whole cells')
	const line = lineGet(store, lineId)
	if (!line) return refuse('Line not found')
	const indexSet = new Set(indexList.filter((index) => Boolean(line.pointList[index])))
	if (indexSet.size === 0) return refuse('Point not found')
	const delta = linePointDeltaClamp(store.data.grid, Array.from(indexSet, (index) => line.pointList[index]), rowDelta, colDelta)
	if (delta.rowDelta === 0 && delta.colDelta === 0) return ok()
	return linePointSelectKeptIfSameCount(store, lineId, () => pointListChange(store, lineId, (pointList) => pointList.map((point, index) => (
		indexSet.has(index) ? linePointAtSet(point, point[0] + delta.rowDelta, point[1] + delta.colDelta) : point
	))))
}

// the key points of indexList removed at once (a line keeps two)
export function linePointListRemove(store: MapBlockStore, lineId: string, indexList: readonly number[]) {
	const indexSet = new Set(indexList)
	const result = pointListChange(store, lineId, (pointList) => {
		const pointListKept = pointList.filter((_, index) => !indexSet.has(index))
		if (pointListKept.length === pointList.length) return 'Point not found'
		return pointListKept
	})
	if (result.code === 0) linePointSelectClear(store)
	return result
}

// a new key point before the one of an index
export function linePointInsert(store: MapBlockStore, lineId: string, index: number, pointerGridRow: number, pointerGridCol: number) {
	const point = gridPointGet(store, pointerGridRow, pointerGridCol)
	const result = pointListChange(store, lineId, (pointList) => {
		if (index < 1 || index > pointList.length) return 'Point not found'
		if (pointList.some(([row, col]) => row === point[0] && col === point[1])) return 'The line has a point there already'
		pointList.splice(index, 0, point)
		return pointList
	})
	// the points selected keep being the same points
	if (result.code === 0) linePointSelectShift(store, lineId, (indexOne) => (indexOne >= index ? indexOne + 1 : indexOne))
	return result
}

export function linePointRemove(store: MapBlockStore, lineId: string, index: number) {
	const result = pointListChange(store, lineId, (pointList) => {
		if (!pointList[index]) return 'Point not found'
		pointList.splice(index, 1)
		return pointList
	})
	if (result.code === 0) linePointSelectShift(store, lineId, (indexOne) => (indexOne === index ? null : indexOne > index ? indexOne - 1 : indexOne))
	return result
}

// ---------- the key points selected (doc/map-block-line.md#in-the-editor) ----------
//
// Of the line selected, some key points may be selected too: a click selects one, Ctrl (⌘) one
// more or less, Shift the run along the line from the point clicked last (with Ctrl or ⌘ too,
// added to what is selected). They are kept as indexes of the line's pointList, so every change of
// the line that puts a point in or takes one out shifts them.

export type LinePointSelectOperation = 'replace' | 'toggle' | 'range' | 'rangeAdd'

export const LINE_POINT_SELECT_OPERATION_LIST: readonly LinePointSelectOperation[] = ['replace', 'toggle', 'range', 'rangeAdd']

// the indexes of the key points from one to another along a line of count points, both included;
// round a loop the shorter way (forward when both are as long)
export function linePointRunGet(count: number, from: number, to: number, isClosed: boolean): number[] {
	if (!isClosed) {
		const low = Math.min(from, to)
		return Array.from({ length: Math.abs(to - from) + 1 }, (_, step) => low + step)
	}
	const forward = (((to - from) % count) + count) % count
	const backward = (((from - to) % count) + count) % count
	const isForward = forward <= backward
	return Array.from({ length: (isForward ? forward : backward) + 1 }, (_, step) => (((from + (isForward ? step : -step)) % count) + count) % count)
}

export function linePointSelect(store: MapBlockStore, lineId: string, index: number, operation: LinePointSelectOperation = 'replace') {
	const line = lineGet(store, lineId)
	if (!line) return refuse('Line not found')
	if (!line.pointList[index]) return refuse('Point not found')
	if (store.editState.selectionMode !== 'single' || store.editState.selectedComponentId !== lineId) store.selectEditComponent(lineId)
	const state = store.editState.linePoint
	const indexListBefore = state.lineId === lineId ? state.indexList.filter((indexOne) => Boolean(line.pointList[indexOne])) : []
	const anchor = state.lineId === lineId && state.anchorIndex !== null && line.pointList[state.anchorIndex] ? state.anchorIndex : null
	const isRange = (operation === 'range' || operation === 'rangeAdd') && anchor !== null
	let indexList: number[]
	if (isRange) {
		const run = linePointRunGet(line.pointList.length, anchor, index, line.isClosed === true)
		indexList = operation === 'rangeAdd' ? [...indexListBefore, ...run] : run
	} else if (operation === 'toggle' || operation === 'rangeAdd') {
		indexList = indexListBefore.includes(index) ? indexListBefore.filter((indexOne) => indexOne !== index) : [...indexListBefore, index]
	} else {
		indexList = [index]
	}
	state.lineId = lineId
	state.indexList = Array.from(new Set(indexList)).sort((a, b) => a - b)
	// a run is counted from the point clicked last without Shift: Shift-clicks one after another
	// change where the run ends, not where it starts
	if (!isRange) state.anchorIndex = index
	return ok()
}

export function linePointSelectClear(store: MapBlockStore) {
	const state = store.editState.linePoint
	if (state.lineId === null && state.indexList.length === 0 && state.anchorIndex === null) return
	state.lineId = null
	state.indexList = []
	state.anchorIndex = null
}

// the indexes of the selected points carried over a change of the line: each mapped to where its
// point now is, or dropped (null)
function linePointSelectShift(store: MapBlockStore, lineId: string, indexMap: (index: number) => number | null) {
	const state = store.editState.linePoint
	if (state.lineId !== lineId) return
	state.indexList = state.indexList.map(indexMap).filter((index): index is number => index !== null)
	state.anchorIndex = state.anchorIndex === null ? null : indexMap(state.anchorIndex)
}

// a change that moves points: where it made two points one (a point moved onto its neighbour), the
// indexes no longer name the same points, and the selection is let go
function linePointSelectKeptIfSameCount(store: MapBlockStore, lineId: string, change: () => { code: number; message?: string }) {
	const countBefore = lineGet(store, lineId)?.pointList.length ?? 0
	const result = change()
	if (result.code === 0 && (lineGet(store, lineId)?.pointList.length ?? 0) !== countBefore) linePointSelectClear(store)
	return result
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
