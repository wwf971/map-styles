import React, { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { observer } from 'mobx-react-lite'
import {
  type EditDragType,
  type EditMultiSelectIncludeMode,
  type EditSelectionMode,
  type EditTool,
  type GridDisplayRangeKey,
  type MapBlockEventData,
  type MapBlockEventType,
  type MapBlockMode,
  type RectEdge,
  type SelectionOperation,
} from './MapBlockStore'
import {
  MAP_BLOCK_NOTE_SIZE_DEFAULT,
  MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT,
  compShapeGet,
  linePointDeltaClamp,
  shapeCellRectGet,
  shapeIsPolygon,
  shapeIsRect,
  shapeShift,
  type GridBoxRange,
  type GridPoint,
  type GridRectRange,
  type MapBlockComp,
  type MapBlockData,
  type MapBlockGroup,
  type MapBlockLine,
  type MapBlockNote,
  type MapBlockNoteSymbol,
  type MapBlockShape,
  type MapBlockStyle,
  type MapBlockTransform,
} from './MapBlockData'
import { polygonLabelPointGet, polygonRoundedPointListGet } from './MapBlockGeom'
import { drawingBlockStyleGet, mapBlockLineDrawBuild, type MapBlockDrawing } from './MapBlockDrawing'
import { mapBlockWord } from './map-block-word'
import { MapBlockRangeAxis } from './MapBlockRangeAxis'
import './MapBlock.css'

// The render of one block map (doc/map-block.md#the-render): the grid, its components and,
// by mode, what the pointer does on them. It holds no state of its own beyond a gesture in
// progress: everything it draws comes from data and config (the store), and everything the
// pointer does goes out as an event (MapBlockStoreEvent.ts).
//
// How a line is drawn, and what a rule says of a block, comes from the drawing it is given
// (config.drawing, MapBlockDrawing.ts): the map says what its objects are and where they lie, and
// whoever shows it says how they look. Without a drawing a line is drawn plainly.
//
// The data it is given is the map as drawn (store.dataDrawn, MapBlockResolve.ts): blocks and
// groups only. A block drawn by a transform says so (drawn): in the edit mode a click on it selects
// that transform, and it is not moved itself.
//
// The gestures of the modes select and edit start on pointerdown and become a drag once the
// pointer has moved 4px (selectGestureDragThresholdPx): a press on a selected component moves
// it, a press elsewhere draws a selection box. A click that ended a drag is swallowed
// (suppressNextComponentClick / suppressNextMapClick), so it does not also toggle the
// selection. These timings were tuned by hand; change them only on purpose.

type EditDragState = {
  isDragging: boolean
  dragType: EditDragType | null
  resize: {
    componentId: string | null
    edge: RectEdge | null
    gridLine: number | null
    isDropValid: boolean
  }
  move: {
    componentId: string | null
    pointerGridRow: number | null
    pointerGridCol: number | null
    pointerOffsetRow: number | null
    pointerOffsetCol: number | null
    originalShape?: MapBlockShape | null
    originalRange: GridRectRange | null
    candidateRange: GridRectRange | null
    isDropValid: boolean
  }
  point?: {
    componentId: string | null
    index: number | null
    pointListCandidate: GridPoint[] | null
    isDropValid: boolean
    problem: string
  }
}

type EditMultiSelectionState = {
  selectedComponentIds: Set<string>
  rectDrag: {
    isDragging: boolean
    candidateBox: GridBoxRange | null
    includeMode: EditMultiSelectIncludeMode | null
  }
  move: {
    isDragging: boolean
    candidateBoundingRange: GridRectRange | null
    isDropValid: boolean
  }
}

type PendingSelectGesture = {
  pointerId: number
  componentId: string | null
  isSelectedComponent: boolean
  operation: SelectionOperation
  startClientX: number
  startClientY: number
  startGridPoint: { pointerGridRow: number; pointerGridCol: number }
  dragType: 'rect' | 'move' | null
  isActive: boolean
}

type PendingEditMultiSelectGesture = {
  pointerId: number
  operation: SelectionOperation
  startClientX: number
  startClientY: number
  startGridPoint: { pointerGridRow: number; pointerGridCol: number }
  isActive: boolean
}

export type MapBlockRenderConfig = {
  mode: MapBlockMode
  selectedBlockIds: Set<string>
  selectedGroupIds: Set<string>
  selectedBlockIdsFinal: Set<string>
  disabledComponentIds?: Set<string>
  cellAspectRatio?: {
    width: number
    height: number
  }
  backgroundColor?: string
  mapWidthMax?: number
  renderComponentLabel?: (component: MapBlockComp) => ReactNode
  selectRectDrag: EditMultiSelectionState['rectDrag']
  selectMove?: EditMultiSelectionState['move']
  isSelectMoveEnabled?: boolean
  editTool?: EditTool
  editSelectionMode: EditSelectionMode
  editSelectedComponentId: string | null
  editDrag: EditDragState
  editMultiSelection: EditMultiSelectionState
  editRectCreate?: { isDragging: boolean; cellStart: GridPoint | null; cellCurrent: GridPoint | null }
  editPolygonDraw?: { pointList: GridPoint[]; pointerPoint: GridPoint | null; problem: string }
  // the notes in the edit mode: the one selected, the one typed in place, the one dragged
  editNote?: { selectedId: string | null; textEditId: string | null; drag: { isDragging: boolean; noteId: string | null; atCandidate: GridPoint | null } }
  // the size of the labels in cells, over the map's own (a map shown small: its labels follow it)
  labelSize?: number
  // the legend of the styles left out, whatever the map says (a place that draws its own)
  isLegendHidden?: boolean
  // the edit mode: the blocks that belong to what is selected (the copies of a transform, what a
  // group holds), the transform selected (its line or its point is shown and dragged), and
  // whether a click picks what a transform is bound to
  editRelatedIds?: Set<string>
  editTransform?: MapBlockTransform | null
  isBindPicking?: boolean
  // how the objects of the map are drawn, given by whoever shows it; absent, plainly
  drawing?: MapBlockDrawing | null
  // the line being made with the tool Line: its points so far, and the point under the pointer
  editLineDraw?: { pointList: GridPoint[]; pointerPoint: GridPoint | null }
  // the key points selected of the selected line (indexes of its pointList)
  editLinePointSelectedIndexList?: readonly number[]
}

type MapBlockRenderProps = {
  data: MapBlockData
  config: MapBlockRenderConfig
  onEvent: (eventType: MapBlockEventType, eventData: MapBlockEventData) => unknown
  onComponentContextMenu: (component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => void
  onComponentDoubleClick: (component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => void
  // a right click on the empty grid in the edit mode, with the grid position under the pointer
  onMapContextMenu?: (pointerGridPoint: { pointerGridRow: number; pointerGridCol: number }, event: ReactMouseEvent<HTMLDivElement>) => void
  // a right click on a corner of the selected polygon in the edit mode
  onVertexContextMenu?: (component: MapBlockComp, index: number, event: ReactMouseEvent<HTMLElement>) => void
  // a right click on a note in the edit mode
  onNoteContextMenu?: (note: MapBlockNote, event: ReactMouseEvent<HTMLElement>) => void
  // a right click on a key point of the selected line in the edit mode
  onLinePointContextMenu?: (line: MapBlockLine, index: number, event: ReactMouseEvent<HTMLElement>) => void
}

const groupColorByIndex = ['teal', 'yellow', 'coral', 'pink', 'violet', 'indigo'] as const
const selectGestureDragThresholdPx = 4
const emptyIndexList: readonly number[] = []
const selectMoveEmpty = {
  isDragging: false,
  candidateBoundingRange: null,
  isDropValid: true,
}

export const MapBlockRender = observer(({ data, config, onEvent, onComponentContextMenu, onComponentDoubleClick, onMapContextMenu, onVertexContextMenu, onNoteContextMenu, onLinePointContextMenu }: MapBlockRenderProps) => {
  const mapRef = useRef<HTMLDivElement | null>(null)
  const suppressNextMapClickRef = useRef(false)
  const suppressMapClickUntilRef = useRef(0)
  const suppressNextComponentClickRef = useRef(false)
  const suppressComponentClickUntilRef = useRef(0)
  const pendingSelectGestureRef = useRef<PendingSelectGesture | null>(null)
  const pendingEditMultiSelectGestureRef = useRef<PendingEditMultiSelectGesture | null>(null)
  const groupsAll = data.compList.filter((component): component is MapBlockGroup => component.kind === 'group')
  // the same groups give the same array, so what is worked out of them is kept between draws
  const groupKey = groupsAll.map((group) => `${group.id}:${group.color ?? ''}:${group.childIdList.join(',')}`).join('|')
  const groups = useMemo(() => groupsAll, [groupKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const selectedEditComp = config.editSelectedComponentId
    ? data.compList.find((component) => component.id === config.editSelectedComponentId) ?? null
    : null
  const [transformDrag, setTransformDrag] = useState<{ transformId: string; at?: number; center?: GridPoint } | null>(null)
  // a line being moved, one of its key points being moved or put in, or the selected key points
  // (indexList) moved together: where it would go
  const [lineDrag, setLineDrag] = useState<{ lineId: string; rowDelta?: number; colDelta?: number; index?: number; isInsert?: boolean; point?: GridPoint; indexList?: readonly number[] } | null>(null)
  const groupIdByBlockId = useMemo(() => buildGroupIdByBlockId(groups), [groups])
  const groupById = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups])
  const colorClassByGroupId = useMemo(() => buildColorClassByGroupId(groups), [groups])
  const rowCount = data.grid.rowEnd - data.grid.rowStart + 1
  const colCount = data.grid.colEnd - data.grid.colStart + 1
  const aspectWidth = config.cellAspectRatio?.width || data.grid.cellAspectRatio.width
  const aspectHeight = config.cellAspectRatio?.height || data.grid.cellAspectRatio.height
  const mapAspectRatio = `${colCount * aspectWidth} / ${rowCount * aspectHeight}`
  const mapWidthMax = Math.max(300, Number(config.mapWidthMax) || 980)
  const isEditMode = config.mode === 'edit'
  const isSelectMode = config.mode === 'select'
  const selectMove = config.selectMove ?? selectMoveEmpty
  const isSelectMoveEnabled = config.isSelectMoveEnabled !== false
  const editTool: EditTool = isEditMode ? config.editTool ?? 'select' : 'select'
  const isEditToolSelect = editTool === 'select'
  const isRectCreating = config.editRectCreate?.isDragging === true
  const editPointDrag = config.editDrag.point
  const styleList = data.styleList ?? []
  const noteList = data.noteList ?? []
  const styleById = useMemo(() => new Map(styleList.map((style) => [style.id, style])), [styleList])
  const labelSize = Number(config.labelSize) > 0 ? Number(config.labelSize) : data.view.labelSize
  // lengths in cells are drawn in units of the map's own width (MapBlock.css: --map-block-cell),
  // which needs the map to be a container: only a map that has such lengths is made one
  // the lines of the map, ready to draw: their strokes, the marks and the names of their named points
  const lineList = data.compList.filter((component): component is MapBlockLine => component.kind === 'line')
  const lineDraw = lineList.length > 0 ? mapBlockLineDrawBuild(data, config.drawing) : null
  const isCellScaled = Boolean(labelSize) || styleList.length > 0 || noteList.length > 0 || lineList.length > 0 || Boolean(config.drawing)
  const editNote = config.editNote
  const legendStyleList = config.isLegendHidden !== true && data.view.isLegendShown === true ? styleList.filter((style) => style.label) : []

  const getRectPosition = useCallback((range: GridRectRange) => {
    const top = ((range.rowStart - data.grid.rowStart) / rowCount) * 100
    const left = ((range.colStart - data.grid.colStart) / colCount) * 100
    const width = ((range.colEnd - range.colStart + 1) / colCount) * 100
    const height = ((range.rowEnd - range.rowStart + 1) / rowCount) * 100
    return { top, left, width, height }
  }, [colCount, data.grid.colStart, data.grid.rowStart, rowCount])

  const getBoxPosition = useCallback((box: GridBoxRange) => {
    const top = ((box.rowStart - data.grid.rowStart) / rowCount) * 100
    const left = ((box.colStart - data.grid.colStart) / colCount) * 100
    const width = ((box.colEnd - box.colStart) / colCount) * 100
    const height = ((box.rowEnd - box.rowStart) / rowCount) * 100
    return { top, left, width, height }
  }, [colCount, data.grid.colStart, data.grid.rowStart, rowCount])

  // a point on the grid lines, in percent of the map
  const getPointPosition = useCallback(([row, col]: GridPoint) => ({
    top: ((row - data.grid.rowStart) / rowCount) * 100,
    left: ((col - data.grid.colStart) / colCount) * 100,
  }), [colCount, data.grid.colStart, data.grid.rowStart, rowCount])

  const getGridLineFromPointer = useCallback((edge: RectEdge, event: PointerEvent) => {
    const mapElement = mapRef.current
    if (!mapElement) return null
    const rect = mapElement.getBoundingClientRect()

    if (edge === 'left' || edge === 'right') {
      const pointerRatio = clamp((event.clientX - rect.left) / rect.width, 0, 1)
      return clamp(Math.round(pointerRatio * colCount) + data.grid.colStart, data.grid.colStart, data.grid.colEnd + 1)
    }

    const pointerRatio = clamp((event.clientY - rect.top) / rect.height, 0, 1)
    return clamp(Math.round(pointerRatio * rowCount) + data.grid.rowStart, data.grid.rowStart, data.grid.rowEnd + 1)
  }, [colCount, data.grid.colEnd, data.grid.colStart, data.grid.rowEnd, data.grid.rowStart, rowCount])

  const getGridPointFromPointer = useCallback((event: PointerEvent | ReactPointerEvent | ReactMouseEvent) => {
    const mapElement = mapRef.current
    if (!mapElement) return null
    const rect = mapElement.getBoundingClientRect()
    const colRatio = clamp((event.clientX - rect.left) / rect.width, 0, 1)
    const rowRatio = clamp((event.clientY - rect.top) / rect.height, 0, 1)
    return {
      pointerGridRow: data.grid.rowStart + rowRatio * rowCount,
      pointerGridCol: data.grid.colStart + colRatio * colCount,
    }
  }, [colCount, data.grid.colStart, data.grid.rowStart, rowCount])

  const suppressNextComponentClick = useCallback(() => {
    suppressNextComponentClickRef.current = true
    suppressComponentClickUntilRef.current = window.performance.now() + 350
    window.setTimeout(() => {
      if (window.performance.now() >= suppressComponentClickUntilRef.current) {
        suppressNextComponentClickRef.current = false
      }
    }, 360)
  }, [])

  const suppressNextMapClick = useCallback(() => {
    suppressNextMapClickRef.current = true
    suppressMapClickUntilRef.current = window.performance.now() + 350
    window.setTimeout(() => {
      if (window.performance.now() >= suppressMapClickUntilRef.current) {
        suppressNextMapClickRef.current = false
      }
    }, 360)
  }, [])

  const beginSelectPointerGesture = useCallback((event: ReactPointerEvent, component: MapBlockComp | null) => {
    if (!isSelectMode || event.button !== 0) return
    const startGridPoint = getGridPointFromPointer(event)
    if (!startGridPoint) return

    event.stopPropagation()
    const isSelectedComponent = isSelectMoveEnabled && (component?.kind === 'block'
      ? config.selectedBlockIdsFinal.has(component.id)
      : component?.kind === 'group' && config.selectedGroupIds.has(component.id))
    const gesture: PendingSelectGesture = {
      pointerId: event.pointerId,
      componentId: component?.id ?? null,
      isSelectedComponent,
      operation: getSelectionOperationFromEvent(event),
      startClientX: event.clientX,
      startClientY: event.clientY,
      startGridPoint,
      dragType: null,
      isActive: false,
    }
    pendingSelectGestureRef.current = gesture

    const cleanup = () => {
      if (pendingSelectGestureRef.current === gesture) pendingSelectGestureRef.current = null
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
    }

    const startDragIfNeeded = (pointerEvent: PointerEvent) => {
      if (gesture.isActive) return true
      const distanceX = pointerEvent.clientX - gesture.startClientX
      const distanceY = pointerEvent.clientY - gesture.startClientY
      if (Math.hypot(distanceX, distanceY) < selectGestureDragThresholdPx) return false

      const pointerGridPoint = getGridPointFromPointer(pointerEvent)
      if (!pointerGridPoint) return false
      gesture.isActive = true
      gesture.dragType = gesture.isSelectedComponent && gesture.componentId ? 'move' : 'rect'

      if (gesture.dragType === 'move' && gesture.componentId) {
        onEvent('beginSelectMoveDrag', { componentId: gesture.componentId, ...gesture.startGridPoint })
        onEvent('updateSelectMoveDrag', pointerGridPoint)
      } else {
        onEvent('beginSelectRectDrag', { ...gesture.startGridPoint, operation: gesture.operation })
        onEvent('updateSelectRectDrag', pointerGridPoint)
      }
      return true
    }

    function handlePointerMove(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== gesture.pointerId) return
      if (!startDragIfNeeded(pointerEvent)) return
      pointerEvent.preventDefault()
      const pointerGridPoint = getGridPointFromPointer(pointerEvent)
      if (!pointerGridPoint) return
      onEvent(gesture.dragType === 'move' ? 'updateSelectMoveDrag' : 'updateSelectRectDrag', pointerGridPoint)
    }

    function handlePointerUp(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== gesture.pointerId) return
      if (gesture.isActive) {
        pointerEvent.preventDefault()
        suppressNextComponentClick()
        suppressNextMapClick()
        onEvent(gesture.dragType === 'move' ? 'commitSelectMoveDrag' : 'commitSelectRectDrag', {})
      }
      cleanup()
    }

    function handlePointerCancel(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== gesture.pointerId) return
      if (gesture.isActive) onEvent(gesture.dragType === 'move' ? 'cancelSelectMoveDrag' : 'cancelSelectRectDrag', {})
      cleanup()
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
  }, [config.selectedBlockIdsFinal, config.selectedGroupIds, getGridPointFromPointer, isSelectMode, isSelectMoveEnabled, onEvent, suppressNextComponentClick, suppressNextMapClick])

  const beginEditMultiSelectPointerGesture = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isEditMode || event.button !== 0) return
    const startGridPoint = getGridPointFromPointer(event)
    if (!startGridPoint) return

    event.stopPropagation()
    const gesture: PendingEditMultiSelectGesture = {
      pointerId: event.pointerId,
      operation: getSelectionOperationFromEvent(event),
      startClientX: event.clientX,
      startClientY: event.clientY,
      startGridPoint,
      isActive: false,
    }
    pendingEditMultiSelectGestureRef.current = gesture

    const cleanup = () => {
      if (pendingEditMultiSelectGestureRef.current === gesture) pendingEditMultiSelectGestureRef.current = null
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
    }

    const startDragIfNeeded = (pointerEvent: PointerEvent) => {
      if (gesture.isActive) return true
      const distanceX = pointerEvent.clientX - gesture.startClientX
      const distanceY = pointerEvent.clientY - gesture.startClientY
      if (Math.hypot(distanceX, distanceY) < selectGestureDragThresholdPx) return false

      const pointerGridPoint = getGridPointFromPointer(pointerEvent)
      if (!pointerGridPoint) return false
      gesture.isActive = true
      onEvent('beginEditMultiSelectRectDrag', { ...gesture.startGridPoint, operation: gesture.operation })
      onEvent('updateEditMultiSelectRectDrag', pointerGridPoint)
      return true
    }

    function handlePointerMove(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== gesture.pointerId) return
      if (!startDragIfNeeded(pointerEvent)) return
      pointerEvent.preventDefault()
      const pointerGridPoint = getGridPointFromPointer(pointerEvent)
      if (pointerGridPoint) onEvent('updateEditMultiSelectRectDrag', pointerGridPoint)
    }

    function handlePointerUp(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== gesture.pointerId) return
      if (gesture.isActive) {
        pointerEvent.preventDefault()
        suppressNextMapClick()
        onEvent('commitEditMultiSelectRectDrag', {})
      }
      cleanup()
    }

    function handlePointerCancel(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== gesture.pointerId) return
      if (gesture.isActive) onEvent('cancelEditMultiSelectRectDrag', {})
      cleanup()
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
  }, [getGridPointFromPointer, isEditMode, onEvent, suppressNextMapClick])

  useEffect(() => {
    const isOwnedSelectGestureActive = pendingSelectGestureRef.current?.isActive === true
    const isOwnedEditMultiSelectGestureActive = pendingEditMultiSelectGestureRef.current?.isActive === true
    const isSelectRectDragging = isSelectMode && config.selectRectDrag.isDragging && !isOwnedSelectGestureActive
    const isSelectMoveDragging = isSelectMode && selectMove.isDragging && !isOwnedSelectGestureActive
    const isMultiRectDragging = config.editMultiSelection.rectDrag.isDragging && !isOwnedEditMultiSelectGestureActive
    const isMultiMoveDragging = config.editMultiSelection.move.isDragging
    const isSingleDragging = config.editDrag.isDragging && config.editDrag.dragType
    if (!isSelectRectDragging && !isSelectMoveDragging && !isSingleDragging && !isMultiRectDragging && !isMultiMoveDragging && !isRectCreating) return undefined

    const handlePointerMove = (event: PointerEvent) => {
      if (isSelectRectDragging) {
        const pointerGridPoint = getGridPointFromPointer(event)
        if (pointerGridPoint) onEvent('updateSelectRectDrag', pointerGridPoint)
        return
      }

      if (isMultiRectDragging) {
        const pointerGridPoint = getGridPointFromPointer(event)
        if (pointerGridPoint) onEvent('updateEditMultiSelectRectDrag', pointerGridPoint)
        return
      }

      if (isSelectMoveDragging) {
        const pointerGridPoint = getGridPointFromPointer(event)
        if (pointerGridPoint) onEvent('updateSelectMoveDrag', pointerGridPoint)
        return
      }

      if (isMultiMoveDragging) {
        const pointerGridPoint = getGridPointFromPointer(event)
        if (pointerGridPoint) onEvent('updateEditMultiMoveDrag', pointerGridPoint)
        return
      }

      if (isRectCreating) {
        const pointerGridPoint = getGridPointFromPointer(event)
        if (pointerGridPoint) onEvent('updateRectCreateDrag', pointerGridPoint)
        return
      }

      if (config.editDrag.dragType === 'resize' && config.editDrag.resize.edge) {
        const gridLine = getGridLineFromPointer(config.editDrag.resize.edge, event)
        if (gridLine !== null) onEvent('updateRectEdgeDrag', { gridLine })
        return
      }

      if (config.editDrag.dragType === 'vertex' || config.editDrag.dragType === 'segment') {
        const pointerGridPoint = getGridPointFromPointer(event)
        if (pointerGridPoint) onEvent('updatePolygonPointDrag', pointerGridPoint)
        return
      }

      if (config.editDrag.dragType === 'move') {
        const pointerGridPoint = getGridPointFromPointer(event)
        if (pointerGridPoint) onEvent('updateMoveDrag', pointerGridPoint)
      }
    }

    const handlePointerUp = () => {
      if (isSelectRectDragging) {
        suppressNextMapClick()
        onEvent('commitSelectRectDrag', {})
        return
      }

      if (isMultiRectDragging) {
        onEvent('commitEditMultiSelectRectDrag', {})
        return
      }

      if (isSelectMoveDragging) {
        suppressNextComponentClick()
        suppressNextMapClick()
        onEvent('commitSelectMoveDrag', {})
        return
      }

      if (isMultiMoveDragging) {
        suppressNextComponentClick()
        suppressNextMapClick()
        onEvent('commitEditMultiMoveDrag', {})
        return
      }

      if (isRectCreating) {
        suppressNextComponentClick()
        suppressNextMapClick()
        onEvent('commitRectCreateDrag', {})
        return
      }

      suppressNextComponentClick()
      suppressNextMapClick()
      if (config.editDrag.dragType === 'vertex' || config.editDrag.dragType === 'segment') {
        onEvent('commitPolygonPointDrag', {})
        return
      }
      onEvent(config.editDrag.dragType === 'move' ? 'commitMoveDrag' : 'commitRectEdgeDrag', {})
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp, { once: true })
    window.addEventListener('pointercancel', handlePointerUp, { once: true })
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [config.editDrag.dragType, config.editDrag.isDragging, config.editDrag.resize.edge, config.editMultiSelection.move.isDragging, config.editMultiSelection.rectDrag.isDragging, selectMove.isDragging, config.selectRectDrag.isDragging, getGridLineFromPointer, getGridPointFromPointer, isRectCreating, isSelectMode, onEvent, suppressNextComponentClick, suppressNextMapClick])

  // a press with a tool that makes something (edit mode, tool rect or polygon): on the empty
  // grid and on a component alike, since a new shape may lie over others
  const beginEditToolPointer = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return false
    const pointerGridPoint = getGridPointFromPointer(event)
    if (!pointerGridPoint) return false
    event.preventDefault()
    event.stopPropagation()
    if (editTool === 'rect') onEvent('beginRectCreateDrag', pointerGridPoint)
    if (editTool === 'polygon') onEvent('addPolygonDrawPoint', { ...pointerGridPoint, isAxisLocked: event.shiftKey })
    if (editTool === 'line') onEvent('addLineDrawPoint', pointerGridPoint)
    if (editTool === 'note') {
      suppressNextComponentClick()
      suppressNextMapClick()
      onEvent('createNoteAt', pointerGridPoint)
    }
    return true
  }

  // a press on a note in the edit mode: it is selected, and follows the pointer once the
  // pointer has moved as far as any drag of the map starts at
  const beginNotePointer = (note: MapBlockNote, event: ReactPointerEvent<HTMLElement>) => {
    if (!isEditMode || !isEditToolSelect || event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    onEvent('selectNote', { noteId: note.id })
    const startGridPoint = getGridPointFromPointer(event)
    if (!startGridPoint) return
    const pointerId = event.pointerId
    const startClientX = event.clientX
    const startClientY = event.clientY
    let isActive = false
    const cleanup = () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
    }
    function handlePointerMove(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== pointerId) return
      if (!isActive) {
        if (Math.hypot(pointerEvent.clientX - startClientX, pointerEvent.clientY - startClientY) < selectGestureDragThresholdPx) return
        isActive = true
        onEvent('beginNoteDrag', { noteId: note.id, ...startGridPoint })
      }
      pointerEvent.preventDefault()
      const pointerGridPoint = getGridPointFromPointer(pointerEvent)
      if (pointerGridPoint) onEvent('updateNoteDrag', pointerGridPoint)
    }
    function handlePointerUp(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== pointerId) return
      if (isActive) {
        suppressNextMapClick()
        onEvent('commitNoteDrag', {})
      }
      cleanup()
    }
    function handlePointerCancel(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== pointerId) return
      if (isActive) onEvent('cancelNoteDrag', {})
      cleanup()
    }
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
  }

  // the notes of the map, over its blocks. read or selected in, a note takes no pointer: a click
  // on it reaches the block under it. in the edit mode it is selected, dragged, typed in place
  // (double-click) and has its menu (right-click)
  const renderNoteLayer = () => {
    if (noteList.length === 0) return null
    const isNoteEditable = isEditMode && isEditToolSelect
    return (
      <div className={`map-block-note-layer ${isNoteEditable ? 'is-editable' : ''}`}>
        {noteList.map((note) => {
          const isDragged = editNote?.drag.isDragging === true && editNote.drag.noteId === note.id && editNote.drag.atCandidate
          const { top, left } = getPointPosition(isDragged ? editNote!.drag.atCandidate! : note.at)
          const isSelected = isEditMode && editNote?.selectedId === note.id
          const isTextEdited = isEditMode && editNote?.textEditId === note.id
          const style = {
            top: `${top}%`,
            left: `${left}%`,
            color: note.color,
            '--map-block-note-size': note.size ?? MAP_BLOCK_NOTE_SIZE_DEFAULT,
            '--map-block-note-symbol-size': note.symbol ? note.symbolSize ?? MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT : 0,
          } as CSSProperties
          return (
            <div
              key={note.id}
              className={`map-block-note is-place-${note.place ?? 'right'} ${note.symbol ? 'has-symbol' : ''} ${note.isBold ? 'is-bold' : ''} ${isSelected ? 'is-selected' : ''} ${isDragged ? 'is-dragged' : ''}`}
              style={style}
              data-note-id={note.id}
              onPointerDown={(event) => beginNotePointer(note, event)}
              onClick={(event) => event.stopPropagation()}
              onDoubleClick={(event) => {
                if (!isNoteEditable) return
                event.preventDefault()
                event.stopPropagation()
                onEvent('beginNoteTextEdit', { noteId: note.id })
              }}
              onContextMenu={(event) => {
                if (!isNoteEditable || !onNoteContextMenu) return
                event.preventDefault()
                event.stopPropagation()
                onNoteContextMenu(note, event)
              }}
            >
              {note.symbol ? <NoteSymbol symbol={note.symbol} /> : null}
              {isTextEdited ? (
                <NoteTextField
                  text={note.text}
                  onCommit={(text) => onEvent('commitNoteTextEdit', { noteId: note.id, text })}
                  onCancel={() => onEvent('cancelNoteTextEdit', {})}
                />
              ) : note.text ? <span className="map-block-note-text">{note.text}</span> : null}
            </div>
          )
        })}
      </div>
    )
  }

  const renderLegend = () => <MapBlockLegend styleList={legendStyleList} />

  const handleComponentClick = (component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => {
    const now = window.performance.now()
    if (suppressNextComponentClickRef.current && now >= suppressComponentClickUntilRef.current) {
      suppressNextComponentClickRef.current = false
    }
    if (suppressNextComponentClickRef.current || now < suppressComponentClickUntilRef.current) {
      suppressNextComponentClickRef.current = false
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (isEditMode) {
      if (!isEditToolSelect) return
      // a copy drawn by a transform is that transform's: the click selects it
      const copyOf = drawnByGet(component)
      onEvent('selectEditComponent', { componentId: copyOf ?? component.id, operation: copyOf ? 'replace' : getSelectionOperationFromEvent(event) })
      return
    }
    if (!isSelectMode) return
    onEvent(component.kind === 'group' ? 'toggleGroupSelection' : 'toggleBlockSelection', {
      componentId: component.id,
      operation: getSelectionOperationFromEvent(event),
    })
  }

  const handleMapClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const now = window.performance.now()
    if (suppressNextMapClickRef.current && now >= suppressMapClickUntilRef.current) {
      suppressNextMapClickRef.current = false
    }
    if (suppressNextMapClickRef.current || now < suppressMapClickUntilRef.current) {
      suppressNextMapClickRef.current = false
      return
    }
    if (event.target !== event.currentTarget) return
    if (isSelectMode) {
      onEvent('clearSelection', {})
      return
    }
    if (isEditMode && isEditToolSelect) onEvent('clearEditSelection', {})
  }

  const handleMapPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isEditMode && !isEditToolSelect) {
      beginEditToolPointer(event)
      return
    }
    if (event.button !== 0 || event.target !== event.currentTarget) return
    if (isSelectMode) {
      beginSelectPointerGesture(event, null)
      return
    }
    if (!isEditMode) return
    beginEditMultiSelectPointerGesture(event)
  }

  const handleMapPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isEditMode || (editTool !== 'polygon' && editTool !== 'line')) return
    const pointerGridPoint = getGridPointFromPointer(event)
    if (!pointerGridPoint) return
    if (editTool === 'line') onEvent('moveLineDrawPointer', pointerGridPoint)
    else onEvent('movePolygonDrawPointer', { ...pointerGridPoint, isAxisLocked: event.shiftKey })
  }

  const handleMapDoubleClick = () => {
    if (isEditMode && editTool === 'polygon') onEvent('commitPolygonDraw', {})
    if (isEditMode && editTool === 'line') onEvent('commitLineDraw', {})
  }

  const handleMapContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!isEditMode || !onMapContextMenu || event.target !== event.currentTarget) return
    const pointerGridPoint = getGridPointFromPointer(event)
    if (!pointerGridPoint) return
    event.preventDefault()
    onMapContextMenu(pointerGridPoint, event)
  }

  const beginEdgeDrag = (component: MapBlockComp, edge: RectEdge, event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!shapeIsRect(component.shape)) return
    const range = component.shape
    const initialLine = edge === 'left'
      ? range.colStart
      : edge === 'right'
        ? range.colEnd + 1
        : edge === 'top'
          ? range.rowStart
          : range.rowEnd + 1
    onEvent('beginRectEdgeDrag', { componentId: component.id, edge, gridLine: initialLine })
  }

  const beginMoveDrag = (component: MapBlockComp, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (isSelectMode) {
      beginSelectPointerGesture(event, component)
      return
    }
    if (!isEditMode) return
    if (!isEditToolSelect) {
      beginEditToolPointer(event)
      return
    }
    if (event.button !== 0) return
    // a copy drawn by a transform has no place of its own, and while a transform waits to be bound
    // a press only picks: neither is moved (the click that follows selects, or picks)
    if (drawnByGet(component) || config.isBindPicking) {
      event.preventDefault()
      return
    }
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      event.preventDefault()
      event.stopPropagation()
      suppressNextComponentClick()
      onEvent('selectEditComponent', { componentId: component.id, operation: getSelectionOperationFromEvent(event) })
      return
    }
    event.preventDefault()
    const pointerGridPoint = getGridPointFromPointer(event)
    if (!pointerGridPoint) return
    const isMultiSelectedComponent = config.editSelectionMode === 'multi' && config.editMultiSelection.selectedComponentIds.has(component.id)
    if (isMultiSelectedComponent && config.editMultiSelection.selectedComponentIds.size > 1) {
      suppressNextComponentClick()
      onEvent('beginEditMultiMoveDrag', { componentId: component.id, ...pointerGridPoint })
      return
    }
    onEvent('beginMoveDrag', { componentId: component.id, ...pointerGridPoint })
  }

  const beginPolygonPointDrag = (component: MapBlockComp, eventType: 'beginPolygonVertexDrag' | 'beginPolygonSegmentDrag', index: number, event: ReactPointerEvent<Element>, isInserted = false) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const pointerGridPoint = getGridPointFromPointer(event)
    if (!pointerGridPoint) return
    onEvent(eventType, { componentId: component.id, index, ...pointerGridPoint, isInserted })
  }

  const updateGridDisplayRange = (key: GridDisplayRangeKey, delta: number) => {
    onEvent('updateGridDisplayRange', { key, delta })
  }

  // the axes of the edit mode: a ruler of the cells shown along each, the range shown in its middle
  // (MapBlockRangeAxis.tsx)
  const renderGridDisplayRangeControls = () => {
    if (!isEditMode) return null

    return (
      <div className="map-block-range-controls">
        <MapBlockRangeAxis
          orientation="horizontal"
          start={data.grid.colStart}
          end={data.grid.colEnd}
          startKey="colStart"
          endKey="colEnd"
          startLabel={mapBlockWord('Left display grid index')}
          endLabel={mapBlockWord('Right display grid index')}
          ariaLabel={mapBlockWord('Grid display range controls')}
          onChange={updateGridDisplayRange}
        />
        <MapBlockRangeAxis
          orientation="vertical"
          start={data.grid.rowStart}
          end={data.grid.rowEnd}
          startKey="rowStart"
          endKey="rowEnd"
          startLabel={mapBlockWord('Top display grid index')}
          endLabel={mapBlockWord('Bottom display grid index')}
          ariaLabel={mapBlockWord('Grid display range controls')}
          onChange={updateGridDisplayRange}
        />
      </div>
    )
  }

  const renderSelectedEditOverlay = () => {
    if (!isEditMode || !isEditToolSelect || !selectedEditComp) return null
    if (shapeIsPolygon(selectedEditComp.shape)) return renderPolygonEditOverlay(selectedEditComp)
    if (!shapeIsRect(selectedEditComp.shape)) return null
    const { top, left, width, height } = getRectPosition(selectedEditComp.shape)

    return (
      <div
        className="map-block-edit-outline"
        style={{ top: `${top}%`, left: `${left}%`, width: `${width}%`, height: `${height}%` }}
        aria-hidden
      >
        {(['top', 'right', 'bottom', 'left'] as const).map((edge) => (
          <button
            key={edge}
            type="button"
            className={`map-block-edge-handle map-block-edge-handle-${edge}`}
            onPointerDown={(event) => beginEdgeDrag(selectedEditComp, edge, event)}
            aria-label={`${selectedEditComp.label} ${edge} edge`}
          />
        ))}
      </div>
    )
  }

  // the selected polygon: its outline, a handle on every corner, every segment draggable,
  // and a handle in the middle of every segment adding a corner there
  const renderPolygonEditOverlay = (component: MapBlockComp) => {
    if (!shapeIsPolygon(component.shape)) return null
    const isPointDragging = editPointDrag?.componentId === component.id && (config.editDrag.dragType === 'vertex' || config.editDrag.dragType === 'segment')
    const pointList = isPointDragging && editPointDrag?.pointListCandidate ? editPointDrag.pointListCandidate : component.shape.pointList
    const isValid = !isPointDragging || editPointDrag?.isDropValid !== false
    return (
      <div className={`map-block-polygon-edit ${isValid ? 'is-valid' : 'is-invalid'}`} aria-hidden>
        <svg className="map-block-polygon-edit-svg" viewBox={`${data.grid.colStart} ${data.grid.rowStart} ${colCount} ${rowCount}`} preserveAspectRatio="none">
          <polygon className="map-block-polygon-edit-outline" points={svgPointsText(pointList)} vectorEffect="non-scaling-stroke" />
          {isPointDragging ? null : pointList.map((point, index) => {
            const pointNext = pointList[(index + 1) % pointList.length]
            const isHorizontal = point[0] === pointNext[0]
            const isVertical = point[1] === pointNext[1]
            return (
              <line
                key={`segment-${index}`}
                className={`map-block-polygon-edit-segment ${isHorizontal ? 'is-horizontal' : isVertical ? 'is-vertical' : 'is-slanted'}`}
                x1={point[1]} y1={point[0]} x2={pointNext[1]} y2={pointNext[0]}
                vectorEffect="non-scaling-stroke"
                onPointerDown={(event) => beginPolygonPointDrag(component, 'beginPolygonSegmentDrag', index, event)}
              />
            )
          })}
        </svg>
        {isPointDragging ? null : pointList.map((point, index) => {
          const pointNext = pointList[(index + 1) % pointList.length]
          const { top, left } = getPointPosition([(point[0] + pointNext[0]) / 2, (point[1] + pointNext[1]) / 2])
          return (
            <span
              key={`middle-${index}`}
              className="map-block-polygon-midpoint-handle"
              style={{ top: `${top}%`, left: `${left}%` }}
              title={mapBlockWord('Drag to add a corner')}
              onPointerDown={(event) => beginPolygonPointDrag(component, 'beginPolygonVertexDrag', index + 1, event, true)}
            />
          )
        })}
        {pointList.map((point, index) => {
          const { top, left } = getPointPosition(point)
          const isDragged = isPointDragging && config.editDrag.dragType === 'vertex' && editPointDrag?.index === index
          return (
            <span
              key={`vertex-${index}`}
              className={`map-block-polygon-vertex-handle ${isDragged ? 'is-dragged' : ''}`}
              style={{ top: `${top}%`, left: `${left}%` }}
              title={mapBlockWord('Drag to move the corner; double-click to remove it')}
              onPointerDown={(event) => beginPolygonPointDrag(component, 'beginPolygonVertexDrag', index, event)}
              onDoubleClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                onEvent('deletePolygonVertex', { componentId: component.id, index })
              }}
              onContextMenu={(event) => {
                if (!onVertexContextMenu) return
                event.preventDefault()
                event.stopPropagation()
                onVertexContextMenu(component, index, event)
              }}
            />
          )
        })}
      </div>
    )
  }

  // the polygon being drawn (tool polygon): its points, the segment following the pointer,
  // and the first point, which closes it
  const renderPolygonDraw = () => {
    const draw = config.editPolygonDraw
    if (!isEditMode || editTool !== 'polygon' || !draw) return null
    const pointList = draw.pointList
    const pointPointer = draw.pointerPoint
    const pointListShown = pointPointer && pointList.length > 0 ? [...pointList, pointPointer] : pointList
    const pointFirst = pointList[0]
    const isClosing = pointFirst && pointPointer && pointList.length >= 3 && pointFirst[0] === pointPointer[0] && pointFirst[1] === pointPointer[1]
    return (
      <div className={`map-block-polygon-draw ${draw.problem ? 'is-invalid' : ''}`} aria-hidden>
        <svg className="map-block-polygon-edit-svg" viewBox={`${data.grid.colStart} ${data.grid.rowStart} ${colCount} ${rowCount}`} preserveAspectRatio="none">
          {pointList.length >= 3 ? <polygon className="map-block-polygon-draw-fill" points={svgPointsText(pointListShown)} /> : null}
          <polyline className="map-block-polygon-draw-line" points={svgPointsText(pointListShown)} vectorEffect="non-scaling-stroke" />
        </svg>
        {pointList.map((point, index) => {
          const { top, left } = getPointPosition(point)
          return <span key={index} className={`map-block-polygon-draw-point ${index === 0 ? 'is-first' : ''} ${index === 0 && isClosing ? 'is-closing' : ''}`} style={{ top: `${top}%`, left: `${left}%` }} />
        })}
        {pointPointer ? (() => {
          const { top, left } = getPointPosition(pointPointer)
          return <span className="map-block-polygon-draw-pointer" style={{ top: `${top}%`, left: `${left}%` }} />
        })() : null}
      </div>
    )
  }

  const renderRectCreateGhost = () => {
    const rectCreate = config.editRectCreate
    if (!isEditMode || !rectCreate?.isDragging || !rectCreate.cellStart || !rectCreate.cellCurrent) return null
    const { top, left, width, height } = getRectPosition({
      rowStart: Math.min(rectCreate.cellStart[0], rectCreate.cellCurrent[0]),
      rowEnd: Math.max(rectCreate.cellStart[0], rectCreate.cellCurrent[0]),
      colStart: Math.min(rectCreate.cellStart[1], rectCreate.cellCurrent[1]),
      colEnd: Math.max(rectCreate.cellStart[1], rectCreate.cellCurrent[1]),
    })
    return <div className="map-block-rect-create-ghost" style={{ top: `${top}%`, left: `${left}%`, width: `${width}%`, height: `${height}%` }} aria-hidden />
  }

  // ---------- lines (doc/map-block-line.md) ----------

  const svgViewBox = `${data.grid.colStart} ${data.grid.rowStart} ${colCount} ${rowCount}`
  const cellLength = (cells: number) => `calc(var(--map-block-cell) * ${cells})`

  // the lines as their drawing draws them: strokes one over the other, a mark on every named
  // point, its name beside it. read or selected in, a line takes no pointer
  const renderLineLayer = () => {
    if (!lineDraw) return null
    return (
      <div className="map-block-line-layer" aria-hidden>
        <svg className="map-block-line-svg" viewBox={svgViewBox} preserveAspectRatio="none">
          {lineDraw.strokeList.map((stroke, index) => (
            <path
              key={`${stroke.lineId}:${index}`}
              d={`M${stroke.pointList.map(([row, col]) => `${col} ${row}`).join('L')}${stroke.isClosed ? 'Z' : ''}`}
              fill="none"
              stroke={stroke.color}
              strokeLinecap={stroke.cap}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              style={{ strokeWidth: `max(1px, ${cellLength(stroke.width)})`, strokeDasharray: stroke.dash ? stroke.dash.map(cellLength).join(' ') : undefined }}
            />
          ))}
        </svg>
        {lineDraw.markList.map((mark) => {
          const { top, left } = getPointPosition(mark.at)
          return (
            <span
              key={mark.key}
              className={`map-block-line-mark is-${mark.shape}`}
              style={{ top: `${top}%`, left: `${left}%`, width: cellLength(mark.size), height: cellLength(mark.size), backgroundColor: mark.fill, borderColor: mark.stroke, borderWidth: `max(1px, ${cellLength(mark.strokeWidth)})` }}
            />
          )
        })}
        {lineDraw.textList.map((text) => {
          const { top, left } = getPointPosition(text.at)
          const style = { top: `${top}%`, left: `${left}%`, color: text.color, '--map-block-note-size': text.size, '--map-block-note-symbol-size': text.gap * 2, ...(text.halo ? { '--map-block-line-halo': text.halo } : {}) } as CSSProperties
          return (
            <div key={text.key} className={`map-block-note has-symbol map-block-line-name is-place-${text.place} ${text.isBold ? 'is-bold' : ''} ${text.isDown ? 'is-down' : ''} ${text.halo ? 'has-halo' : ''}`} style={style}>
              <span className="map-block-note-text">{text.text}</span>
            </div>
          )
        })}
      </div>
    )
  }

  // a gesture on a line or on one of its key points: where it would go follows the pointer, and
  // the change is sent once, when it is let go; a press let go where it began: pressOnly
  const lineGestureRun = (event: ReactPointerEvent<Element>, track: (point: { pointerGridRow: number; pointerGridCol: number }, start: { pointerGridRow: number; pointerGridCol: number }) => NonNullable<typeof lineDrag>, commit: (value: NonNullable<typeof lineDrag>) => void, pressOnly?: () => void) => {
    const start = getGridPointFromPointer(event)
    if (!start) return
    const pointerId = event.pointerId
    const startClientX = event.clientX
    const startClientY = event.clientY
    let valueLast: NonNullable<typeof lineDrag> | null = null
    const cleanup = () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
      setLineDrag(null)
    }
    function handlePointerMove(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== pointerId) return
      if (!valueLast && Math.hypot(pointerEvent.clientX - startClientX, pointerEvent.clientY - startClientY) < selectGestureDragThresholdPx) return
      pointerEvent.preventDefault()
      const point = getGridPointFromPointer(pointerEvent)
      if (!point) return
      valueLast = track(point, start!)
      setLineDrag(valueLast)
    }
    function handlePointerUp(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== pointerId) return
      if (valueLast) {
        suppressNextMapClick()
        commit(valueLast)
      } else pressOnly?.()
      cleanup()
    }
    function handlePointerCancel(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId === pointerId) cleanup()
    }
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
  }

  // a press on a line in the edit mode: it is selected, and moved as a whole once the pointer moves
  const beginLinePointer = (line: MapBlockLine, event: ReactPointerEvent<Element>) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    onEvent('selectEditComponent', { componentId: line.id, operation: getSelectionOperationFromEvent(event) })
    if (config.isBindPicking || event.shiftKey || event.ctrlKey || event.metaKey) return
    lineGestureRun(
      event,
      (point, start) => ({ lineId: line.id, rowDelta: Math.round(point.pointerGridRow - start.pointerGridRow), colDelta: Math.round(point.pointerGridCol - start.pointerGridCol) }),
      (value) => onEvent('moveLine', { componentId: line.id, rowDelta: value.rowDelta, colDelta: value.colDelta }),
    )
  }

  // a press on a key point of the selected line (moved), or on the middle of a segment (a new key point there)
  const beginLinePointDrag = (line: MapBlockLine, index: number, isInsert: boolean, event: ReactPointerEvent<Element>) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    lineGestureRun(
      event,
      (point) => ({ lineId: line.id, index, isInsert, point: [Math.round(point.pointerGridRow), Math.round(point.pointerGridCol)] }),
      (value) => onEvent(isInsert ? 'insertLinePoint' : 'setLinePoint', { componentId: line.id, index, pointerGridRow: value.point![0], pointerGridCol: value.point![1] }),
    )
  }

  // a press on a key point of the selected line: Shift selects the run along the line from the
  // point clicked last, Ctrl (⌘) one more or less, both the run added; a plain press selects the
  // point and drags it, or, on one of several selected, drags them all (let go where it began:
  // that point alone)
  const linePointSelectedList = config.editLinePointSelectedIndexList ?? emptyIndexList
  const beginLinePointPress = (line: MapBlockLine, index: number, event: ReactPointerEvent<Element>) => {
    if (event.button !== 0) return
    const isCommand = event.ctrlKey || event.metaKey
    if (event.shiftKey || isCommand) {
      event.preventDefault()
      event.stopPropagation()
      onEvent('selectLinePoint', { componentId: line.id, index, operation: event.shiftKey ? (isCommand ? 'rangeAdd' : 'range') : 'toggle' })
      return
    }
    const indexList = linePointSelectedList
    if (indexList.length < 2 || !indexList.includes(index)) {
      onEvent('selectLinePoint', { componentId: line.id, index, operation: 'replace' })
      beginLinePointDrag(line, index, false, event)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const pointPressed = line.pointList[index]
    const pointMovedList = indexList.map((indexOne) => line.pointList[indexOne]).filter(Boolean)
    lineGestureRun(
      event,
      (point) => ({ lineId: line.id, indexList, ...linePointDeltaClamp(data.grid, pointMovedList, Math.round(point.pointerGridRow) - pointPressed[0], Math.round(point.pointerGridCol) - pointPressed[1]) }),
      (value) => onEvent('moveLinePointList', { componentId: line.id, indexList, rowDelta: value.rowDelta, colDelta: value.colDelta }),
      () => onEvent('selectLinePoint', { componentId: line.id, index, operation: 'replace' }),
    )
  }

  // where the key point of an index of a line is while the gesture in progress goes on
  const linePointShownGet = (line: MapBlockLine, index: number): GridPoint => {
    const [row, col] = line.pointList[index]
    if (lineDrag?.lineId !== line.id) return [row, col]
    if (lineDrag.indexList) return lineDrag.indexList.includes(index) ? [row + (lineDrag.rowDelta ?? 0), col + (lineDrag.colDelta ?? 0)] : [row, col]
    if (lineDrag.point && lineDrag.index !== undefined) return !lineDrag.isInsert && lineDrag.index === index ? lineDrag.point : [row, col]
    return [row + (lineDrag.rowDelta ?? 0), col + (lineDrag.colDelta ?? 0)]
  }

  // the points of a line as the gesture in progress would leave them
  const linePointListShown = (line: MapBlockLine): GridPoint[] => {
    const pointList = line.pointList.map((_, index) => linePointShownGet(line, index))
    if (lineDrag?.lineId === line.id && lineDrag.isInsert && lineDrag.point && lineDrag.index !== undefined) pointList.splice(lineDrag.index, 0, lineDrag.point)
    return pointList
  }

  // the edit mode: every line is taken by a band along it, wider than it is drawn; the selected
  // one shows its key points (a named one filled), each dragged to another point of the grid, and
  // between two of them the handle that puts a new one in
  const renderLineEditLayer = () => {
    if (!isEditMode || !isEditToolSelect || lineList.length === 0) return null
    const lineSelected = selectedEditComp?.kind === 'line' ? selectedEditComp : null
    const pointListSelected = lineSelected ? linePointListShown(lineSelected) : []
    const isDragged = lineSelected !== null && lineDrag?.lineId === lineSelected.id
    const pointSelectedSet = new Set(lineSelected ? linePointSelectedList : emptyIndexList)
    // the stretches of the line between two selected key points that follow one another: a run
    // selected reads as a part of the line
    const pointRunList: [GridPoint, GridPoint][] = []
    if (lineSelected && pointSelectedSet.size > 1 && !(isDragged && lineDrag?.isInsert)) {
      const count = lineSelected.pointList.length
      for (let index = 0; index < (lineSelected.isClosed ? count : count - 1); index += 1) {
        const indexNext = (index + 1) % count
        if (pointSelectedSet.has(index) && pointSelectedSet.has(indexNext)) pointRunList.push([linePointShownGet(lineSelected, index), linePointShownGet(lineSelected, indexNext)])
      }
    }
    return (
      <div className="map-block-line-edit">
        <svg className="map-block-line-svg" viewBox={svgViewBox} preserveAspectRatio="none">
          {lineList.map((line) => {
            const Shape = line.isClosed ? 'polygon' : 'polyline'
            return (
              <Shape
                key={line.id}
                className="map-block-line-hit"
                points={svgPointsText(line.pointList.map((point) => [point[0], point[1]] as GridPoint))}
                vectorEffect="non-scaling-stroke"
                onPointerDown={(event) => beginLinePointer(line, event)}
                onClick={(event) => event.stopPropagation()}
                onDoubleClick={(event) => {
                  event.stopPropagation()
                  onComponentDoubleClick(line, event as unknown as ReactMouseEvent<HTMLButtonElement>)
                }}
                onContextMenu={(event) => onComponentContextMenu(line, event as unknown as ReactMouseEvent<HTMLButtonElement>)}
              >
                <title>{line.label}</title>
              </Shape>
            )
          })}
          {lineSelected ? (() => {
            const Shape = lineSelected.isClosed ? 'polygon' : 'polyline'
            return <Shape className={`map-block-line-selected ${isDragged ? 'is-dragged' : ''}`} points={svgPointsText(pointListSelected)} vectorEffect="non-scaling-stroke" />
          })() : null}
          {pointRunList.map(([from, to], index) => (
            <line key={`run-${index}`} className="map-block-line-point-run" x1={from[1]} y1={from[0]} x2={to[1]} y2={to[0]} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {lineSelected && !isDragged ? lineSelected.pointList.slice(0, lineSelected.isClosed ? undefined : -1).map((point, index) => {
          const pointNext = lineSelected.pointList[(index + 1) % lineSelected.pointList.length]
          const { top, left } = getPointPosition([(point[0] + pointNext[0]) / 2, (point[1] + pointNext[1]) / 2])
          return (
            <span
              key={`middle-${index}`}
              className="map-block-polygon-midpoint-handle"
              style={{ top: `${top}%`, left: `${left}%` }}
              title={mapBlockWord('Drag to put a key point here')}
              onPointerDown={(event) => beginLinePointDrag(lineSelected, index + 1, true, event)}
            />
          )
        }) : null}
        {lineSelected ? lineSelected.pointList.map((point, index) => {
          const isThisDragged = isDragged && (lineDrag?.indexList ? lineDrag.indexList.includes(index) : lineDrag?.index === index && !lineDrag.isInsert)
          const { top, left } = getPointPosition(linePointShownGet(lineSelected, index))
          const isSelected = pointSelectedSet.has(index)
          return (
            <span
              key={`point-${index}`}
              className={`map-block-polygon-vertex-handle map-block-line-point-handle ${point[2] ? 'is-named' : ''} ${isSelected ? 'is-selected' : ''} ${isThisDragged ? 'is-dragged' : ''}`}
              style={{ top: `${top}%`, left: `${left}%` }}
              title={point[2] ? mapBlockWord('{name}: drag to move, right-click for its name', { name: point[2] }) : mapBlockWord('Drag to move the key point; right-click to name it; double-click to remove it')}
              onPointerDown={(event) => beginLinePointPress(lineSelected, index, event)}
              onClick={(event) => event.stopPropagation()}
              onDoubleClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                onEvent('removeLinePoint', { componentId: lineSelected.id, index })
              }}
              onContextMenu={(event) => {
                if (!onLinePointContextMenu) return
                event.preventDefault()
                event.stopPropagation()
                // Ctrl + click on a Mac comes as a right click too: there it selects one more or
                // less (the press did that), and opens no menu
                if (event.ctrlKey && event.button === 0) return
                // the menu is of what is selected: a point not among them is selected alone first
                if (!isSelected) onEvent('selectLinePoint', { componentId: lineSelected.id, index, operation: 'replace' })
                onLinePointContextMenu(lineSelected, index, event)
              }}
            />
          )
        }) : null}
      </div>
    )
  }

  // the line being made (tool line): its points so far, and the segment following the pointer
  const renderLineDraw = () => {
    const draw = config.editLineDraw
    if (!isEditMode || editTool !== 'line' || !draw) return null
    const pointListShown = draw.pointerPoint && draw.pointList.length > 0 ? [...draw.pointList, draw.pointerPoint] : draw.pointList
    return (
      <div className="map-block-polygon-draw" aria-hidden>
        <svg className="map-block-polygon-edit-svg" viewBox={svgViewBox} preserveAspectRatio="none">
          <polyline className="map-block-polygon-draw-line" points={svgPointsText(pointListShown)} vectorEffect="non-scaling-stroke" />
        </svg>
        {draw.pointList.map((point, index) => {
          const { top, left } = getPointPosition(point)
          return <span key={index} className={`map-block-polygon-draw-point ${index === 0 ? 'is-first' : ''}`} style={{ top: `${top}%`, left: `${left}%` }} />
        })}
        {draw.pointerPoint ? (() => {
          const { top, left } = getPointPosition(draw.pointerPoint)
          return <span className="map-block-polygon-draw-pointer" style={{ top: `${top}%`, left: `${left}%` }} />
        })() : null}
      </div>
    )
  }

  // the transform selected in the edit mode: the line of a mirror, the point of a turn, each
  // dragged to another grid line or point (by halves of a cell). while it is dragged only the
  // line or the point follows the pointer; the copies follow when it is let go
  const beginTransformDrag = (transform: MapBlockTransform, event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const pointerId = event.pointerId
    const half = (value: number) => Math.round(value * 2) / 2
    const valueGet = (pointerEvent: PointerEvent | ReactPointerEvent) => {
      const point = getGridPointFromPointer(pointerEvent)
      if (!point) return null
      if (transform.type === 'mirror') return { transformId: transform.id, at: half(transform.axis === 'vertical' ? point.pointerGridCol : point.pointerGridRow) }
      return { transformId: transform.id, center: [half(point.pointerGridRow), half(point.pointerGridCol)] as GridPoint }
    }
    let valueLast = valueGet(event)
    setTransformDrag(valueLast)
    const cleanup = () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
      setTransformDrag(null)
    }
    function handlePointerMove(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== pointerId) return
      pointerEvent.preventDefault()
      valueLast = valueGet(pointerEvent) ?? valueLast
      setTransformDrag(valueLast)
    }
    function handlePointerUp(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId !== pointerId) return
      suppressNextMapClick()
      if (valueLast?.at !== undefined) onEvent('setTransformValue', { transformId: transform.id, key: 'at', value: valueLast.at })
      if (valueLast?.center) onEvent('setTransformValue', { transformId: transform.id, key: 'center', value: valueLast.center })
      cleanup()
    }
    function handlePointerCancel(pointerEvent: PointerEvent) {
      if (pointerEvent.pointerId === pointerId) cleanup()
    }
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
  }

  const renderTransformOverlay = () => {
    const transform = config.editTransform
    if (!isEditMode || !isEditToolSelect || !transform) return null
    const drag = transformDrag?.transformId === transform.id ? transformDrag : null
    if (transform.type === 'mirror') {
      const at = drag?.at ?? transform.at
      const isVertical = transform.axis === 'vertical'
      const position = isVertical ? ((at - data.grid.colStart) / colCount) * 100 : ((at - data.grid.rowStart) / rowCount) * 100
      return (
        <div
          className={`map-block-transform-axis ${isVertical ? 'is-vertical' : 'is-horizontal'} ${drag ? 'is-dragged' : ''}`}
          style={isVertical ? { left: `${position}%` } : { top: `${position}%` }}
          title={mapBlockWord('The line of the mirror: drag it to another grid line')}
          onPointerDown={(event) => beginTransformDrag(transform, event)}
          onClick={(event) => event.stopPropagation()}
        />
      )
    }
    const center = drag?.center ?? (transform.type === 'rotate' || transform.turn ? transform.center : null)
    if (!center) return null
    const { top, left } = getPointPosition(center)
    return (
      <span
        className={`map-block-transform-center ${drag ? 'is-dragged' : ''}`}
        style={{ top: `${top}%`, left: `${left}%` }}
        title={mapBlockWord('The point of the turn: drag it to another grid point')}
        onPointerDown={(event) => beginTransformDrag(transform, event)}
        onClick={(event) => event.stopPropagation()}
      />
    )
  }

  const renderDragIndicator = () => {
    if (!isEditMode || !config.editDrag.isDragging || config.editDrag.dragType !== 'resize' || !config.editDrag.resize.edge || config.editDrag.resize.gridLine === null) return null
    const isVertical = config.editDrag.resize.edge === 'left' || config.editDrag.resize.edge === 'right'
    const linePosition = isVertical
      ? ((config.editDrag.resize.gridLine - data.grid.colStart) / colCount) * 100
      : ((config.editDrag.resize.gridLine - data.grid.rowStart) / rowCount) * 100
    const indicatorClassName = `map-block-drag-indicator ${isVertical ? 'is-vertical' : 'is-horizontal'} ${config.editDrag.resize.isDropValid ? 'is-valid' : 'is-invalid'}`

    return <div className={indicatorClassName} style={isVertical ? { left: `${linePosition}%` } : { top: `${linePosition}%` }} aria-hidden />
  }

  const renderMoveGhost = () => {
    const move = config.editDrag.move
    if (!isEditMode || !config.editDrag.isDragging || config.editDrag.dragType !== 'move' || !move.componentId || !move.candidateRange) return null
    const component = data.compList.find((componentItem) => componentItem.id === move.componentId)
    if (!component) return null
    const groupId = component.kind === 'group' ? component.id : groupIdByBlockId.get(component.id)
    const colorClassName = groupId ? colorClassByGroupId.get(groupId) : ''
    const group = groupId ? groupById.get(groupId) : null
    const colorValue = typeof group?.color === 'string' ? group.color : undefined
    const { top, left, width, height } = getRectPosition(move.candidateRange)
    const shapeGhost = shapeIsPolygon(component.shape) && move.originalRange
      ? shapeShift(component.shape, move.candidateRange.rowStart - move.originalRange.rowStart, move.candidateRange.colStart - move.originalRange.colStart)
      : null
    const style = { top: `${top}%`, left: `${left}%`, width: `${width}%`, height: `${height}%`, backgroundColor: colorValue, ...(shapeGhost ? { clipPath: polygonClipPathGet(shapeGhost) } : {}) } as CSSProperties

    return (
      <div
        className={`map-block-move-ghost map-block-render-${component.kind} ${colorClassName ?? ''}`}
        style={style}
        aria-hidden
      >
        <span>{component.label}</span>
      </div>
    )
  }

  const renderMultiSelectionRectangle = () => {
    const rectDrag = isSelectMode ? config.selectRectDrag : config.editMultiSelection.rectDrag
    if ((!isEditMode && !isSelectMode) || !rectDrag.isDragging || !rectDrag.candidateBox) return null
    const { top, left, width, height } = getBoxPosition(rectDrag.candidateBox)
    return (
      <GridSelectionRectangle
        includeMode={rectDrag.includeMode}
        style={{ top: `${top}%`, left: `${left}%`, width: `${width}%`, height: `${height}%` }}
      />
    )
  }

  const renderMultiMoveBoundingBox = () => {
    const move = isSelectMode ? selectMove : config.editMultiSelection.move
    if ((!isEditMode && !isSelectMode) || !move.isDragging || !move.candidateBoundingRange) return null
    const { top, left, width, height } = getRectPosition(move.candidateBoundingRange)
    const className = `map-block-multi-move-bounding-box ${move.isDropValid ? 'is-valid' : 'is-invalid'}`
    return <div className={className} style={{ top: `${top}%`, left: `${left}%`, width: `${width}%`, height: `${height}%` }} aria-hidden />
  }

  const isMultiSelecting = config.editMultiSelection.rectDrag.isDragging || config.selectRectDrag.isDragging || isRectCreating

  // the items get one object of handlers for their whole life: it calls the handlers of the latest
  // draw, so an item does not draw again because the parent made new functions
  const itemHandlerLatestRef = useRef({ beginMoveDrag, handleComponentClick, onComponentContextMenu, onComponentDoubleClick, isEditMode, editTool, onEvent })
  itemHandlerLatestRef.current = { beginMoveDrag, handleComponentClick, onComponentContextMenu, onComponentDoubleClick, isEditMode, editTool, onEvent }
  const itemHandler = useMemo<MapBlockItemHandler>(() => ({
    pointerDown: (component, event) => itemHandlerLatestRef.current.beginMoveDrag(component, event),
    click: (component, event) => itemHandlerLatestRef.current.handleComponentClick(component, event),
    contextMenu: (component, event) => itemHandlerLatestRef.current.onComponentContextMenu(component, event),
    doubleClick: (component, event) => {
      const latest = itemHandlerLatestRef.current
      if (latest.isEditMode && (latest.editTool === 'polygon' || latest.editTool === 'line')) {
        event.preventDefault()
        event.stopPropagation()
        latest.onEvent(latest.editTool === 'line' ? 'commitLineDraw' : 'commitPolygonDraw', {})
        return
      }
      if (latest.isEditMode && latest.editTool !== 'select') return
      latest.onComponentDoubleClick(component, event)
    },
  }), [])
  // rowScale: the height of a cell over its width (a round corner of a polygon is a circle on the screen)
  const gridFrame = useMemo(() => ({ rowStart: data.grid.rowStart, colStart: data.grid.colStart, rowCount, colCount, rowScale: aspectHeight / aspectWidth }), [data.grid.rowStart, data.grid.colStart, rowCount, colCount, aspectHeight, aspectWidth])

  return (
    <section className="map-block">
      <div
        className={`map-block-map-frame ${isEditMode ? 'is-edit-mode' : ''}`}
        style={{ '--map-block-map-width-max': `${mapWidthMax}px` } as CSSProperties}
      >
        {renderGridDisplayRangeControls()}
        <div
          ref={mapRef}
          className={`map-block-map ${isEditMode ? 'is-edit-mode' : ''} ${isMultiSelecting ? 'is-multi-selecting' : ''} ${isEditMode ? `is-tool-${editTool}` : ''} ${isCellScaled ? 'is-cell-scaled' : ''} ${labelSize ? 'is-label-scaled' : ''} ${isEditMode && config.isBindPicking ? 'is-bind-picking' : ''}`}
          style={{
            aspectRatio: mapAspectRatio,
            backgroundColor: config.backgroundColor,
            '--tile-grid-cols': colCount,
            '--tile-grid-rows': rowCount,
            ...(labelSize ? { '--map-block-label-size': labelSize } : {}),
          } as CSSProperties}
          aria-label={data.label}
          tabIndex={isEditMode ? -1 : undefined}
          onClick={handleMapClick}
          onPointerDown={handleMapPointerDown}
          onPointerMove={handleMapPointerMove}
          onDoubleClick={handleMapDoubleClick}
          onContextMenu={handleMapContextMenu}
        >
          {isEditMode ? <div className="map-block-grid-lines" aria-hidden /> : null}
          {data.compList.map((component) => {
            // what the parent knows of a component: its group and its state, as plain values. a
            // component is drawn by MapBlockItem, which shows its shape, its label and its style
            // itself: a change of the selection draws again only the components it changes
            const groupId = component.kind === 'group' ? component.id : groupIdByBlockId.get(component.id)
            const group = groupId ? groupById.get(groupId) : null
            const isEditSelected = isEditMode && config.editSelectedComponentId === component.id
            return (
              <MapBlockItem
                key={component.id}
                component={component}
                grid={gridFrame}
                colorClassName={groupId ? colorClassByGroupId.get(groupId) ?? '' : ''}
                colorValue={typeof group?.color === 'string' ? group.color : undefined}
                blockStyle={component.kind === 'block' ? drawingBlockStyleGet(config.drawing, component, component.styleId ? styleById.get(component.styleId) ?? null : null) : null}
                isSelectedDirect={component.kind === 'block' && config.selectedBlockIds.has(component.id)}
                isSelectedFinal={component.kind === 'block' ? config.selectedBlockIdsFinal.has(component.id) : config.selectedGroupIds.has(component.id)}
                isDisabled={config.disabledComponentIds?.has(component.id) === true}
                isEditMode={isEditMode}
                isEditSelected={isEditSelected}
                isEditMultiSelected={isEditMode && config.editSelectionMode === 'multi' && config.editMultiSelection.selectedComponentIds.has(component.id)}
                isEditRelated={isEditMode && config.editRelatedIds?.has(component.id) === true}
                labelRender={config.renderComponentLabel}
                handler={itemHandler}
              />
            )
          })}
          {renderLineLayer()}
          {renderNoteLayer()}
          {renderLineEditLayer()}
          {renderMoveGhost()}
          {renderMultiMoveBoundingBox()}
          {renderMultiSelectionRectangle()}
          {renderRectCreateGhost()}
          {renderSelectedEditOverlay()}
          {renderTransformOverlay()}
          {renderDragIndicator()}
          {renderPolygonDraw()}
          {renderLineDraw()}
        </div>
      </div>
      {renderLegend()}
    </section>
  )
})

