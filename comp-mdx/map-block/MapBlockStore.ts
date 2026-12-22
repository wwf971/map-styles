import { makeAutoObservable } from 'mobx'
import { mapBlockWord } from './map-block-word'
import { chooseAnchoredPopupPos, rectFromViewportSize } from './popupPlacement'
import { handleMapBlockEvent } from './MapBlockStoreEvent'
import {
  beginEditMultiMoveDrag as beginEditMultiMoveDragAction,
  beginMoveDrag as beginMoveDragAction,
  beginPropEditorDrag as beginPropEditorDragAction,
  beginSelectMoveDrag as beginSelectMoveDragAction,
  cancelEditMultiMoveDrag as cancelEditMultiMoveDragAction,
  cancelMoveDrag as cancelMoveDragAction,
  cancelSelectMoveDrag as cancelSelectMoveDragAction,
  clearEditMultiMoveDrag as clearEditMultiMoveDragAction,
  clearMoveDrag as clearMoveDragAction,
  clearSelectMoveDrag as clearSelectMoveDragAction,
  commitEditMultiMoveDrag as commitEditMultiMoveDragAction,
  commitMoveDrag as commitMoveDragAction,
  commitSelectMoveDrag as commitSelectMoveDragAction,
  endPropEditorDrag as endPropEditorDragAction,
  movePropEditorDrag as movePropEditorDragAction,
  updateEditMultiMoveDrag as updateEditMultiMoveDragAction,
  updateMoveDrag as updateMoveDragAction,
  updateSelectMoveDrag as updateSelectMoveDragAction,
} from './MapBlockStoreMove'
import {
  beginRectEdgeDrag as beginRectEdgeDragAction,
  cancelRectEdgeDrag as cancelRectEdgeDragAction,
  clearRectEdgeDrag as clearRectEdgeDragAction,
  commitRectEdgeDrag as commitRectEdgeDragAction,
  getRangeAfterEdgeDrop as getRangeAfterEdgeDropAction,
  isGridLineValidForEdge as isGridLineValidForEdgeAction,
  updateRectEdgeDrag as updateRectEdgeDragAction,
} from './MapBlockStoreResize'
import {
  beginEditMultiSelectRectDrag as beginEditMultiSelectRectDragAction,
  beginSelectRectDrag as beginSelectRectDragAction,
  cancelEditMultiSelectRectDrag as cancelEditMultiSelectRectDragAction,
  cancelSelectRectDrag as cancelSelectRectDragAction,
  clearEditMultiSelectRectDrag as clearEditMultiSelectRectDragAction,
  clearSelectRectDrag as clearSelectRectDragAction,
  commitEditMultiSelectRectDrag as commitEditMultiSelectRectDragAction,
  commitSelectRectDrag as commitSelectRectDragAction,
  isComponentIncludedInEditSelectionBox as isComponentIncludedInEditSelectionBoxAction,
  isComponentIncludedInSelectionBox as isComponentIncludedInSelectionBoxAction,
  updateEditMultiSelectRectDrag as updateEditMultiSelectRectDragAction,
  updateSelectRectDrag as updateSelectRectDragAction,
} from './MapBlockStoreSelection'
import {
  getSelectionCandidateBlockComponents as getSelectionCandidateBlockComponentsAction,
  rebuildSelectionSpatialIndex as rebuildSelectionSpatialIndexAction,
} from './MapBlockStoreSpatialIndex'
import {
  beginRectCreateDrag as beginRectCreateDragAction,
  beginPolygonSegmentDrag as beginPolygonSegmentDragAction,
  beginPolygonVertexDrag as beginPolygonVertexDragAction,
  cancelPolygonDraw as cancelPolygonDrawAction,
  cancelPolygonPointDrag as cancelPolygonPointDragAction,
  cancelRectCreateDrag as cancelRectCreateDragAction,
  commitPolygonDraw as commitPolygonDrawAction,
  commitPolygonPointDrag as commitPolygonPointDragAction,
  commitRectCreateDrag as commitRectCreateDragAction,
  deletePolygonVertex as deletePolygonVertexAction,
  movePolygonDrawPointer as movePolygonDrawPointerAction,
  addPolygonDrawPoint as addPolygonDrawPointAction,
  removePolygonDrawPointLast as removePolygonDrawPointLastAction,
  updatePolygonPointDrag as updatePolygonPointDragAction,
  updateRectCreateDrag as updateRectCreateDragAction,
} from './MapBlockStorePolygon'
import {
  componentLabelDirectionSet as componentLabelDirectionSetAction,
  componentStyleSet as componentStyleSetAction,
  lookDensityScale,
  noteCreateAt as noteCreateAtAction,
  noteDelete as noteDeleteAction,
  noteDragBegin as noteDragBeginAction,
  noteDragClear as noteDragClearAction,
  noteDragCommit as noteDragCommitAction,
  noteDragUpdate as noteDragUpdateAction,
  noteGet as noteGetAction,
  noteSelect as noteSelectAction,
  noteSelectionClear as noteSelectionClearAction,
  noteTextEditBegin as noteTextEditBeginAction,
  noteTextEditCancel as noteTextEditCancelAction,
  noteTextEditCommit as noteTextEditCommitAction,
  noteValueSet as noteValueSetAction,
  styleCreate as styleCreateAction,
  styleDelete as styleDeleteAction,
  styleValueSet as styleValueSetAction,
  type NoteValueKey,
  type StyleValueKey,
} from './MapBlockStoreLook'
import {
  compHiddenSet as compHiddenSetAction,
  compMove as compMoveAction,
  compMoveProblemGet as compMoveProblemGetAction,
  counterKindGet,
  drawnOutsideListGet as drawnOutsideListGetAction,
  gridGrowToDrawn as gridGrowToDrawnAction,
  groupCreate as groupCreateAction,
  groupDissolve as groupDissolveAction,
  groupDrawnSet as groupDrawnSetAction,
  transformBind as transformBindAction,
  transformCopyCountGet,
  transformCreate as transformCreateAction,
  transformDensityScale,
  transformValueSet as transformValueSetAction,
  type TreeDrop,
} from './MapBlockStoreTree'
import {
  compClassListSet as compClassListSetAction,
  lineClosedSet as lineClosedSetAction,
  lineDensityIsHalvable,
  lineDensityScale,
  lineDrawCancel as lineDrawCancelAction,
  lineDrawCommit as lineDrawCommitAction,
  lineDrawPointAdd as lineDrawPointAddAction,
  lineDrawPointRemoveLast as lineDrawPointRemoveLastAction,
  lineDrawPointerMove as lineDrawPointerMoveAction,
  lineMove as lineMoveAction,
  linePointInsert as linePointInsertAction,
  linePointListMove as linePointListMoveAction,
  linePointListRemove as linePointListRemoveAction,
  linePointNameSet as linePointNameSetAction,
  linePointPlaceSet as linePointPlaceSetAction,
  linePointRemove as linePointRemoveAction,
  linePointSelect as linePointSelectAction,
  linePointSelectClear as linePointSelectClearAction,
  linePointSet as linePointSetAction,
  type LinePointSelectOperation,
} from './MapBlockStoreLine'
import {
  mapBlockResolve,
  treeAncestorIdListGet,
  treeBindProblemGet,
  treeIsHidden,
  treeSubtreeIdListGet,
} from './MapBlockResolve'
import {
  MAP_BLOCK_ARRAY_COUNT_MAX,
  MAP_BLOCK_LENGTH_MAX,
  MAP_BLOCK_NOTE_PLACE_LIST,
  MAP_BLOCK_NOTE_SIZE_DEFAULT,
  MAP_BLOCK_NOTE_SYMBOL_LIST,
  MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT,
  MAP_BLOCK_STYLE_LINE_LIST,
  MAP_BLOCK_STYLE_PATTERN_LIST,
  MAP_BLOCK_MAP_WIDTH_MAX,
  MAP_BLOCK_MAP_WIDTH_MIN,
  MAP_BLOCK_VIEW_DEFAULT,
  colorValueNormalize,
  compLabelAtMap,
  compShapeGet,
  mapBlockDataNewBuild,
  mapBlockDataNormalize,
  mapBlockDataTextBuild,
  rectNormalize,
  shapeCellRectGet,
  shapeDensityDouble,
  shapeDensityHalve,
  shapeDensityIsHalvable,
  shapeIsPolygon,
  shapeIsRect,
  shapePolygonBuild,
  shapePolygonToRect,
  shapePointListGet,
  gridLineDouble,
  gridLineHalve,
  gridLineIsHalvable,
  type GridBoxRange,
  type GridPoint,
  type GridRectRange,
  type MapBlockComp,
  type MapBlockData,
  type MapBlockGroup,
  type MapBlockNote,
  type MapBlockBlock,
  type MapBlockShape,
  type MapBlockStyle,
  type MapBlockTextFormat,
  type MapBlockTransform,
  type MapBlockTransformType,
} from './MapBlockData'

// The store of one block map (doc/map-block.md#the-store): the map's data, and the state of
// every interaction with it, by mode. It is the truth for MapBlockRender, which only renders
// it and reports what the pointer did (handleEvent).
//
// Reading order: the state (config) first, then the derived values (getters), then the
// changes of the data, which all go through dataChange so that undo covers them, then the
// selection of the mode select, then the edit mode's operations, most of them in the
// MapBlockStore*.ts files beside this one.

export type MapBlockMode = 'select' | 'display' | 'edit'
export type MapObjDataFormat = MapBlockTextFormat
export type EditSelectionMode = 'single' | 'multi'
export type EditMultiSelectIncludeMode = 'partial' | 'full'
export type RectEdge = 'left' | 'right' | 'top' | 'bottom'
export type EditDragType = 'resize' | 'move' | 'vertex' | 'segment'
export type EditTool = 'select' | 'rect' | 'polygon' | 'line' | 'note'
export type SelectionOperation = 'replace' | 'add' | 'toggle'
export type SelectionSpatialIndexMode = 'linear' | 'rbush'
export type GridDisplayRangeKey = 'rowStart' | 'rowEnd' | 'colStart' | 'colEnd'
export type PropEditorPropertyKey = 'label' | 'color' | 'group' | 'style' | 'labelDirection' | 'range.rowStart' | 'range.rowEnd' | 'range.colStart' | 'range.colEnd'

