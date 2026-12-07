// A drawing (doc/map-block-line.md#drawings): how the objects of a map are drawn, given by whoever
// shows the map, never by the map (doc/map-block.md#a-map-is-geometry-its-look-is-given). The map
// says what an object is (its kind, its classes, its id) and where it lies; a drawing is a list of
// rules, each naming a class or an id and what the objects it is about look like. The same map is
// another picture under another drawing.
//
//   { "label": "Lines in the colors of their operators",
//     "bundle": "beside",
//     "ruleList": [
//       { "class": "rail", "strokeList": [{ "color": "own", "width": 0.3 }], "point": { "size": 0.5 } },
//       { "class": "jr", "strokeList": [{ "color": "#2B2B2B", "width": 0.34 }, { "color": "#FFFFFF", "width": 0.18, "dash": [0.5, 0.5] }] },
//       { "class": "ginza", "color": "#FF9500" } ] }
//
// What this file knows is the vocabulary of a look, which says nothing of railways: strokes laid
// one over the other, a mark on a named point, the words of its name, the fill and border of a
// block. Every length is in cells (the width of one cell is 1), as the lengths of a style are.
//
//   mapBlockDrawingNormalize(raw)         a drawing made valid
//   drawingLineLookGet(drawing, line)     the look of one line: the rules about it, in their order
//   drawingBlockStyleGet(drawing, block)  what the rules say of a block, over its style
//   mapBlockLineDrawBuild(data, drawing)  the lines of a map ready to draw: strokes, marks, names,
//                                         in grid coordinates. the page, an image and a component
//                                         in one file all draw from it, so they draw the same
import {
  MAP_BLOCK_LENGTH_MAX,
  MAP_BLOCK_NOTE_PLACE_LIST,
  MAP_BLOCK_STYLE_LINE_LIST,
  MAP_BLOCK_STYLE_PATTERN_LIST,
  type GridPoint,
  type MapBlockBlock,
  type MapBlockComp,
  type MapBlockData,
  type MapBlockLine,
  type MapBlockNotePlace,
  type MapBlockStyle,
} from './MapBlockData'

// a color of a look: a hex color, or "own", the color the rules give the object itself
export const MAP_BLOCK_COLOR_OWN = 'own'

export type MapBlockStroke = {
  color: string
  width: number
  // dashes and gaps along the line, in cells; absent, a solid stroke
  dash?: number[]
  cap?: 'butt' | 'round'
}

export const MAP_BLOCK_POINT_SHAPE_LIST = ['circle', 'square', 'none'] as const
export type MapBlockPointShape = typeof MAP_BLOCK_POINT_SHAPE_LIST[number]

// the mark on a named point of a line
export type MapBlockPointLook = {
  shape: MapBlockPointShape
  size: number
  fill: string
  stroke: string
  strokeWidth: number
  // the stroke of a mark several lines share (a point named on each of them)
  strokeShared: string
}

// the words of a named point
export type MapBlockTextLook = {
  size: number
  color: string
  isBold: boolean
  // bold where several lines share the point
  isBoldShared: boolean
  isHidden: boolean
  // a name standing above or below its point is written downward, a letter under a letter
  isDownAboveBelow: boolean
  // a color drawn around the letters, so that they read over a line; '' for none
  halo: string
}

export type MapBlockBlockLook = Partial<Omit<MapBlockStyle, 'id' | 'label'>>

export type MapBlockDrawingRule = {
  // what the rule is about: the objects of a class, or the object of an id; neither: every object
  class?: string
  id?: string
  color?: string
  strokeList?: MapBlockStroke[]
  point?: Partial<MapBlockPointLook>
  text?: Partial<MapBlockTextLook>
  block?: MapBlockBlockLook
}

export type MapBlockDrawing = {
  label: string
  description?: string
  // lines running through the same points of the grid: drawn side by side, or (absent) one over the other
  bundle?: 'beside'
  ruleList: MapBlockDrawingRule[]
}

export type MapBlockLineLook = {
  color: string
  strokeList: MapBlockStroke[]
  point: MapBlockPointLook
  text: MapBlockTextLook
}

