// The data of one block map (doc/map-block-data.md): a grid of cells, and the components
// lying on it, blocks, lines through points of the grid (doc/map-block-line.md), the groups
// holding them (a tree: a group may hold groups) and the transforms drawing them again
// (doc/map-block-tree.md). A map says what its objects are and where they lie; how they are
// drawn is given by whoever shows it (doc/map-block.md#a-map-is-geometry-its-look-is-given). This file is the format: its types, how a
// map read from anywhere is made valid, how it is written as text, how the format of the first
// version is read, and what a shape is (a rectangle of cells, or a polygon on the grid lines).
import {
  type GridLineBox,
  type GridPoint,
  polygonIsRect,
  polygonLineBoxGet,
  polygonNormalize,
} from './MapBlockGeom'

export type { GridPoint, GridLineBox }

export const MAP_BLOCK_FORMAT_VERSION = 2

// a range of cells, by cell index, both ends included
export type GridRectRange = {
  rowStart: number
  rowEnd: number
  colStart: number
  colEnd: number
}

// a box between grid lines (a selection drag): continuous, ends are lines
export type GridBoxRange = GridLineBox

export type MapBlockShapeRect = { type: 'rect' } & GridRectRange
export type MapBlockShapePolygon = { type: 'polygon'; pointList: GridPoint[] }
export type MapBlockShape = MapBlockShapeRect | MapBlockShapePolygon

type MapBlockCompBase = {
  id: string
  label: string
  // not drawn, and nothing it holds: the eye of its row in the tree (doc/map-block-tree.md#visibility)
  isHidden?: true
  // what the object is, in words of whoever uses the map (jr, metro, ginza): what a drawing
  // goes by to draw it (MapBlockDrawing.ts). The map itself reads nothing into them
  classList?: string[]
  // free data of whoever uses the map (an application linking a block to its own items)
  metadata?: Record<string, unknown>
}

// What a block drawn by a transform says of where it comes from. Never part of a map's data: it is
// set on the blocks of a resolved map only (MapBlockResolve.ts), and is not written.
export type MapBlockDrawn = {
  // the block it is a copy of
  sourceId?: string
  // the transform that drew it (the outermost one that moved it): what a click on it selects
  by?: string
  // every transform that moved it, from the innermost
  byList?: string[]
  // a block bound to a transform that does not keep it where it is: shown faint in the edit mode
  // only, so that it can still be moved and reshaped there
  isSourceOnly?: true
}

export type MapBlockBlock = MapBlockCompBase & {
  kind: 'block'
  shape: MapBlockShape
  drawn?: MapBlockDrawn
  // the style it is drawn in (styleList); absent, the color of its group
  styleId?: string
  // its label written downward, a letter under a letter (a tall narrow block); absent, across
  labelDirection?: 'vertical'
  // the point its label is centered on, where the middle of the block is taken by something
  // lying over it (a city drawn on the block around it); absent, the middle
  labelAt?: GridPoint
}
export type MapBlockGroup = MapBlockCompBase & {
  kind: 'group'
  // the block carrying its name; absent, the group is not drawn itself (it only holds)
  shape?: MapBlockShape
  // what it holds, in the order of its rows in the tree: blocks, groups, transforms. a component
  // is held by one group at most, and no group holds itself through others
  childIdList: string[]
  // the color of the group's blocks; absent, a color of the palette by the group's order
  color?: string
}

// A transform (doc/map-block-tree.md#transforms): an item that draws what it is bound to again,
// moved. What it is bound to is named, by id, under the name of the parameter it fills (every
// type has "source" today; a type of several parameters names several). A transform is an item
// of the tree like any other: where it lies there says nothing of what it is bound to.
export const MAP_BLOCK_TRANSFORM_TYPE_LIST = ['array', 'mirror', 'rotate'] as const
export type MapBlockTransformType = typeof MAP_BLOCK_TRANSFORM_TYPE_LIST[number]
// the parameters each type binds, in the order they are shown
export const MAP_BLOCK_TRANSFORM_BIND_BY_TYPE: Record<MapBlockTransformType, readonly string[]> = {
  array: ['source'],
  mirror: ['source'],
  rotate: ['source'],
}
export const MAP_BLOCK_MIRROR_AXIS_LIST = ['vertical', 'horizontal'] as const
export type MapBlockMirrorAxis = typeof MAP_BLOCK_MIRROR_AXIS_LIST[number]
export const MAP_BLOCK_ARRAY_COUNT_MAX = 200

// a counter: a name the labels of what a transform draws may use ({row}), and the value it has
// in each copy: numbers from start (by step), letters from start (A, B, …, Z, AA), or a list
export type MapBlockCounter = {
  name: string
  start?: number | string
  step?: number
  list?: string[]
}

type MapBlockTransformBase = MapBlockCompBase & {
  kind: 'transform'
  bind: Record<string, string>
  counter?: MapBlockCounter
}
// count times in all, the first where the source is, each further one moved by step (and turned by
// turn degrees about center)
export type MapBlockTransformArray = MapBlockTransformBase & {
  type: 'array'
  count: number
  step: GridPoint
  turn?: number
  center?: GridPoint
}
// once more on the other side of a grid line: a vertical axis (a column line) swaps left and right
export type MapBlockTransformMirror = MapBlockTransformBase & {
  type: 'mirror'
  axis: MapBlockMirrorAxis
  at: number
  isSourceKept: boolean
}
// turned by angle degrees (clockwise) about a point
export type MapBlockTransformRotate = MapBlockTransformBase & {
  type: 'rotate'
  angle: number
  center: GridPoint
  isSourceKept: boolean
}
export type MapBlockTransform = MapBlockTransformArray | MapBlockTransformMirror | MapBlockTransformRotate

