import React, { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { observer } from 'mobx-react-lite'
import { Menu, PropEditor as PropertyEditor, RefreshIcon, SegmentedControl } from '@wwf971/react-comp-misc'
import MapBlockPropEditorPopup from './MapBlockPropEditorPopup.jsx'
import MapBlockTreePanel from './MapBlockTreePanel.jsx'
import { MapBlockRender } from './MapBlockRender'
import { chooseAnchoredPopupPos, rectFromViewportSize } from './popupPlacement'
import {
  createMapBlockStore,
  type EditTool,
  type MapBlockMode,
  type MapBlockStore,
  type MapObjDataFormat,
} from './MapBlockStore'
import { MAP_BLOCK_NOTE_PLACE_LIST, compShapeGet, shapeIsPolygon, shapePolygonToRect, type MapBlockComp, type MapBlockLine, type MapBlockNote, type MapBlockTransformType } from './MapBlockData'
import type { MapBlockDrawing } from './MapBlockDrawing'
import { mapBlockWord } from './map-block-word'
import { mapBlockStageViewReset, useMapBlockStageView, type MapBlockMapDragPan, type MapBlockStageControl, type MapBlockStageView } from './MapBlockStageView'
import './MapBlock.css'

// The editor of one block map (doc/map-block-edit.md#the-layout-of-the-editor). It edits the
// store it is given; who keeps the map (a frontend object: MapBlockObjectEditor.jsx) loads it into
// the store and saves it from there, and may put its own controls into the bar (toolbarTrailing).
//
//   ┌ bar ── title  [Display|Select|Edit] │ Tool [Select|Rectangle|…] │ Undo Redo │ … trailing ┐
//   ├ Components ───┬ stage ─────────────────────────────────┬ Map Config ────────────────┤
//   │ the tree of   │                                        │ View  Styles  Grey Out       │
//   │ the map (the  │           the map, in the middle       │ …                            │
//   │ edit mode)    │                                        │                              │
//   │               ├ status: Select: what is selected, Clear│                              │
//   │               │   Edit: what the tool does, messages   │                              │
//   └───────────────┴────────────────────────────────────────┴──────────────────────────────┘
//
// What the map is made of is on the left (the tree: MapBlockTreePanel.jsx, the edit mode only), the
// map in the middle, what the map as a whole is set to on the right. The properties of one thing
// are a popup beside it, wherever it was asked for (the map, the tree).
//
// The editor is framed by a border of its own, as tall as its map; isFilled: it fills the height of
// its host (a host that frames it already), the map fitted into the stage, the sidebar scrolling.

export type MapBlockEditorText = {
  clear: string
  groupSelected: string
  blockSelected: string
  none: string
}

type MapBlockEditorProps = {
  store?: MapBlockStore
  eyebrow?: string
  title?: string
  // whether the edit mode is offered (a document read, not edited, shows the map only)
  isEditAllowed?: boolean
  editUnavailableReason?: string
  textById?: Partial<MapBlockEditorText>
  toolbarTrailing?: ReactNode
  isFilled?: boolean
  // how the objects of the map are drawn (MapBlockDrawing.ts): given by whoever shows the map,
  // never part of it; absent, lines are drawn plainly
  drawing?: MapBlockDrawing | null
  // told the control of the stage while the map is drawn (its viewport read and set by code:
  // MapBlockStageView.ts), and null when it goes
  onStage?: (control: MapBlockStageControl | null) => void
}

type ComponentMenuState = {
  kind: 'component' | 'map' | 'vertex' | 'note' | 'tree' | 'linePoint'
  noteId?: string | null
  componentId: string | null
  label: string
  vertexIndex: number | null
  pointerGridPoint: { pointerGridRow: number; pointerGridCol: number } | null
  x: number
  y: number
}

// a name typed in the dialog: of a component, or (pointIndex) of a key point of a line
type RenameState = {
  componentId: string
  labelDraft: string
  pointIndex?: number
}

const modeOptionList = [
  { value: 'display', label: 'Display' },
  { value: 'select', label: 'Select' },
  { value: 'edit', label: 'Edit' },
]
const toolOptionList = [
  { value: 'select', label: 'Select' },
  { value: 'rect', label: 'Rectangle' },
  { value: 'polygon', label: 'Polygon' },
  { value: 'line', label: 'Line' },
  { value: 'note', label: 'Note' },
]
const mapObjDataFormatOptions = [
  { value: 'tight', label: 'Tight' },
  { value: 'pretty', label: 'Pretty' },
]
// what each tool does with the pointer, said under the toolbar
const toolHintById: Record<EditTool, string> = {
  select: 'Drag empty grid: move the view · Shift + drag: select (down: touching, up: inside whole) · drag a block: move · double-click: properties · right-click: menu',
  rect: 'Drag over cells: a new rectangular block',
  polygon: 'Click grid points: corners (Shift: straight) · click the first point, double-click or Enter: close · Backspace: last point back · Esc: stop',
  line: 'Click grid points: the key points of a line · double-click or Enter: done · Backspace: last point back · Esc: stop · then right-click a key point to name it',
  note: 'Click the map: a note there, its words typed at once · then drag it, double-click its words, right-click for its mark and look',
}
// where the name of a key point may stand, as the menu of the point says it
const linePlaceLabelById: Record<string, string> = { right: 'Right of the point', left: 'Left of it', above: 'Above it', below: 'Below it', 'upper-right': 'Upper right', 'lower-right': 'Lower right', 'upper-left': 'Upper left', 'lower-left': 'Lower left', center: 'On it' }
const textDefault: MapBlockEditorText = {
  clear: 'Clear',
  groupSelected: 'Selected groups',
  blockSelected: 'Selected blocks',
  none: 'none',
}
const transformTypeByMenuId: Record<string, MapBlockTransformType> = { transformArray: 'array', transformMirror: 'mirror', transformRotate: 'rotate' }
const densityHalveLabelCountMax = 8
const MapBlockPropEditorPopupTyped = MapBlockPropEditorPopup as ComponentType<{ store: MapBlockStore }>

const MapBlockEditor = observer(({ store: storeProp, eyebrow, title, isEditAllowed = true, editUnavailableReason = '', textById, toolbarTrailing, isFilled = false, drawing = null, onStage }: MapBlockEditorProps) => {
  const localStore = useMemo(() => createMapBlockStore(), [])
  const store = storeProp ?? localStore
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [copyMessage, setCopyMessage] = useState('')
  const [componentMenu, setComponentMenu] = useState<ComponentMenuState | null>(null)
  const [renameState, setRenameState] = useState<RenameState | null>(null)
  const [isJsonDialogOpen, setIsJsonDialogOpen] = useState(false)
  const isEditMode = store.config.mode === 'edit'
  const editState = store.editState
  useEffect(() => {
    if (isEditMode) return
    store.closePropEditor()
  }, [isEditMode, store])

  // the edit mode taken away (the document left its edit mode): the map is shown instead
  useEffect(() => {
    if (!isEditAllowed && store.config.mode === 'edit') store.setMode('display')
  }, [isEditAllowed, store, store.config.mode])

  useEffect(() => {
    if (!store.editPropEditorState.drag.isDragging) return undefined
    const handlePointerMove = (event: PointerEvent) => store.movePropEditorDrag(event.clientX, event.clientY)
    const handlePointerUp = () => store.endPropEditorDrag()
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp, { once: true })
    window.addEventListener('pointercancel', handlePointerUp, { once: true })
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
    }
  }, [store, store.editPropEditorState.drag.isDragging])

  // the handlers the map is given keep their identity: the map and its blocks are not drawn again
  // because the editor was. what they depend on is read when they are called
  // from the left of the editor to the right of the window: the editor stands in a column of a
  // page whose side panel, left of it, would cover a popup put there
  const editorBoundaryRectGet = useCallback(() => {
    const rootRect = rootRef.current?.getBoundingClientRect()
    const left = Math.max(0, Math.min(rootRect?.left ?? 0, window.innerWidth - 320))
    return { left, top: 0, right: window.innerWidth, bottom: window.innerHeight, width: window.innerWidth - left, height: window.innerHeight }
  }, [])

  const openComponentMenu = useCallback((component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => {
    if (store.config.mode !== 'edit') return
    event.preventDefault()
    event.stopPropagation()
    // a copy drawn by a transform is that transform's: its menu is the transform's
    const target = store.componentById.get((component.kind === 'block' ? component.drawn?.by : null) ?? component.id)
    if (!target) return
    setComponentMenu({ kind: 'component', componentId: target.id, label: target.label, vertexIndex: null, pointerGridPoint: null, x: event.clientX, y: event.clientY })
  }, [store])

  // the menu of a row of the tree: the same menu as on the map
  const openTreeItemMenu = useCallback((componentId: string, event: ReactMouseEvent<HTMLElement>) => {
    const target = store.componentById.get(componentId)
    if (!target) return
    setComponentMenu({ kind: 'component', componentId, label: target.label, vertexIndex: null, pointerGridPoint: null, x: event.clientX, y: event.clientY })
  }, [store])

  // a right click on the empty part of the tree: what can be made there
  const openTreeEmptyMenu = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    setComponentMenu({ kind: 'tree', componentId: null, label: '', vertexIndex: null, pointerGridPoint: null, x: event.clientX, y: event.clientY })
  }, [])

  // the properties of any component, beside the rectangle it was asked at (a row of the tree)
  const openCompProps = useCallback((componentId: string, rect: { left: number; top: number; right: number; bottom: number; width: number; height: number }) => {
    store.toggleCompPropEditor(componentId, { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }, { width: window.innerWidth, height: window.innerHeight }, editorBoundaryRectGet())
  }, [store, editorBoundaryRectGet])

  const openMapMenu = useCallback((pointerGridPoint: { pointerGridRow: number; pointerGridCol: number }, event: ReactMouseEvent<HTMLDivElement>) => {
    setComponentMenu({ kind: 'map', componentId: null, label: '', vertexIndex: null, pointerGridPoint, x: event.clientX, y: event.clientY })
  }, [])

  const openNoteMenu = useCallback((note: MapBlockNote, event: ReactMouseEvent<HTMLElement>) => {
    setComponentMenu({ kind: 'note', noteId: note.id, componentId: null, label: note.text, vertexIndex: null, pointerGridPoint: null, x: event.clientX, y: event.clientY })
  }, [])

  const openVertexMenu = useCallback((component: MapBlockComp, index: number, event: ReactMouseEvent<HTMLElement>) => {
    setComponentMenu({ kind: 'vertex', componentId: component.id, label: component.label, vertexIndex: index, pointerGridPoint: null, x: event.clientX, y: event.clientY })
  }, [])

  // the menu of a key point of the selected line: its name, where the name stands, its removal
  const openLinePointMenu = useCallback((line: MapBlockLine, index: number, event: ReactMouseEvent<HTMLElement>) => {
    setComponentMenu({ kind: 'linePoint', componentId: line.id, label: line.pointList[index]?.[2] ?? '', vertexIndex: index, pointerGridPoint: null, x: event.clientX, y: event.clientY })
  }, [])

  const toggleBlockPropEditor = useCallback((component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => {
    if (store.config.mode !== 'edit') return
    event.preventDefault()
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    // a block: its own properties; a copy drawn by a transform: the transform's; a group: the group's
    store.toggleCompPropEditor((component.kind === 'block' ? component.drawn?.by : null) ?? component.id, {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    }, {
      width: window.innerWidth,
      height: window.innerHeight,
    }, editorBoundaryRectGet())
  }, [store, editorBoundaryRectGet])

  const mapHandler = useMemo(() => ({ openComponentMenu, openMapMenu, openNoteMenu, openVertexMenu, openLinePointMenu, toggleBlockPropEditor, openTreeItemMenu, openTreeEmptyMenu, openCompProps }), [openComponentMenu, openMapMenu, openNoteMenu, openVertexMenu, openLinePointMenu, toggleBlockPropEditor, openTreeItemMenu, openTreeEmptyMenu, openCompProps])
  const jsonOpen = useCallback(() => setIsJsonDialogOpen(true), [])

  const componentMenuItemList = () => {
    if (!componentMenu) return []
    if (componentMenu.kind === 'map') {
      return [
        { id: 'createBlock', label: mapBlockWord('New block here') },
        { id: 'createGroup', label: mapBlockWord('New group here') },
        { id: 'createNote', label: mapBlockWord('New note here') },
      ]
    }
    if (componentMenu.kind === 'note') {
      return [
        { id: 'noteText', label: mapBlockWord('Edit words') },
        { id: 'noteProperties', label: mapBlockWord('Mark and look…') },
        { id: 'noteDelete', label: mapBlockWord('Delete') },
      ]
    }
    if (componentMenu.kind === 'vertex') return [{ id: 'vertexDelete', label: mapBlockWord('Remove corner') }]
    if (componentMenu.kind === 'tree') return [{ id: 'groupNew', label: mapBlockWord('New group') }]
    if (componentMenu.kind === 'linePoint') {
      const isNamed = Boolean(componentMenu.label)
      const selectedCount = componentMenu.vertexIndex !== null && store.linePointSelectedIndexList.includes(componentMenu.vertexIndex) ? store.linePointSelectedIndexList.length : 1
      return [
        { id: 'pointName', label: mapBlockWord(isNamed ? 'Rename the point…' : 'Name the point…') },
        ...(isNamed ? [
          { id: 'pointPlace', label: mapBlockWord('Its name stands'), children: MAP_BLOCK_NOTE_PLACE_LIST.map((place) => ({ id: `pointPlace:${place}`, label: mapBlockWord(linePlaceLabelById[place]) })) },
          { id: 'pointNameRemove', label: mapBlockWord('Take its name away') },
        ] : []),
        { id: 'pointRemove', label: mapBlockWord('Remove the point') },
        ...(selectedCount > 1 ? [{ id: 'pointListRemove', label: mapBlockWord('Remove the {count} selected points', { count: selectedCount }) }] : []),
      ]
    }
    // the menu of a component, the same on the map and on its row of the tree: what it is given
    // (a name, properties, a shape), where it is in the tree (shown, in a group), what is drawn of
    // it again (a transform), its end
    const component = componentMenu.componentId ? store.componentById.get(componentMenu.componentId) : null
    if (!component) return []
    const shape = compShapeGet(component)
    const selectedCount = store.getEditSelectionIds().has(component.id) ? store.getEditSelectionIds().size : 1
    const itemList: { id: string; label: string; children?: { id: string; label: string }[] }[] = [
      { id: 'rename', label: mapBlockWord('Rename') },
      { id: 'properties', label: mapBlockWord('Properties…') },
    ]
    if (shape && !shapeIsPolygon(shape)) itemList.push({ id: 'toPolygon', label: mapBlockWord('Make polygon') })
    if (shape && shapeIsPolygon(shape) && shapePolygonToRect(shape)) itemList.push({ id: 'toRect', label: mapBlockWord('Make rectangle') })
    if (component.kind === 'transform') itemList.push({ id: 'bindPick', label: mapBlockWord('Bind to another item…') })
    itemList.push({ id: component.isHidden ? 'show' : 'hide', label: mapBlockWord(component.isHidden ? 'Show' : 'Hide') })
    itemList.push({ id: 'group', label: selectedCount > 1 ? mapBlockWord('Put the {count} selected into a new group', { count: selectedCount }) : mapBlockWord('Put into a new group') })
    if (component.kind === 'group') itemList.push({ id: 'ungroup', label: mapBlockWord('Ungroup') })
    // a line lies where it is: a transform draws blocks again
    if (component.kind !== 'line') {
      itemList.push({
        id: 'transform',
        label: mapBlockWord('Draw it again'),
        children: [
          { id: 'transformArray', label: mapBlockWord('Array') },
          { id: 'transformMirror', label: mapBlockWord('Mirror') },
          { id: 'transformRotate', label: mapBlockWord('Rotate') },
        ],
      })
    }
    itemList.push({ id: 'delete', label: mapBlockWord('Delete') })
    if (component.kind === 'group' && (store.tree.childIdListById.get(component.id)?.length ?? 0) > 0) itemList.push({ id: 'deleteWithContent', label: mapBlockWord('Delete with what it holds') })
    return itemList
  }

  const handleComponentMenuEvent = (eventType: string, eventData: Record<string, unknown>) => {
    if (eventType === 'closeRequest' || eventType === 'close' || eventType === 'backdropContextMenu') {
      setComponentMenu(null)
      return
    }
    if (eventType !== 'itemClick' || !componentMenu) return

    const itemId = eventData.itemId
    const menu = componentMenu
    setComponentMenu(null)
    if (itemId === 'createBlock' && menu.pointerGridPoint) return void store.handleEvent('createBlockAt', menu.pointerGridPoint)
    if (itemId === 'createGroup' && menu.pointerGridPoint) return void store.handleEvent('createGroupAt', menu.pointerGridPoint)
    if (itemId === 'createNote' && menu.pointerGridPoint) return void store.handleEvent('createNoteAt', menu.pointerGridPoint)
    if (itemId === 'groupNew') return void store.createGroupOf([])
    if (menu.kind === 'note' && menu.noteId) {
      if (itemId === 'noteText') return void store.handleEvent('beginNoteTextEdit', { noteId: menu.noteId })
      if (itemId === 'noteDelete') return void store.deleteNote(menu.noteId)
      if (itemId === 'noteProperties') {
        const anchorRect = { left: menu.x, top: menu.y, right: menu.x + 1, bottom: menu.y + 1, width: 1, height: 1 }
        return void store.toggleNotePropEditor(menu.noteId, anchorRect, { width: window.innerWidth, height: window.innerHeight }, editorBoundaryRectGet())
      }
      return
    }
    if (!menu.componentId) return
    if (menu.kind === 'linePoint' && menu.vertexIndex !== null) {
      if (itemId === 'pointName') return void setRenameState({ componentId: menu.componentId, labelDraft: menu.label, pointIndex: menu.vertexIndex })
      if (itemId === 'pointNameRemove') return void store.setLinePointName(menu.componentId, menu.vertexIndex, '')
      if (itemId === 'pointRemove') return void store.removeLinePoint(menu.componentId, menu.vertexIndex)
      if (itemId === 'pointListRemove') return void store.removeLinePointList(menu.componentId, store.linePointSelectedIndexList)
      if (typeof itemId === 'string' && itemId.startsWith('pointPlace:')) return void store.setLinePointPlace(menu.componentId, menu.vertexIndex, itemId.slice('pointPlace:'.length))
      return
    }
    if (itemId === 'vertexDelete' && menu.vertexIndex !== null) return void store.handleEvent('deletePolygonVertex', { componentId: menu.componentId, index: menu.vertexIndex })
    if (itemId === 'rename') return void setRenameState({ componentId: menu.componentId, labelDraft: menu.label })
    if (itemId === 'toPolygon') return void store.convertComponentShape(menu.componentId, 'polygon')
    if (itemId === 'toRect') return void store.convertComponentShape(menu.componentId, 'rect')
    if (itemId === 'properties') return void openCompProps(menu.componentId, { left: menu.x, top: menu.y, right: menu.x + 1, bottom: menu.y + 1, width: 1, height: 1 })
    if (itemId === 'hide' || itemId === 'show') return void store.setComponentHidden(menu.componentId, itemId === 'hide')
    if (itemId === 'group') {
      const selectedIdSet = store.getEditSelectionIds()
      return void store.createGroupOf(selectedIdSet.has(menu.componentId) ? Array.from(selectedIdSet) : [menu.componentId])
    }
    if (itemId === 'ungroup') return void store.dissolveGroup(menu.componentId)
    if (itemId === 'bindPick') return void store.bindPickBegin(menu.componentId, 'source')
    if (typeof itemId === 'string' && itemId in transformTypeByMenuId) return void store.createTransform(transformTypeByMenuId[itemId], menu.componentId)
    if (itemId === 'deleteWithContent') return void store.deleteComponentWithContent(menu.componentId)
    if (itemId === 'delete') store.deleteComponent(menu.componentId)
  }

  const handleRenameConfirm = () => {
    if (!renameState) return
    const result = renameState.pointIndex !== undefined
      ? store.setLinePointName(renameState.componentId, renameState.pointIndex, renameState.labelDraft)
      : store.renameComponent(renameState.componentId, renameState.labelDraft)
    if (result.code === 0) setRenameState(null)
  }

  const copyMapObjData = async () => {
    await navigator.clipboard.writeText(store.config.mapObjData)
    setCopyMessage(mapBlockWord('Copied'))
    window.setTimeout(() => setCopyMessage(''), 1200)
  }

  // the keys of the edit mode, while the editor has the focus: undo and redo, the keys of the
  // polygon being drawn, and Delete for what is selected. a key typed into a field is the field's
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!isEditMode || isTextEntryTarget(event.target)) return
    const isCommand = event.ctrlKey || event.metaKey
    const key = event.key.toLowerCase()
    if (isCommand && key === 'z') {
      event.preventDefault()
      store.handleEvent(event.shiftKey ? 'redo' : 'undo', {})
      return
    }
    if (isCommand && key === 'y') {
      event.preventDefault()
      store.handleEvent('redo', {})
      return
    }
    // a transform waiting to be bound: Esc gives the picking up
    if (event.key === 'Escape' && editState.tree.bindPick) {
      event.preventDefault()
      store.bindPickCancel()
      return
    }
    // Ctrl+G: what is selected into a new group; Ctrl+Shift+G: the selected group let go
    if (isCommand && key === 'g' && editState.tool === 'select') {
      const componentIdList = Array.from(store.getEditSelectionIds())
      if (!componentIdList.length) return
      event.preventDefault()
      if (!event.shiftKey) store.createGroupOf(componentIdList)
      else componentIdList.filter((componentId) => store.componentById.get(componentId)?.kind === 'group').forEach((componentId) => store.dissolveGroup(componentId))
      return
    }
    // the tool Line: Enter ends the line, Backspace takes its last point back, Esc stops
    if (editState.tool === 'line') {
      const isDrawing = editState.lineDraw.pointList.length > 0
      if (event.key === 'Escape') {
        event.preventDefault()
        if (isDrawing) store.handleEvent('cancelLineDraw', {})
        else store.handleEvent('setEditTool', { tool: 'select' })
      } else if (event.key === 'Enter' && isDrawing) {
        event.preventDefault()
        store.handleEvent('commitLineDraw', {})
      } else if (event.key === 'Backspace' && isDrawing) {
        event.preventDefault()
        store.handleEvent('removeLineDrawPointLast', {})
      }
      return
    }
    if (editState.tool === 'polygon') {
      const isDrawing = editState.polygonDraw.pointList.length > 0
      if (event.key === 'Escape') {
        event.preventDefault()
        if (isDrawing) store.handleEvent('cancelPolygonDraw', {})
        else store.handleEvent('setEditTool', { tool: 'select' })
      } else if (event.key === 'Enter' && isDrawing) {
        event.preventDefault()
        store.handleEvent('commitPolygonDraw', {})
      } else if (event.key === 'Backspace' && isDrawing) {
        event.preventDefault()
        store.handleEvent('removePolygonDrawPointLast', {})
      }
      return
    }
    if (event.key === 'Escape' && editState.tool !== 'select') {
      event.preventDefault()
      store.handleEvent('setEditTool', { tool: 'select' })
      return
    }
    // the key points selected of the selected line: Delete or Backspace removes them, Esc lets them go
    const linePointIndexList = store.linePointSelectedIndexList
    if (editState.tool === 'select' && linePointIndexList.length > 0 && editState.selectedComponentId) {
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        store.removeLinePointList(editState.selectedComponentId, linePointIndexList)
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        store.clearLinePointSelect()
        return
      }
    }
    if ((event.key === 'Delete' || event.key === 'Backspace') && editState.tool === 'select' && editState.note.selectedId) {
      event.preventDefault()
      store.deleteNote(editState.note.selectedId)
      return
    }
    if (event.key === 'Delete' && editState.tool === 'select') {
      const componentIdList = Array.from(store.getEditSelectionIds())
      if (!componentIdList.length) return
      event.preventDefault()
      componentIdList.forEach((componentId) => store.deleteComponent(componentId))
    }
  }

  // a press in the editor gives it the focus, so that its keys work after a click on the map
  // (a browser that does not focus a button on a click, Safari, would leave it with the page)
  const handlePointerDownCapture = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isEditMode || isTextEntryTarget(event.target)) return
    if (!rootRef.current?.contains(document.activeElement)) rootRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className={`map-block-shell ${isFilled ? 'is-filled' : 'is-framed'}`} ref={rootRef} tabIndex={-1} onKeyDown={handleKeyDown} onPointerDownCapture={handlePointerDownCapture}>
      <header className="map-block-bar">
        <div className="map-block-bar-inner">
          {eyebrow || title ? (
            <div className="map-block-bar-group map-block-bar-title">
              {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
              {title ? <h2>{title}</h2> : null}
            </div>
          ) : null}
          <div className="map-block-bar-group">
            <MapBlockEditorModeControl store={store} isEditAllowed={isEditAllowed} editUnavailableReason={editUnavailableReason} />
          </div>
          {isEditMode ? <MapBlockEditorToolbar store={store} toolbarTrailing={toolbarTrailing} onJsonOpen={jsonOpen} /> : null}
        </div>
      </header>

      {isEditMode ? <MapBlockEditorAsk store={store} /> : null}

      <MapBlockEditorWorkspace store={store} isEditAllowed={isEditAllowed} isFilled={isFilled} textById={textById} mapHandler={mapHandler} drawing={drawing} onStage={onStage} />

      {isEditMode ? <MapBlockPropEditorPopupTyped store={store} /> : null}

      {componentMenu ? (
        <Menu
          data={{ items: componentMenuItemList() }}
          config={{ minWidth: 132, isClickPropagationStopped: true, posOpen: { x: componentMenu.x, y: componentMenu.y } }}
          onEvent={handleComponentMenuEvent}
        />
      ) : null}

      {renameState ? (
        <div className="map-block-dialog-backdrop" role="presentation">
          <div className="map-block-dialog" role="dialog" aria-modal="true" aria-labelledby="map-block-rename-title">
            <h2 id="map-block-rename-title">{renameState.pointIndex !== undefined ? mapBlockWord('The name of the point') : mapBlockWord('Rename')}</h2>
            <input
              className="map-block-dialog-input"
              value={renameState.labelDraft}
              autoFocus
              onChange={(event) => setRenameState({ ...renameState, labelDraft: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleRenameConfirm()
                if (event.key === 'Escape') setRenameState(null)
              }}
            />
            <div className="map-block-dialog-actions">
              <button type="button" className="map-block-version-button" onClick={handleRenameConfirm}>
                {mapBlockWord('Confirm')}
              </button>
              <button type="button" className="map-block-version-button" onClick={() => setRenameState(null)}>
                {mapBlockWord('Cancel')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isEditMode && isJsonDialogOpen ? (
        <div className="map-block-dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsJsonDialogOpen(false)
        }}>
          <section className="map-block-dialog map-block-json-dialog" role="dialog" aria-modal="true" aria-labelledby="map-block-json-title">
            <div className="map-block-json-toolbar">
              <h2 id="map-block-json-title">{mapBlockWord('Map Data Object')}</h2>
              <div className="map-block-json-actions">
                {copyMessage ? <span className="map-block-copy-message">{copyMessage}</span> : null}
                <SegmentedControl
                  data={{ valueSelected: store.config.mapObjDataFormat, options: mapObjDataFormatOptions.map((option) => ({ ...option, label: mapBlockWord(option.label) })) }}
                  config={{ color: '#2d579e', widthMode: 'auto', classNameTrack: 'map-block-json-format-control' }}
                  onEvent={(_eventName: string, eventData: { valueSelected?: MapObjDataFormat }) => {
                    if (eventData?.valueSelected) store.handleEvent('setMapObjDataFormat', { format: eventData.valueSelected })
                  }}
                />
                <button type="button" className="map-block-icon-button" onClick={() => store.handleEvent('refreshMapObjData', {})} aria-label={mapBlockWord('Refresh map data JSON')}>
                  <RefreshIcon width={16} height={16} />
                </button>
                <button type="button" className="map-block-copy-button" onClick={copyMapObjData}>
                  {mapBlockWord('Copy')}
                </button>
                <button type="button" className="map-block-copy-button" onClick={() => setIsJsonDialogOpen(false)}>
                  {mapBlockWord('Close')}
                </button>
              </div>
            </div>
            <pre className="map-block-json-content">{store.config.mapObjData}</pre>
          </section>
        </div>
      ) : null}
    </div>
  )
})