// how a line is drawn where no rule says anything: plainly, so that it is seen
export const MAP_BLOCK_LINE_LOOK_DEFAULT: MapBlockLineLook = {
  color: '#475569',
  strokeList: [{ color: MAP_BLOCK_COLOR_OWN, width: 0.16 }],
  point: { shape: 'circle', size: 0.4, fill: '#FFFFFF', stroke: MAP_BLOCK_COLOR_OWN, strokeWidth: 0.08, strokeShared: '#1F2937' },
  text: { size: 0.5, color: '#1F2937', isBold: false, isBoldShared: false, isHidden: false, isDownAboveBelow: false, halo: '' },
}

// ---------- reading a drawing ----------

const colorGet = (valueRaw: unknown, isOwnAllowed = true): string | undefined => {
  const value = String(valueRaw ?? '').trim()
  if (isOwnAllowed && value === MAP_BLOCK_COLOR_OWN) return value
  return /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value) ? value : undefined
}
const lengthGet = (valueRaw: unknown): number | undefined => {
  const value = Number(valueRaw)
  if (valueRaw === null || valueRaw === '' || valueRaw === undefined || !Number.isFinite(value) || value < 0) return undefined
  return Math.min(MAP_BLOCK_LENGTH_MAX, Math.round(value * 1000) / 1000)
}
const boolGet = (valueRaw: unknown): boolean | undefined => (typeof valueRaw === 'boolean' ? valueRaw : undefined)
// the keys of an object that have a value
const filled = <Value extends Record<string, unknown>>(value: Value) => Object.fromEntries(Object.entries(value).filter(([, one]) => one !== undefined)) as Partial<Value>

function strokeNormalize(strokeRaw: any): MapBlockStroke | null {
  if (!strokeRaw || typeof strokeRaw !== 'object') return null
  const width = lengthGet(strokeRaw.width)
  if (!width) return null
  const dash = Array.isArray(strokeRaw.dash) ? strokeRaw.dash.map(lengthGet).filter((one: number | undefined): one is number => Boolean(one)) : []
  return {
    color: colorGet(strokeRaw.color) ?? MAP_BLOCK_COLOR_OWN,
    width,
    ...(dash.length >= 2 ? { dash } : {}),
    ...(strokeRaw.cap === 'butt' || strokeRaw.cap === 'round' ? { cap: strokeRaw.cap } : {}),
  }
}

function ruleNormalize(ruleRaw: any): MapBlockDrawingRule | null {
  if (!ruleRaw || typeof ruleRaw !== 'object') return null
  const strokeList = Array.isArray(ruleRaw.strokeList) ? ruleRaw.strokeList.map(strokeNormalize).filter((one: MapBlockStroke | null): one is MapBlockStroke => one !== null) : []
  const pointRaw = ruleRaw.point && typeof ruleRaw.point === 'object' ? ruleRaw.point : null
  const textRaw = ruleRaw.text && typeof ruleRaw.text === 'object' ? ruleRaw.text : null
  const blockRaw = ruleRaw.block && typeof ruleRaw.block === 'object' ? ruleRaw.block : null
  const point = pointRaw ? filled({
    shape: MAP_BLOCK_POINT_SHAPE_LIST.includes(pointRaw.shape) ? pointRaw.shape as MapBlockPointShape : undefined,
    size: lengthGet(pointRaw.size),
    fill: colorGet(pointRaw.fill),
    stroke: colorGet(pointRaw.stroke),
    strokeWidth: lengthGet(pointRaw.strokeWidth),
    strokeShared: colorGet(pointRaw.strokeShared),
  }) : {}
  const text = textRaw ? filled({
    size: lengthGet(textRaw.size),
    color: colorGet(textRaw.color),
    isBold: boolGet(textRaw.isBold),
    isBoldShared: boolGet(textRaw.isBoldShared),
    isHidden: boolGet(textRaw.isHidden),
    isDownAboveBelow: boolGet(textRaw.isDownAboveBelow),
    halo: textRaw.halo === '' ? '' : colorGet(textRaw.halo, false),
  }) : {}
  const block = blockRaw ? filled({
    fill: colorGet(blockRaw.fill, false),
    border: colorGet(blockRaw.border, false),
    borderWidth: lengthGet(blockRaw.borderWidth),
    borderLine: MAP_BLOCK_STYLE_LINE_LIST.includes(blockRaw.borderLine) && blockRaw.borderLine !== 'solid' ? blockRaw.borderLine : undefined,
    radius: lengthGet(blockRaw.radius),
    textColor: colorGet(blockRaw.textColor, false),
    textSize: lengthGet(blockRaw.textSize),
    pattern: MAP_BLOCK_STYLE_PATTERN_LIST.includes(blockRaw.pattern) ? blockRaw.pattern : undefined,
    patternColor: colorGet(blockRaw.patternColor, false),
  }) : {}
  const className = typeof ruleRaw.class === 'string' && /^[A-Za-z0-9_-]+$/.test(ruleRaw.class) ? ruleRaw.class : ''
  const id = typeof ruleRaw.id === 'string' ? ruleRaw.id : ''
  const color = colorGet(ruleRaw.color, false)
  return {
    ...(className ? { class: className } : {}),
    ...(id ? { id } : {}),
    ...(color ? { color } : {}),
    ...(strokeList.length > 0 ? { strokeList } : {}),
    ...(Object.keys(point).length > 0 ? { point } : {}),
    ...(Object.keys(text).length > 0 ? { text } : {}),
    ...(Object.keys(block).length > 0 ? { block: block as MapBlockBlockLook } : {}),
  }
}