// the border of a polygon block, drawn over its fill (the fill is the button itself, cut to the
// polygon by clip-path, which also limits the pointer to the polygon). the stroke is centered on
// the outline, so half of it is cut away: what remains reads as the border of a rectangle
const PolygonShapeOutline = ({ shape, pointListDrawn, range, isSelectedFinal, isSelectedDirect, style = null }: { shape: MapBlockShape; pointListDrawn: readonly GridPoint[]; range: GridRectRange; isSelectedFinal: boolean; isSelectedDirect: boolean; style?: MapBlockStyle | null }) => {
  if (!shapeIsPolygon(shape)) return null
  const pointsText = svgPointsText(pointListDrawn)
  const labelPoint = polygonLabelPointCachedGet(shape.pointList)
  return (
    <svg className="map-block-shape-outline" viewBox={`${range.colStart} ${range.rowStart} ${range.colEnd - range.colStart + 1} ${range.rowEnd - range.rowStart + 1}`} preserveAspectRatio="none" aria-hidden>
      {isSelectedFinal ? <polygon className="map-block-shape-ring-selected" points={pointsText} vectorEffect="non-scaling-stroke" /> : null}
      <polygon className={`map-block-shape-ring ${style ? polygonRingClassGet(style) : ''}`} points={pointsText} vectorEffect="non-scaling-stroke" />
      {isSelectedDirect ? <circle className="map-block-shape-dot" cx={labelPoint[1] + 0.3} cy={labelPoint[0] + 0.3} r={0.07} /> : null}
    </svg>
  )
}