// ---------- the parts of the editor: each an observer of what it shows, so a change draws again only
// the part it is about (a click on a block: the map, never the toolbar or the map config) ----------

type MapHandler = {
  openComponentMenu: (component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => void
  openMapMenu: (pointerGridPoint: { pointerGridRow: number; pointerGridCol: number }, event: ReactMouseEvent<HTMLDivElement>) => void
  openNoteMenu: (note: MapBlockNote, event: ReactMouseEvent<HTMLElement>) => void
  openVertexMenu: (component: MapBlockComp, index: number, event: ReactMouseEvent<HTMLElement>) => void
  openLinePointMenu: (line: MapBlockLine, index: number, event: ReactMouseEvent<HTMLElement>) => void
  toggleBlockPropEditor: (component: MapBlockComp, event: ReactMouseEvent<HTMLButtonElement>) => void
  openTreeItemMenu: (componentId: string, event: ReactMouseEvent<HTMLElement>) => void
  openTreeEmptyMenu: (event: ReactMouseEvent<HTMLElement>) => void
  openCompProps: (componentId: string, rect: { left: number; top: number; right: number; bottom: number; width: number; height: number }) => void
}

const MapBlockTreePanelTyped = MapBlockTreePanel as ComponentType<{
  store: MapBlockStore
  onItemMenu: MapHandler['openTreeItemMenu']
  onEmptyMenu: MapHandler['openTreeEmptyMenu']
  onItemProps: MapHandler['openCompProps']
}>

const MapBlockEditorModeControl = observer(({ store, isEditAllowed, editUnavailableReason }: { store: MapBlockStore; isEditAllowed: boolean; editUnavailableReason: string }) => {
  const optionList = modeOptionList.filter((option) => isEditAllowed || option.value !== 'edit').map((option) => ({ ...option, label: mapBlockWord(option.label) }))
  return (
    <div className="map-block-mode-control" title={isEditAllowed ? undefined : editUnavailableReason}>
      <SegmentedControl
        data={{ valueSelected: store.config.mode, options: optionList }}
        config={{ color: '#2d579e', widthMode: 'equal' }}
        onEvent={(_eventName: string, eventData: { valueSelected?: MapBlockMode }) => {
          if (eventData?.valueSelected) store.handleEvent('setMode', { mode: eventData.valueSelected })
        }}
      />
    </div>
  )
})

// the controls of the edit mode, in the bar after the mode: groups that wrap as wholes
const MapBlockEditorToolbar = observer(({ store, toolbarTrailing, onJsonOpen }: { store: MapBlockStore; toolbarTrailing?: ReactNode; onJsonOpen: () => void }) => {
  const editState = store.editState
  return (
    <>
      <div className="map-block-bar-group">
        <span className="map-block-bar-label">{mapBlockWord('Tool')}</span>
        <SegmentedControl
          data={{ valueSelected: editState.tool, options: toolOptionList.map((option) => ({ ...option, label: mapBlockWord(option.label) })) }}
          config={{ color: '#2d579e', widthMode: 'auto' }}
          onEvent={(_eventName: string, eventData: { valueSelected?: EditTool }) => {
            if (eventData?.valueSelected) store.handleEvent('setEditTool', { tool: eventData.valueSelected })
          }}
        />
      </div>
      <div className="map-block-bar-group">
        <button type="button" className="map-block-header-button" disabled={!store.isUndoAvailable} title={store.isUndoAvailable ? mapBlockWord('Undo (Ctrl+Z)') : mapBlockWord('Nothing to undo')} onClick={() => store.handleEvent('undo', {})}>
          {mapBlockWord('Undo')}
        </button>
        <button type="button" className="map-block-header-button" disabled={!store.isRedoAvailable} title={store.isRedoAvailable ? mapBlockWord('Redo (Ctrl+Shift+Z)') : mapBlockWord('Nothing to redo')} onClick={() => store.handleEvent('redo', {})}>
          {mapBlockWord('Redo')}
        </button>
      </div>
      <div className="map-block-bar-group">
        <button type="button" className="map-block-header-button" title={mapBlockWord('Merge every 2 x 2 cells into one')} onClick={() => store.handleEvent('decreaseGridDensity', {})}>
          {mapBlockWord('Density /2')}
        </button>
        <button type="button" className="map-block-header-button" title={mapBlockWord('Split every cell into 2 x 2 cells')} onClick={() => store.handleEvent('increaseGridDensity', {})}>
          {mapBlockWord('Density x2')}
        </button>
        <button type="button" className="map-block-header-button" onClick={onJsonOpen}>
          JSON
        </button>
      </div>
      {toolbarTrailing ? <div className="map-block-bar-group is-trailing">{toolbarTrailing}</div> : null}
    </>
  )
})

// a question of the edit mode, across the editor under the bar: halving the density moves shapes
const MapBlockEditorAsk = observer(({ store }: { store: MapBlockStore }) => {
  const densityHalve = store.editState.densityHalve
  if (!densityHalve.isAsked) return null
  const densityLabelList = densityHalve.componentLabelList
  return (
    <div className="map-block-edit-ask" role="alert">
      <span>
        {densityLabelList.length
          ? mapBlockWord(densityLabelList.length > 1 ? 'Halving moves {count} shapes to the coarser lines: {list}.' : 'Halving moves {count} shape to the coarser lines: {list}.', { count: densityLabelList.length, list: listTextShort(densityLabelList) })
          : mapBlockWord('The grid range does not lie on the coarser lines and grows to them.')}
        {' '}{mapBlockWord('Undo brings them back.')}
      </span>
      <button type="button" className="map-block-header-button" onClick={() => store.handleEvent('decreaseGridDensity', { isForced: true })}>{mapBlockWord('Halve anyway')}</button>
      <button type="button" className="map-block-header-button" onClick={() => store.handleEvent('decreaseGridDensityCancel', {})}>{mapBlockWord('Cancel')}</button>
    </div>
  )
})

// the stage with the map, the status under it and the map config beside it: what changes with the
// mode only. the stage knows the map's proportion, so a filled editor fits the whole map into it;
// the reader zooms and moves the map in it (MapBlockStageView.ts)
const MapBlockEditorWorkspace = observer(({ store, isEditAllowed, isFilled, textById, mapHandler, drawing, onStage }: { store: MapBlockStore; isEditAllowed: boolean; isFilled: boolean; textById?: Partial<MapBlockEditorText>; mapHandler: MapHandler; drawing: MapBlockDrawing | null; onStage?: (control: MapBlockStageControl | null) => void }) => {
  const grid = store.data.grid
  const colCount = grid.colEnd - grid.colStart + 1
  const rowCount = grid.rowEnd - grid.rowStart + 1
  const mapAspect = (colCount * grid.cellAspectRatio.width) / (rowCount * grid.cellAspectRatio.height)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const viewRef = useRef<HTMLDivElement | null>(null)
  const stageView = useMapBlockStageView(() => stageRef.current, () => viewRef.current, {
    isFilled,
    // what changes the map's width at zoom 1
    refit: [colCount, rowCount, mapAspect, store.mapViewConfig.mapWidthMax, store.config.mode],
    mapDragPanGet: () => mapDragPanOf(store),
    gridGet: () => store.data.grid,
    onControl: onStage,
  })
  // the tree of the components: the edit mode's, since everything it does changes the map
  const isTreeShown = store.config.mode === 'edit' && isEditAllowed
  return (
    <div
      className={`map-block-workspace map-block-workspace-${store.config.mode} ${isTreeShown ? 'has-tree' : ''}`}
      style={{ '--map-block-map-width-max': `${store.mapViewConfig.mapWidthMax}px`, '--map-block-map-aspect': mapAspect } as CSSProperties}
    >
      {isTreeShown ? <MapBlockTreePanelTyped store={store} onItemMenu={mapHandler.openTreeItemMenu} onEmptyMenu={mapHandler.openTreeEmptyMenu} onItemProps={mapHandler.openCompProps} /> : null}
      <div className="map-block-preview-panel">
        <div className="map-block-stage" ref={stageRef}>
          <div className="map-block-stage-view" ref={viewRef}>
            <MapBlockEditorMap store={store} mapHandler={mapHandler} drawing={drawing} />
          </div>
          <MapBlockStageZoom stageView={stageView} isFilled={isFilled} mapDragPan={mapDragPanOf(store)} />
        </div>
        <MapBlockEditorStatus store={store} textById={textById} />
      </div>
      <MapBlockEditorConfigPanel store={store} isEditAllowed={isEditAllowed} />
    </div>
  )
})

const selectionEmpty = new Set<string>()

// where on the map a drag moves the view (MapBlockStageView.ts): in Display all of it, nothing else
// takes a drag there; in Edit with the tool Select its empty places (the box of selection is Shift +
// drag); in Select a drag is the range selected, and with the other tools a press draws
function mapDragPanOf(store: MapBlockStore): MapBlockMapDragPan {
  if (store.config.mode === 'display') return 'all'
  if (store.config.mode === 'edit' && store.editState.tool === 'select') return 'empty'
  return 'none'
}

// the map: the part a click, a drag or a key changes
const MapBlockEditorMap = observer(({ store, mapHandler, drawing }: { store: MapBlockStore; mapHandler: MapHandler; drawing: MapBlockDrawing | null }) => {
  const isDisplayMode = store.config.mode === 'display'
  const editState = store.editState
  const mapViewConfig = store.mapViewConfig
  return (
    <MapBlockRender
      data={store.dataDrawn}
      config={{
        mode: store.config.mode,
        selectedBlockIds: isDisplayMode ? selectionEmpty : store.selectState.selectedBlockIds,
        selectedGroupIds: isDisplayMode ? selectionEmpty : store.selectState.selectedGroupIds,
        selectedBlockIdsFinal: isDisplayMode ? selectionEmpty : store.selectedBlockIdsFinal,
        disabledComponentIds: store.mapDisabledComponentIds,
        cellAspectRatio: store.data.grid.cellAspectRatio,
        backgroundColor: mapViewConfig.backgroundColor,
        mapWidthMax: mapViewConfig.mapWidthMax,
        selectRectDrag: store.selectState.rectDrag,
        selectMove: store.selectState.move,
        isSelectMoveEnabled: false,
        editTool: editState.tool,
        editSelectionMode: editState.selectionMode,
        editSelectedComponentId: editState.selectedComponentId,
        editDrag: editState.drag,
        editMultiSelection: store.editMultiSelectionState,
        editRectCreate: editState.rectCreate,
        editPolygonDraw: editState.polygonDraw,
        editNote: editState.note,
        editRelatedIds: store.editRelatedIdSet,
        editTransform: store.selectedEditTransform,
        isBindPicking: editState.tree.bindPick !== null,
        drawing,
        editLineDraw: editState.lineDraw,
        editLinePointSelectedIndexList: store.linePointSelectedIndexList,
      }}
      onEvent={store.handleEvent}
      onComponentContextMenu={mapHandler.openComponentMenu}
      onComponentDoubleClick={mapHandler.toggleBlockPropEditor}
      onMapContextMenu={mapHandler.openMapMenu}
      onVertexContextMenu={mapHandler.openVertexMenu}
      onNoteContextMenu={mapHandler.openNoteMenu}
      onLinePointContextMenu={mapHandler.openLinePointMenu}
    />
  )
})

// the corner of the stage once the map was zoomed or moved: how large, and the way back to all of it
const MapBlockStageZoom = observer(({ stageView, isFilled, mapDragPan }: { stageView: MapBlockStageView; isFilled: boolean; mapDragPan: MapBlockMapDragPan }) => {
  if (!stageView.isChanged) return null
  const title = mapDragPan === 'none'
    ? (isFilled ? 'Wheel: zoom · drag outside the map, middle button or Space + drag: move' : 'Ctrl + wheel: zoom · drag outside the map, middle button or Space + drag: move')
    : (isFilled ? 'Wheel: zoom · drag an empty place, middle button or Space + drag: move' : 'Ctrl + wheel: zoom · drag an empty place, middle button or Space + drag: move')
  return (
    <div className="map-block-stage-zoom" title={mapBlockWord(title)}>
      <span className="map-block-stage-zoom-value">{Math.round(stageView.zoom * 100)}%</span>
      <button type="button" className="map-block-header-button" title={mapBlockWord('The whole map again (or double-click outside the map)')} onClick={() => mapBlockStageViewReset(stageView)}>
        {mapBlockWord('Fit')}
      </button>
    </div>
  )
})

// the strip under the stage: in Select what is selected, with Clear; in Edit what the tool does with
// the pointer and the messages of the edit; in Display nothing
const MapBlockEditorStatus = observer(({ store, textById }: { store: MapBlockStore; textById?: Partial<MapBlockEditorText> }) => {
  const mode = store.config.mode
  if (mode === 'select') return <MapBlockEditorSelection store={store} textById={textById} />
  if (mode !== 'edit') return null
  const editState = store.editState
  return (
    <div className="map-block-status-bar is-edit">
      <span className="map-block-edit-hint">{editHintGet(store)}</span>
      {editState.polygonDraw.problem ? <span className="map-block-edit-message is-error" role="alert">{mapBlockWord('Not closed: {problem}', { problem: mapBlockWord(editState.polygonDraw.problem) })}</span> : null}
      {editState.message ? <span className="map-block-edit-message" role="status">{mapBlockWord(editState.message)}</span> : null}
      {store.drawnOutsideCount > 0 ? (
        <span className="map-block-edit-message is-outside" role="status">
          {mapBlockWord(store.drawnOutsideCount > 1 ? '{count} blocks lie outside the grid.' : '{count} block lies outside the grid.', { count: store.drawnOutsideCount })}
          <button type="button" className="map-block-header-button" title={mapBlockWord('Grow the range of the grid until it holds everything drawn')} onClick={() => store.growGridToDrawn()}>{mapBlockWord('Grow the grid')}</button>
        </span>
      ) : null}
    </div>
  )
})

// what the pointer does now, under the map: the tool's, or, a line selected, what its key points take
function editHintGet(store: MapBlockStore) {
  const editState = store.editState
  const isLineSelected = editState.tool === 'select' && editState.selectionMode === 'single' && store.componentById.get(editState.selectedComponentId ?? '')?.kind === 'line'
  if (!isLineSelected) return mapBlockWord(toolHintById[editState.tool])
  const count = store.linePointSelectedIndexList.length
  if (count === 0) return mapBlockWord('Key points: click: select · Shift + click: the points between · Ctrl + click: one more or less · drag: move · right-click: name')
  return mapBlockWord(count > 1 ? '{count} key points selected · drag one: move them together · Delete: remove them · Esc: let go' : '{count} key point selected · Shift + click another: the points between · Delete: remove it · Esc: let go', { count })
}

const MapBlockEditorSelection = observer(({ store, textById }: { store: MapBlockStore; textById?: Partial<MapBlockEditorText> }) => {
  const text = { clear: mapBlockWord(textDefault.clear), groupSelected: mapBlockWord(textDefault.groupSelected), blockSelected: mapBlockWord(textDefault.blockSelected), none: mapBlockWord(textDefault.none), ...(textById ?? {}) }
  const groupLabelList = store.selectedGroupLabels
  const blockLabelList = store.selectedBlockLabelsFinal
  const isEmpty = groupLabelList.length === 0 && blockLabelList.length === 0
  return (
    <div className="map-block-status-bar is-select">
      <dl className="map-block-status" aria-live="polite">
        <div className="map-block-status-row">
          <dt>{text.groupSelected}</dt>
          <dd className={groupLabelList.length ? '' : 'is-none'}>{groupLabelList.length ? groupLabelList.join('、') : text.none}</dd>
        </div>
        <div className="map-block-status-row">
          <dt>{text.blockSelected}</dt>
          <dd className={blockLabelList.length ? '' : 'is-none'}>{blockLabelList.length ? blockLabelList.join('、') : text.none}</dd>
        </div>
      </dl>
      <button type="button" className="map-block-header-button map-block-clear" disabled={isEmpty} title={isEmpty ? mapBlockWord('Nothing is selected') : undefined} onClick={() => store.handleEvent('clearSelection', {})}>
        {text.clear}
      </button>
    </div>
  )
})

// the map config: drawn again when the map's values, its styles or the panel's own state change,
// not when something is selected or moved
const MapBlockEditorConfigPanel = observer(({ store, isEditAllowed }: { store: MapBlockStore; isEditAllowed: boolean }) => {
  const panelRef = useRef<HTMLElement | null>(null)
  const isEditMode = store.config.mode === 'edit'
  const colorPopupPlacement = useCallback((triggerRect: DOMRect, popupSize: { width: number; height: number }) => {
    const anchorRect = panelRef.current?.getBoundingClientRect() ?? triggerRect
    const boundaryRect = rectFromViewportSize({ width: window.innerWidth, height: window.innerHeight })
    return chooseAnchoredPopupPos(anchorRect, popupSize, boundaryRect, 8)
  }, [])
  const groupCollapsedByPath = store.mapConfigEditorState.groupCollapsedByPath
  const editorConfig = useMemo(() => ({
    width: '100%',
    isLevelLeftShown: false,
    isLevelTopShown: true,
    isReadOnly: !isEditAllowed,
    groupCollapsedByPath,
    keyColWidth: 'min',
    keyColMinWidth: '76px',
    keyColMaxWidth: '112px',
    requestTimeoutMs: 1200,
    valueConfigByType: {
      color: {
        popupSize: { width: 264, height: 480 },
        popupPlacement: colorPopupPlacement,
        modeCommit: 'immediate',
      },
    },
  }), [isEditAllowed, groupCollapsedByPath, colorPopupPlacement])
  return (
    <aside className="map-block-config-panel" ref={panelRef} aria-label={mapBlockWord('Map Config')}>
      <div className="map-block-config-title">{mapBlockWord('Map Config')}</div>
      <div className="map-block-config-body">
        <PropertyEditor data={store.mapConfigEditorData} config={editorConfig} onEvent={store.handleMapConfigEditorEvent} />
        {isEditAllowed && isEditMode && store.mapConfigEditorState.levelTopSelectedId === 'style' ? (
          <button type="button" className="map-block-header-button map-block-style-add" title={mapBlockWord('A new style, which blocks are then given in their properties')} onClick={() => store.styleCreate()}>
            {mapBlockWord('+ New style')}
          </button>
        ) : null}
      </div>
    </aside>
  )
})

function isTextEntryTarget(target: EventTarget | null) {
  const element = target as HTMLElement | null
  if (!element) return false
  const tagName = element.tagName
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || element.isContentEditable === true
}

function listTextShort(labelList: readonly string[]) {
  if (labelList.length <= densityHalveLabelCountMax) return labelList.join(', ')
  return `${labelList.slice(0, densityHalveLabelCountMax).join(', ')} and ${labelList.length - densityHalveLabelCountMax} more`
}

export { MapBlockEditor }
export default MapBlockEditor
