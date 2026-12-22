import { useEffect, useMemo, useRef } from 'react'
import { makeAutoObservable } from 'mobx'

// The view of the stage of the editor (doc/map-block-edit.md#zoom-and-pan): how large the map is
// drawn and where, never part of the map's data (view.mapWidthMax is the map's own; this is the
// reader's look at it, gone with the page).
//
//   wheel                 zoom about the pointer (in a document: with Ctrl or ⌘, or a pinch, so a
//                         plain wheel still scrolls the page)
//   drag outside the map  move the map in the stage
//   drag on the map       where its host leaves it to the view (mapDragPan): its empty places
//                         (Edit, tool Select: the box of selection is then Shift + drag), all of it
//                         (Display); else the drag is the map's (Select: a range selected)
//   middle button, or     move it from anywhere, the map too (zoomed in, the map may fill the stage
//   Space held + drag     and leave no outside to drag)
//   double-click outside  back to the whole map; also the button Fit of the corner
//
// Zoom is real size: the map is laid out wider (its frame's width = width at zoom 1 × zoom), never
// scaled by a transform, so the map's pointer-to-cell mapping (getBoundingClientRect) stays exact
// and labels stay sharp. The move is a translate of the view, which costs no layout.
//
// The same view is set by code through the CONTROL of a stage (MapBlockStageControl): what a host
// reads and sets the viewport with while the stage is drawn (an assistant that shows the reader a
// part of the map, doc/map-assistant.md). It speaks in what the map counts in (grid lines, cells),
// never in pixels of the screen alone: where the middle of the stage is on the grid, which lines
// are seen. A viewport set by code is kept in the stage as one set by hand is: some of the map
// always stays in it.

const ZOOM_MIN = 0.4
const ZOOM_MAX = 8
// how far the map may leave the stage: this much of it stays inside
const KEEP_IN_VIEW_PX = 80

// what a pointer press on the stage must not start a move from: the map, and the controls around it
const PAN_EXCLUDED_SELECTOR = '.map-block-map, .map-block-range-axis, .map-block-legend, .map-block-stage-zoom, button, input, textarea, select, a, [contenteditable="true"]'
// on the map: what a press never moves the view from, even where all of the map does
const PAN_MAP_EXCLUDED_SELECTOR = 'input, textarea, select, a, [contenteditable="true"]'
// a press on the map moves the view only once the pointer went this far: a click stays a click
const PAN_MAP_THRESHOLD_PX = 4

// where on the map a drag moves the view, as the host says for its mode and tool: its empty places
// (nothing drawn under the pointer, the grid only), all of it, or nowhere
export type MapBlockMapDragPan = 'empty' | 'all' | 'none'

export class MapBlockStageView {
  zoom = 1
  panX = 0
  panY = 0

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true })
  }

  get isChanged() {
    return this.zoom !== 1 || this.panX !== 0 || this.panY !== 0
  }

  set(zoom: number, panX: number, panY: number) {
    this.zoom = zoom
    this.panX = panX
    this.panY = panY
  }

  reset() {
    this.set(1, 0, 0)
  }
}

type StageViewElements = {
  stage: HTMLElement
  view: HTMLElement
}

// the grid of the map the stage shows: its cells, both ends included (MapBlockData.ts)
export type MapBlockStageGrid = { rowStart: number; rowEnd: number; colStart: number; colEnd: number }
// a part of the map by grid lines (line r is the top edge of row r): rowStart 3, rowEnd 5 is rows 3 and 4
export type MapBlockStageLineRange = { rowStart: number; rowEnd: number; colStart: number; colEnd: number }

// the viewport of a stage, as its control answers it
export type MapBlockStageViewport = {
  // how large the map is drawn: 1 is the whole map fitted into the stage
  zoom: number
  zoomMin: number
  zoomMax: number
  // how far the map is moved from where it lies by itself, in px of the screen
  panX: number
  panY: number
  // the stage, in px
  stage: { width: number; height: number }
  // the map's box in the stage, in px from the stage's top left
  map: { left: number; top: number; width: number; height: number }
  // one cell, in px, as drawn now
  cell: { width: number; height: number }
  // the point of the grid at the middle of the stage, [row, col] in grid lines (it may lie off the map)
  center: [number, number]
  // the part of the map seen in the stage, in grid lines (fractions: a cell seen in part); null: none of it
  lineRange: MapBlockStageLineRange | null
  // the whole map is seen
  isWhole: boolean
}