// a drawing as it is used, from whatever was read: what is not a rule or a value of a look is left out
export function mapBlockDrawingNormalize(drawingRaw: unknown): MapBlockDrawing {
  const raw = (drawingRaw && typeof drawingRaw === 'object' ? drawingRaw : {}) as Record<string, any>
  return {
    label: String(raw.label ?? ''),
    ...(typeof raw.description === 'string' && raw.description ? { description: raw.description } : {}),
    ...(raw.bundle === 'beside' ? { bundle: 'beside' as const } : {}),
    ruleList: (Array.isArray(raw.ruleList) ? raw.ruleList : []).map(ruleNormalize).filter((rule: MapBlockDrawingRule | null): rule is MapBlockDrawingRule => rule !== null),
  }
}

// the text of a drawing: a rule a line, as a map keeps a component a line
export function mapBlockDrawingTextBuild(drawing: MapBlockDrawing) {
  return [
    '{',
    `  "label": ${JSON.stringify(drawing.label)},`,
    ...(drawing.description ? [`  "description": ${JSON.stringify(drawing.description)},`] : []),
    ...(drawing.bundle ? [`  "bundle": ${JSON.stringify(drawing.bundle)},`] : []),
    '  "ruleList": [',
    drawing.ruleList.map((rule) => `    ${JSON.stringify(rule)}`).join(',\n'),
    '  ]',
    '}',
  ].join('\n')
}

export function mapBlockDrawingTextParse(text: string): { code: number; data?: MapBlockDrawing; message?: string } {
  try {
    const raw = JSON.parse(text)
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { code: -1, message: 'the drawing is not a json object' }
    return { code: 0, data: mapBlockDrawingNormalize(raw) }
  } catch (error) {
    return { code: -1, message: `the drawing is not json: ${(error as Error)?.message ?? error}` }
  }
}

// ---------- the look of an object ----------

// the rules about an object, in their order: of its id, of a class it has, or of every object
function ruleListOf(drawing: MapBlockDrawing | null | undefined, comp: MapBlockComp): MapBlockDrawingRule[] {
  if (!drawing) return []
  const classSet = new Set(comp.classList ?? [])
  return drawing.ruleList.filter((rule) => (rule.id ? rule.id === comp.id : rule.class ? classSet.has(rule.class) : true))
}

const colorOwnPut = (color: string, colorOwn: string) => (color === MAP_BLOCK_COLOR_OWN ? colorOwn : color)

// the look of a line: what the rules about it say, a later rule over an earlier one; a list of
// strokes is replaced whole, the values of a mark and of the words one by one. "own" is the
// color the rules give the line
export function drawingLineLookGet(drawing: MapBlockDrawing | null | undefined, line: MapBlockLine): MapBlockLineLook {
  let color = MAP_BLOCK_LINE_LOOK_DEFAULT.color
  let strokeList = MAP_BLOCK_LINE_LOOK_DEFAULT.strokeList
  let point = MAP_BLOCK_LINE_LOOK_DEFAULT.point
  let text = MAP_BLOCK_LINE_LOOK_DEFAULT.text
  for (const rule of ruleListOf(drawing, line)) {
    if (rule.color) color = rule.color
    if (rule.strokeList) strokeList = rule.strokeList
    if (rule.point) point = { ...point, ...rule.point }
    if (rule.text) text = { ...text, ...rule.text }
  }
  return {
    color,
    strokeList: strokeList.map((stroke) => ({ ...stroke, color: colorOwnPut(stroke.color, color) })),
    point: { ...point, fill: colorOwnPut(point.fill, color), stroke: colorOwnPut(point.stroke, color), strokeShared: colorOwnPut(point.strokeShared, color) },
    text: { ...text, color: colorOwnPut(text.color, color) },
  }
}

