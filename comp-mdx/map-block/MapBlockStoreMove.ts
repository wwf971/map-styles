import type { MapBlockStore } from './MapBlockStore'
import {
	shapeCellRectGet,
	shapeClone,
	shapeShift,
	compLabelAtMap,
	compShapeGet,
	type GridRectRange,
	type MapBlockComp,
} from './MapBlockData'

// Moving shapes on the grid (doc/map-block-edit.md#moving): one component in the edit mode,
// several selected ones together, and the selected blocks of the mode select. A shape moves by
// whole cells; what is kept inside the grid is its bounding box, a rectangle itself, the cells
// a polygon covers at most for a polygon.

const getBoundingRect = (components: readonly MapBlockComp[]): GridRectRange | null => {
	const rects = components.map((component) => shapeCellRectGet(compShapeGet(component))).filter((rect): rect is GridRectRange => rect !== null)
	if (!rects.length) return null
	return {
		rowStart: Math.min(...rects.map((rect) => rect.rowStart)),
		rowEnd: Math.max(...rects.map((rect) => rect.rowEnd)),
		colStart: Math.min(...rects.map((rect) => rect.colStart)),
		colEnd: Math.max(...rects.map((rect) => rect.colEnd)),
	}
}

// where a box of the given size starts when the pointer holding it at an offset is at a point,
// kept inside the grid. The box moves by WHOLE CELLS FROM WHERE IT IS, never to the nearest whole
// line: a shape on fractions of lines (a polygon of a station mark, 10.83 to 11.17) keeps its
// fractions, and a press and a release in place move nothing. On whole lines this is the same as
// a start rounded to a line. Keeping inside the grid only limits a move: a shape already lying
// partly outside is never pulled in by a click
const getCandidateStart = (store: MapBlockStore, range: GridRectRange, pointerGridRow: number, pointerGridCol: number, pointerOffsetRow: number, pointerOffsetCol: number) => {
	const height = range.rowEnd - range.rowStart + 1
	const width = range.colEnd - range.colStart + 1
	const rowMin = store.data.grid.rowStart
	const colMin = store.data.grid.colStart
	const rowMax = store.data.grid.rowEnd - height + 1
	const colMax = store.data.grid.colEnd - width + 1
	const deltaGet = (pointer: number, offset: number, start: number, min: number, max: number) => {
		const delta = Math.round(pointer - offset - start)
		const deltaMin = Math.min(0, Math.ceil(min - start))
		const deltaMax = Math.max(0, Math.floor(max - start))
		return Math.min(deltaMax, Math.max(deltaMin, delta))
	}
	const rowStart = range.rowStart + deltaGet(pointerGridRow, pointerOffsetRow, range.rowStart, rowMin, rowMax)
	const colStart = range.colStart + deltaGet(pointerGridCol, pointerOffsetCol, range.colStart, colMin, colMax)
	return {
		rowStart,
		rowEnd: rowStart + height - 1,
		colStart,
		colEnd: colStart + width - 1,
	}
}

export function beginPropEditorDrag(store: MapBlockStore, x: number, y: number) {
	const editorState = store.editPropEditorState
	editorState.drag = { isDragging: true, xStart: x, yStart: y, xOrigin: editorState.pos.x, yOrigin: editorState.pos.y }
}

export function movePropEditorDrag(store: MapBlockStore, x: number, y: number) {
	const drag = store.editPropEditorState.drag
	if (!drag.isDragging) return
	store.editPropEditorState.pos = { x: drag.xOrigin + x - drag.xStart, y: drag.yOrigin + y - drag.yStart }
}

export function endPropEditorDrag(store: MapBlockStore) {
	store.editPropEditorState.drag.isDragging = false
}

export function beginEditMultiMoveDrag(store: MapBlockStore, componentId: string, pointerGridRow: number, pointerGridCol: number) {
	const selectedComponentIds = store.editMultiSelectionState.selectedComponentIds
	if (store.editState.selectionMode !== 'multi' || selectedComponentIds.size <= 1 || !selectedComponentIds.has(componentId)) return

	const selectedComponents = store.selectedEditMultiComponents
	const originalBoundingRange = getBoundingRect(selectedComponents)
	if (!originalBoundingRange) return

	store.clearMoveDrag()
	store.clearRectEdgeDrag()
	const move = store.editMultiSelectionState.move
	move.isDragging = true
	move.pointerGridRow = pointerGridRow
	move.pointerGridCol = pointerGridCol
	move.pointerOffsetRow = pointerGridRow - originalBoundingRange.rowStart
	move.pointerOffsetCol = pointerGridCol - originalBoundingRange.colStart
	move.originalShapes.clear()
	// what has a place is moved: a group that only holds and a transform have none
	selectedComponents.forEach((component) => {
		const shape = compShapeGet(component)
		if (shape) move.originalShapes.set(component.id, shapeClone(shape))
	})
	move.originalBoundingRange = { ...originalBoundingRange }
	move.candidateBoundingRange = { ...originalBoundingRange }
	move.rowDelta = 0
	move.colDelta = 0
	move.isDropValid = true
	updateEditMultiMoveDrag(store, pointerGridRow, pointerGridCol)
}