export type MapBlockStageViewportChange = {
  zoom?: number
  // the point of the grid put at the middle of the stage, [row, col] in grid lines
  center?: readonly [number, number]
}

// what a host reads and sets the viewport of a stage with, while the stage is drawn
export type MapBlockStageControl = {
  viewportGet: () => MapBlockStageViewport | null
  viewportSet: (change: MapBlockStageViewportChange) => MapBlockStageViewport | null
  // zoom and move so that a part of the map (in grid lines) fills the stage, a margin of cells around it
  rangeShow: (range: MapBlockStageLineRange, option?: { marginCell?: number }) => MapBlockStageViewport | null
  // the whole map again
  reset: () => MapBlockStageViewport | null
  // the elements: for what measures the screen itself (an area the reader drags out on the map)
  elementGet: () => { stage: HTMLElement; view: HTMLElement; map: HTMLElement | null }
}

// the part of the map a rect of the screen covers, in grid lines, kept inside the map; null: none of it
export function stageLineRangeOfRect(
  mapRect: { left: number; top: number; width: number; height: number },
  rect: { left: number; top: number; right: number; bottom: number },
  grid: MapBlockStageGrid,
): MapBlockStageLineRange | null {
  const colCount = grid.colEnd - grid.colStart + 1
  const rowCount = grid.rowEnd - grid.rowStart + 1
  if (!(mapRect.width > 0) || !(mapRect.height > 0) || colCount < 1 || rowCount < 1) return null
  const cellWidth = mapRect.width / colCount
  const cellHeight = mapRect.height / rowCount
  const colStart = Math.max(grid.colStart, grid.colStart + (rect.left - mapRect.left) / cellWidth)
  const colEnd = Math.min(grid.colEnd + 1, grid.colStart + (rect.right - mapRect.left) / cellWidth)
  const rowStart = Math.max(grid.rowStart, grid.rowStart + (rect.top - mapRect.top) / cellHeight)
  const rowEnd = Math.min(grid.rowEnd + 1, grid.rowStart + (rect.bottom - mapRect.top) / cellHeight)
  if (!(colEnd > colStart) || !(rowEnd > rowStart)) return null
  const round = (value: number) => Math.round(value * 100) / 100
  return { rowStart: round(rowStart), rowEnd: round(rowEnd), colStart: round(colStart), colEnd: round(colEnd) }
}

// the zoom at which a part of the map fills a stage: the smaller of what its width and its height
// allow, between the least and the largest zoom
export function stageZoomOfRange(
  range: MapBlockStageLineRange,
  cellAtFit: { width: number; height: number },
  stage: { width: number; height: number },
  marginCell = 0.5,
) {
  const widthCell = Math.max(0.01, range.colEnd - range.colStart) + marginCell * 2
  const heightCell = Math.max(0.01, range.rowEnd - range.rowStart) + marginCell * 2
  if (!(cellAtFit.width > 0) || !(cellAtFit.height > 0)) return 1
  const zoom = Math.min(stage.width / (widthCell * cellAtFit.width), stage.height / (heightCell * cellAtFit.height))
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(zoom * 1000) / 1000))
}

// the width of the map's frame at zoom 1, as the stage lays it out now
function frameWidthAtFit(view: HTMLElement) {
  const frame = view.querySelector<HTMLElement>('.map-block-map-frame')
  if (!frame) return 0
  const width = view.style.width
  const classZoomed = view.classList.contains('is-zoomed')
  view.style.width = ''
  view.classList.remove('is-zoomed')
  const frameWidth = frame.getBoundingClientRect().width
  view.style.width = width
  if (classZoomed) view.classList.add('is-zoomed')
  return frameWidth
}