// what a block is drawn in: the style it names in the map, and over it what the rules of the
// drawing say of it. null: nothing but the color of its group
export function drawingBlockStyleGet(drawing: MapBlockDrawing | null | undefined, block: MapBlockBlock, styleOfMap: MapBlockStyle | null): MapBlockStyle | null {
  const ruleList = ruleListOf(drawing, block).filter((rule) => rule.block)
  if (ruleList.length === 0) return styleOfMap
  return Object.assign({ id: styleOfMap?.id ?? `drawing:${block.id}`, label: styleOfMap?.label ?? '' }, styleOfMap ?? {}, ...ruleList.map((rule) => rule.block))
}

// ---------- the lines of a map, ready to draw ----------

export type MapBlockLineStrokeDraw = {
  lineId: string
  pointList: GridPoint[]
  isClosed: boolean
  color: string
  width: number
  dash?: number[]
  cap: 'butt' | 'round'
}
export type MapBlockLineMarkDraw = {
  key: string
  at: GridPoint
  shape: MapBlockPointShape
  size: number
  fill: string
  stroke: string
  strokeWidth: number
  lineIdList: string[]
}
export type MapBlockLineTextDraw = {
  key: string
  at: GridPoint
  text: string
  place: MapBlockNotePlace
  size: number
  color: string
  isBold: boolean
  isDown: boolean
  halo: string
  // how far from the point the words start: half the mark
  gap: number
}
export type MapBlockLineDraw = {
  strokeList: MapBlockLineStrokeDraw[]
  markList: MapBlockLineMarkDraw[]
  textList: MapBlockLineTextDraw[]
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
const pointKey = (row: number, col: number) => `${row}:${col}`
const lineEmpty: MapBlockLineDraw = { strokeList: [], markList: [], textList: [] }

// the steps of a line from one point of the grid to the next: a segment is cut at every point of
// the grid it passes, so that two lines sharing a part of a segment share its steps
function lineStepListGet(line: MapBlockLine): { from: GridPoint; to: GridPoint }[] {
  const pointList = line.pointList.map((point) => [point[0], point[1]] as GridPoint)
  if (line.isClosed && pointList.length > 2) pointList.push(pointList[0])
  const stepList: { from: GridPoint; to: GridPoint }[] = []
  for (let index = 0; index + 1 < pointList.length; index += 1) {
    const [rowA, colA] = pointList[index]
    const [rowB, colB] = pointList[index + 1]
    const count = gcd(Math.abs(rowB - rowA), Math.abs(colB - colA))
    if (count === 0) continue
    const rowStep = (rowB - rowA) / count
    const colStep = (colB - colA) / count
    for (let step = 0; step < count; step += 1) stepList.push({ from: [rowA + rowStep * step, colA + colStep * step], to: [rowA + rowStep * (step + 1), colA + colStep * (step + 1)] })
  }
  return stepList
}

// The lines of a map as strokes, marks and names (the map as drawn: MapBlockResolve.ts). With a
// drawing that bundles lines beside one another, lines running through the same step of the grid
// are moved apart across it, in the order of the map's list, so that each is seen; a mark stands
// on the point of the grid all the same, as wide as the bundle through it.
export function mapBlockLineDrawBuild(data: MapBlockData, drawing?: MapBlockDrawing | null): MapBlockLineDraw {
  const lineList = data.compList.filter((comp): comp is MapBlockLine => comp.kind === 'line')
  if (lineList.length === 0) return lineEmpty
  // a length across a line is in widths of a cell; a cell that is not a square is taller or flatter
  const cellHeight = data.grid.cellAspectRatio.height / data.grid.cellAspectRatio.width
  const lookList = lineList.map((line) => drawingLineLookGet(drawing, line))
  const widthList = lookList.map((look) => Math.max(0, ...look.strokeList.map((stroke) => stroke.width)))
  const stepListList = lineList.map(lineStepListGet)
  const isBeside = drawing?.bundle === 'beside'

  // every step of the grid, and the lines running through it (each once), in the order of the list
  const stepKey = (from: GridPoint, to: GridPoint) => {
    const isForward = from[0] < to[0] || (from[0] === to[0] && from[1] < to[1])
    return { key: isForward ? `${pointKey(...from)}>${pointKey(...to)}` : `${pointKey(...to)}>${pointKey(...from)}`, isForward }
  }
  const useListByStep = new Map<string, { lineIndex: number; isForward: boolean }[]>()
  stepListList.forEach((stepList, lineIndex) => {
    for (const step of stepList) {
      const { key, isForward } = stepKey(step.from, step.to)
      const useList = useListByStep.get(key) ?? []
      if (!useList.some((use) => use.lineIndex === lineIndex)) useList.push({ lineIndex, isForward })
      useListByStep.set(key, useList)
    }
  })
  // how wide the bundle through a step is, and where a line lies across it: left to right as the
  // first line of the bundle runs, so that a bundle keeps its order around a bend
  const widthOfStep = (key: string) => (useListByStep.get(key) ?? []).reduce((sum, use) => sum + widthList[use.lineIndex], 0)
  const offsetGet = (lineIndex: number, from: GridPoint, to: GridPoint): [number, number] => {
    if (!isBeside) return [0, 0]
    const { key, isForward } = stepKey(from, to)
    const useList = useListByStep.get(key) ?? []
    if (useList.length < 2) return [0, 0]
    let across = -widthOfStep(key) / 2
    for (const use of useList) {
      if (use.lineIndex === lineIndex) {
        across += widthList[lineIndex] / 2
        break
      }
      across += widthList[use.lineIndex]
    }
    // the way the first line of the bundle runs through the step, as it is seen
    const sign = (useList[0].isForward === isForward ? 1 : -1)
    const x = (to[1] - from[1]) * sign
    const y = (to[0] - from[0]) * cellHeight * sign
    const length = Math.hypot(x, y) || 1
    // across it, to its right: (x, y) turned a quarter
    return [((x / length) * across) / cellHeight, (-y / length) * across]
  }

  const strokeList: MapBlockLineStrokeDraw[] = []
  // how far a line is moved across at a point of the grid: as in the step there that moves it most
  // (where a bundle begins or ends, the line is still in it on one side)
  const offsetByPointList: Map<string, [number, number]>[] = lineList.map(() => new Map())
  lineList.forEach((line, lineIndex) => {
    const stepList = stepListList[lineIndex]
    if (stepList.length === 0) return
    const isClosed = line.isClosed === true && line.pointList.length > 2
    // each step moved across by its place in its bundle; where two steps meet at an angle, the
    // corner is where the two moved steps cross
    const offsetByPoint = offsetByPointList[lineIndex]
    const segmentList = stepList.map((step) => {
      const [rowOffset, colOffset] = offsetGet(lineIndex, step.from, step.to)
      for (const point of [step.from, step.to]) {
        const kept = offsetByPoint.get(pointKey(...point))
        if (!kept || Math.hypot(rowOffset * cellHeight, colOffset) > Math.hypot(kept[0] * cellHeight, kept[1])) offsetByPoint.set(pointKey(...point), [rowOffset, colOffset])
      }
      return { from: [step.from[0] + rowOffset, step.from[1] + colOffset] as GridPoint, to: [step.to[0] + rowOffset, step.to[1] + colOffset] as GridPoint }
    })
    const pointList: GridPoint[] = []
    const pointPut = (point: GridPoint) => {
      const last = pointList[pointList.length - 1]
      if (last && Math.abs(last[0] - point[0]) < 1e-9 && Math.abs(last[1] - point[1]) < 1e-9) return
      // a point in the middle of a straight run says nothing
      const before = pointList[pointList.length - 2]
      if (before && last && Math.abs((last[1] - before[1]) * (point[0] - last[0]) - (last[0] - before[0]) * (point[1] - last[1])) < 1e-9
        && (last[1] - before[1]) * (point[1] - last[1]) + (last[0] - before[0]) * (point[0] - last[0]) > 0) pointList.pop()
      pointList.push(point)
    }
    segmentList.forEach((segment, index) => {
      const next = segmentList[index + 1] ?? (isClosed ? segmentList[0] : null)
      pointPut(segment.from)
      const corner = next ? segmentCrossGet(segment, next) : null
      if (corner) {
        pointPut(corner)
        // the next step starts at the corner
        next!.from = corner
        if (!segmentList[index + 1]) pointList[0] = corner
      } else pointPut(segment.to)
    })
    const look = lookList[lineIndex]
    for (const stroke of look.strokeList) {
      strokeList.push({ lineId: line.id, pointList, isClosed, color: stroke.color, width: stroke.width, ...(stroke.dash ? { dash: stroke.dash } : {}), cap: stroke.cap ?? 'round' })
    }
  })

  // a named point: one mark and one name a point of the grid, whatever lines name it. With lines
  // drawn beside one another the mark lies on the lines that stop there, as wide as they are
  // together: a line that only passes is not under it more than it has to be
  const stopListByKey = new Map<string, { lineIndex: number; point: MapBlockLine['pointList'][number] }[]>()
  lineList.forEach((line, lineIndex) => {
    for (const point of line.pointList) {
      if (!point[2]) continue
      const key = pointKey(point[0], point[1])
      const stopList = stopListByKey.get(key) ?? []
      if (!stopList.some((stop) => stop.lineIndex === lineIndex)) stopList.push({ lineIndex, point })
      stopListByKey.set(key, stopList)
    }
  })
  const markList: MapBlockLineMarkDraw[] = []
  const textList: MapBlockLineTextDraw[] = []
  for (const [key, stopList] of stopListByKey) {
    const first = stopList[0]
    const look = lookList[first.lineIndex]
    const isShared = stopList.length > 1
    // where the lines that stop lie across the point: the two farthest apart give the middle of
    // the mark and how wide it is
    const offsetList = stopList.map((stop) => offsetByPointList[stop.lineIndex].get(key) ?? [0, 0])
    let center: [number, number] = offsetList[0]
    let span = 0
    for (const a of offsetList) {
      for (const b of offsetList) {
        const distance = Math.hypot((a[0] - b[0]) * cellHeight, a[1] - b[1])
        if (distance > span) {
          span = distance
          center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        }
      }
    }
    const widthMax = Math.max(...stopList.map((stop) => widthList[stop.lineIndex]))
    const at: GridPoint = [first.point[0] + center[0], first.point[1] + center[1]]
    const size = look.point.shape === 'none' ? 0 : Math.max(look.point.size, isBeside ? span + widthMax + look.point.strokeWidth * 2 + 0.08 : 0)
    if (look.point.shape !== 'none') {
      markList.push({ key, at, shape: look.point.shape, size, fill: look.point.fill, stroke: isShared ? look.point.strokeShared : look.point.stroke, strokeWidth: look.point.strokeWidth, lineIdList: stopList.map((stop) => lineList[stop.lineIndex].id) })
    }
    if (!look.text.isHidden) {
      const place = (first.point[3] && MAP_BLOCK_NOTE_PLACE_LIST.includes(first.point[3]) ? first.point[3] : 'right') as MapBlockNotePlace
      textList.push({
        key, at, text: first.point[2] as string, place, size: look.text.size, color: look.text.color, isBold: look.text.isBold || (isShared && look.text.isBoldShared),
        isDown: look.text.isDownAboveBelow && (place === 'above' || place === 'below'), halo: look.text.halo, gap: size / 2,
      })
    }
  }
  return { strokeList, markList, textList }
}

// where two segments following each other cross, when they meet at an angle and were moved apart
// (the end of the first is not the start of the second): the corner of the moved line. null where
// they still meet, or run the same way (a step sideways is then drawn as it is)
function segmentCrossGet(first: { from: GridPoint; to: GridPoint }, second: { from: GridPoint; to: GridPoint }): GridPoint | null {
  if (Math.abs(first.to[0] - second.from[0]) < 1e-9 && Math.abs(first.to[1] - second.from[1]) < 1e-9) return null
  const rowA = first.to[0] - first.from[0]
  const colA = first.to[1] - first.from[1]
  const rowB = second.to[0] - second.from[0]
  const colB = second.to[1] - second.from[1]
  const cross = colA * rowB - rowA * colB
  if (Math.abs(cross) < 1e-9) return null
  const along = ((second.from[1] - first.from[1]) * rowB - (second.from[0] - first.from[0]) * colB) / cross
  const corner: GridPoint = [first.from[0] + rowA * along, first.from[1] + colA * along]
  // a corner far from where the steps meet is no corner (two bundles of another width joining)
  if (Math.hypot(corner[0] - first.to[0], corner[1] - first.to[1]) > 1.5) return null
  return corner
}