// A line (doc/map-block-line.md): no shape, a run through key points, each a point of the grid
// (a crossing of grid lines). A key point may have a name (a station of a railway), and say where
// its name stands from it. The line says nothing of how it is drawn.
//   [row, col]   [row, col, name]   [row, col, name, place]
export type MapBlockLinePoint = [number, number] | [number, number, string] | [number, number, string, MapBlockNotePlace]
export type MapBlockLine = MapBlockCompBase & {
  kind: 'line'
  pointList: MapBlockLinePoint[]
  // its last point joined back to its first (a loop)
  isClosed?: true
}

export type MapBlockComp = MapBlockBlock | MapBlockGroup | MapBlockTransform | MapBlockLine
// a component that has a place on the map: a block, or a group drawn with its name
export type MapBlockCompShaped = MapBlockBlock | (MapBlockGroup & { shape: MapBlockShape })

export type MapBlockGrid = GridRectRange & {
  cellAspectRatio: { width: number; height: number }
}

export type MapBlockView = {
  mapWidthMax: number
  backgroundColor: string
  groupGreyedIdList: string[]
  // the size of the labels in cells (0.4: four tenths of a cell's width), so that they grow and
  // shrink with the map; absent, the size the labels always had, which follows the window
  labelSize?: number
  // the styles that have a label listed under the map, each with a swatch drawn in it
  isLegendShown?: boolean
}

// How a block is drawn (doc/map-block-style.md): a look with a name, which a map keeps once
// and its blocks refer to. Every length is in cells (the width of one cell is 1), so a style
// looks the same at any size of the map. What a style does not say is drawn as without it.
export const MAP_BLOCK_STYLE_LINE_LIST = ['solid', 'dashed', 'dotted'] as const
export const MAP_BLOCK_STYLE_PATTERN_LIST = ['hatch', 'cross', 'dots'] as const
export type MapBlockStyleLine = typeof MAP_BLOCK_STYLE_LINE_LIST[number]
export type MapBlockStylePattern = typeof MAP_BLOCK_STYLE_PATTERN_LIST[number]

export type MapBlockStyle = {
  id: string
  // what the style means, said in the legend (不可, 一部のみ); empty, the legend leaves it out
  label: string
  fill?: string
  border?: string
  borderWidth?: number
  borderLine?: MapBlockStyleLine
  // the corners rounded, by this much of a cell
  radius?: number
  textColor?: string
  textSize?: number
  // lines or dots drawn over the fill, in patternColor
  pattern?: MapBlockStylePattern
  patternColor?: string
}

// A note (doc/map-block-style.md#notes): words standing at a point of the map, with or without
// a mark at that point (a cross on a border crossing). A note is no block: it is neither
// selected nor in a group, and it lies over the blocks.
export const MAP_BLOCK_NOTE_SYMBOL_LIST = ['cross', 'circle', 'dot', 'check'] as const
// where the words of a note are from its point: beside it, at a corner of it (lower-right: to the
// right of the mark and below the point, as words under a border that the mark sits on), or on it
export const MAP_BLOCK_NOTE_PLACE_LIST = ['right', 'left', 'above', 'below', 'upper-right', 'lower-right', 'upper-left', 'lower-left', 'center'] as const
export type MapBlockNoteSymbol = typeof MAP_BLOCK_NOTE_SYMBOL_LIST[number]
export type MapBlockNotePlace = typeof MAP_BLOCK_NOTE_PLACE_LIST[number]

export type MapBlockNote = {
  id: string
  text: string
  // the point it stands at, on the grid lines and between them ([3.5, 2] is the left edge of
  // the middle of row 3)
  at: GridPoint
  // where its words are from the point; absent, right of it
  place?: MapBlockNotePlace
  // the mark drawn on the point; absent, the words only
  symbol?: MapBlockNoteSymbol
  color?: string
  // the size of the words and of the mark, in cells
  size?: number
  symbolSize?: number
  isBold?: boolean
}

// what a map is a map of (doc/map-block-data.md#the-subject-of-a-map): maps of the same area
// and unit are variants of one another, ways of drawing the same thing
export type MapBlockSubject = {
  // the area mapped, by a code of the author's (jp, jp/kanto)
  area: string
  // what one block is (prefecture, region, ward)
  unit: string
  // which way of drawing it this map is (tile, square, wide)
  variant: string
}

export type MapBlockData = {
  formatVersion: typeof MAP_BLOCK_FORMAT_VERSION
  label: string
  description?: string
  subject?: MapBlockSubject
  grid: MapBlockGrid
  view: MapBlockView
  styleList?: MapBlockStyle[]
  compList: MapBlockComp[]
  noteList?: MapBlockNote[]
}

export type MapBlockTextFormat = 'tight' | 'pretty'

export const MAP_BLOCK_VIEW_DEFAULT: MapBlockView = {
  mapWidthMax: 620,
  backgroundColor: '#eaf5ff',
  groupGreyedIdList: [],
}

export const MAP_BLOCK_MAP_WIDTH_MIN = 360
export const MAP_BLOCK_MAP_WIDTH_MAX = 980
// the lengths of a style and of a note, in cells
export const MAP_BLOCK_LENGTH_MAX = 8
export const MAP_BLOCK_NOTE_SIZE_DEFAULT = 0.3
export const MAP_BLOCK_NOTE_SYMBOL_SIZE_DEFAULT = 0.5

// ---------- reading a map ----------