// the stage's view applied to the elements: the width of the view (zoom), its translate (move), and,
// where the stage is as tall as its map (a framed editor, a narrow one), its height held while
// zoomed, so the page around does not jump
function viewApply(elements: StageViewElements, stageView: MapBlockStageView, widthFit: number) {
  const { stage, view } = elements
  const isZoomed = stageView.zoom !== 1
  if (isZoomed && widthFit > 0) {
    const isHeightOwn = getComputedStyle(stage).containerType === 'size'
    if (!isHeightOwn && !stage.style.height) stage.style.height = `${stage.getBoundingClientRect().height}px`
    view.classList.add('is-zoomed')
    view.style.width = `${widthFit * stageView.zoom}px`
  } else {
    view.classList.remove('is-zoomed')
    view.style.width = ''
    if (!stageView.isChanged) stage.style.height = ''
  }
  view.style.transform = stageView.panX || stageView.panY ? `translate(${stageView.panX}px, ${stageView.panY}px)` : ''
}

// the move kept so that some of the map stays in the stage
function panClamp(stage: HTMLElement, view: HTMLElement, panX: number, panY: number, panXNow: number, panYNow: number) {
  const stageRect = stage.getBoundingClientRect()
  const viewRect = view.getBoundingClientRect()
  // the view's rect where it would be with the move asked
  const left = viewRect.left + (panX - panXNow)
  const top = viewRect.top + (panY - panYNow)
  const keepX = Math.min(KEEP_IN_VIEW_PX, viewRect.width / 2)
  const keepY = Math.min(KEEP_IN_VIEW_PX, viewRect.height / 2)
  let x = panX
  let y = panY
  if (left > stageRect.right - keepX) x -= left - (stageRect.right - keepX)
  if (left + viewRect.width < stageRect.left + keepX) x += stageRect.left + keepX - (left + viewRect.width)
  if (top > stageRect.bottom - keepY) y -= top - (stageRect.bottom - keepY)
  if (top + viewRect.height < stageRect.top + keepY) y += stageRect.top + keepY - (top + viewRect.height)
  return { x, y }
}

function wheelDeltaPx(event: WheelEvent) {
  if (event.deltaMode === 1) return event.deltaY * 16
  if (event.deltaMode === 2) return event.deltaY * 400
  return event.deltaY
}