type ViewRect = {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

type ViewSize = {
  width: number
  height: number
}

const historyLengthMax = 200
const groupColorHexByIndex = ['#BCEEE0FF', '#F3E889FF', '#F2A391FF', '#EE8CADFF', '#B994D1FF', '#8A91D9FF']

export type MapBlockEventType =
  | 'setMode'
  | 'toggleBlockSelection'
  | 'toggleGroupSelection'
  | 'clearSelection'
  | 'beginSelectRectDrag'
  | 'updateSelectRectDrag'
  | 'commitSelectRectDrag'
  | 'cancelSelectRectDrag'
  | 'beginSelectMoveDrag'
  | 'updateSelectMoveDrag'
  | 'commitSelectMoveDrag'
  | 'cancelSelectMoveDrag'
  | 'selectEditComponent'
  | 'clearEditSelection'
  | 'beginEditMultiSelectRectDrag'
  | 'updateEditMultiSelectRectDrag'
  | 'commitEditMultiSelectRectDrag'
  | 'cancelEditMultiSelectRectDrag'
  | 'beginEditMultiMoveDrag'
  | 'updateEditMultiMoveDrag'
  | 'commitEditMultiMoveDrag'
  | 'cancelEditMultiMoveDrag'
  | 'beginRectEdgeDrag'
  | 'updateRectEdgeDrag'
  | 'commitRectEdgeDrag'
  | 'cancelRectEdgeDrag'
  | 'beginMoveDrag'
  | 'updateMoveDrag'
  | 'commitMoveDrag'
  | 'cancelMoveDrag'
  | 'updateGridDisplayRange'
  | 'refreshMapObjData'
  | 'setMapObjDataFormat'
  | 'increaseGridDensity'
  | 'decreaseGridDensity'
  | 'decreaseGridDensityCancel'
  | 'setEditTool'
  | 'undo'
  | 'redo'
  | 'beginRectCreateDrag'
  | 'updateRectCreateDrag'
  | 'commitRectCreateDrag'
  | 'cancelRectCreateDrag'
  | 'addPolygonDrawPoint'
  | 'movePolygonDrawPointer'
  | 'removePolygonDrawPointLast'
  | 'commitPolygonDraw'
  | 'cancelPolygonDraw'
  | 'beginPolygonVertexDrag'
  | 'beginPolygonSegmentDrag'
  | 'updatePolygonPointDrag'
  | 'commitPolygonPointDrag'
  | 'cancelPolygonPointDrag'
  | 'deletePolygonVertex'
  | 'createGroupAt'
  | 'createBlockAt'
  | 'createNoteAt'
  | 'selectNote'
  | 'beginNoteDrag'
  | 'updateNoteDrag'
  | 'commitNoteDrag'
  | 'cancelNoteDrag'
  | 'beginNoteTextEdit'
  | 'commitNoteTextEdit'
  | 'cancelNoteTextEdit'
  | 'setTransformValue'
  | 'bindPickTake'
  | 'addLineDrawPoint'
  | 'moveLineDrawPointer'
  | 'removeLineDrawPointLast'
  | 'commitLineDraw'
  | 'cancelLineDraw'
  | 'setLinePoint'
  | 'insertLinePoint'
  | 'removeLinePoint'
  | 'moveLine'
  | 'selectLinePoint'
  | 'clearLinePointSelect'
  | 'moveLinePointList'
  | 'removeLinePointList'

export type MapBlockEventData = Record<string, unknown>

export class MapBlockStore {
  data: MapBlockData
  config = {
    mode: 'display' as MapBlockMode,
    selectionSpatialIndexMode: 'rbush' as SelectionSpatialIndexMode,
    modeState: {
      select: {
        selectedBlockIds: new Set<string>(),
        selectedGroupIds: new Set<string>(),
        rectDrag: {
          isDragging: false,
          pointerStartRow: null as number | null,
          pointerStartCol: null as number | null,
          pointerCurrentRow: null as number | null,
          pointerCurrentCol: null as number | null,
          candidateBox: null as GridBoxRange | null,
          includeMode: null as EditMultiSelectIncludeMode | null,
          operation: 'replace' as SelectionOperation,
        },
        move: {
          isDragging: false,
          pointerGridRow: null as number | null,
          pointerGridCol: null as number | null,
          pointerOffsetRow: null as number | null,
          pointerOffsetCol: null as number | null,
          originalShapes: new Map<string, MapBlockShape>(),
          originalBoundingRange: null as GridRectRange | null,
          candidateBoundingRange: null as GridRectRange | null,
          rowDelta: 0,
          colDelta: 0,
          isDropValid: true,
        },
      },
      display: {},
      edit: {
        tool: 'select' as EditTool,
        selectionMode: 'single' as EditSelectionMode,
        selectedComponentId: null as string | null,
        // what the last refused operation said, until the next one
        message: '',
        drag: {
          isDragging: false,
          dragType: null as EditDragType | null,
          resize: {
            componentId: null as string | null,
            edge: null as RectEdge | null,
            gridLine: null as number | null,
            isDropValid: true,
          },
          move: {
            componentId: null as string | null,
            pointerGridRow: null as number | null,
            pointerGridCol: null as number | null,
            pointerOffsetRow: null as number | null,
            pointerOffsetCol: null as number | null,
            originalShape: null as MapBlockShape | null,
            originalRange: null as GridRectRange | null,
            candidateRange: null as GridRectRange | null,
            isDropValid: true,
          },
          // a point of a polygon dragged (vertex), or the two ends of one of its segments
          point: {
            componentId: null as string | null,
            index: null as number | null,
            pointerStart: null as GridPoint | null,
            pointListOriginal: null as GridPoint[] | null,
            pointListCandidate: null as GridPoint[] | null,
            isDropValid: true,
            problem: '',
          },
        },
        // a new rectangular block dragged out on the grid (tool rect)
        rectCreate: {
          isDragging: false,
          cellStart: null as GridPoint | null,
          cellCurrent: null as GridPoint | null,
        },
        // a new polygon block, its points clicked one by one (tool polygon)
        polygonDraw: {
          pointList: [] as GridPoint[],
          pointerPoint: null as GridPoint | null,
          problem: '',
        },
        // a new line, its key points clicked one by one (tool line, MapBlockStoreLine.ts)
        lineDraw: {
          pointList: [] as GridPoint[],
          pointerPoint: null as GridPoint | null,
        },
        // the key points selected of the line selected: indexes of its pointList, and the one a
        // Shift-click counts a run from (MapBlockStoreLine.ts)
        linePoint: {
          lineId: null as string | null,
          indexList: [] as number[],
          anchorIndex: null as number | null,
        },
        // the notes of the map (MapBlockStoreLook.ts): the one selected, the one whose words are
        // being typed in place, the one being dragged
        note: {
          selectedId: null as string | null,
          textEditId: null as string | null,
          drag: {
            isDragging: false,
            noteId: null as string | null,
            offsetRow: 0,
            offsetCol: 0,
            atCandidate: null as GridPoint | null,
          },
        },
        // the tree of the components (MapBlockStoreTree.ts): the groups folded, and the transform
        // waiting to be bound to the next item clicked
        tree: {
          closedById: {} as Record<string, boolean>,
          bindPick: null as { transformId: string; name: string } | null,
        },
        // halving the density would change some shapes: they are named, and the user decides
        densityHalve: {
          isAsked: false,
          componentLabelList: [] as string[],
        },
        multiSelection: {
          selectedComponentIds: new Set<string>(),
          rectDrag: {
            isDragging: false,
            pointerStartRow: null as number | null,
            pointerStartCol: null as number | null,
            pointerCurrentRow: null as number | null,
            pointerCurrentCol: null as number | null,
            candidateBox: null as GridBoxRange | null,
            includeMode: null as EditMultiSelectIncludeMode | null,
            operation: 'replace' as SelectionOperation,
          },
          move: {
            isDragging: false,
            pointerGridRow: null as number | null,
            pointerGridCol: null as number | null,
            pointerOffsetRow: null as number | null,
            pointerOffsetCol: null as number | null,
            originalShapes: new Map<string, MapBlockShape>(),
            originalBoundingRange: null as GridRectRange | null,
            candidateBoundingRange: null as GridRectRange | null,
            rowDelta: 0,
            colDelta: 0,
            isDropValid: true,
          },
        },
        // the properties of a block, or of a note (noteId): one popup, one thing at a time
        propEditor: {
          isShown: false,
          componentId: null as string | null,
          noteId: null as string | null,
          levelTopSelectedId: 'basic',
          pos: { x: 0, y: 0 },
          popupSize: { width: 300, height: 300 },
          groupCollapsedByPath: {} as Record<string, boolean>,
          drag: {
            isDragging: false,
            xStart: 0,
            yStart: 0,
            xOrigin: 0,
            yOrigin: 0,
          },
        },
      },
    },
    mapConfigEditor: {
      levelTopSelectedId: 'view',
      groupCollapsedByPath: {} as Record<string, boolean>,
    },
    mapObjData: '',
    mapObjDataFormat: 'tight' as MapObjDataFormat,
  }

  // the states of the data before each change (undo) and after each undone one (redo), as text
  history = {
    undoList: [] as string[],
    redoList: [] as string[],
  }

  // the text of the data as last loaded or saved: what tells whether there is something to save
  dataTextSaved = ''

  constructor(data?: unknown) {
    this.data = mapBlockDataNormalize(data ?? mapBlockDataNewBuild('Map'))
    this.config.mapObjData = this.getMapObjDataText()
    this.dataTextSaved = mapBlockDataTextBuild(this.data, 'tight')
    makeAutoObservable(this, {}, { autoBind: true })
    this.rebuildSelectionSpatialIndex()
  }

  get selectState() {
    return this.config.modeState.select
  }

  get editState() {
    return this.config.modeState.edit
  }

  get mapConfigEditorState() {
    return this.config.mapConfigEditor
  }

  // ---------- what the map draws (MapBlockResolve.ts, doc/map-block-tree.md) ----------
  //
  // The components of the map are a tree (data.compList: blocks, groups holding them, transforms
  // drawing them again). What is drawn and selected is the map resolved: hidden things left out,
  // transforms drawn out. A map that uses none of this resolves to itself, so everything below is
  // what it always was for such a map.

  get resolved() {
    return mapBlockResolve(this.data)
  }

  // the edit mode also shows a block that is drawn only through a transform, to be edited
  get resolvedEdit() {
    return mapBlockResolve(this.data, { isSourceShown: true })
  }

  get tree() {
    return this.resolved.tree
  }

  // the map as the mode draws it: what MapBlockRender is given
  get dataDrawn(): MapBlockData {
    return this.config.mode === 'edit' ? this.resolvedEdit.data : this.resolved.data
  }

  // the blocks drawn: what is selected, in a box or by a click
  get blockComponents() {
    return this.resolved.data.compList.filter((component): component is MapBlockBlock => component.kind === 'block')
  }

  // the groups as drawn, each naming every block drawn under it, a group before those it holds
  get drawnGroupComponents() {
    return this.resolved.data.compList.filter((component): component is MapBlockGroup => component.kind === 'group')
  }

  get drawnById() {
    return new Map(this.resolved.data.compList.map((component) => [component.id, component]))
  }

  // the groups of the map's data: what the editor lists, colors and greys out
  get groupComponents() {
    return this.data.compList.filter((component): component is MapBlockGroup => component.kind === 'group')
  }

  // the components of the map's data, by id: what the editor changes
  get componentById() {
    return new Map(this.data.compList.map((component) => [component.id, component]))
  }

  // the group of a block drawn: the nearest one holding what draws it
  get groupByBlockId() {
    const groupByBlockId = new Map<string, MapBlockGroup>()
    for (const group of this.drawnGroupComponents) {
      for (const childId of group.childIdList) {
        groupByBlockId.set(childId, group)
      }
    }
    return groupByBlockId
  }

  get treeState() {
    return this.editState.tree
  }

  // the key points selected of the line selected in the edit mode (none while anything else is)
  get linePointSelectedIndexList(): number[] {
    const state = this.editState.linePoint
    if (!state.lineId || this.editState.selectionMode !== 'single' || this.editState.selectedComponentId !== state.lineId) return []
    const line = this.componentById.get(state.lineId)
    if (line?.kind !== 'line') return []
    return state.indexList.filter((index) => index < line.pointList.length)
  }

  // the transform selected in the edit mode, whose line or point the map shows
  get selectedEditTransform(): MapBlockTransform | null {
    const component = this.selectedEditComp
    return component?.kind === 'transform' ? component : null
  }

  // the blocks drawn that belong to what is selected in the edit mode, beyond the selected thing
  // itself: the copies of a transform, what a group holds, the copies of a block
  get editRelatedIdSet() {
    const idSet = new Set<string>()
    const selectedIdSet = this.getEditSelectionIds()
    if (selectedIdSet.size === 0 || this.resolved.isPlain) return idSet
    for (const selectedId of selectedIdSet) {
      const component = this.componentById.get(selectedId)
      if (!component) continue
      if (component.kind === 'group') {
        for (const blockId of this.resolvedEdit.blockIdListById.get(selectedId) ?? []) idSet.add(blockId)
        // a group drawn through a transform: its blocks where they are, and their copies
        const subtreeIdSet = new Set(treeSubtreeIdListGet(this.tree, selectedId))
        for (const block of this.resolvedEdit.data.compList) {
          if (block.kind === 'block' && (subtreeIdSet.has(block.id) || (block.drawn?.sourceId && subtreeIdSet.has(block.drawn.sourceId)))) idSet.add(block.id)
        }
        continue
      }
      for (const block of this.resolvedEdit.data.compList) {
        if (block.kind !== 'block' || !block.drawn) continue
        if (component.kind === 'transform' ? block.drawn.byList?.includes(selectedId) : block.drawn.sourceId === selectedId) idSet.add(block.id)
      }
    }
    for (const selectedId of selectedIdSet) idSet.delete(selectedId)
    return idSet
  }

  // the blocks drawn that lie outside the range of the grid (a copy of a transform put there)
  get drawnOutsideCount() {
    return this.resolved.isPlain ? 0 : drawnOutsideListGetAction(this).length
  }

  get dataTextTight() {
    return mapBlockDataTextBuild(this.data, 'tight')
  }

  get isDirty() {
    return this.dataTextTight !== this.dataTextSaved
  }

  get isUndoAvailable() {
    return this.history.undoList.length > 0
  }

  get isRedoAvailable() {
    return this.history.redoList.length > 0
  }

  getBlockColorValue(componentId: string) {
    const group = this.groupByBlockId.get(componentId)
    const colorValue = group?.color
    if (typeof colorValue === 'string' && colorValue) return colorValue

    const groupIndex = group ? this.drawnGroupComponents.findIndex((groupItem) => groupItem.id === group.id) : 0
    return groupColorHexByIndex[Math.max(0, groupIndex) % groupColorHexByIndex.length]
  }

  get selectedEditComp() {
    const componentId = this.editState.selectedComponentId
    return componentId ? this.componentById.get(componentId) ?? null : null
  }

  get editMultiSelectionState() {
    return this.editState.multiSelection
  }

  get editPropEditorState() {
    return this.editState.propEditor
  }

  get styleList(): MapBlockStyle[] {
    return this.data.styleList ?? []
  }

  get styleById() {
    return new Map(this.styleList.map((style) => [style.id, style]))
  }

  get noteList(): MapBlockNote[] {
    return this.data.noteList ?? []
  }

  get noteState() {
    return this.editState.note
  }

  get selectedNote() {
    return noteGetAction(this, this.editState.note.selectedId)
  }

  get propEditorConfig() {
    const note = noteGetAction(this, this.editPropEditorState.noteId)
    if (note) {
      return {
        titleText: mapBlockWord('{name} · Note', { name: note.text || mapBlockWord('Mark') }),
        groupCollapsedByPath: this.editPropEditorState.groupCollapsedByPath,
      }
    }
    const component = this.editPropEditorState.componentId ? this.componentById.get(this.editPropEditorState.componentId) : null
    const titleText = !component ? mapBlockWord('Block Properties')
      : component.kind === 'group' ? mapBlockWord('{name} · Group', { name: component.label })
        : component.kind === 'line' ? mapBlockWord('{name} · Line', { name: component.label })
        : component.kind === 'transform' ? mapBlockWord('{name} · {type}', { name: component.label, type: mapBlockWord(transformTypeLabelById[component.type]) })
          : mapBlockWord('{name} · Properties', { name: component.label })
    return {
      titleText,
      groupCollapsedByPath: this.editPropEditorState.groupCollapsedByPath,
    }
  }

  // the properties of a group: its name, its color, whether it is drawn with its name, whether it
  // is shown
  get groupPropEditorData() {
    const group = this.editPropEditorState.componentId ? this.componentById.get(this.editPropEditorState.componentId) : null
    if (group?.kind !== 'group') return null
    const propertyById: Record<string, Record<string, unknown>> = {
      label: { id: 'label', label: mapBlockWord('Label'), valueType: 'text', value: group.label },
      color: { id: 'color', label: mapBlockWord('Color'), valueType: 'color', value: group.color ?? groupColorHexByIndex[Math.max(0, this.drawnGroupComponents.findIndex((one) => one.id === group.id)) % groupColorHexByIndex.length] },
      isDrawn: { id: 'isDrawn', label: mapBlockWord('Name on the map'), valueType: 'bool', value: Boolean(group.shape) },
      isShown: { id: 'isShown', label: mapBlockWord('Shown'), valueType: 'bool', value: group.isHidden !== true },
    }
    return {
      levelTopSelectedId: 'basic',
      levelTopList: [{ id: 'basic', label: mapBlockWord('Basic'), children: ['label', 'color', 'isDrawn', 'isShown'].map((id) => ({ id, type: 'property' })) }],
      propertyById,
    }
  }

  // the properties of a line: its name, what it is (the classes a drawing goes by), whether it
  // is a loop. how it is drawn is no property of it
  get linePropEditorData() {
    const line = this.editPropEditorState.componentId ? this.componentById.get(this.editPropEditorState.componentId) : null
    if (line?.kind !== 'line') return null
    const propertyById: Record<string, Record<string, unknown>> = {
      label: { id: 'label', label: mapBlockWord('Label'), valueType: 'text', value: line.label },
      classList: { id: 'classList', label: mapBlockWord('Classes'), valueType: 'text', value: (line.classList ?? []).join(' ') },
      isClosed: { id: 'isClosed', label: mapBlockWord('A loop'), valueType: 'bool', value: line.isClosed === true },
      isShown: { id: 'isShown', label: mapBlockWord('Shown'), valueType: 'bool', value: line.isHidden !== true },
      pointCount: { id: 'pointCount', label: mapBlockWord('Key points'), valueType: 'text', value: mapBlockWord('{count}, {named} of them named', { count: line.pointList.length, named: line.pointList.filter((point) => point[2]).length }), isReadOnly: true },
    }
    return {
      levelTopSelectedId: 'basic',
      levelTopList: [{ id: 'basic', label: mapBlockWord('Basic'), children: ['label', 'classList', 'isClosed', 'pointCount', 'isShown'].map((id) => ({ id, type: 'property' })) }],
      propertyById,
    }
  }

  // the properties of a transform: what it is bound to, the values of its type, its counter
  get transformPropEditorData() {
    const transform = this.editPropEditorState.componentId ? this.componentById.get(this.editPropEditorState.componentId) : null
    if (transform?.kind !== 'transform') return null
    const number = (id: string, label: string, value: number, step: number, range: { min?: number; max?: number } = {}) => ({ id, label: mapBlockWord(label), valueType: 'number', step, value, ...range })
    const propertyById: Record<string, Record<string, unknown>> = {
      label: { id: 'label', label: mapBlockWord('Label'), valueType: 'text', value: transform.label },
      isShown: { id: 'isShown', label: mapBlockWord('Shown'), valueType: 'bool', value: transform.isHidden !== true },
    }
    const valueIdList: string[] = []
    const put = (property: Record<string, unknown>) => {
      propertyById[property.id as string] = property
      valueIdList.push(property.id as string)
    }
    // what it is bound to, one row a parameter: picked in the tree or on the map, never typed
    for (const [name, boundId] of Object.entries(transform.bind)) {
      const bound = boundId ? this.componentById.get(boundId) : null
      put({
        id: `bind.${name}`,
        label: mapBlockWord(transformBindLabelByName[name] ?? name),
        valueType: 'custom',
        valueCompName: 'mapBlockBind',
        value: {
          label: bound ? bound.label || bound.id : '',
          isMissing: Boolean(boundId) && !bound,
          isPicking: this.treeState.bindPick?.transformId === transform.id && this.treeState.bindPick.name === name,
        },
      })
    }
    if (transform.type === 'array') {
      put(number('count', 'Count', transform.count, 1, { min: 1, max: MAP_BLOCK_ARRAY_COUNT_MAX }))
      put(number('step.row', 'Step down', transform.step[0], 1))
      put(number('step.col', 'Step right', transform.step[1], 1))
      put(number('turn', 'Turn each', transform.turn ?? 0, 5))
      if (transform.turn && transform.center) {
        put(number('center.row', 'About row', transform.center[0], 0.5))
        put(number('center.col', 'About column', transform.center[1], 0.5))
      }
    } else if (transform.type === 'mirror') {
      put({ id: 'axis', label: mapBlockWord('Across'), valueType: 'enum', displayType: 'segmented', value: transform.axis, optionList: [{ id: 'vertical', label: mapBlockWord('Left and right') }, { id: 'horizontal', label: mapBlockWord('Top and bottom') }] })
      put(number('at', transform.axis === 'vertical' ? 'Column line' : 'Row line', transform.at, 0.5))
      put({ id: 'isSourceKept', label: mapBlockWord('Keep the source'), valueType: 'bool', value: transform.isSourceKept })
    } else {
      put(number('angle', 'Angle', transform.angle, 15))
      put(number('center.row', 'About row', transform.center[0], 0.5))
      put(number('center.col', 'About column', transform.center[1], 0.5))
      put({ id: 'isSourceKept', label: mapBlockWord('Keep the source'), valueType: 'bool', value: transform.isSourceKept })
    }
    // the counter: a name the labels of what is drawn may use, and what it counts in
    const counter = transform.counter
    const counterKind = counterKindGet(counter)
    const counterIdList = ['counter.name']
    propertyById['counter.name'] = { id: 'counter.name', label: mapBlockWord('Name'), valueType: 'text', value: counter?.name ?? '' }
    if (counter) {
      counterIdList.push('counter.kind')
      propertyById['counter.kind'] = { id: 'counter.kind', label: mapBlockWord('Counts in'), valueType: 'enum', displayType: 'segmented', value: counterKind, optionList: [{ id: 'number', label: mapBlockWord('Numbers') }, { id: 'letter', label: mapBlockWord('Letters') }, { id: 'list', label: mapBlockWord('A list') }] }
      if (counterKind === 'list') {
        counterIdList.push('counter.list')
        propertyById['counter.list'] = { id: 'counter.list', label: mapBlockWord('Values'), valueType: 'text', value: (counter.list ?? []).join(', ') }
      } else {
        counterIdList.push('counter.start', 'counter.step')
        propertyById['counter.start'] = { id: 'counter.start', label: mapBlockWord('Starts at'), valueType: 'text', value: String(counter.start ?? 1) }
        propertyById['counter.step'] = { id: 'counter.step', label: mapBlockWord('Goes on by'), valueType: 'number', step: 1, value: counter.step ?? 1 }
      }
    }
    return {
      levelTopSelectedId: this.editPropEditorState.levelTopSelectedId === 'counter' ? 'counter' : 'basic',
      levelTopList: [
        { id: 'basic', label: mapBlockWord('Basic'), children: ['label', ...valueIdList, 'isShown'].map((id) => ({ id, type: 'property' })) },
        { id: 'counter', label: mapBlockWord('Counter'), children: counterIdList.map((id) => ({ id, type: 'property' })) },
      ],
      propertyById,
    }
  }

  // the properties of the note shown in the popup: what it says, its mark, how it is drawn
  get notePropEditorData() {
    const note = noteGetAction(this, this.editPropEditorState.noteId)
    if (!note) return null
    const propertyById: Record<string, Record<string, unknown>> = {
      'note.text': { id: 'note.text', label: mapBlockWord('Words'), valueType: 'text', value: note.text },
      'note.symbol': {
        id: 'note.symbol', label: mapBlockWord('Mark'), valueType: 'enum', displayType: 'radio-vertical', value: note.symbol ?? 'none',
        optionList: [{ id: 'none', label: mapBlockWord('None') }, ...MAP_BLOCK_NOTE_SYMBOL_LIST.map((symbol) => ({ id: symbol, label: mapBlockWord(noteSymbolLabelById[symbol]) }))],
      },
      'note.place': {
        id: 'note.place', label: mapBlockWord('Place'), valueType: 'enum', displayType: 'radio-vertical', value: note.place ?? 'right',
        optionList: MAP_BLOCK_NOTE_PLACE_LIST.map((place) => ({ id: place, label: mapBlockWord(notePlaceLabelById[place]) })),
      },
      'note.color': { id: 'note.color', label: mapBlockWord('Color'), valueType: 'color', value: note.color ?? noteColorDefault },
      'note.size': { id: 'note.size', label: mapBlockWord('Text size'), valueType: 'number', min: 0.05, max: MAP_BLOCK_LENGTH_MAX, step: 0.05, value: note.size ?? MAP_BLOCK_NOTE_SIZE_DEFAULT },
      'note.symbolSize': { id: 'note.symbolSize', label: mapBlockWord('Mark size'), valueType: 'number', min: 0.05, max: MAP_BLOCK_LENGTH_MAX, step: 0.05, value: note.symbolSize ?? MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT },
      'note.isBold': { id: 'note.isBold', label: mapBlockWord('Bold'), valueType: 'bool', value: note.isBold === true },
    }
    return {
      levelTopSelectedId: this.editPropEditorState.levelTopSelectedId === 'layout' ? 'look' : this.editPropEditorState.levelTopSelectedId,
      levelTopList: [
        { id: 'basic', label: mapBlockWord('Basic'), children: [{ id: 'note.text', type: 'property' }, { id: 'note.symbol', type: 'property' }, { id: 'note.place', type: 'property' }] },
        { id: 'look', label: mapBlockWord('Look'), children: [{ id: 'note.color', type: 'property' }, { id: 'note.size', type: 'property' }, { id: 'note.symbolSize', type: 'property' }, { id: 'note.isBold', type: 'property' }] },
      ],
      propertyById,
    }
  }

  get propEditorData() {
    if (this.editPropEditorState.noteId) return this.notePropEditorData
    const component = this.editPropEditorState.componentId ? this.componentById.get(this.editPropEditorState.componentId) : null
    if (component?.kind === 'group') return this.groupPropEditorData
    if (component?.kind === 'transform') return this.transformPropEditorData
    if (component?.kind === 'line') return this.linePropEditorData
    if (!component || component.kind !== 'block') return null

    const groupOfBlock = this.componentById.get(this.tree.parentIdById.get(component.id) ?? '')
    const propertyById: Record<string, Record<string, unknown>> = {
      label: { id: 'label', label: mapBlockWord('Label'), valueType: 'text', value: component.label },
      color: { id: 'color', label: mapBlockWord('Color'), valueType: 'color', value: this.getBlockColorValue(component.id) },
      group: {
        id: 'group',
        label: mapBlockWord('Group'),
        valueType: 'enum',
        // a few groups side by side, more in a list (a map of regions has six or more)
        displayType: this.groupComponents.length > 2 ? 'radio-vertical' : 'segmented',
        value: groupOfBlock?.id ?? '',
        optionList: [
          { id: '', label: mapBlockWord('None') },
          ...this.groupComponents.map((group) => ({ id: group.id, label: group.label })),
        ],
      },
      // the style it is drawn in: over the color of its group
      style: {
        id: 'style',
        label: mapBlockWord('Style'),
        valueType: 'enum',
        displayType: this.styleList.length > 2 ? 'radio-vertical' : 'segmented',
        value: component.styleId ?? '',
        optionList: [
          { id: '', label: mapBlockWord('None') },
          ...this.styleList.map((style) => ({ id: style.id, label: style.label || style.id })),
        ],
      },
      // what the block is, in words a drawing goes by (MapBlockDrawing.ts)
      classList: { id: 'classList', label: mapBlockWord('Classes'), valueType: 'text', value: (component.classList ?? []).join(' ') },
      labelDirection: {
        id: 'labelDirection',
        label: mapBlockWord('Written'),
        valueType: 'enum',
        displayType: 'segmented',
        value: component.labelDirection ?? 'horizontal',
        optionList: [{ id: 'horizontal', label: mapBlockWord('Across') }, { id: 'vertical', label: mapBlockWord('Down') }],
      },
    }
    const layoutChildren: Array<{ id: string; type: 'property' }> = []

    if (shapeIsRect(component.shape)) {
      const range = component.shape
      propertyById['range.rowStart'] = { id: 'range.rowStart', label: mapBlockWord('Row Start'), valueType: 'number', step: 1, value: range.rowStart, min: this.data.grid.rowStart, max: this.data.grid.rowEnd }
      propertyById['range.rowEnd'] = { id: 'range.rowEnd', label: mapBlockWord('Row End'), valueType: 'number', step: 1, value: range.rowEnd, min: this.data.grid.rowStart, max: this.data.grid.rowEnd }
      propertyById['range.colStart'] = { id: 'range.colStart', label: mapBlockWord('Col Start'), valueType: 'number', step: 1, value: range.colStart, min: this.data.grid.colStart, max: this.data.grid.colEnd }
      propertyById['range.colEnd'] = { id: 'range.colEnd', label: mapBlockWord('Col End'), valueType: 'number', step: 1, value: range.colEnd, min: this.data.grid.colStart, max: this.data.grid.colEnd }
      layoutChildren.push(
        { id: 'range.rowStart', type: 'property' },
        { id: 'range.rowEnd', type: 'property' },
        { id: 'range.colStart', type: 'property' },
        { id: 'range.colEnd', type: 'property' },
      )
    } else {
      propertyById['shape.pointCount'] = { id: 'shape.pointCount', label: mapBlockWord('Corners'), valueType: 'text', value: String(component.shape.pointList.length), isReadOnly: true }
      layoutChildren.push({ id: 'shape.pointCount', type: 'property' })
    }

    return {
      levelTopSelectedId: this.editPropEditorState.levelTopSelectedId === 'look' ? 'basic' : this.editPropEditorState.levelTopSelectedId,
      levelTopList: [
        {
          id: 'basic',
          label: mapBlockWord('Basic'),
          children: [
            { id: 'label', type: 'property' },
            { id: 'labelDirection', type: 'property' },
            { id: 'color', type: 'property' },
            { id: 'group', type: 'property' },
            ...(this.styleList.length > 0 ? [{ id: 'style', type: 'property' as const }] : []),
            { id: 'classList', type: 'property' },
          ],
        },
        {
          id: 'layout',
          label: mapBlockWord('Layout'),
          children: layoutChildren,
        },
      ],
      propertyById,
    }
  }

  get mapViewConfig() {
    const view = this.data.view ?? MAP_BLOCK_VIEW_DEFAULT
    return {
      ...MAP_BLOCK_VIEW_DEFAULT,
      ...view,
      groupGreyedIdList: Array.isArray(view.groupGreyedIdList) ? view.groupGreyedIdList : [],
    }
  }

  get mapDisabledComponentIds() {
    const componentIds = new Set<string>()
    const groupGreyedIdSet = new Set(this.mapViewConfig.groupGreyedIdList)
    for (const group of this.drawnGroupComponents) {
      if (!groupGreyedIdSet.has(group.id)) continue
      componentIds.add(group.id)
      for (const childId of group.childIdList) componentIds.add(childId)
    }
    return componentIds
  }

  get mapConfigEditorData() {
    const view = this.mapViewConfig
    const groupGreyedIdSet = new Set(view.groupGreyedIdList)
    const propertyById: Record<string, Record<string, unknown>> = {
      // the mode is chosen in the bar of the editor; kept here for a host listing it
      'config.mode': { id: 'config.mode', label: mapBlockWord('Mode'), valueType: 'enum', value: this.config.mode, optionList: [
        { id: 'display', label: mapBlockWord('Display') },
        { id: 'select', label: mapBlockWord('Select') },
        { id: 'edit', label: mapBlockWord('Edit') },
      ] },
      'view.mapWidthMax': { id: 'view.mapWidthMax', label: mapBlockWord('Map Width'), valueType: 'number', min: MAP_BLOCK_MAP_WIDTH_MIN, max: MAP_BLOCK_MAP_WIDTH_MAX, step: 10, value: view.mapWidthMax },
      'grid.cellAspectRatio.width': { id: 'grid.cellAspectRatio.width', label: mapBlockWord('Cell Width'), valueType: 'number', min: 0.2, max: 2.5, step: 0.05, value: this.data.grid.cellAspectRatio.width },
      'grid.cellAspectRatio.height': { id: 'grid.cellAspectRatio.height', label: mapBlockWord('Cell Height'), valueType: 'number', min: 0.2, max: 2.5, step: 0.05, value: this.data.grid.cellAspectRatio.height },
      'view.backgroundColor': { id: 'view.backgroundColor', label: mapBlockWord('Background'), valueType: 'color', value: view.backgroundColor },
      // 0: the size the labels always had, by the window; more: in cells, growing with the map
      'view.labelSize': { id: 'view.labelSize', label: mapBlockWord('Label Size'), valueType: 'number', min: 0, max: MAP_BLOCK_LENGTH_MAX, step: 0.02, value: view.labelSize ?? 0 },
      'view.isLegendShown': { id: 'view.isLegendShown', label: mapBlockWord('Legend'), valueType: 'bool', value: view.isLegendShown === true },
      ...Object.fromEntries(this.styleList.flatMap((style) => stylePropertyListBuild(style).map((property) => [property.id, property]))),
      ...Object.fromEntries(this.groupComponents.map((group) => [
        `view.groupGreyed.${group.id}`,
        { id: `view.groupGreyed.${group.id}`, label: group.label, valueType: 'bool', value: groupGreyedIdSet.has(group.id) },
      ])),
    }

    return {
      levelTopSelectedId: this.mapConfigEditorState.levelTopSelectedId,
      propertyById,
      levelTopList: [
        {
          id: 'view',
          label: mapBlockWord('View'),
          children: [
            {
              id: 'layout',
              label: mapBlockWord('Layout'),
              type: 'group',
              children: [
                { id: 'view.mapWidthMax', type: 'property' },
                { id: 'grid.cellAspectRatio.width', type: 'property' },
                { id: 'grid.cellAspectRatio.height', type: 'property' },
                { id: 'view.backgroundColor', type: 'property' },
                { id: 'view.labelSize', type: 'property' },
                { id: 'view.isLegendShown', type: 'property' },
              ],
            },
          ],
        },
        // the styles of the map, each a group with its values, deleted by the cross before its
        // name; a new one is made by the button under the panel (MapBlockEditor.tsx)
        {
          id: 'style',
          label: mapBlockWord('Styles'),
          children: this.styleList.map((style) => ({
            id: `style.${style.id}`,
            label: style.label || style.id,
            type: 'group',
            leadingControlList: [{ id: 'delete', type: 'action', iconName: 'delete', kind: 'danger' }],
            children: stylePropertyListBuild(style).map((property) => ({ id: property.id, type: 'property' })),
          })),
        },
        {
          id: 'greyOut',
          label: mapBlockWord('Grey Out'),
          children: [
            {
              id: 'groups',
              label: mapBlockWord('Groups'),
              type: 'group',
              children: this.groupComponents.map((group) => ({ id: `view.groupGreyed.${group.id}`, type: 'property' })),
            },
          ],
        },
      ],
    }
  }

  get selectedEditMultiComponents() {
    return Array.from(this.editMultiSelectionState.selectedComponentIds)
      .map((componentId) => this.componentById.get(componentId))
      .filter((component): component is MapBlockComp => component !== undefined)
  }

  get selectedBlockIdsFinal() {
    const selectedIds = new Set(this.selectState.selectedBlockIds)
    for (const group of this.drawnGroupComponents) {
      if (!this.selectState.selectedGroupIds.has(group.id)) continue
      for (const childId of group.childIdList) {
        const child = this.drawnById.get(childId)
        if (child?.kind === 'block') {
          selectedIds.add(childId)
        }
      }
    }
    return selectedIds
  }

  get selectedBlockLabelsFinal() {
    const selectedIds = this.selectedBlockIdsFinal
    return this.blockComponents
      .filter((component) => selectedIds.has(component.id))
      .map((component) => component.label)
  }

  get selectedGroupLabels() {
    return this.drawnGroupComponents
      .filter((component) => this.selectState.selectedGroupIds.has(component.id))
      .map((component) => component.label)
  }

  getMapObjDataText(format: MapObjDataFormat = this.config.mapObjDataFormat) {
    return mapBlockDataTextBuild(this.data, format)
  }

  updateMapObjData() {
    this.config.mapObjData = this.getMapObjDataText()
  }

  commitGeometryChange() {
    this.updateMapObjData()
    this.rebuildSelectionSpatialIndex()
  }

  rebuildSelectionSpatialIndex() {
    rebuildSelectionSpatialIndexAction(this)
  }

  getSelectionCandidateBlockComponents(box: GridBoxRange) {
    return getSelectionCandidateBlockComponentsAction(this, box)
  }

  // ---------- the data: loading, saving, and every change, which undo covers ----------

  // a map loaded: the history starts again, and the map counts as saved
  setData(data: unknown) {
    this.data = mapBlockDataNormalize(data)
    this.clearEditSelection()
    this.closePropEditor()
    this.clearSelection()
    this.history.undoList = []
    this.history.redoList = []
    this.dataTextSaved = mapBlockDataTextBuild(this.data, 'tight')
    this.editState.densityHalve.isAsked = false
    this.editState.message = ''
    this.treeState.bindPick = null
    this.treeState.closedById = {}
    noteSelectionClearAction(this)
    this.commitGeometryChange()
  }

  // the data as it is now is what is saved (after a write of its owner succeeded)
  markSaved(text = this.dataTextTight) {
    this.dataTextSaved = text
  }

  // the state before a change, kept for undo; a new change drops what could be redone
  historyCheckpoint(textBefore = mapBlockDataTextBuild(this.data, 'tight')) {
    this.history.undoList.push(textBefore)
    if (this.history.undoList.length > historyLengthMax) this.history.undoList.shift()
    this.history.redoList = []
  }

  // a change of the data, and what depends on the geometry rebuilt. only a change that changed
  // something is kept for undo: a click ending a drag that went nowhere leaves no step
  dataChange(change: () => void) {
    const textBefore = mapBlockDataTextBuild(this.data, 'tight')
    change()
    if (mapBlockDataTextBuild(this.data, 'tight') !== textBefore) this.historyCheckpoint(textBefore)
    this.commitGeometryChange()
  }

  // the whole map replaced by another, as ONE change that undo takes back: what writes a map from
  // outside the gestures of the editor (an assistant, a script). what is selected and no longer
  // exists is let go; the same map again changes nothing and leaves no step
  dataReplace(data: unknown) {
    const textBefore = mapBlockDataTextBuild(this.data, 'tight')
    const textNext = mapBlockDataTextBuild(mapBlockDataNormalize(data), 'tight')
    if (textNext === textBefore) return { code: 0, data: { isChanged: false } }
    this.cancelEditGesture()
    this.historyCheckpoint(textBefore)
    this.dataRestore(textNext)
    return { code: 0, data: { isChanged: true } }
  }

  undo() {
    const text = this.history.undoList.pop()
    if (text === undefined) return { code: -1, message: 'Nothing to undo' }
    this.history.redoList.push(mapBlockDataTextBuild(this.data, 'tight'))
    this.dataRestore(text)
    return { code: 0 }
  }

  redo() {
    const text = this.history.redoList.pop()
    if (text === undefined) return { code: -1, message: 'Nothing to redo' }
    this.history.undoList.push(mapBlockDataTextBuild(this.data, 'tight'))
    this.dataRestore(text)
    return { code: 0 }
  }

  // a state of the history put back; what is selected and no longer exists is let go
  private dataRestore(text: string) {
    this.data = mapBlockDataNormalize(JSON.parse(text))
    const componentById = this.componentById
    const drawnById = this.drawnById
    for (const componentId of Array.from(this.selectState.selectedBlockIds)) if (!drawnById.has(componentId)) this.selectState.selectedBlockIds.delete(componentId)
    for (const componentId of Array.from(this.selectState.selectedGroupIds)) if (!drawnById.has(componentId)) this.selectState.selectedGroupIds.delete(componentId)
    for (const componentId of Array.from(this.editMultiSelectionState.selectedComponentIds)) if (!componentById.has(componentId)) this.editMultiSelectionState.selectedComponentIds.delete(componentId)
    if (this.editState.selectedComponentId && !componentById.has(this.editState.selectedComponentId)) this.editState.selectedComponentId = null
    if (this.editPropEditorState.componentId && !componentById.has(this.editPropEditorState.componentId)) this.closePropEditor()
    if (this.editPropEditorState.noteId && !noteGetAction(this, this.editPropEditorState.noteId)) this.closePropEditor()
    if (this.editState.note.selectedId && !noteGetAction(this, this.editState.note.selectedId)) noteSelectionClearAction(this)
    this.editState.densityHalve.isAsked = false
    this.editState.message = ''
    if (this.treeState.bindPick && !componentById.has(this.treeState.bindPick.transformId)) this.treeState.bindPick = null
    this.commitGeometryChange()
  }

  setEditMessage(message: string) {
    this.editState.message = message
  }

  setMapObjDataFormat(format: MapObjDataFormat) {
    this.config.mapObjDataFormat = format
    this.updateMapObjData()
  }

  setMode(mode: MapBlockMode) {
    this.config.mode = mode
    if (mode !== 'edit') this.cancelEditGesture()
  }

  setEditTool(tool: EditTool) {
    if (this.editState.tool === tool) return
    this.cancelEditGesture()
    this.editState.tool = tool
    this.editState.message = ''
  }

  // whatever the edit mode was in the middle of, given up
  cancelEditGesture() {
    cancelPolygonDrawAction(this)
    cancelRectCreateDragAction(this)
    cancelPolygonPointDragAction(this)
    lineDrawCancelAction(this)
    noteDragClearAction(this)
    noteTextEditCancelAction(this)
    this.treeState.bindPick = null
  }

  updateGridDisplayRange(key: GridDisplayRangeKey, delta: number) {
    const grid = this.data.grid
    const valueNext = grid[key] + delta
    const valueChanged = key === 'rowStart' ? Math.min(valueNext, grid.rowEnd)
      : key === 'rowEnd' ? Math.max(valueNext, grid.rowStart)
        : key === 'colStart' ? Math.min(valueNext, grid.colEnd)
          : Math.max(valueNext, grid.colStart)
    if (valueChanged === grid[key]) return

    this.historyCheckpoint()
    grid[key] = valueChanged
    this.updateMapObjData()
  }

  setMapConfigValue(propertyPath: string, valueNextRaw: unknown) {
    if (propertyPath === 'config.mode') {
      if (valueNextRaw !== 'display' && valueNextRaw !== 'select' && valueNextRaw !== 'edit') return { code: -1, message: 'Unsupported mode' }
      this.setMode(valueNextRaw)
      return { code: 0 }
    }

    // the name of the map (its label): a change like any other, one step of undo, kept by Save
    if (propertyPath === 'label') {
      const label = String(valueNextRaw ?? '').trim()
      if (!label) return { code: -1, message: mapBlockWord('A map needs a name') }
      this.dataChange(() => {
        this.data.label = label
      })
      return { code: 0 }
    }

    const view = this.data.view

    if (propertyPath === 'view.mapWidthMax') {
      const valueNext = Math.round(Number(valueNextRaw))
      if (!Number.isFinite(valueNext)) return { code: -1, message: 'Map width must be a number' }
      this.historyCheckpoint()
      view.mapWidthMax = Math.max(MAP_BLOCK_MAP_WIDTH_MIN, Math.min(MAP_BLOCK_MAP_WIDTH_MAX, valueNext))
      this.updateMapObjData()
      return { code: 0 }
    }

    if (propertyPath === 'grid.cellAspectRatio.width' || propertyPath === 'grid.cellAspectRatio.height') {
      const valueNext = Number(valueNextRaw)
      if (!Number.isFinite(valueNext)) return { code: -1, message: 'Aspect ratio must be a number' }
      const valueSafe = Math.max(0.2, Math.min(2.5, valueNext))
      this.historyCheckpoint()
      if (propertyPath === 'grid.cellAspectRatio.width') this.data.grid.cellAspectRatio.width = valueSafe
      if (propertyPath === 'grid.cellAspectRatio.height') this.data.grid.cellAspectRatio.height = valueSafe
      this.updateMapObjData()
      return { code: 0 }
    }

    if (propertyPath === 'view.backgroundColor') {
      this.historyCheckpoint()
      view.backgroundColor = colorValueNormalize(valueNextRaw, view.backgroundColor ?? MAP_BLOCK_VIEW_DEFAULT.backgroundColor)
      this.updateMapObjData()
      return { code: 0 }
    }

    if (propertyPath === 'view.labelSize') {
      const valueNext = Number(valueNextRaw)
      if (!Number.isFinite(valueNext) || valueNext < 0) return { code: -1, message: 'Label size is a number of cells, 0 or more' }
      this.dataChange(() => {
        if (valueNext === 0) delete view.labelSize
        else view.labelSize = Math.min(MAP_BLOCK_LENGTH_MAX, Math.round(valueNext * 1000) / 1000)
      })
      return { code: 0 }
    }

    if (propertyPath === 'view.isLegendShown') {
      this.dataChange(() => {
        if (Boolean(valueNextRaw)) view.isLegendShown = true
        else delete view.isLegendShown
      })
      return { code: 0 }
    }

    // a value of a style: style.{styleId}.{key}
    if (propertyPath.startsWith('style.')) {
      const [, styleId, key] = propertyPath.split('.')
      return styleValueSetAction(this, styleId, key as StyleValueKey, valueNextRaw)
    }

    if (propertyPath.startsWith('view.groupGreyed.')) {
      const groupId = propertyPath.replace(/^view\.groupGreyed\./, '')
      if (!this.groupComponents.some((group) => group.id === groupId)) return { code: -1, message: 'Group is not found' }
      const groupGreyedIdSet = new Set(view.groupGreyedIdList ?? [])
      if (Boolean(valueNextRaw)) groupGreyedIdSet.add(groupId)
      else groupGreyedIdSet.delete(groupId)
      this.historyCheckpoint()
      view.groupGreyedIdList = this.groupComponents.map((group) => group.id).filter((groupIdItem) => groupGreyedIdSet.has(groupIdItem))
      this.updateMapObjData()
      return { code: 0 }
    }

    return { code: -1, message: `Unknown map config property: ${propertyPath}` }
  }

  handleMapConfigEditorEvent(eventType: string, eventData: Record<string, unknown> = {}) {
    if (eventType === 'levelTopSelect') {
      this.mapConfigEditorState.levelTopSelectedId = typeof eventData.levelId === 'string' ? eventData.levelId : this.mapConfigEditorState.levelTopSelectedId
      return { code: 0 }
    }

    if (eventType === 'groupToggle') {
      const path = typeof eventData.groupPath === 'string' ? eventData.groupPath : null
      if (!path) return { code: -1, message: 'groupPath is required' }
      this.mapConfigEditorState.groupCollapsedByPath[path] = !this.mapConfigEditorState.groupCollapsedByPath[path]
      return { code: 0 }
    }

    // the cross before the name of a style
    if (eventType === 'propertyDirectItemAction') {
      const styleId = this.styleList.find((style) => eventData.itemId === `style.${style.id}`)?.id
      if (!styleId || eventData.actionId !== 'delete') return { code: -1, message: 'Unknown action' }
      return this.styleDelete(styleId)
    }

    if (eventType !== 'propertyChangeAttempt') return { code: -1, message: `Unknown editor event: ${eventType}` }
    const propertyPath = typeof eventData.propertyPath === 'string' ? eventData.propertyPath : null
    if (!propertyPath) return { code: -1, message: 'propertyPath is required' }
    return this.setMapConfigValue(propertyPath, eventData.valueNext)
  }

  // ---------- styles and notes (MapBlockStoreLook.ts, doc/map-block-style.md) ----------

  styleCreate() {
    const result = styleCreateAction(this)
    if (result.code === 0) this.mapConfigEditorState.levelTopSelectedId = 'style'
    return result
  }

  styleDelete(styleId: string) {
    return styleDeleteAction(this, styleId)
  }

  styleValueSet(styleId: string, key: StyleValueKey, value: unknown) {
    return styleValueSetAction(this, styleId, key, value)
  }

  setComponentStyle(componentId: string, styleId: string) {
    return componentStyleSetAction(this, componentId, styleId)
  }

  setComponentLabelDirection(componentId: string, direction: string) {
    return componentLabelDirectionSetAction(this, componentId, direction)
  }

  createNoteAt(pointerGridRow: number, pointerGridCol: number) {
    const result = noteCreateAtAction(this, pointerGridRow, pointerGridCol)
    // a note is made by one click: the tool Select is back for what follows (moving it, typing)
    if (result.code === 0) this.editState.tool = 'select'
    return result
  }

  selectNote(noteId: string) {
    return noteSelectAction(this, noteId)
  }

  deleteNote(noteId: string) {
    return noteDeleteAction(this, noteId)
  }

  setNoteValue(noteId: string, key: NoteValueKey, value: unknown) {
    return noteValueSetAction(this, noteId, key, value)
  }

  beginNoteTextEdit(noteId: string) {
    return noteTextEditBeginAction(this, noteId)
  }

  commitNoteTextEdit(noteId: string, text: string) {
    const result = noteTextEditCommitAction(this, noteId, text)
    this.editState.message = result.code === 0 ? '' : result.message ?? ''
    return result
  }

  cancelNoteTextEdit() {
    noteTextEditCancelAction(this)
  }

  beginNoteDrag(noteId: string, pointerGridRow: number, pointerGridCol: number) {
    noteDragBeginAction(this, noteId, pointerGridRow, pointerGridCol)
  }

  updateNoteDrag(pointerGridRow: number, pointerGridCol: number) {
    noteDragUpdateAction(this, pointerGridRow, pointerGridCol)
  }

  commitNoteDrag() {
    return noteDragCommitAction(this)
  }

  cancelNoteDrag() {
    noteDragClearAction(this)
  }

  // the properties of a note in the popup of the properties, beside it
  toggleNotePropEditor(noteId: string, anchorRect: ViewRect, viewportSize: ViewSize, boundaryRect?: ViewRect) {
    if (!noteGetAction(this, noteId)) return { code: -1, message: 'Note not found' }
    const editorState = this.editPropEditorState
    if (editorState.isShown && editorState.noteId === noteId) {
      this.closePropEditor()
      return { code: 0 }
    }
    this.selectNote(noteId)
    editorState.isShown = true
    editorState.componentId = null
    editorState.noteId = noteId
    editorState.pos = chooseAnchoredPopupPos(anchorRect, editorState.popupSize, boundaryRect ?? rectFromViewportSize(viewportSize))
    editorState.drag.isDragging = false
    return { code: 0 }
  }

  // every cell split into 2 x 2 cells: exact, and undone exactly by halving
  increaseGridDensity() {
    this.dataChange(() => {
      const grid = this.data.grid
      grid.rowStart = gridLineDouble(grid.rowStart)
      grid.rowEnd = gridLineDouble(grid.rowEnd + 1) - 1
      grid.colStart = gridLineDouble(grid.colStart)
      grid.colEnd = gridLineDouble(grid.colEnd + 1) - 1
      for (const component of this.data.compList) {
        if (component.kind === 'transform') {
          transformDensityScale(component, 2)
          continue
        }
        if (component.kind === 'line') {
          lineDensityScale(component, 2)
          continue
        }
        // a group that only holds has no shape
        if (!component.shape) continue
        component.shape = shapeDensityDouble(component.shape)
        compLabelAtMap(component, ([row, col]) => [gridLineDouble(row), gridLineDouble(col)])
      }
      lookDensityScale(this, 2)
      this.editState.densityHalve.isAsked = false
    })
  }

  // the shapes that halving would change, since they do not lie on the coarser lines
  get densityHalveChangedComponents() {
    return this.data.compList.filter((component) => {
      if (component.kind === 'line') return !lineDensityIsHalvable(component)
      const shape = compShapeGet(component)
      return shape !== null && !shapeDensityIsHalvable(shape)
    })
  }

  get isDensityHalveExact() {
    const grid = this.data.grid
    return this.densityHalveChangedComponents.length === 0
      && gridLineIsHalvable(grid.rowStart) && gridLineIsHalvable(grid.rowEnd + 1)
      && gridLineIsHalvable(grid.colStart) && gridLineIsHalvable(grid.colEnd + 1)
  }

  // every 2 x 2 cells merged into one. a map whose shapes all lie on the coarser lines is halved
  // exactly; otherwise the shapes that would change are named first, and halved only when
  // the user insists (isForced): a rectangle then grows to the coarser lines, a polygon's points
  // move to the nearest ones
  decreaseGridDensity(isForced = false) {
    if (!this.isDensityHalveExact && !isForced) {
      this.editState.densityHalve.isAsked = true
      this.editState.densityHalve.componentLabelList = this.densityHalveChangedComponents.map((component) => component.label || component.id)
      return { code: -2, message: 'Halving the density would change some shapes' }
    }
    this.editState.densityHalve.isAsked = false
    // halving may make two key points one: the indexes of the selected ones would name others
    linePointSelectClearAction(this)
    const polygonLostLabelList: string[] = []
    this.dataChange(() => {
      const grid = this.data.grid
      grid.rowStart = gridLineHalve(grid.rowStart, 'start')
      grid.rowEnd = Math.max(grid.rowStart, gridLineHalve(grid.rowEnd + 1, 'end') - 1)
      grid.colStart = gridLineHalve(grid.colStart, 'start')
      grid.colEnd = Math.max(grid.colStart, gridLineHalve(grid.colEnd + 1, 'end') - 1)

      for (const component of this.data.compList) {
        if (component.kind === 'transform') {
          transformDensityScale(component, 0.5)
          continue
        }
        if (component.kind === 'line') {
          lineDensityScale(component, 0.5)
          continue
        }
        if (!component.shape) continue
        const shapeHalved = shapeDensityHalve(component.shape)
        if (!shapeHalved) {
          // a polygon too small for the coarser grid keeps the cells it covers at most
          polygonLostLabelList.push(component.label || component.id)
          component.shape = { type: 'rect', ...shapeDensityHalve({ type: 'rect', ...shapeCellRectGet(component.shape)! })! } as MapBlockShape
          continue
        }
        if (shapeIsRect(shapeHalved)) {
          // the grid's own clamp, as before: a shape is never wider than the grid
          shapeHalved.rowStart = Math.max(grid.rowStart, shapeHalved.rowStart)
          shapeHalved.rowEnd = Math.min(grid.rowEnd, Math.max(shapeHalved.rowStart, shapeHalved.rowEnd))
          shapeHalved.colStart = Math.max(grid.colStart, shapeHalved.colStart)
          shapeHalved.colEnd = Math.min(grid.colEnd, Math.max(shapeHalved.colStart, shapeHalved.colEnd))
        }
        component.shape = shapeHalved
        compLabelAtMap(component, ([row, col]) => [(row + 1) / 2, (col + 1) / 2])
      }
      lookDensityScale(this, 0.5)
    })
    this.editState.message = polygonLostLabelList.length ? `Too small for the coarser grid, made rectangles: ${polygonLostLabelList.join(', ')}` : ''
    return { code: 0 }
  }

  decreaseGridDensityCancel() {
    this.editState.densityHalve.isAsked = false
  }

  renameComponent(componentId: string, label: string) {
    const labelNext = label.trim()
    if (!labelNext) return { code: -1, message: 'Name is required' }
    const component = this.componentById.get(componentId)
    if (!component) return { code: -1, message: 'Component not found' }
    if (component.label === labelNext) return { code: 0 }
    this.historyCheckpoint()
    component.label = labelNext
    this.updateMapObjData()
    return { code: 0 }
  }

  // a component deleted. what a group held takes its place in the group holding it (or at the top
  // level): a group deleted lets go of what it holds, it does not take it along. a transform bound
  // to what is deleted stays, bound to nothing, and says so in the tree
  deleteComponent(componentId: string) {
    const component = this.componentById.get(componentId)
    if (!component) return { code: -1, message: 'Component not found' }
    const childIdList = component.kind === 'group' ? this.tree.childIdListById.get(componentId) ?? [] : []
    this.dataChange(() => {
      this.data.compList = this.data.compList
        .filter((componentItem) => componentItem.id !== componentId)
        .map((componentItem) => {
          if (componentItem.kind !== 'group' || !componentItem.childIdList.includes(componentId)) return componentItem
          return { ...componentItem, childIdList: componentItem.childIdList.flatMap((childId) => (childId === componentId ? childIdList : [childId])) }
        })
      this.data.view.groupGreyedIdList = this.data.view.groupGreyedIdList.filter((groupId) => groupId !== componentId)
    })
    this.selectionForget([componentId])
    return { code: 0 }
  }

  // a component deleted with everything held under it
  deleteComponentWithContent(componentId: string) {
    if (!this.componentById.has(componentId)) return { code: -1, message: 'Component not found' }
    const idSet = new Set(treeSubtreeIdListGet(this.tree, componentId))
    this.dataChange(() => {
      this.data.compList = this.data.compList
        .filter((componentItem) => !idSet.has(componentItem.id))
        .map((componentItem) => {
          if (componentItem.kind !== 'group' || !componentItem.childIdList.some((childId) => idSet.has(childId))) return componentItem
          return { ...componentItem, childIdList: componentItem.childIdList.filter((childId) => !idSet.has(childId)) }
        })
      this.data.view.groupGreyedIdList = this.data.view.groupGreyedIdList.filter((groupId) => !idSet.has(groupId))
    })
    this.selectionForget([...idSet])
    return { code: 0 }
  }

  // what is selected and no longer drawn or no longer on the map is let go
  private selectionForget(componentIdList: readonly string[]) {
    const drawnById = this.drawnById
    for (const blockId of Array.from(this.selectState.selectedBlockIds)) if (!drawnById.has(blockId)) this.selectState.selectedBlockIds.delete(blockId)
    for (const groupId of Array.from(this.selectState.selectedGroupIds)) if (!drawnById.has(groupId)) this.selectState.selectedGroupIds.delete(groupId)
    for (const componentId of componentIdList) {
      if (this.editState.selectedComponentId === componentId) this.editState.selectedComponentId = null
      this.editMultiSelectionState.selectedComponentIds.delete(componentId)
      if (this.editPropEditorState.componentId === componentId) this.closePropEditor()
      if (this.treeState.bindPick?.transformId === componentId) this.treeState.bindPick = null
    }
  }

  // a new component on the map, selected at once; it takes a name of its kind not taken yet
  createComponent(kind: 'block' | 'group', shape: MapBlockShape) {
    const component = {
      id: componentIdNew(this.componentById),
      kind,
      label: componentLabelNew(kind, this.data.compList),
      shape,
      ...(kind === 'group' ? { childIdList: [] } : {}),
    } as MapBlockComp
    this.dataChange(() => {
      this.data.compList.push(component)
    })
    this.selectEditComponent(component.id)
    return { code: 0, data: { componentId: component.id } }
  }

  // a block or a group of one cell (a group: two, as a label needs room) where the user asked
  createComponentAt(kind: 'block' | 'group', pointerGridRow: number, pointerGridCol: number) {
    const grid = this.data.grid
    const row = Math.min(grid.rowEnd, Math.max(grid.rowStart, Math.floor(pointerGridRow)))
    const col = Math.min(grid.colEnd, Math.max(grid.colStart, Math.floor(pointerGridCol)))
    const colEnd = kind === 'group' ? Math.min(grid.colEnd, col + 1) : col
    return this.createComponent(kind, { type: 'rect', rowStart: row, rowEnd: row, colStart: col, colEnd })
  }

  // a rectangle as a polygon of its four corners, whose points can then be moved one by one;
  // a polygon that is a rectangle back to a rectangle, whose edges can be dragged
  convertComponentShape(componentId: string, shapeType: 'rect' | 'polygon') {
    const component = this.componentById.get(componentId)
    if (!component) return { code: -1, message: 'Component not found' }
    if (component.shape.type === shapeType) return { code: 0 }
    if (shapeType === 'polygon') {
      this.dataChange(() => {
        component.shape = shapePolygonBuild(shapePointListGet(component.shape))
      })
      return { code: 0 }
    }
    const shapeRect = shapePolygonToRect(component.shape)
    if (!shapeRect) return { code: -1, message: 'Only a polygon of four right angles can become a rectangle' }
    this.dataChange(() => {
      component.shape = shapeRect
    })
    return { code: 0 }
  }

  // a block moved into a group (or out of every group: groupId '')
  setComponentGroup(componentId: string, groupId: string) {
    const component = this.componentById.get(componentId)
    if (!component || component.kind !== 'block') return { code: -1, message: 'Block not found' }
    const groupTarget = groupId ? this.componentById.get(groupId) : null
    if (groupId && groupTarget?.kind !== 'group') return { code: -1, message: 'Group not found' }
    if ((this.tree.parentIdById.get(componentId) ?? '') === groupId) return { code: 0 }
    this.dataChange(() => {
      for (const group of this.groupComponents) {
        if (group.childIdList.includes(componentId)) group.childIdList = group.childIdList.filter((childId) => childId !== componentId)
      }
      if (groupTarget?.kind === 'group') groupTarget.childIdList = [...groupTarget.childIdList, componentId]
    })
    return { code: 0 }
  }

  isBlockSelectedFinal(componentId: string) {
    return this.selectedBlockIdsFinal.has(componentId)
  }

  // ---------- the selection of the mode select (doc/map-block-select.md) ----------

  mergeSelectionIds(currentIds: Iterable<string>, selectedIds: Iterable<string>, operation: SelectionOperation) {
    if (operation === 'replace') return new Set(selectedIds)

    const mergedIds = new Set(currentIds)
    for (const selectedId of selectedIds) {
      if (operation === 'toggle' && mergedIds.has(selectedId)) {
        mergedIds.delete(selectedId)
      } else {
        mergedIds.add(selectedId)
      }
    }
    return mergedIds
  }

  getSelectComponentBlockIds(componentId: string) {
    const component = this.drawnById.get(componentId)
    if (!component) return []
    if (component.kind === 'block') return [component.id]
    if (component.kind === 'group') {
      return component.childIdList.filter((childId) => this.drawnById.get(childId)?.kind === 'block')
    }
    return []
  }

  applySelectComponentOperation(componentId: string, operation: SelectionOperation, isGroupCollapseEnabled = false) {
    const component = this.drawnById.get(componentId)
    if (operation === 'add' && component?.kind === 'block') {
      this.selectState.selectedBlockIds.add(componentId)
      return
    }
    const selectedIds = this.getSelectComponentBlockIds(componentId)
    const mergedIds = this.mergeSelectionIds(this.selectedBlockIdsFinal, selectedIds, operation)
    this.setSelectionByBlockIds(mergedIds, isGroupCollapseEnabled)
  }

  addSelectGroupBlocks(componentId: string) {
    const selectedIds = this.getSelectComponentBlockIds(componentId)
    const mergedIds = this.mergeSelectionIds(this.selectedBlockIdsFinal, selectedIds, 'add')
    this.setSelectionByBlockIds(mergedIds, true)
  }

  applySelectGroupToggleOperation(componentId: string) {
    const selectedIds = this.getSelectComponentBlockIds(componentId)
    const mergedIds = new Set(this.selectedBlockIdsFinal)
    if (this.selectState.selectedGroupIds.has(componentId)) {
      for (const selectedId of selectedIds) mergedIds.delete(selectedId)
    } else {
      for (const selectedId of selectedIds) mergedIds.add(selectedId)
    }
    this.setSelectionByBlockIds(mergedIds, true)
  }

  toggleBlockSelection(componentId: string) {
    const group = this.groupByBlockId.get(componentId)
    if (group?.kind === 'group' && this.selectState.selectedGroupIds.has(group.id) && this.selectState.selectedBlockIds.has(componentId)) {
      this.selectState.selectedGroupIds.delete(group.id)
      for (const childId of group.childIdList) {
        if (childId === componentId) {
          this.selectState.selectedBlockIds.delete(childId)
        } else {
          this.selectState.selectedBlockIds.add(childId)
        }
      }
      return
    }

    const isSelectedInternal = this.selectState.selectedBlockIds.has(componentId)
    if (isSelectedInternal) {
      this.selectState.selectedBlockIds.delete(componentId)
    } else {
      this.selectState.selectedBlockIds.add(componentId)
      if (group?.kind === 'group' && group.childIdList.every((childId) => this.selectState.selectedBlockIds.has(childId))) {
        this.selectState.selectedGroupIds.add(group.id)
      }
    }
  }

  toggleGroupSelection(componentId: string) {
    if (this.selectState.selectedGroupIds.has(componentId)) {
      const group = this.drawnById.get(componentId)
      if (group?.kind === 'group') {
        const areAllChildrenSelectedInternal = group.childIdList.every((childId) => this.selectState.selectedBlockIds.has(childId))
        if (areAllChildrenSelectedInternal) {
          for (const childId of group.childIdList) {
            this.selectState.selectedBlockIds.delete(childId)
          }
        }
      }
      this.selectState.selectedGroupIds.delete(componentId)
    } else {
      this.selectState.selectedGroupIds.add(componentId)
    }
  }

  clearSelection() {
    this.selectState.selectedBlockIds.clear()
    this.selectState.selectedGroupIds.clear()
  }

  setSelectionByBlockIds(blockIds: Iterable<string>, isGroupCollapseEnabled = true) {
    this.selectState.selectedBlockIds.clear()
    this.selectState.selectedGroupIds.clear()
    for (const blockId of blockIds) {
      const component = this.drawnById.get(blockId)
      if (component?.kind === 'block') this.selectState.selectedBlockIds.add(blockId)
    }
    if (!isGroupCollapseEnabled) return
    for (const group of this.drawnGroupComponents) {
      if (group.childIdList.every((childId) => this.selectState.selectedBlockIds.has(childId))) {
        this.selectState.selectedGroupIds.add(group.id)
        for (const childId of group.childIdList) {
          this.selectState.selectedBlockIds.delete(childId)
        }
      }
    }
  }

  beginSelectRectDrag(pointerGridRow: number, pointerGridCol: number, operation: SelectionOperation = 'replace') {
    beginSelectRectDragAction(this, pointerGridRow, pointerGridCol, operation)
  }

  updateSelectRectDrag(pointerGridRow: number, pointerGridCol: number) {
    updateSelectRectDragAction(this, pointerGridRow, pointerGridCol)
  }

  commitSelectRectDrag() {
    return commitSelectRectDragAction(this)
  }

  cancelSelectRectDrag() {
    cancelSelectRectDragAction(this)
  }

  clearSelectRectDrag() {
    clearSelectRectDragAction(this)
  }

  beginSelectMoveDrag(componentId: string, pointerGridRow: number, pointerGridCol: number) {
    beginSelectMoveDragAction(this, componentId, pointerGridRow, pointerGridCol)
  }

  updateSelectMoveDrag(pointerGridRow: number, pointerGridCol: number) {
    updateSelectMoveDragAction(this, pointerGridRow, pointerGridCol)
  }

  commitSelectMoveDrag() {
    return commitSelectMoveDragAction(this)
  }

  cancelSelectMoveDrag() {
    cancelSelectMoveDragAction(this)
  }

  clearSelectMoveDrag() {
    clearSelectMoveDragAction(this)
  }

  // ---------- the edit mode (doc/map-block-edit.md) ----------

  selectEditComponent(componentId: string) {
    this.editState.selectionMode = 'single'
    this.editState.selectedComponentId = componentId
    this.clearEditMultiSelection()
    // a line selected again (a click on it): none of its key points
    linePointSelectClearAction(this)
    // a block and a note are never selected together
    noteSelectionClearAction(this)
  }

  getEditSelectionIds() {
    if (this.editState.selectionMode === 'multi') return new Set(this.editMultiSelectionState.selectedComponentIds)
    return this.editState.selectedComponentId ? new Set([this.editState.selectedComponentId]) : new Set<string>()
  }

  setEditSelectionByComponentIds(componentIds: Iterable<string>) {
    const componentIdList = Array.from(new Set(componentIds)).filter((componentId) => this.componentById.has(componentId))
    if (componentIdList.length === 0) {
      this.clearEditSelection()
      return
    }
    if (componentIdList.length === 1) {
      this.selectEditComponent(componentIdList[0])
      return
    }
    this.editState.selectionMode = 'multi'
    this.editState.selectedComponentId = null
    noteSelectionClearAction(this)
    this.editMultiSelectionState.selectedComponentIds.clear()
    componentIdList.forEach((componentId) => this.editMultiSelectionState.selectedComponentIds.add(componentId))
  }

  selectEditComponentWithOperation(componentId: string, operation: SelectionOperation = 'replace') {
    if (operation === 'replace') {
      this.selectEditComponent(componentId)
      return
    }
    if (this.componentById.get(componentId)?.kind !== 'block') return
    const mergedIds = this.mergeSelectionIds(this.getEditSelectionIds(), [componentId], operation)
    this.setEditSelectionByComponentIds(mergedIds)
  }

  clearEditSelection() {
    this.editState.selectionMode = 'single'
    this.editState.selectedComponentId = null
    this.clearEditMultiSelection()
    linePointSelectClearAction(this)
    noteSelectionClearAction(this)
  }

  // the properties of a block, in a popup beside it: inside boundaryRect when given (the column
  // of the editor, so that a side panel of the page does not cover it), else the viewport
  toggleBlockPropEditor(componentId: string, anchorRect: ViewRect, viewportSize: ViewSize, boundaryRect?: ViewRect) {
    const component = this.componentById.get(componentId)
    if (!component || component.kind !== 'block') return { code: -1, message: 'Block component not found' }
    const editorState = this.editPropEditorState
    if (editorState.isShown && editorState.componentId === componentId) {
      this.closePropEditor()
      return { code: 0 }
    }
    this.selectEditComponent(componentId)
    editorState.isShown = true
    editorState.noteId = null
    editorState.componentId = componentId
    editorState.pos = chooseAnchoredPopupPos(anchorRect, editorState.popupSize, boundaryRect ?? rectFromViewportSize(viewportSize))
    editorState.drag.isDragging = false
    return { code: 0 }
  }

  // the properties of any component (a group, a transform: from its row in the tree), in the same
  // popup, beside what was clicked
  toggleCompPropEditor(componentId: string, anchorRect: ViewRect, viewportSize: ViewSize, boundaryRect?: ViewRect) {
    if (!this.componentById.has(componentId)) return { code: -1, message: 'Component not found' }
    const editorState = this.editPropEditorState
    if (editorState.isShown && editorState.componentId === componentId) {
      this.closePropEditor()
      return { code: 0 }
    }
    if (!this.getEditSelectionIds().has(componentId)) this.selectEditComponent(componentId)
    editorState.isShown = true
    editorState.noteId = null
    editorState.componentId = componentId
    editorState.pos = chooseAnchoredPopupPos(anchorRect, editorState.popupSize, boundaryRect ?? rectFromViewportSize(viewportSize))
    editorState.drag.isDragging = false
    return { code: 0 }
  }

  closePropEditor() {
    this.editPropEditorState.isShown = false
    this.editPropEditorState.componentId = null
    this.editPropEditorState.noteId = null
    this.editPropEditorState.drag.isDragging = false
  }

  beginPropEditorDrag(x: number, y: number) {
    beginPropEditorDragAction(this, x, y)
  }

  movePropEditorDrag(x: number, y: number) {
    movePropEditorDragAction(this, x, y)
  }

  endPropEditorDrag() {
    endPropEditorDragAction(this)
  }

  setComponentColor(componentId: string, color: string) {
    const component = this.componentById.get(componentId)
    if (!component) return { code: -1, message: 'Component not found' }
    // the group as the map's data has it: the one drawn may be a copy naming the blocks drawn
    const group = component.kind === 'block' ? this.componentById.get(this.groupByBlockId.get(componentId)?.id ?? '') : component
    if (!group || group.kind !== 'group') return { code: -1, message: 'Put the block in a group first: the color is the group\'s' }
    const colorNext = color.trim()
    if (!colorNext) return { code: -1, message: 'Color is required' }
    if (group.color === colorNext) return { code: 0 }
    this.historyCheckpoint()
    group.color = colorNext
    this.updateMapObjData()
    return { code: 0 }
  }

  setComponentRectValue(componentId: string, key: Extract<PropEditorPropertyKey, 'range.rowStart' | 'range.rowEnd' | 'range.colStart' | 'range.colEnd'>, valueNextRaw: unknown) {
    const component = this.componentById.get(componentId)
    if (!component || !shapeIsRect(component.shape)) return { code: -1, message: 'Selected component is not rectangular' }
    const valueNext = Math.round(Number(valueNextRaw))
    if (!Number.isFinite(valueNext)) return { code: -1, message: 'Value must be a number' }
    const rangeNext = rectNormalize(component.shape)
    if (key === 'range.rowStart') rangeNext.rowStart = Math.min(Math.max(this.data.grid.rowStart, valueNext), rangeNext.rowEnd)
    if (key === 'range.rowEnd') rangeNext.rowEnd = Math.max(Math.min(this.data.grid.rowEnd, valueNext), rangeNext.rowStart)
    if (key === 'range.colStart') rangeNext.colStart = Math.min(Math.max(this.data.grid.colStart, valueNext), rangeNext.colEnd)
    if (key === 'range.colEnd') rangeNext.colEnd = Math.max(Math.min(this.data.grid.colEnd, valueNext), rangeNext.colStart)
    this.dataChange(() => {
      component.shape = { type: 'rect', ...rangeNext }
    })
    return { code: 0 }
  }

  setComponentPropEditorValue(componentId: string, propertyPath: string, valueNext: unknown) {
    if (propertyPath === 'label') return this.renameComponent(componentId, String(valueNext))
    if (propertyPath === 'isShown') return this.setComponentHidden(componentId, !valueNext)
    if (propertyPath === 'classList') return compClassListSetAction(this, componentId, String(valueNext ?? ''))
    if (propertyPath === 'isClosed') return lineClosedSetAction(this, componentId, Boolean(valueNext))
    if (propertyPath === 'isDrawn') return groupDrawnSetAction(this, componentId, Boolean(valueNext))
    if (this.componentById.get(componentId)?.kind === 'transform') return this.setTransformValue(componentId, propertyPath, valueNext)
    if (propertyPath === 'color') return this.setComponentColor(componentId, String(valueNext))
    if (propertyPath === 'group') return this.setComponentGroup(componentId, String(valueNext ?? ''))
    if (propertyPath === 'style') return this.setComponentStyle(componentId, String(valueNext ?? ''))
    if (propertyPath === 'labelDirection') return this.setComponentLabelDirection(componentId, String(valueNext ?? ''))
    if (propertyPath === 'range.rowStart' || propertyPath === 'range.rowEnd' || propertyPath === 'range.colStart' || propertyPath === 'range.colEnd') {
      return this.setComponentRectValue(componentId, propertyPath, valueNext)
    }
    return { code: -1, message: `Unknown property: ${propertyPath}` }
  }

  handlePropEditorEvent(eventType: string, eventData: Record<string, unknown> = {}) {
    if (eventType === 'levelTopSelect') {
      this.editPropEditorState.levelTopSelectedId = typeof eventData.levelId === 'string' ? eventData.levelId : this.editPropEditorState.levelTopSelectedId
      return { code: 0 }
    }

    if (eventType === 'groupToggle') {
      const path = typeof eventData.groupPath === 'string' ? eventData.groupPath : null
      if (!path) return { code: -1, message: 'groupPath is required' }
      this.editPropEditorState.groupCollapsedByPath[path] = !this.editPropEditorState.groupCollapsedByPath[path]
      return { code: 0 }
    }

    // the button of a bound item: the next item clicked, in the tree or on the map, is bound
    if (eventType === 'propertyCustomValueEvent') {
      const componentId = this.editPropEditorState.componentId
      const name = typeof eventData.propertyPath === 'string' ? eventData.propertyPath.replace(/^bind\./, '') : ''
      if (!componentId || eventData.eventType !== 'pick') return { code: -1, message: 'Unknown action' }
      return this.bindPickBegin(componentId, name)
    }

    if (eventType !== 'propertyChangeAttempt') return { code: -1, message: `Unknown editor event: ${eventType}` }
    const noteId = this.editPropEditorState.noteId
    if (noteId) {
      const key = typeof eventData.propertyPath === 'string' ? eventData.propertyPath.replace(/^note\./, '') : ''
      const valueNext = key === 'isBold' ? Boolean(eventData.valueNext) : eventData.valueNext
      return this.setNoteValue(noteId, key as NoteValueKey, valueNext)
    }
    const componentId = this.editPropEditorState.componentId
    const propertyPath = typeof eventData.propertyPath === 'string' ? eventData.propertyPath : null
    if (!componentId || !propertyPath) return { code: -1, message: 'Property editor selection is missing' }
    return this.setComponentPropEditorValue(componentId, propertyPath, eventData.valueNext)
  }

  clearEditMultiSelection() {
    this.editMultiSelectionState.selectedComponentIds.clear()
  }

  // ---------- the tree of the components (MapBlockStoreTree.ts, doc/map-block-tree.md) ----------

  // a row of the tree clicked: any kind of item is selected, and several with a modifier key
  selectTreeItem(componentId: string, operation: SelectionOperation = 'replace') {
    if (!this.componentById.has(componentId)) return
    if (operation === 'replace') {
      this.selectEditComponent(componentId)
      return
    }
    this.setEditSelectionByComponentIds(this.mergeSelectionIds(this.getEditSelectionIds(), [componentId], operation))
  }

  treeRowOpenSet(componentId: string, isOpen: boolean) {
    if (isOpen) delete this.treeState.closedById[componentId]
    else this.treeState.closedById[componentId] = true
  }

  // the groups holding a component opened, so that its row is there to be seen
  treeRowReveal(componentId: string) {
    for (const groupId of treeAncestorIdListGet(this.tree, componentId)) delete this.treeState.closedById[groupId]
  }

  isComponentHidden(componentId: string) {
    return treeIsHidden(this.tree, componentId)
  }

  setComponentHidden(componentId: string, isHidden: boolean) {
    const result = compHiddenSetAction(this, componentId, isHidden)
    if (result.code === 0) this.selectionForget([])
    return result
  }

  createGroupOf(componentIdList: readonly string[] = []) {
    return groupCreateAction(this, componentIdList)
  }

  dissolveGroup(groupId: string) {
    return groupDissolveAction(this, groupId)
  }

  moveComponentInTree(componentId: string, drop: TreeDrop) {
    return compMoveAction(this, componentId, drop)
  }

  getComponentMoveProblem(componentId: string, parentId: string | null) {
    return compMoveProblemGetAction(this, componentId, parentId)
  }

  createTransform(type: MapBlockTransformType, sourceId: string) {
    const result = transformCreateAction(this, type, sourceId)
    this.editState.message = result.code === 0 ? '' : result.message ?? ''
    return result
  }

  setTransformValue(transformId: string, key: string, value: unknown) {
    const result = transformValueSetAction(this, transformId, key, value)
    this.editState.message = result.code === 0 ? '' : result.message ?? ''
    return result
  }

  // the next item clicked (a row of the tree, a block of the map) is what the transform is bound to
  bindPickBegin(transformId: string, name: string) {
    const transform = this.componentById.get(transformId)
    if (transform?.kind !== 'transform' || !(name in transform.bind)) return { code: -1, message: 'Transform not found' }
    const isSame = this.treeState.bindPick?.transformId === transformId && this.treeState.bindPick.name === name
    this.treeState.bindPick = isSame ? null : { transformId, name }
    return { code: 0 }
  }

  bindPickCancel() {
    this.treeState.bindPick = null
  }

  // why the transform waiting cannot be bound to an item, or '' when it can
  getBindPickProblem(componentId: string) {
    const pick = this.treeState.bindPick
    return pick ? treeBindProblemGet(this.tree, pick.transformId, componentId) : ''
  }

  bindPickTake(componentId: string) {
    const pick = this.treeState.bindPick
    if (!pick) return { code: -1, message: 'No transform is waiting to be bound' }
    const result = transformBindAction(this, pick.transformId, pick.name, componentId)
    this.editState.message = result.code === 0 ? '' : result.message ?? ''
    if (result.code === 0) {
      this.treeState.bindPick = null
      this.selectEditComponent(pick.transformId)
    }
    return result
  }

  // ---------- lines (MapBlockStoreLine.ts, doc/map-block-line.md) ----------

  addLineDrawPoint(pointerGridRow: number, pointerGridCol: number) {
    return lineDrawPointAddAction(this, pointerGridRow, pointerGridCol)
  }

  moveLineDrawPointer(pointerGridRow: number, pointerGridCol: number) {
    lineDrawPointerMoveAction(this, pointerGridRow, pointerGridCol)
  }

  removeLineDrawPointLast() {
    lineDrawPointRemoveLastAction(this)
  }

  commitLineDraw() {
    const result = lineDrawCommitAction(this)
    this.editState.message = result.code === 0 ? '' : result.message ?? ''
    return result
  }

  cancelLineDraw() {
    lineDrawCancelAction(this)
  }

  // a change of a line asked for on the map or in a menu; why it was refused is said under the map
  private lineChange(result: { code: number; message?: string }) {
    this.editState.message = result.code === 0 ? '' : result.message ?? ''
    return result
  }

  setLinePoint(lineId: string, index: number, pointerGridRow: number, pointerGridCol: number) {
    return this.lineChange(linePointSetAction(this, lineId, index, pointerGridRow, pointerGridCol))
  }

  insertLinePoint(lineId: string, index: number, pointerGridRow: number, pointerGridCol: number) {
    return this.lineChange(linePointInsertAction(this, lineId, index, pointerGridRow, pointerGridCol))
  }

  removeLinePoint(lineId: string, index: number) {
    return this.lineChange(linePointRemoveAction(this, lineId, index))
  }

  setLinePointName(lineId: string, index: number, name: string) {
    return this.lineChange(linePointNameSetAction(this, lineId, index, name))
  }

  setLinePointPlace(lineId: string, index: number, place: string) {
    return this.lineChange(linePointPlaceSetAction(this, lineId, index, place))
  }

  moveLine(lineId: string, rowDelta: number, colDelta: number) {
    return this.lineChange(lineMoveAction(this, lineId, rowDelta, colDelta))
  }

  // the key points of the selected line selected: one, one more or less, a run along the line
  selectLinePoint(lineId: string, index: number, operation: LinePointSelectOperation = 'replace') {
    return linePointSelectAction(this, lineId, index, operation)
  }

  clearLinePointSelect() {
    linePointSelectClearAction(this)
  }

  moveLinePointList(lineId: string, indexList: readonly number[], rowDelta: number, colDelta: number) {
    return this.lineChange(linePointListMoveAction(this, lineId, indexList, rowDelta, colDelta))
  }

  removeLinePointList(lineId: string, indexList: readonly number[]) {
    return this.lineChange(linePointListRemoveAction(this, lineId, indexList))
  }

  // the range of the grid grown to hold every block drawn
  growGridToDrawn() {
    this.dataChange(() => gridGrowToDrawnAction(this))
    return { code: 0 }
  }

  beginEditMultiSelectRectDrag(pointerGridRow: number, pointerGridCol: number, operation: SelectionOperation = 'replace') {
    beginEditMultiSelectRectDragAction(this, pointerGridRow, pointerGridCol, operation)
  }

  updateEditMultiSelectRectDrag(pointerGridRow: number, pointerGridCol: number) {
    updateEditMultiSelectRectDragAction(this, pointerGridRow, pointerGridCol)
  }

  commitEditMultiSelectRectDrag() {
    return commitEditMultiSelectRectDragAction(this)
  }

  cancelEditMultiSelectRectDrag() {
    cancelEditMultiSelectRectDragAction(this)
  }

  clearEditMultiSelectRectDrag() {
    clearEditMultiSelectRectDragAction(this)
  }

  isComponentIncludedInSelectionBox(component: MapBlockComp, box: GridBoxRange, includeMode: EditMultiSelectIncludeMode) {
    return isComponentIncludedInSelectionBoxAction(this, component, box, includeMode)
  }

  isComponentIncludedInEditSelectionBox(component: MapBlockComp, box: GridBoxRange, includeMode: EditMultiSelectIncludeMode) {
    return isComponentIncludedInEditSelectionBoxAction(this, component, box, includeMode)
  }

  beginEditMultiMoveDrag(componentId: string, pointerGridRow: number, pointerGridCol: number) {
    beginEditMultiMoveDragAction(this, componentId, pointerGridRow, pointerGridCol)
  }

  updateEditMultiMoveDrag(pointerGridRow: number, pointerGridCol: number) {
    updateEditMultiMoveDragAction(this, pointerGridRow, pointerGridCol)
  }

  commitEditMultiMoveDrag() {
    return commitEditMultiMoveDragAction(this)
  }

  cancelEditMultiMoveDrag() {
    cancelEditMultiMoveDragAction(this)
  }

  clearEditMultiMoveDrag() {
    clearEditMultiMoveDragAction(this)
  }

  beginRectEdgeDrag(componentId: string, edge: RectEdge, gridLine: number) {
    beginRectEdgeDragAction(this, componentId, edge, gridLine)
  }

  updateRectEdgeDrag(gridLine: number) {
    updateRectEdgeDragAction(this, gridLine)
  }

  commitRectEdgeDrag() {
    return commitRectEdgeDragAction(this)
  }

  cancelRectEdgeDrag() {
    cancelRectEdgeDragAction(this)
  }

  clearRectEdgeDrag() {
    clearRectEdgeDragAction(this)
  }

  beginMoveDrag(componentId: string, pointerGridRow: number, pointerGridCol: number) {
    beginMoveDragAction(this, componentId, pointerGridRow, pointerGridCol)
  }

  updateMoveDrag(pointerGridRow: number, pointerGridCol: number) {
    updateMoveDragAction(this, pointerGridRow, pointerGridCol)
  }

  commitMoveDrag() {
    return commitMoveDragAction(this)
  }

  cancelMoveDrag() {
    cancelMoveDragAction(this)
  }

  clearMoveDrag() {
    clearMoveDragAction(this)
  }

  isGridLineValidForEdge(component: MapBlockComp, edge: RectEdge, gridLine: number) {
    return isGridLineValidForEdgeAction(this, component, edge, gridLine)
  }

  getRangeAfterEdgeDrop(range: GridRectRange, edge: RectEdge, gridLine: number): GridRectRange {
    return getRangeAfterEdgeDropAction(range, edge, gridLine)
  }

  // the tools making new shapes, and the points of a polygon (MapBlockStorePolygon.ts)

  beginRectCreateDrag(pointerGridRow: number, pointerGridCol: number) {
    beginRectCreateDragAction(this, pointerGridRow, pointerGridCol)
  }

  updateRectCreateDrag(pointerGridRow: number, pointerGridCol: number) {
    updateRectCreateDragAction(this, pointerGridRow, pointerGridCol)
  }

  commitRectCreateDrag() {
    return commitRectCreateDragAction(this)
  }

  cancelRectCreateDrag() {
    cancelRectCreateDragAction(this)
  }

  addPolygonDrawPoint(pointerGridRow: number, pointerGridCol: number, isAxisLocked = false) {
    return addPolygonDrawPointAction(this, pointerGridRow, pointerGridCol, isAxisLocked)
  }

  movePolygonDrawPointer(pointerGridRow: number, pointerGridCol: number, isAxisLocked = false) {
    movePolygonDrawPointerAction(this, pointerGridRow, pointerGridCol, isAxisLocked)
  }

  removePolygonDrawPointLast() {
    removePolygonDrawPointLastAction(this)
  }

  commitPolygonDraw() {
    return commitPolygonDrawAction(this)
  }

  cancelPolygonDraw() {
    cancelPolygonDrawAction(this)
  }

  beginPolygonVertexDrag(componentId: string, index: number, pointerGridRow: number, pointerGridCol: number, isInserted = false) {
    beginPolygonVertexDragAction(this, componentId, index, pointerGridRow, pointerGridCol, isInserted)
  }

  beginPolygonSegmentDrag(componentId: string, index: number, pointerGridRow: number, pointerGridCol: number) {
    beginPolygonSegmentDragAction(this, componentId, index, pointerGridRow, pointerGridCol)
  }

  updatePolygonPointDrag(pointerGridRow: number, pointerGridCol: number) {
    updatePolygonPointDragAction(this, pointerGridRow, pointerGridCol)
  }

  commitPolygonPointDrag() {
    return commitPolygonPointDragAction(this)
  }

  cancelPolygonPointDrag() {
    cancelPolygonPointDragAction(this)
  }

  deletePolygonVertex(componentId: string, index: number) {
    return deletePolygonVertexAction(this, componentId, index)
  }

  handleEvent(eventType: MapBlockEventType, eventData: MapBlockEventData) {
    return handleMapBlockEvent(this, eventType, eventData)
  }
}

export function createMapBlockStore(data?: unknown) {
  return new MapBlockStore(data)
}

// a new id: random letters and digits, which say nothing (react-doc: id-format.md)
function componentIdNew(componentById: Map<string, unknown>) {
  for (;;) {
    const id = Math.random().toString(36).slice(2, 10)
    if (/^[a-z]/.test(id) && !componentById.has(id)) return id
  }
}

function componentLabelNew(kind: 'block' | 'group', compList: readonly MapBlockComp[]) {
  const prefix = kind === 'group' ? 'Group' : 'Block'
  const labelSet = new Set(compList.map((component) => component.label))
  for (let index = compList.filter((component) => component.kind === kind).length + 1; ; index += 1) {
    if (!labelSet.has(`${prefix} ${index}`)) return `${prefix} ${index}`
  }
}

const transformTypeLabelById: Record<MapBlockTransformType, string> = { array: 'Array', mirror: 'Mirror', rotate: 'Rotate' }
// what a transform is bound to, by the name of the parameter
const transformBindLabelByName: Record<string, string> = { source: 'Of' }

// the color of a note that names none (MapBlock.css: .map-block-note)
const noteColorDefault = '#D92D20FF'
const noteSymbolLabelById: Record<string, string> = { cross: 'Cross', circle: 'Circle', dot: 'Dot', check: 'Check' }
const notePlaceLabelById: Record<string, string> = { right: 'Right of the point', left: 'Left of it', above: 'Above it', below: 'Below it', 'upper-right': 'Upper right', 'lower-right': 'Lower right', 'upper-left': 'Upper left', 'lower-left': 'Lower left', center: 'On it' }

// the values of one style as properties of the map config panel, their ids style.{styleId}.{key}
function stylePropertyListBuild(style: MapBlockStyle) {
  const id = (key: string) => `style.${style.id}.${key}`
  const lengthProperty = (key: 'borderWidth' | 'radius' | 'textSize', label: string, step: number) => ({ id: id(key), label, valueType: 'number', min: 0, max: MAP_BLOCK_LENGTH_MAX, step, value: style[key] ?? 0 })
  return [
    { id: id('label'), label: mapBlockWord('Meaning'), valueType: 'text', value: style.label },
    { id: id('fill'), label: mapBlockWord('Fill'), valueType: 'color', value: style.fill ?? styleColorUnsetShown },
    { id: id('border'), label: mapBlockWord('Border'), valueType: 'color', value: style.border ?? styleColorUnsetShown },
    lengthProperty('borderWidth', 'Border Width', 0.01),
    { id: id('borderLine'), label: mapBlockWord('Border Line'), valueType: 'enum', displayType: 'segmented', value: style.borderLine ?? 'solid', optionList: MAP_BLOCK_STYLE_LINE_LIST.map((line) => ({ id: line, label: mapBlockWord(line[0].toUpperCase() + line.slice(1)) })) },
    lengthProperty('radius', 'Corner', 0.02),
    { id: id('textColor'), label: mapBlockWord('Text'), valueType: 'color', value: style.textColor ?? '#172033FF' },
    lengthProperty('textSize', 'Text Size', 0.02),
    { id: id('pattern'), label: mapBlockWord('Pattern'), valueType: 'enum', displayType: 'segmented', value: style.pattern ?? 'none', optionList: [{ id: 'none', label: mapBlockWord('None') }, ...MAP_BLOCK_STYLE_PATTERN_LIST.map((pattern) => ({ id: pattern, label: mapBlockWord(pattern[0].toUpperCase() + pattern.slice(1)) }))] },
    { id: id('patternColor'), label: mapBlockWord('Pattern Color'), valueType: 'color', value: style.patternColor ?? '#64748BFF' },
  ]
}

// what the color field of a style shows while the style names no color
const styleColorUnsetShown = '#FFFFFFFF'

export { shapeCellRectGet, shapeIsPolygon }