// a map as the store keeps it, from whatever was read (a file, an asset, a paste): the
// format of the first version is converted, missing values get their defaults
export function mapBlockDataNormalize(dataRaw: unknown): MapBlockData {
  const dataInput = (dataRaw && typeof dataRaw === 'object' ? dataRaw : {}) as Record<string, any>
  const data = mapBlockDataIsV1(dataInput) ? mapBlockDataFromV1(dataInput) : dataClone(dataInput)
  const grid = (data.grid ?? {}) as Partial<MapBlockGrid>
  const view = (data.view ?? {}) as Partial<MapBlockView>
  const rowStart = numberInt(grid.rowStart, 1)
  const colStart = numberInt(grid.colStart, 1)
  const styleList = listUniqueById((Array.isArray(data.styleList) ? data.styleList : []).map(styleNormalize))
  const styleIdSet = new Set(styleList.map((style) => style.id))
  const noteList = listUniqueById((Array.isArray(data.noteList) ? data.noteList : []).map(noteNormalize))
  const subject = subjectNormalize(data.subject)
  const labelSize = lengthNormalize(view.labelSize)
  // the keys in the order of the text; one that is absent is not written, so a map without
  // styles and notes reads and writes as it always did
  return {
    formatVersion: MAP_BLOCK_FORMAT_VERSION,
    label: String(data.label ?? ''),
    ...(typeof data.description === 'string' && data.description ? { description: data.description } : {}),
    ...(subject ? { subject } : {}),
    grid: {
      rowStart,
      rowEnd: Math.max(rowStart, numberInt(grid.rowEnd, rowStart)),
      colStart,
      colEnd: Math.max(colStart, numberInt(grid.colEnd, colStart)),
      cellAspectRatio: {
        width: Math.max(0.2, Number(grid.cellAspectRatio?.width) || 1),
        height: Math.max(0.2, Number(grid.cellAspectRatio?.height) || 1),
      },
    },
    view: {
      mapWidthMax: Math.max(MAP_BLOCK_MAP_WIDTH_MIN, Math.min(MAP_BLOCK_MAP_WIDTH_MAX, Math.round(Number(view.mapWidthMax) || MAP_BLOCK_VIEW_DEFAULT.mapWidthMax))),
      backgroundColor: colorValueNormalize(view.backgroundColor, MAP_BLOCK_VIEW_DEFAULT.backgroundColor),
      groupGreyedIdList: Array.isArray(view.groupGreyedIdList) ? view.groupGreyedIdList.map(String) : [],
      ...(labelSize !== undefined ? { labelSize } : {}),
      ...(view.isLegendShown === true ? { isLegendShown: true } : {}),
    },
    ...(styleList.length > 0 ? { styleList } : {}),
    compList: compTreeNormalize((Array.isArray(data.compList) ? data.compList : [])
      .map((compRaw: unknown) => compNormalize(compRaw, styleIdSet))
      .filter((comp: MapBlockComp | null): comp is MapBlockComp => comp !== null)),
    ...(noteList.length > 0 ? { noteList } : {}),
  }
}

// a length in cells: a positive number up to MAP_BLOCK_LENGTH_MAX, or nothing
function lengthNormalize(valueRaw: unknown): number | undefined {
  const value = Number(valueRaw)
  if (valueRaw === undefined || valueRaw === null || valueRaw === '' || !Number.isFinite(value) || value <= 0) return undefined
  return Math.min(MAP_BLOCK_LENGTH_MAX, Math.round(value * 1000) / 1000)
}

function pointOptionalNormalize(pointRaw: unknown): GridPoint | null {
  if (!Array.isArray(pointRaw) || pointRaw.length < 2) return null
  const row = Number(pointRaw[0])
  const col = Number(pointRaw[1])
  return Number.isFinite(row) && Number.isFinite(col) ? [row, col] : null
}

function colorOptionalNormalize(valueRaw: unknown): string | undefined {
  const value = colorValueNormalize(valueRaw, '')
  return value || undefined
}

function listUniqueById<Item extends { id: string }>(list: (Item | null)[]): Item[] {
  const idSet = new Set<string>()
  return list.filter((item): item is Item => {
    if (!item || idSet.has(item.id)) return false
    idSet.add(item.id)
    return true
  })
}

export function styleNormalize(styleRaw: any): MapBlockStyle | null {
  if (!styleRaw || typeof styleRaw !== 'object') return null
  const id = String(styleRaw.id ?? '')
  if (!id) return null
  const fill = colorOptionalNormalize(styleRaw.fill)
  const border = colorOptionalNormalize(styleRaw.border)
  const borderWidth = lengthNormalize(styleRaw.borderWidth)
  const radius = lengthNormalize(styleRaw.radius)
  const textColor = colorOptionalNormalize(styleRaw.textColor)
  const textSize = lengthNormalize(styleRaw.textSize)
  const patternColor = colorOptionalNormalize(styleRaw.patternColor)
  return {
    id,
    label: String(styleRaw.label ?? ''),
    ...(fill ? { fill } : {}),
    ...(border ? { border } : {}),
    ...(borderWidth !== undefined ? { borderWidth } : {}),
    ...(MAP_BLOCK_STYLE_LINE_LIST.includes(styleRaw.borderLine) && styleRaw.borderLine !== 'solid' ? { borderLine: styleRaw.borderLine } : {}),
    ...(radius !== undefined ? { radius } : {}),
    ...(textColor ? { textColor } : {}),
    ...(textSize !== undefined ? { textSize } : {}),
    ...(MAP_BLOCK_STYLE_PATTERN_LIST.includes(styleRaw.pattern) ? { pattern: styleRaw.pattern } : {}),
    ...(patternColor ? { patternColor } : {}),
  }
}