// wires the stage: wheel, drag, double-click, a resize of the stage; refit: values whose change
// changes the width at zoom 1 (the map's size), so the zoom is laid out again from it
export function useMapBlockStageView(
  stageGet: () => HTMLElement | null,
  viewGet: () => HTMLElement | null,
  { isFilled, refit, mapDragPanGet, gridGet, onControl }: {
    isFilled: boolean
    refit: unknown[]
    mapDragPanGet?: () => MapBlockMapDragPan
    // the grid of the map shown, read when the control is asked: what it turns px into lines with
    gridGet?: () => MapBlockStageGrid
    // told the control of the stage once it is drawn, and null when it goes
    onControl?: (control: MapBlockStageControl | null) => void
  },
) {
  const stageView = useMemo(() => new MapBlockStageView(), [])
  // read at each press, so the mode and the tool of that moment count
  const mapDragPanGetRef = useRef(mapDragPanGet)
  mapDragPanGetRef.current = mapDragPanGet
  const gridGetRef = useRef(gridGet)
  gridGetRef.current = gridGet
  const onControlRef = useRef(onControl)
  onControlRef.current = onControl

  useEffect(() => {
    const stage = stageGet()
    const view = viewGet()
    if (!stage || !view) return undefined
    const elements = { stage, view }
    let widthFit = 0
    const widthFitGet = () => {
      if (!widthFit) widthFit = frameWidthAtFit(view)
      return widthFit
    }
    const apply = () => viewApply(elements, stageView, stageView.zoom === 1 ? 0 : widthFitGet())

    // zoom about a point of the screen: the point of the map under it stays under it
    let zoomPending: { factor: number; x: number; y: number } | null = null
    let frameId = 0
    const zoomFlush = () => {
      frameId = 0
      const pending = zoomPending
      zoomPending = null
      if (!pending) return
      const map = view.querySelector<HTMLElement>('.map-block-map')
      if (!map) return
      const zoomNext = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, stageView.zoom * pending.factor))
      if (zoomNext === stageView.zoom) return
      const rectBefore = map.getBoundingClientRect()
      const fx = (pending.x - rectBefore.left) / rectBefore.width
      const fy = (pending.y - rectBefore.top) / rectBefore.height
      // snapping to 1 near it: the whole map again, as it is laid out without a zoom
      const zoom = Math.abs(zoomNext - 1) < 0.03 ? 1 : zoomNext
      stageView.set(zoom, stageView.panX, stageView.panY)
      apply()
      const rectAfter = map.getBoundingClientRect()
      const panX = stageView.panX + pending.x - (rectAfter.left + fx * rectAfter.width)
      const panY = stageView.panY + pending.y - (rectAfter.top + fy * rectAfter.height)
      const clamped = panClamp(stage, view, panX, panY, stageView.panX, stageView.panY)
      stageView.set(zoom, clamped.x, clamped.y)
      apply()
    }
    const handleWheel = (event: WheelEvent) => {
      const isPinch = event.ctrlKey
      if (!isFilled && !isPinch && !event.metaKey) return
      event.preventDefault()
      // a pinch (Ctrl set by the browser) gives small steps, a wheel large ones, with Ctrl too
      const delta = Math.max(-240, Math.min(240, wheelDeltaPx(event)))
      const factor = Math.exp(-delta * (isPinch && Math.abs(delta) < 40 ? 0.01 : 0.0015))
      zoomPending = { factor: (zoomPending?.factor ?? 1) * factor, x: event.clientX, y: event.clientY }
      if (!frameId) frameId = window.requestAnimationFrame(zoomFlush)
    }

    // a press on the map that the host leaves to the view (mapDragPanGet): an empty place of it, or
    // any place but a field. with Shift, Ctrl, ⌘ or Alt the press stays the map's (a box of selection)
    const isMapPannableAt = (target: Element | null, event: PointerEvent) => {
      const map = target?.closest('.map-block-map')
      if (!map || !target || event.button !== 0) return false
      if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return false
      const rule = mapDragPanGetRef.current?.() ?? 'none'
      if (rule === 'all') return !target.closest(PAN_MAP_EXCLUDED_SELECTOR)
      return rule === 'empty' && (target === map || target.classList.contains('map-block-grid-lines'))
    }

    // a drag on the stage outside the map moves the map; one begun on the map, once it went far
    // enough (isOnMap: until then it is a press that may still be a click)
    let drag: { pointerId: number; x: number; y: number; panX: number; panY: number; isOnMap: boolean; isMoving: boolean } | null = null
    // a click ending a move begun on the map is not the map's (it would let the selection go)
    let clickSuppressUntil = 0
    let isSpaceHeld = false
    let isPointerOver = false
    const dragBegin = (event: PointerEvent, isOnMap: boolean) => {
      drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX: stageView.panX, panY: stageView.panY, isOnMap, isMoving: !isOnMap }
      if (isOnMap) return
      stage.setPointerCapture(event.pointerId)
      stage.classList.add('is-panning')
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.button !== 1) return
      // anywhere: the middle button, or Space held; the map is not told of the press
      const isAnywhere = event.button === 1 || isSpaceHeld
      const target = event.target as Element | null
      if (!isAnywhere && isMapPannableAt(target, event)) {
        // the map is not told of the press either (it would begin a box of selection); a press let
        // go where it began still reaches it as a click
        event.stopPropagation()
        event.preventDefault()
        dragBegin(event, true)
        return
      }
      if (!isAnywhere && target?.closest(PAN_EXCLUDED_SELECTOR)) return
      if (isAnywhere) event.stopPropagation()
      event.preventDefault()
      dragBegin(event, false)
    }
    const handlePointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      if (!drag.isMoving) {
        // let go outside the stage before it moved (no capture yet, so no pointerup came here)
        if ((event.buttons & 1) === 0) {
          drag = null
          return
        }
        if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < PAN_MAP_THRESHOLD_PX) return
        drag.isMoving = true
        stage.setPointerCapture(event.pointerId)
        stage.classList.add('is-panning')
      }
      const clamped = panClamp(stage, view, drag.panX + event.clientX - drag.x, drag.panY + event.clientY - drag.y, stageView.panX, stageView.panY)
      stageView.set(stageView.zoom, clamped.x, clamped.y)
      apply()
    }
    const handlePointerUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      if (drag.isOnMap && drag.isMoving) clickSuppressUntil = window.performance.now() + 350
      drag = null
      stage.classList.remove('is-panning')
    }
    const handleClickCapture = (event: MouseEvent) => {
      if (window.performance.now() > clickSuppressUntil) return
      clickSuppressUntil = 0
      event.stopPropagation()
      event.preventDefault()
    }
    // Space held while the pointer is on the stage: the next press moves the map (a key typed into
    // a field is the field's)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== ' ' || !isPointerOver || isSpaceHeld) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      event.preventDefault()
      isSpaceHeld = true
      stage.classList.add('is-space-held')
    }
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key !== ' ' || !isSpaceHeld) return
      isSpaceHeld = false
      stage.classList.remove('is-space-held')
    }
    const handlePointerEnter = () => { isPointerOver = true }
    const handlePointerLeave = () => { isPointerOver = false }
    // a middle press would start the browser's autoscroll
    const handleMouseDown = (event: MouseEvent) => {
      if (event.button === 1) event.preventDefault()
    }

    const handleDoubleClick = (event: MouseEvent) => {
      const target = event.target as Element | null
      if (target?.closest(PAN_EXCLUDED_SELECTOR)) return
      stageView.reset()
      apply()
    }

    // the stage resized (the window, the sidebar): its height told to the map, which fits in it
    // (MapBlock.css: --map-block-stage-height, its content box, as 100cqh was), and the width at zoom
    // 1 measured again
    const resizeObserver = new ResizeObserver((entryList) => {
      const height = entryList[entryList.length - 1]?.contentRect.height
      if (height !== undefined) stage.style.setProperty('--map-block-stage-height', `${height}px`)
      widthFit = 0
      apply()
    })
    resizeObserver.observe(stage)

    stage.addEventListener('wheel', handleWheel, { passive: false })
    stage.addEventListener('pointerdown', handlePointerDown, { capture: true })
    stage.addEventListener('mousedown', handleMouseDown)
    stage.addEventListener('pointerenter', handlePointerEnter)
    stage.addEventListener('pointerleave', handlePointerLeave)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    stage.addEventListener('pointermove', handlePointerMove)
    stage.addEventListener('pointerup', handlePointerUp)
    stage.addEventListener('pointercancel', handlePointerUp)
    stage.addEventListener('dblclick', handleDoubleClick)
    stage.addEventListener('click', handleClickCapture, { capture: true })
    // Fit (the button of the corner) resets the store; the elements follow here
    const applyOnReset = () => apply()
    stageViewListenerSet.set(stageView, applyOnReset)
    apply()

    // ---- the control: the viewport read and set by code, in what the map counts in ----
    const mapGet = () => view.querySelector<HTMLElement>('.map-block-map')
    const viewportGet = (): MapBlockStageViewport | null => {
      const map = mapGet()
      const grid = gridGetRef.current?.()
      if (!map || !grid) return null
      const stageRect = stage.getBoundingClientRect()
      const mapRect = map.getBoundingClientRect()
      const colCount = grid.colEnd - grid.colStart + 1
      const rowCount = grid.rowEnd - grid.rowStart + 1
      if (!(mapRect.width > 0) || !(mapRect.height > 0) || colCount < 1 || rowCount < 1) return null
      const cellWidth = mapRect.width / colCount
      const cellHeight = mapRect.height / rowCount
      const round = (value: number) => Math.round(value * 100) / 100
      const lineRange = stageLineRangeOfRect(mapRect, stageRect, grid)
      return {
        zoom: round(stageView.zoom),
        zoomMin: ZOOM_MIN,
        zoomMax: ZOOM_MAX,
        panX: Math.round(stageView.panX),
        panY: Math.round(stageView.panY),
        stage: { width: Math.round(stageRect.width), height: Math.round(stageRect.height) },
        map: { left: Math.round(mapRect.left - stageRect.left), top: Math.round(mapRect.top - stageRect.top), width: Math.round(mapRect.width), height: Math.round(mapRect.height) },
        cell: { width: round(cellWidth), height: round(cellHeight) },
        center: [round(grid.rowStart + (stageRect.top + stageRect.height / 2 - mapRect.top) / cellHeight), round(grid.colStart + (stageRect.left + stageRect.width / 2 - mapRect.left) / cellWidth)],
        lineRange,
        isWhole: Boolean(lineRange) && lineRange!.rowStart <= grid.rowStart && lineRange!.colStart <= grid.colStart && lineRange!.rowEnd >= grid.rowEnd + 1 && lineRange!.colEnd >= grid.colEnd + 1,
      }
    }
    // a point of the grid put at the middle of the stage: the move that brings it there, kept so
    // that some of the map stays in the stage
    const centerApply = (center: readonly [number, number]) => {
      const map = mapGet()
      const grid = gridGetRef.current?.()
      if (!map || !grid) return
      const stageRect = stage.getBoundingClientRect()
      const mapRect = map.getBoundingClientRect()
      const cellWidth = mapRect.width / (grid.colEnd - grid.colStart + 1)
      const cellHeight = mapRect.height / (grid.rowEnd - grid.rowStart + 1)
      const pointX = mapRect.left + (Number(center[1]) - grid.colStart) * cellWidth
      const pointY = mapRect.top + (Number(center[0]) - grid.rowStart) * cellHeight
      if (!Number.isFinite(pointX) || !Number.isFinite(pointY)) return
      const panX = stageView.panX + (stageRect.left + stageRect.width / 2 - pointX)
      const panY = stageView.panY + (stageRect.top + stageRect.height / 2 - pointY)
      const clamped = panClamp(stage, view, panX, panY, stageView.panX, stageView.panY)
      stageView.set(stageView.zoom, Math.round(clamped.x), Math.round(clamped.y))
      apply()
    }
    const viewportSet = (change: MapBlockStageViewportChange) => {
      const zoomAsked = Number(change?.zoom)
      if (Number.isFinite(zoomAsked) && zoomAsked > 0) {
        const zoomNext = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomAsked))
        // the middle of the stage stays where it was on the grid, unless another is asked for
        const centerKept = change.center ?? viewportGet()?.center
        const zoom = Math.abs(zoomNext - 1) < 0.03 ? 1 : zoomNext
        stageView.set(zoom, zoom === 1 && !change.center ? 0 : stageView.panX, zoom === 1 && !change.center ? 0 : stageView.panY)
        apply()
        if (centerKept && !(zoom === 1 && !change.center)) centerApply(centerKept)
      } else if (change?.center) centerApply(change.center)
      return viewportGet()
    }
    const control: MapBlockStageControl = {
      viewportGet,
      viewportSet,
      rangeShow: (range, option) => {
        const now = viewportGet()
        if (!now) return null
        // one cell at zoom 1: what it is now, taken back by the zoom
        const cellAtFit = { width: now.cell.width / stageView.zoom, height: now.cell.height / stageView.zoom }
        const zoom = stageZoomOfRange(range, cellAtFit, now.stage, option?.marginCell)
        return viewportSet({ zoom, center: [(Number(range.rowStart) + Number(range.rowEnd)) / 2, (Number(range.colStart) + Number(range.colEnd)) / 2] })
      },
      reset: () => {
        stageView.reset()
        apply()
        return viewportGet()
      },
      elementGet: () => ({ stage, view, map: mapGet() }),
    }
    onControlRef.current?.(control)
    return () => {
      onControlRef.current?.(null)
      if (frameId) window.cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      stage.removeEventListener('wheel', handleWheel)
      stage.removeEventListener('pointerdown', handlePointerDown, { capture: true })
      stage.removeEventListener('mousedown', handleMouseDown)
      stage.removeEventListener('pointerenter', handlePointerEnter)
      stage.removeEventListener('pointerleave', handlePointerLeave)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      stage.removeEventListener('pointermove', handlePointerMove)
      stage.removeEventListener('pointerup', handlePointerUp)
      stage.removeEventListener('pointercancel', handlePointerUp)
      stage.removeEventListener('dblclick', handleDoubleClick)
      stage.removeEventListener('click', handleClickCapture, { capture: true })
      stageViewListenerSet.delete(stageView)
    }
    // refit: the map's size changed, its width at zoom 1 with it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageView, isFilled, ...refit])

  return stageView
}

// the elements of a stage view, laid out again when its view is reset from outside the hook
const stageViewListenerSet = new Map<MapBlockStageView, () => void>()

export function mapBlockStageViewReset(stageView: MapBlockStageView) {
  stageView.reset()
  stageViewListenerSet.get(stageView)?.()
}