// ---------- one component of the map ----------

type MapBlockItemHandler = {
  pointerDown: (component: MapBlockComp, event: ReactPointerEvent<HTMLButtonElement>) => void
  click: (component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => void
  contextMenu: (component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => void
  doubleClick: (component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => void
}

type MapBlockItemProps = {
  component: MapBlockComp
  grid: { rowStart: number; colStart: number; rowCount: number; colCount: number; rowScale: number }
  colorClassName: string
  colorValue: string | undefined
  blockStyle: MapBlockStyle | null
  isSelectedDirect: boolean
  isSelectedFinal: boolean
  isDisabled: boolean
  isEditMode: boolean
  isEditSelected: boolean
  isEditMultiSelected: boolean
  isEditRelated?: boolean
  labelRender?: (component: MapBlockComp) => ReactNode
  handler: MapBlockItemHandler
}

// A component of the map, drawn from its own data (its shape, its label, its style: an observer, so
// a change of one of them draws it again) and from the state the parent gives it as plain values.
// What the pointer does on it goes to the parent's handlers, as before.
const MapBlockItem = observer(({ component, grid, colorClassName, colorValue, blockStyle, isSelectedDirect, isSelectedFinal, isDisabled, isEditMode, isEditSelected, isEditMultiSelected, isEditRelated = false, labelRender, handler }: MapBlockItemProps) => {
  // a group that only holds has no shape: it is not drawn
  const shape = compShapeGet(component)
  const range = shapeCellRectGet(shape)
  if (!shape || !range) return null
  // in the edit mode: a copy drawn by a transform, a block drawn only through one
  const drawn = isEditMode && component.kind === 'block' ? component.drawn : undefined
  const isPolygon = shapeIsPolygon(shape)
  // the outline drawn: the polygon's own points, its corners rounded by the radius of its style
  const pointListDrawn = isPolygon ? polygonRoundedCachedGet(shape.pointList, blockStyle?.radius, grid.rowScale) : null
  const isLabelVertical = component.kind === 'block' && component.labelDirection === 'vertical'
  const labelAt = component.kind === 'block' ? component.labelAt ?? null : null
  const styleLook = blockStyle ? styleLookGet(blockStyle, isPolygon ? 'polygon' : 'rect') : null
  const style = {
    top: `${((range.rowStart - grid.rowStart) / grid.rowCount) * 100}%`,
    left: `${((range.colStart - grid.colStart) / grid.colCount) * 100}%`,
    width: `${((range.colEnd - range.colStart + 1) / grid.colCount) * 100}%`,
    height: `${((range.rowEnd - range.rowStart + 1) / grid.rowCount) * 100}%`,
    // the fill of its style is over the color of its group
    backgroundColor: blockStyle?.fill ? undefined : colorValue,
    ...(styleLook?.style ?? {}),
    ...(isPolygon ? { clipPath: polygonClipPathGet(shape, pointListDrawn) } : {}),
  } as CSSProperties
  const label = labelRender?.(component) ?? component.label
  return (
    <button
      type="button"
      className={`map-block-map-component map-block-render-${component.kind} ${colorClassName} ${isPolygon ? 'is-shape-polygon' : ''} ${styleLook ? `has-style ${styleLook.className}` : ''} ${isLabelVertical ? 'is-label-vertical' : ''} ${isSelectedFinal ? 'is-selected-final' : ''} ${isSelectedDirect ? 'is-selected-direct' : ''} ${isDisabled ? 'is-disabled' : ''} ${isEditSelected ? 'is-edit-selected' : ''} ${isEditMultiSelected ? 'is-edit-multi-selected' : ''} ${isEditRelated ? 'is-edit-related' : ''} ${drawn?.by ? 'is-drawn-copy' : ''} ${drawn?.isSourceOnly ? 'is-source-only' : ''}`}
      style={style}
      aria-pressed={isEditMode ? isEditSelected || isEditMultiSelected : isSelectedFinal}
      disabled={isDisabled}
      draggable={false}
      title={component.label}
      onDragStart={(event) => event.preventDefault()}
      onContextMenu={(event) => handler.contextMenu(component, event)}
      onPointerDown={(event) => handler.pointerDown(component, event)}
      onClick={(event) => handler.click(component, event)}
      onDoubleClick={(event) => handler.doubleClick(component, event)}
    >
      {isPolygon && pointListDrawn ? <PolygonShapeOutline shape={shape} pointListDrawn={pointListDrawn} range={range} isSelectedFinal={isSelectedFinal} isSelectedDirect={isSelectedDirect} style={blockStyle} /> : null}
      {isPolygon || labelAt ? (
        <span className="map-block-shape-label" style={labelAt ? labelAtStyleGet(labelAt, range) : polygonLabelStyleGet(shape, range)}>{label}</span>
      ) : (
        <span>{label}</span>
      )}
    </button>
  )
})

// ---------- styles and notes (doc/map-block-style.md) ----------

// the legend: the styles that say what they mean, each with a swatch drawn in it. the render draws
// it under a map that asks for one; a place that hides it there may draw it where it has room
export const MapBlockLegend = ({ styleList, className = '' }: { styleList: readonly MapBlockStyle[]; className?: string }) => {
  const styleShownList = styleList.filter((style) => style.label)
  if (styleShownList.length === 0) return null
  return (
    <ul className={`map-block-legend ${className}`} aria-label={mapBlockWord('Legend')}>
      {styleShownList.map((style) => {
        const look = styleLookGet(style, 'swatch')
        return (
          <li key={style.id} className="map-block-legend-item">
            <span className={`map-block-legend-swatch ${look.className}`} style={look.style} aria-hidden />
            <span className="map-block-legend-label">{style.label}</span>
          </li>
        )
      })}
    </ul>
  )
}

// a length in cells as a css length: --map-block-cell is the width of one cell (MapBlock.css)
function cellLengthCss(cells: number) {
  return `calc(var(--map-block-cell) * ${cells})`
}

// What a style says, for a block or for the swatch of the legend: its values as custom
// properties, and one class per value it says (MapBlock.css: .map-block-style-…), which applies
// that property. A class is weaker than the rules of a state (under the pointer, selected), so a
// styled block still shows its state; a value the style does not say has no class, and the block
// is drawn there as without a style. A polygon's border is the svg ring over it: the ring reads
// the same properties (polygonRingClassGet).
function styleLookGet(style: MapBlockStyle, target: 'rect' | 'polygon' | 'swatch'): { className: string; style: CSSProperties } {
  const css: Record<string, string | number> = {}
  const classList: string[] = []
  const say = (name: string, variable: string, value: string | number | undefined) => {
    if (value === undefined || value === '') return
    css[variable] = value
    classList.push(`map-block-style-${name}`)
  }
  say('fill', '--map-block-style-fill', style.fill)
  say('text', '--map-block-style-text', style.textColor)
  if (target !== 'swatch') say('text-size', '--map-block-style-text-size', style.textSize)
  if (target === 'polygon') {
    // read by the ring inside the block
    if (style.border) css['--map-block-style-border'] = style.border
    if (style.borderWidth) css['--map-block-style-border-width'] = style.borderWidth
  } else {
    say('border', '--map-block-style-border', style.border)
    say('line', '--map-block-style-line', style.borderLine)
    if (target === 'rect') {
      say('border-width', '--map-block-style-border-width', style.borderWidth)
      say('radius', '--map-block-style-radius', style.radius)
    } else if (style.radius) classList.push('is-round')
  }
  if (style.pattern) Object.assign(css, patternCssGet(style.pattern, style.patternColor ?? '#64748b', target === 'swatch' ? '18px' : 'var(--map-block-cell)'))
  return { className: classList.join(' '), style: css as CSSProperties }
}

// lines or dots over the fill, their pitch a part of a cell
function patternCssGet(pattern: NonNullable<MapBlockStyle['pattern']>, color: string, unit: string): Record<string, string> {
  const line = `calc(${unit} * 0.045)`
  const pitch = `calc(${unit} * 0.2)`
  const stripe = (angle: string) => `repeating-linear-gradient(${angle}, ${color} 0 ${line}, transparent ${line} ${pitch})`
  if (pattern === 'hatch') return { backgroundImage: stripe('-45deg') }
  if (pattern === 'cross') return { backgroundImage: `${stripe('-45deg')}, ${stripe('45deg')}` }
  return { backgroundImage: `radial-gradient(circle, ${color} calc(${unit} * 0.05), transparent calc(${unit} * 0.06))`, backgroundSize: `calc(${unit} * 0.25) calc(${unit} * 0.25)` }
}

// the classes of the ring of a styled polygon: which of the block's properties it draws
function polygonRingClassGet(style: MapBlockStyle) {
  return [
    style.border ? 'map-block-style-ring-border' : '',
    style.borderWidth ? 'map-block-style-ring-width' : '',
    style.borderLine ? `map-block-style-ring-${style.borderLine}` : '',
  ].filter(Boolean).join(' ')
}

// the mark of a note, drawn in the color of the note at the point it stands at
const NoteSymbol = ({ symbol }: { symbol: MapBlockNoteSymbol }) => (
  <svg className="map-block-note-symbol" viewBox="0 0 24 24" aria-hidden>
    {symbol === 'cross' ? <path d="M4 4 20 20M20 4 4 20" /> : null}
    {symbol === 'circle' ? <circle cx="12" cy="12" r="8.5" /> : null}
    {symbol === 'dot' ? <circle className="is-filled" cx="12" cy="12" r="6" /> : null}
    {symbol === 'check' ? <path d="M4 13 10 19 20 5" /> : null}
  </svg>
)

// the words of a note typed where they stand: Enter and leaving the field keep them, Esc gives up
const NoteTextField = ({ text, onCommit, onCancel }: { text: string; onCommit: (text: string) => void; onCancel: () => void }) => {
  const isDoneRef = useRef(false)
  return (
    <input
      className="map-block-note-field"
      defaultValue={text}
      autoFocus
      size={Math.max(4, text.length + 2)}
      aria-label={mapBlockWord('The words of the note')}
      onFocus={(event) => event.currentTarget.select()}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Enter') {
          isDoneRef.current = true
          onCommit(event.currentTarget.value)
        } else if (event.key === 'Escape') {
          isDoneRef.current = true
          onCancel()
        }
      }}
      onBlur={(event) => {
        if (!isDoneRef.current) onCommit(event.currentTarget.value)
      }}
    />
  )
}