export function noteNormalize(noteRaw: any): MapBlockNote | null {
  if (!noteRaw || typeof noteRaw !== 'object') return null
  const id = String(noteRaw.id ?? '')
  if (!id || !Array.isArray(noteRaw.at) || noteRaw.at.length < 2) return null
  const row = Number(noteRaw.at[0])
  const col = Number(noteRaw.at[1])
  if (!Number.isFinite(row) || !Number.isFinite(col)) return null
  const color = colorOptionalNormalize(noteRaw.color)
  const size = lengthNormalize(noteRaw.size)
  const symbolSize = lengthNormalize(noteRaw.symbolSize)
  return {
    id,
    text: String(noteRaw.text ?? ''),
    at: [row, col],
    ...(MAP_BLOCK_NOTE_PLACE_LIST.includes(noteRaw.place) && noteRaw.place !== 'right' ? { place: noteRaw.place } : {}),
    ...(MAP_BLOCK_NOTE_SYMBOL_LIST.includes(noteRaw.symbol) ? { symbol: noteRaw.symbol } : {}),
    ...(color ? { color } : {}),
    ...(size !== undefined ? { size } : {}),
    ...(symbolSize !== undefined ? { symbolSize } : {}),
    ...(noteRaw.isBold === true ? { isBold: true } : {}),
  }
}

function subjectNormalize(subjectRaw: any): MapBlockSubject | null {
  if (!subjectRaw || typeof subjectRaw !== 'object') return null
  const area = String(subjectRaw.area ?? '').trim()
  const unit = String(subjectRaw.unit ?? '').trim()
  if (!area || !unit) return null
  return { area, unit, variant: String(subjectRaw.variant ?? '').trim() }
}

export function colorValueNormalize(valueRaw: unknown, fallback: string) {
  const valueText = String(valueRaw || '').trim()
  if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(valueText)) return valueText
  return fallback
}

function compNormalize(compRaw: any, styleIdSet: ReadonlySet<string> = new Set()): MapBlockComp | null {
  if (!compRaw || typeof compRaw !== 'object') return null
  const id = String(compRaw.id ?? '')
  if (!id) return null
  const label = String(compRaw.label ?? '')
  const hidden = compRaw.isHidden === true ? { isHidden: true as const } : {}
  const metadata = compRaw.metadata && typeof compRaw.metadata === 'object' && Object.keys(compRaw.metadata).length > 0 ? { metadata: { ...compRaw.metadata } } : {}
  const classList = classListNormalize(compRaw.classList)
  const classes = classList.length > 0 ? { classList } : {}
  if (compRaw.kind === 'transform') return transformNormalize(compRaw, { id, label, hidden, metadata })
  if (compRaw.kind === 'line') {
    const pointList = linePointListNormalize(compRaw.pointList)
    if (pointList.length < 2) return null
    return { id, kind: 'line', label, pointList, ...(compRaw.isClosed === true ? { isClosed: true as const } : {}), ...classes, ...hidden, ...metadata }
  }
  const shape = shapeNormalize(compRaw.shape)
  // the keys in the order a line of the tight text reads well: what it is, then where
  if (compRaw.kind === 'group') {
    // a group without a shape is not drawn itself: it only holds
    return {
      id,
      kind: 'group',
      label,
      ...(shape ? { shape } : {}),
      childIdList: Array.isArray(compRaw.childIdList) ? compRaw.childIdList.map(String) : [],
      ...(typeof compRaw.color === 'string' && compRaw.color ? { color: compRaw.color } : {}),
      ...hidden,
      ...metadata,
    }
  }
  if (!shape) return null
  // a block naming a style the map has not is drawn as without one, and the name is let go
  return {
    id,
    kind: 'block',
    label,
    shape,
    ...(typeof compRaw.styleId === 'string' && styleIdSet.has(compRaw.styleId) ? { styleId: compRaw.styleId } : {}),
    ...(compRaw.labelDirection === 'vertical' ? { labelDirection: 'vertical' as const } : {}),
    ...(pointOptionalNormalize(compRaw.labelAt) ? { labelAt: pointOptionalNormalize(compRaw.labelAt)! } : {}),
    ...classes,
    ...hidden,
    ...metadata,
  }
}

// the classes of an object: words of letters, digits, "-" and "_", each once
export function classListNormalize(classListRaw: unknown): string[] {
  const list = typeof classListRaw === 'string' ? classListRaw.split(/[\s,]+/) : Array.isArray(classListRaw) ? classListRaw.map(String) : []
  return [...new Set(list.map((name) => name.trim()).filter((name) => /^[A-Za-z0-9_-]+$/.test(name)))]
}

// the key points of a line as they are kept: on the points of the grid (whole lines), a name
// only where there is one, a place only where it is not the usual one (right of the point), and
// no point twice in a row unless it is named
export function linePointListNormalize(pointListRaw: unknown): MapBlockLinePoint[] {
  const pointList: MapBlockLinePoint[] = []
  for (const pointRaw of Array.isArray(pointListRaw) ? pointListRaw : []) {
    if (!Array.isArray(pointRaw) || pointRaw.length < 2) continue
    const row = Math.round(Number(pointRaw[0]))
    const col = Math.round(Number(pointRaw[1]))
    if (!Number.isFinite(row) || !Number.isFinite(col)) continue
    const name = typeof pointRaw[2] === 'string' ? pointRaw[2].trim() : ''
    const place = MAP_BLOCK_NOTE_PLACE_LIST.includes(pointRaw[3]) && pointRaw[3] !== 'right' ? pointRaw[3] as MapBlockNotePlace : null
    const pointLast = pointList[pointList.length - 1]
    if (pointLast && pointLast[0] === row && pointLast[1] === col && (!name || !pointLast[2])) {
      // the same point again: one point, with the name either has
      if (name) pointList[pointList.length - 1] = place ? [row, col, name, place] : [row, col, name]
      continue
    }
    pointList.push(!name ? [row, col] : place ? [row, col, name, place] : [row, col, name])
  }
  return pointList
}