export function beginSelectMoveDrag(store: MapBlockStore, componentId: string, pointerGridRow: number, pointerGridCol: number) {
	const componentStarted = store.drawnById.get(componentId)
	const selectedBlockIds = store.selectedBlockIdsFinal
	const isStartedFromSelectedComponent = componentStarted?.kind === 'block'
		? selectedBlockIds.has(componentId)
		: componentStarted?.kind === 'group' && store.selectState.selectedGroupIds.has(componentId)
	if (!isStartedFromSelectedComponent) return

	const selectedComponents = store.blockComponents.filter((component) => selectedBlockIds.has(component.id))
	// a copy drawn by a transform has no place of its own to move to
	if (selectedComponents.some((component) => component.drawn)) return
	const originalBoundingRange = getBoundingRect(selectedComponents)
	if (!originalBoundingRange) return

	store.clearSelectRectDrag()
	const move = store.selectState.move
	move.isDragging = true
	move.pointerGridRow = pointerGridRow
	move.pointerGridCol = pointerGridCol
	move.pointerOffsetRow = pointerGridRow - originalBoundingRange.rowStart
	move.pointerOffsetCol = pointerGridCol - originalBoundingRange.colStart
	move.originalShapes.clear()
	selectedComponents.forEach((component) => move.originalShapes.set(component.id, shapeClone(component.shape)))
	move.originalBoundingRange = { ...originalBoundingRange }
	move.candidateBoundingRange = { ...originalBoundingRange }
	move.rowDelta = 0
	move.colDelta = 0
	move.isDropValid = true
	updateSelectMoveDrag(store, pointerGridRow, pointerGridCol)
}

export function updateSelectMoveDrag(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number) {
	const move = store.selectState.move
	if (!move.isDragging || !move.originalBoundingRange) return
	if (move.pointerOffsetRow === null || move.pointerOffsetCol === null) return

	const candidate = getCandidateStart(store, move.originalBoundingRange, pointerGridRow, pointerGridCol, move.pointerOffsetRow, move.pointerOffsetCol)
	move.pointerGridRow = pointerGridRow
	move.pointerGridCol = pointerGridCol
	move.rowDelta = Math.round(candidate.rowStart - move.originalBoundingRange.rowStart)
	move.colDelta = Math.round(candidate.colStart - move.originalBoundingRange.colStart)
	move.candidateBoundingRange = candidate
	move.isDropValid = true
}

export function commitSelectMoveDrag(store: MapBlockStore) {
	const move = store.selectState.move
	if (!move.isDragging || !move.isDropValid || !move.candidateBoundingRange) {
		clearSelectMoveDrag(store)
		return { code: -1, message: 'Invalid selected-block move position' }
	}

	// moved by nothing: nothing to write, and the map is not drawn again
	if (move.rowDelta === 0 && move.colDelta === 0) {
		clearSelectMoveDrag(store)
		return { code: 0 }
	}
	store.dataChange(() => {
		for (const [componentId, originalShape] of move.originalShapes) {
			const component = store.componentById.get(componentId)
			if (!component) continue
			component.shape = shapeShift(originalShape, move.rowDelta, move.colDelta)
			compLabelAtMap(component, ([row, col]) => [row + move.rowDelta, col + move.colDelta])
		}
	})
	clearSelectMoveDrag(store)
	return { code: 0 }
}

export function cancelSelectMoveDrag(store: MapBlockStore) {
	clearSelectMoveDrag(store)
}

export function clearSelectMoveDrag(store: MapBlockStore) {
	const move = store.selectState.move
	move.isDragging = false
	move.pointerGridRow = null
	move.pointerGridCol = null
	move.pointerOffsetRow = null
	move.pointerOffsetCol = null
	move.originalShapes.clear()
	move.originalBoundingRange = null
	move.candidateBoundingRange = null
	move.rowDelta = 0
	move.colDelta = 0
	move.isDropValid = true
}

export function updateEditMultiMoveDrag(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number) {
	const move = store.editMultiSelectionState.move
	if (!move.isDragging || !move.originalBoundingRange) return
	if (move.pointerOffsetRow === null || move.pointerOffsetCol === null) return

	const candidate = getCandidateStart(store, move.originalBoundingRange, pointerGridRow, pointerGridCol, move.pointerOffsetRow, move.pointerOffsetCol)
	move.pointerGridRow = pointerGridRow
	move.pointerGridCol = pointerGridCol
	move.rowDelta = Math.round(candidate.rowStart - move.originalBoundingRange.rowStart)
	move.colDelta = Math.round(candidate.colStart - move.originalBoundingRange.colStart)
	move.candidateBoundingRange = candidate
	move.isDropValid = true
}