const GridSelectionRectangle = ({ style, includeMode }: { style: CSSProperties; includeMode: EditMultiSelectIncludeMode | null }) => (
  <div className={`map-block-selection-rectangle ${includeMode === 'full' ? 'is-full-include' : 'is-partial-include'}`} style={style} aria-hidden />
)

// the transform a block was drawn by, when it is a copy: what a click on it means in the edit mode
function drawnByGet(component: MapBlockComp) {
  return component.kind === 'block' ? component.drawn?.by ?? null : null
}

function getSelectionOperationFromEvent(event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }): SelectionOperation {
  if (event.ctrlKey || event.metaKey) return 'toggle'
  if (event.shiftKey) return 'add'
  return 'replace'
}

function buildGroupIdByBlockId(groups: readonly MapBlockGroup[]) {
  const groupIdByBlockId = new Map<string, string>()
  for (const group of groups) {
    for (const childId of group.childIdList) {
      groupIdByBlockId.set(childId, group.id)
    }
  }
  return groupIdByBlockId
}

function buildColorClassByGroupId(groups: readonly MapBlockGroup[]) {
  const colorClassByGroupId = new Map<string, string>()
  groups.forEach((group, index) => {
    colorClassByGroupId.set(group.id, `map-block-color-${groupColorByIndex[index % groupColorByIndex.length]}`)
  })
  return colorClassByGroupId
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function svgPointsText(pointList: readonly GridPoint[]) {
  return pointList.map(([row, col]) => `${col},${row}`).join(' ')
}

// the polygon as a clip-path of its bounding box, in percent of the box: its own points, or the
// outline drawn of them (round corners)
function polygonClipPathGet(shape: MapBlockShape, pointListDrawn: readonly GridPoint[] | null = null) {
  if (!shapeIsPolygon(shape)) return undefined
  const range = shapeCellRectGet(shape)!
  const width = range.colEnd - range.colStart + 1
  const height = range.rowEnd - range.rowStart + 1
  const pointTextList = (pointListDrawn ?? shape.pointList).map(([row, col]) => `${(((col - range.colStart) / width) * 100).toFixed(4)}% ${(((row - range.rowStart) / height) * 100).toFixed(4)}%`)
  return `polygon(${pointTextList.join(', ')})`
}

// the outline of a polygon with round corners, worked out once per list of points, radius and
// shape of a cell: a polygon is drawn again whenever its state changes, not its points
const roundedByPointList = new WeakMap<readonly GridPoint[], Map<string, GridPoint[]>>()
function polygonRoundedCachedGet(pointList: readonly GridPoint[], radius: number | undefined, rowScale: number): readonly GridPoint[] {
  if (!(Number(radius) > 0)) return pointList
  const key = `${radius}:${rowScale}`
  let byKey = roundedByPointList.get(pointList)
  if (!byKey) {
    byKey = new Map()
    roundedByPointList.set(pointList, byKey)
  }
  let rounded = byKey.get(key)
  if (!rounded) {
    rounded = polygonRoundedPointListGet(pointList, radius, rowScale)
    byKey.set(key, rounded)
  }
  return rounded
}

// the point of a polygon's label, worked out once per list of points: it may look at every cell of
// the polygon's box, and a polygon is drawn again whenever its state changes, not its points
const labelPointByPointList = new WeakMap<readonly GridPoint[], GridPoint>()
function polygonLabelPointCachedGet(pointList: readonly GridPoint[]): GridPoint {
  const pointKept = labelPointByPointList.get(pointList)
  if (pointKept) return pointKept
  const point = polygonLabelPointGet(pointList)
  labelPointByPointList.set(pointList, point)
  return point
}

// the label of a block at the point the block names, in percent of its box
function labelAtStyleGet([row, col]: GridPoint, range: GridRectRange): CSSProperties {
  return {
    top: `${((row - range.rowStart) / (range.rowEnd - range.rowStart + 1)) * 100}%`,
    left: `${((col - range.colStart) / (range.colEnd - range.colStart + 1)) * 100}%`,
  }
}

// the label of a polygon at a point inside it, not at the middle of its box
function polygonLabelStyleGet(shape: MapBlockShape, range: GridRectRange): CSSProperties {
  if (!shapeIsPolygon(shape)) return {}
  const [row, col] = polygonLabelPointCachedGet(shape.pointList)
  const width = range.colEnd - range.colStart + 1
  const height = range.rowEnd - range.rowStart + 1
  return {
    top: `${((row - range.rowStart) / height) * 100}%`,
    left: `${((col - range.colStart) / width) * 100}%`,
  }
}

export default MapBlockRender