// a key point at another place, with the name and the place of its name kept
export function linePointAtSet(point: MapBlockLinePoint, row: number, col: number): MapBlockLinePoint {
  return point.length === 2 ? [row, col] : point.length === 3 ? [row, col, point[2]] : [row, col, point[2], point[3]]
}

// a move of key points together, kept so that every one of them stays a point of the grid (the
// points of a grid run from its first line to the line after its last cell)
export function linePointDeltaClamp(grid: GridRectRange, pointList: readonly (readonly [number, number, ...unknown[]])[], rowDelta: number, colDelta: number) {
  let rowLow = -Infinity
  let rowHigh = Infinity
  let colLow = -Infinity
  let colHigh = Infinity
  for (const [row, col] of pointList) {
    rowLow = Math.max(rowLow, grid.rowStart - row)
    rowHigh = Math.min(rowHigh, grid.rowEnd + 1 - row)
    colLow = Math.max(colLow, grid.colStart - col)
    colHigh = Math.min(colHigh, grid.colEnd + 1 - col)
  }
  const keep = (value: number, low: number, high: number) => (low > high ? 0 : Math.min(high, Math.max(low, value)))
  return { rowDelta: keep(rowDelta, rowLow, rowHigh), colDelta: keep(colDelta, colLow, colHigh) }
}

function numberFinite(valueRaw: unknown, fallback: number) {
  const value = Number(valueRaw)
  return valueRaw === null || valueRaw === '' || !Number.isFinite(value) ? fallback : Math.round(value * 1000) / 1000
}

// a transform as it is kept: every value its type has, and none of another type. one bound to
// nothing (its source deleted, or not chosen yet) is kept: it draws nothing and says so
function transformNormalize(compRaw: any, base: { id: string; label: string; hidden: { isHidden?: true }; metadata: { metadata?: Record<string, unknown> } }): MapBlockTransform | null {
  const type = compRaw.type as MapBlockTransformType
  if (!MAP_BLOCK_TRANSFORM_TYPE_LIST.includes(type)) return null
  const bindRaw = compRaw.bind && typeof compRaw.bind === 'object' ? compRaw.bind : {}
  const bind = Object.fromEntries(MAP_BLOCK_TRANSFORM_BIND_BY_TYPE[type].map((name) => [name, typeof bindRaw[name] === 'string' ? bindRaw[name] : '']))
  const counter = counterNormalize(compRaw.counter)
  const head = { id: base.id, kind: 'transform' as const, label: base.label, type, bind }
  const tail = { ...(counter ? { counter } : {}), ...base.hidden, ...base.metadata }
  if (type === 'array') {
    const turn = numberFinite(compRaw.turn, 0)
    const center = pointOptionalNormalize(compRaw.center)
    return {
      ...head,
      type,
      count: Math.max(1, Math.min(MAP_BLOCK_ARRAY_COUNT_MAX, Math.round(numberFinite(compRaw.count, 2)))),
      step: pointOptionalNormalize(compRaw.step) ?? [0, 1],
      // a turn needs the point it turns about
      ...(turn !== 0 && center ? { turn, center } : {}),
      ...tail,
    }
  }
  if (type === 'mirror') {
    return {
      ...head,
      type,
      axis: compRaw.axis === 'horizontal' ? 'horizontal' : 'vertical',
      at: numberFinite(compRaw.at, 1),
      isSourceKept: compRaw.isSourceKept !== false,
      ...tail,
    }
  }
  return {
    ...head,
    type: 'rotate',
    angle: numberFinite(compRaw.angle, 90),
    center: pointOptionalNormalize(compRaw.center) ?? [1, 1],
    isSourceKept: compRaw.isSourceKept === true,
    ...tail,
  }
}

export function counterNormalize(counterRaw: any): MapBlockCounter | null {
  if (!counterRaw || typeof counterRaw !== 'object') return null
  const name = String(counterRaw.name ?? '').trim()
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return null
  const list = Array.isArray(counterRaw.list) ? counterRaw.list.map(String) : []
  if (list.length > 0) return { name, list }
  const step = Math.round(numberFinite(counterRaw.step, 1)) || 1
  const start = typeof counterRaw.start === 'string' && /^[A-Za-z]+$/.test(counterRaw.start.trim())
    ? counterRaw.start.trim()
    : Math.round(numberFinite(counterRaw.start, 1))
  return { name, start, ...(step !== 1 ? { step } : {}) }
}

// the holding tree made one: a group or a transform is held by one group at most (the first
// naming it), and no group holds itself through others. a block named by two groups is left as it
// was read (the maps of before: the last group naming it is its group)
function compTreeNormalize(compList: MapBlockComp[]) {
  const compById = new Map(compList.map((comp) => [comp.id, comp]))
  const parentIdById = new Map<string, string>()
  const isHeldBy = (groupId: string, holderId: string) => {
    for (let id: string | undefined = groupId; id; id = parentIdById.get(id)) if (id === holderId) return true
    return false
  }
  for (const group of compList) {
    if (group.kind !== 'group') continue
    const childIdList = group.childIdList.filter((childId) => {
      const child = compById.get(childId)
      if (!child || child.kind === 'block') return true
      if (parentIdById.has(childId) || isHeldBy(group.id, childId)) return false
      parentIdById.set(childId, group.id)
      return true
    })
    if (childIdList.length !== group.childIdList.length) group.childIdList = childIdList
  }
  return compList
}