export function commitEditMultiMoveDrag(store: MapBlockStore) {
	const move = store.editMultiSelectionState.move
	if (!move.isDragging || !move.isDropValid || !move.candidateBoundingRange) {
		clearEditMultiMoveDrag(store)
		return { code: -1, message: 'Invalid multi move position' }
	}

	// moved by nothing: nothing to write, and the map is not drawn again
	if (move.rowDelta === 0 && move.colDelta === 0) {
		clearEditMultiMoveDrag(store)
		return { code: 0 }
	}
	store.dataChange(() => {
		for (const [componentId, originalShape] of move.originalShapes) {
			const component = store.componentById.get(componentId)
			if (!component) continue
			component.shape = shapeShift(originalShape, move.rowDelta, move.colDelta)
			compLabelAtMap(component, ([row, col]) => [row + move.rowDelta, col + move.colDelta])
		}
	})
	clearEditMultiMoveDrag(store)
	return { code: 0 }
}

export function cancelEditMultiMoveDrag(store: MapBlockStore) {
	clearEditMultiMoveDrag(store)
}

export function clearEditMultiMoveDrag(store: MapBlockStore) {
	const move = store.editMultiSelectionState.move
	move.isDragging = false
	move.pointerGridRow = null
	move.pointerGridCol = null
	move.pointerOffsetRow = null
	move.pointerOffsetCol = null
	move.originalShapes.clear()
	move.originalBoundingRange = null
	move.candidateBoundingRange = null
	move.rowDelta = 0
	move.colDelta = 0
	move.isDropValid = true
}

export function beginMoveDrag(store: MapBlockStore, componentId: string, pointerGridRow: number, pointerGridCol: number) {
	const component = store.componentById.get(componentId)
	const shape = compShapeGet(component)
	const range = shapeCellRectGet(shape)
	if (!component || !shape || !range) return

	store.editState.selectedComponentId = componentId
	store.editState.selectionMode = 'single'
	store.clearEditMultiSelection()
	store.editState.drag.isDragging = true
	store.editState.drag.dragType = 'move'
	store.editState.drag.move.componentId = componentId
	store.editState.drag.move.pointerOffsetRow = pointerGridRow - range.rowStart
	store.editState.drag.move.pointerOffsetCol = pointerGridCol - range.colStart
	store.editState.drag.move.originalShape = shapeClone(shape)
	store.editState.drag.move.originalRange = { ...range }
	updateMoveDrag(store, pointerGridRow, pointerGridCol)
}

export function updateMoveDrag(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number) {
	const move = store.editState.drag.move
	if (!store.editState.drag.isDragging || store.editState.drag.dragType !== 'move' || !move.originalRange) return
	if (move.pointerOffsetRow === null || move.pointerOffsetCol === null) return

	move.pointerGridRow = pointerGridRow
	move.pointerGridCol = pointerGridCol
	move.candidateRange = getCandidateStart(store, move.originalRange, pointerGridRow, pointerGridCol, move.pointerOffsetRow, move.pointerOffsetCol)
	move.isDropValid = true
}

export function commitMoveDrag(store: MapBlockStore) {
	const { componentId, candidateRange, originalRange, originalShape, isDropValid } = store.editState.drag.move
	if (!componentId || !candidateRange || !originalRange || !originalShape || !isDropValid) {
		clearMoveDrag(store)
		return { code: -1, message: 'Invalid move position' }
	}

	const component = store.componentById.get(componentId)
	if (!component) {
		clearMoveDrag(store)
		return { code: -1, message: 'The moved component is gone' }
	}

	// whole cells (the box of a shape on fractions of lines starts at a fraction: Math.round keeps
	// the difference of two such starts whole)
	const rowDelta = Math.round(candidateRange.rowStart - originalRange.rowStart)
	const colDelta = Math.round(candidateRange.colStart - originalRange.colStart)
	// a press and a release in place (a click selecting the component) moved nothing: the map is
	// left as it is, and is not drawn again
	if (rowDelta === 0 && colDelta === 0) {
		clearMoveDrag(store)
		return { code: 0 }
	}
	store.dataChange(() => {
		component.shape = shapeShift(originalShape, rowDelta, colDelta)
		compLabelAtMap(component, ([row, col]) => [row + rowDelta, col + colDelta])
	})
	clearMoveDrag(store)
	return { code: 0 }
}

export function cancelMoveDrag(store: MapBlockStore) {
	clearMoveDrag(store)
}

export function clearMoveDrag(store: MapBlockStore) {
	if (store.editState.drag.dragType === 'move') {
		store.editState.drag.isDragging = false
		store.editState.drag.dragType = null
	}
	store.editState.drag.move.componentId = null
	store.editState.drag.move.pointerGridRow = null
	store.editState.drag.move.pointerGridCol = null
	store.editState.drag.move.pointerOffsetRow = null
	store.editState.drag.move.pointerOffsetCol = null
	store.editState.drag.move.originalShape = null
	store.editState.drag.move.originalRange = null
	store.editState.drag.move.candidateRange = null
	store.editState.drag.move.isDropValid = true
}
