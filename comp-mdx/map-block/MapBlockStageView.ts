import { useEffect, useMemo } from 'react'
import { makeAutoObservable } from 'mobx'

// The view of the stage of the editor (doc/map-block-edit.md#zoom-and-pan): how large the map is
// drawn and where, never part of the map's data (view.mapWidthMax is the map's own; this is the
// reader's look at it, gone with the page).
//
//   wheel                 zoom about the pointer (in a document: with Ctrl or ⌘, or a pinch, so a
//                         plain wheel still scrolls the page)
//   drag outside the map  move the map in the stage (on the map, a drag is the map's: select, move)
//   middle button, or     move it from anywhere, the map too (zoomed in, the map may fill the stage
//   Space held + drag     and leave no outside to drag)
//   double-click there    back to the whole map; also the button Fit of the corner
//
// Zoom is real size: the map is laid out wider (its frame's width = width at zoom 1 × zoom), never
// scaled by a transform, so the map's pointer-to-cell mapping (getBoundingClientRect) stays exact
// and labels stay sharp. The move is a translate of the view, which costs no layout.

const ZOOM_MIN = 0.4
const ZOOM_MAX = 8
// how far the map may leave the stage: this much of it stays inside
const KEEP_IN_VIEW_PX = 80

// what a pointer press on the stage must not start a move from: the map, and the controls around it
const PAN_EXCLUDED_SELECTOR = '.map-block-map, .map-block-range-axis, .map-block-legend, .map-block-stage-zoom, button, input, textarea, select, a, [contenteditable="true"]'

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
  { isFilled, refit }: { isFilled: boolean; refit: unknown[] },
) {
  const stageView = useMemo(() => new MapBlockStageView(), [])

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

    // a drag on the stage outside the map moves the map
    let drag: { pointerId: number; x: number; y: number; panX: number; panY: number } | null = null
    let isSpaceHeld = false
    let isPointerOver = false
    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.button !== 1) return
      // anywhere: the middle button, or Space held; the map is not told of the press
      const isAnywhere = event.button === 1 || isSpaceHeld
      const target = event.target as Element | null
      if (!isAnywhere && target?.closest(PAN_EXCLUDED_SELECTOR)) return
      if (isAnywhere) event.stopPropagation()
      event.preventDefault()
      drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX: stageView.panX, panY: stageView.panY }
      stage.setPointerCapture(event.pointerId)
      stage.classList.add('is-panning')
    }
    const handlePointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      const clamped = panClamp(stage, view, drag.panX + event.clientX - drag.x, drag.panY + event.clientY - drag.y, stageView.panX, stageView.panY)
      stageView.set(stageView.zoom, clamped.x, clamped.y)
      apply()
    }
    const handlePointerUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      drag = null
      stage.classList.remove('is-panning')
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

    // the stage resized (the window, the sidebar): the width at zoom 1 is measured again
    const resizeObserver = new ResizeObserver(() => {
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
    // Fit (the button of the corner) resets the store; the elements follow here
    const applyOnReset = () => apply()
    stageViewListenerSet.set(stageView, applyOnReset)
    apply()
    return () => {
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