function shapeNormalize(shapeRaw: any): MapBlockShape | null {
  if (!shapeRaw || typeof shapeRaw !== 'object') return null
  if (shapeRaw.type === 'polygon') {
    if (!Array.isArray(shapeRaw.pointList)) return null
    const pointList = shapeRaw.pointList
      .filter((point: unknown) => Array.isArray(point) && point.length >= 2)
      .map((point: unknown[]) => [Number(point[0]), Number(point[1])] as GridPoint)
    if (pointList.length < 3) return null
    return { type: 'polygon', pointList }
  }
  if (shapeRaw.type !== 'rect') return null
  return {
    type: 'rect',
    rowStart: Number(shapeRaw.rowStart),
    rowEnd: Number(shapeRaw.rowEnd),
    colStart: Number(shapeRaw.colStart),
    colEnd: Number(shapeRaw.colEnd),
  }
}

// ---------- writing a map ----------

// the text of a map: "tight" keeps one component per line, which reads well in a diff;
// "pretty" is the usual indented json
export function mapBlockDataTextBuild(data: MapBlockData, format: MapBlockTextFormat = 'tight') {
  if (format === 'pretty') return JSON.stringify(data, null, 2)
  // a list of things, one per line; the last list of the map closes without a comma
  const listBuild = (key: string, list: readonly unknown[], isLast: boolean) => [
    `  ${JSON.stringify(key)}: [`,
    `${list.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}`,
    isLast ? '  ]' : '  ],',
  ]
  const noteList = data.noteList ?? []
  return [
    '{',
    `  "formatVersion": ${JSON.stringify(data.formatVersion)},`,
    `  "label": ${JSON.stringify(data.label)},`,
    ...(data.description ? [`  "description": ${JSON.stringify(data.description)},`] : []),
    ...(data.subject ? [`  "subject": ${JSON.stringify(data.subject)},`] : []),
    `  "grid": ${JSON.stringify(data.grid)},`,
    `  "view": ${JSON.stringify(data.view)},`,
    ...(data.styleList?.length ? listBuild('styleList', data.styleList, false) : []),
    ...listBuild('compList', data.compList, noteList.length === 0),
    ...(noteList.length ? listBuild('noteList', noteList, true) : []),
    '}',
  ].join('\n')
}

// the text read back: the map, or why it is not one
export function mapBlockDataTextParse(text: string): { code: number; data?: MapBlockData; message?: string } {
  let dataRaw: unknown
  try {
    dataRaw = JSON.parse(text)
  } catch (error) {
    return { code: -1, message: `the map is not json: ${(error as Error)?.message ?? error}` }
  }
  if (!dataRaw || typeof dataRaw !== 'object' || Array.isArray(dataRaw)) return { code: -1, message: 'the map is not a json object' }
  return { code: 0, data: mapBlockDataNormalize(dataRaw) }
}

// a new map: a grid and nothing on it but a group and two blocks, so that there is something
// to select and to move from the first moment (react-doc: create without a form)
export function mapBlockDataNewBuild(label: string): MapBlockData {
  return mapBlockDataNormalize({
    formatVersion: MAP_BLOCK_FORMAT_VERSION,
    label,
    grid: { rowStart: 1, rowEnd: 8, colStart: 1, colEnd: 12, cellAspectRatio: { width: 1, height: 1 } },
    view: { ...MAP_BLOCK_VIEW_DEFAULT },
    compList: [
      { id: 'group-1', kind: 'group', label: 'Group 1', shape: { type: 'rect', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 2 }, childIdList: ['block-1', 'block-2'] },
      { id: 'block-1', kind: 'block', label: 'Block 1', shape: { type: 'rect', rowStart: 3, rowEnd: 4, colStart: 3, colEnd: 4 } },
      { id: 'block-2', kind: 'block', label: 'Block 2', shape: { type: 'rect', rowStart: 3, rowEnd: 4, colStart: 5, colEnd: 6 } },
    ],
  })
}

// ---------- shapes ----------

export function shapeIsRect(shape: MapBlockShape | undefined | null): shape is MapBlockShapeRect {
  return shape?.type === 'rect'
}

export function shapeIsPolygon(shape: MapBlockShape | undefined | null): shape is MapBlockShapePolygon {
  return shape?.type === 'polygon'
}

export function rectNormalize(range: GridRectRange): GridRectRange {
  return {
    rowStart: Math.min(range.rowStart, range.rowEnd),
    rowEnd: Math.max(range.rowStart, range.rowEnd),
    colStart: Math.min(range.colStart, range.colEnd),
    colEnd: Math.max(range.colStart, range.colEnd),
  }
}

// the cells a shape covers at most: a rectangle itself, a polygon its bounding box. this is
// where a shape is drawn, moved and kept inside the grid
export function shapeCellRectGet(shape: MapBlockShape | undefined | null): GridRectRange | null {
  // a group that only holds has no shape, a transform never has one
  if (!shape) return null
  if (shapeIsRect(shape)) return rectNormalize(shape)
  const box = polygonLineBoxGet(shape.pointList)
  if (!box) return null
  return {
    rowStart: box.rowStart,
    rowEnd: Math.max(box.rowStart, box.rowEnd - 1),
    colStart: box.colStart,
    colEnd: Math.max(box.colStart, box.colEnd - 1),
  }
}

// the corners of a shape on the grid lines, clockwise from the top left for a rectangle
export function shapePointListGet(shape: MapBlockShape): GridPoint[] {
  if (shapeIsPolygon(shape)) return shape.pointList.map(([row, col]) => [row, col])
  const range = rectNormalize(shape)
  return [
    [range.rowStart, range.colStart],
    [range.rowStart, range.colEnd + 1],
    [range.rowEnd + 1, range.colEnd + 1],
    [range.rowEnd + 1, range.colStart],
  ]
}

export function shapeRectBuild(range: GridRectRange): MapBlockShapeRect {
  return { type: 'rect', ...rectNormalize(range) }
}

export function shapePolygonBuild(pointList: readonly GridPoint[]): MapBlockShapePolygon {
  return { type: 'polygon', pointList: polygonNormalize(pointList) }
}

// a polygon that is an axis-aligned rectangle, as a rectangle; null for any other
export function shapePolygonToRect(shape: MapBlockShape): MapBlockShapeRect | null {
  if (shapeIsRect(shape)) return shape
  if (!polygonIsRect(shape.pointList)) return null
  return shapeRectBuild(shapeCellRectGet(shape)!)
}

export function shapeClone(shape: MapBlockShape): MapBlockShape {
  if (shapeIsPolygon(shape)) return { type: 'polygon', pointList: shape.pointList.map(([row, col]) => [row, col]) }
  return { ...shape }
}

// the shape of a component, or nothing: a group that only holds and a transform have none
export function compShapeGet(component: MapBlockComp | undefined | null): MapBlockShape | null {
  return component && (component.kind === 'block' || component.kind === 'group') ? component.shape ?? null : null
}

// the point of a block's label moved with the block: after a move, after a change of density
export function compLabelAtMap(component: MapBlockComp, map: (point: GridPoint) => GridPoint) {
  if (component.kind === 'block' && component.labelAt) component.labelAt = map(component.labelAt)
}

// a line moved by a number of cells: a fraction of a line (10.83) stays the fraction it was, not
// 11.829999999999998 (a sum of floats is rounded to the precision of the format)
function gridLineShift(line: number, delta: number) {
  const value = line + delta
  return Number.isInteger(value) ? value : Math.round(value * 1e9) / 1e9
}

export function shapeShift(shape: MapBlockShape, rowDelta: number, colDelta: number): MapBlockShape {
  if (shapeIsPolygon(shape)) {
    return { type: 'polygon', pointList: shape.pointList.map(([row, col]) => [gridLineShift(row, rowDelta), gridLineShift(col, colDelta)]) }
  }
  return {
    type: 'rect',
    rowStart: shape.rowStart + rowDelta,
    rowEnd: shape.rowEnd + rowDelta,
    colStart: shape.colStart + colDelta,
    colEnd: shape.colEnd + colDelta,
  }
}

// ---------- the density of the grid ----------
//
// Doubling the density splits every cell into 2 x 2 cells. Cell indices start at 1, so cell r
// becomes cells 2r-1 and 2r, and grid line l becomes grid line 2l-1. Halving is the inverse,
// l -> (l+1)/2, and is exact only for odd lines: a shape whose lines are all odd comes back
// as it was, any other has to grow to the coarser lines (doc/map-block-edit.md#density).

export function gridLineDouble(line: number) {
  return line * 2 - 1
}

export function gridLineIsHalvable(line: number) {
  return Math.abs(line % 2) === 1
}

// a line halved: exact for an odd line; an even one goes outward, so a shape never shrinks
// to nothing (a start rounds down, an end rounds up)
export function gridLineHalve(line: number, side: 'start' | 'end') {
  if (gridLineIsHalvable(line)) return (line + 1) / 2
  return side === 'start' ? Math.floor((line + 1) / 2) : Math.ceil((line + 1) / 2)
}

export function rectDensityDouble(range: GridRectRange): GridRectRange {
  // cell indices: start cell r -> 2r-1, end cell r -> 2r (its end line r+1 -> 2r+1)
  return {
    rowStart: gridLineDouble(range.rowStart),
    rowEnd: gridLineDouble(range.rowEnd + 1) - 1,
    colStart: gridLineDouble(range.colStart),
    colEnd: gridLineDouble(range.colEnd + 1) - 1,
  }
}

export function rectDensityIsHalvable(range: GridRectRange) {
  return gridLineIsHalvable(range.rowStart) && gridLineIsHalvable(range.rowEnd + 1)
    && gridLineIsHalvable(range.colStart) && gridLineIsHalvable(range.colEnd + 1)
}

export function rectDensityHalve(range: GridRectRange): GridRectRange {
  const rowStart = gridLineHalve(range.rowStart, 'start')
  const colStart = gridLineHalve(range.colStart, 'start')
  return {
    rowStart,
    rowEnd: Math.max(rowStart, gridLineHalve(range.rowEnd + 1, 'end') - 1),
    colStart,
    colEnd: Math.max(colStart, gridLineHalve(range.colEnd + 1, 'end') - 1),
  }
}

export function shapeDensityDouble(shape: MapBlockShape): MapBlockShape {
  if (shapeIsPolygon(shape)) {
    return { type: 'polygon', pointList: shape.pointList.map(([row, col]) => [gridLineDouble(row), gridLineDouble(col)]) }
  }
  return { type: 'rect', ...rectDensityDouble(shape) }
}

export function shapeDensityIsHalvable(shape: MapBlockShape) {
  if (shapeIsPolygon(shape)) return shape.pointList.every(([row, col]) => gridLineIsHalvable(row) && gridLineIsHalvable(col))
  return rectDensityIsHalvable(shape)
}

// a shape halved: exact when it is halvable; a rectangle grows outward otherwise, and a
// polygon's points go to the nearest coarser line, which may leave it without area (null)
export function shapeDensityHalve(shape: MapBlockShape): MapBlockShape | null {
  if (shapeIsRect(shape)) return { type: 'rect', ...rectDensityHalve(shape) }
  const pointList = polygonNormalize(shape.pointList.map(([row, col]) => [Math.round((row + 1) / 2), Math.round((col + 1) / 2)] as GridPoint))
  if (pointList.length < 3) return null
  return { type: 'polygon', pointList }
}

// ---------- the format of the first version ----------
//
// The first version (the reference implementation, kept in a sqlite backend and in TypeScript
// constants) named the map's grid and view "metadata", a component's kind "compType", its
// shape "type" and "range" (a rectangle, or a list of cells), the children of a group
// "children", and its color "metadata.color". It also carried "renderCompName", which only
// repeated the kind, and "metadata.view.regionGreyedIds".

export function mapBlockDataIsV1(dataRaw: Record<string, any>) {
  return Array.isArray(dataRaw.components) && dataRaw.metadata && typeof dataRaw.metadata === 'object'
}

export function mapBlockDataFromV1(dataV1: Record<string, any>): MapBlockData {
  const metadata = dataV1.metadata ?? {}
  const view = metadata.view ?? {}
  return {
    formatVersion: MAP_BLOCK_FORMAT_VERSION,
    label: String(dataV1.label ?? ''),
    grid: {
      rowStart: metadata.rowStart,
      rowEnd: metadata.rowEnd,
      colStart: metadata.colStart,
      colEnd: metadata.colEnd,
      cellAspectRatio: { width: metadata.cellAspectRatio?.width ?? 1, height: metadata.cellAspectRatio?.height ?? 1 },
    },
    view: {
      mapWidthMax: view.mapWidthMax ?? MAP_BLOCK_VIEW_DEFAULT.mapWidthMax,
      backgroundColor: view.backgroundColor ?? MAP_BLOCK_VIEW_DEFAULT.backgroundColor,
      groupGreyedIdList: Array.isArray(view.regionGreyedIds) ? [...view.regionGreyedIds] : [],
    },
    compList: dataV1.components.map((componentV1: Record<string, any>) => {
      const { color, ...metadataRest } = componentV1.metadata ?? {}
      const shape = componentV1.type === 'cells' ? shapeFromCellList(componentV1.range ?? []) : { type: 'rect', ...componentV1.range }
      const base = {
        id: componentV1.id,
        label: componentV1.label,
        shape,
        ...(Object.keys(metadataRest).length > 0 ? { metadata: metadataRest } : {}),
      }
      if (componentV1.compType === 'group') {
        return { ...base, kind: 'group', childIdList: [...(componentV1.children ?? [])], ...(color ? { color } : {}) }
      }
      return { ...base, kind: 'block', ...(color ? { metadata: { ...metadataRest, color } } : {}) }
    }),
  } as MapBlockData
}

// a set of cells (a shape of the first version) as the outline of their union: a rectangle when
// they fill one, else a polygon traced along the outer edges of the cells. a set making several
// pieces or holes cannot be one polygon and keeps its bounding box
export function shapeFromCellList(cellList: readonly { row: number; col: number }[]): MapBlockShape {
  const keySet = new Set(cellList.map((cell) => `${cell.row}:${cell.col}`))
  const rowList = cellList.map((cell) => cell.row)
  const colList = cellList.map((cell) => cell.col)
  const range = { rowStart: Math.min(...rowList), rowEnd: Math.max(...rowList), colStart: Math.min(...colList), colEnd: Math.max(...colList) }
  if (keySet.size === (range.rowEnd - range.rowStart + 1) * (range.colEnd - range.colStart + 1)) return shapeRectBuild(range)
  // the edges of the cells that have no cell on their other side, each directed so that its
  // cell is on its right; joined head to tail they make the rings of the outline
  const edgeByStart = new Map<string, GridPoint[]>()
  const edgeAdd = (from: GridPoint, to: GridPoint) => {
    const key = `${from[0]}:${from[1]}`
    edgeByStart.set(key, [...(edgeByStart.get(key) ?? []), to])
  }
  for (const { row, col } of cellList) {
    if (!keySet.has(`${row - 1}:${col}`)) edgeAdd([row, col], [row, col + 1])
    if (!keySet.has(`${row}:${col + 1}`)) edgeAdd([row, col + 1], [row + 1, col + 1])
    if (!keySet.has(`${row + 1}:${col}`)) edgeAdd([row + 1, col + 1], [row + 1, col])
    if (!keySet.has(`${row}:${col - 1}`)) edgeAdd([row + 1, col], [row, col])
  }
  const edgeCount = [...edgeByStart.values()].reduce((sum, list) => sum + list.length, 0)
  const pointStart: GridPoint = [range.rowStart, Math.min(...cellList.filter((cell) => cell.row === range.rowStart).map((cell) => cell.col))]
  const ring: GridPoint[] = [pointStart]
  let point = pointStart
  for (let step = 0; step < edgeCount; step += 1) {
    const toList = edgeByStart.get(`${point[0]}:${point[1]}`)
    if (!toList?.length) break
    const pointNext = toList.shift()!
    if (pointNext[0] === pointStart[0] && pointNext[1] === pointStart[1]) break
    ring.push(pointNext)
    point = pointNext
  }
  // one ring walks every edge once: as many points as edges
  if (ring.length !== edgeCount) return shapeRectBuild(range)
  return shapePolygonBuild(ring)
}

// ---------- helpers ----------

function dataClone<Data>(data: Data): Data {
  return JSON.parse(JSON.stringify(data)) as Data
}

function numberInt(valueRaw: unknown, fallback: number) {
  const value = Math.round(Number(valueRaw))
  return Number.isFinite(value) ? value : fallback
}
