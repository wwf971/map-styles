import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mapBlockDataNormalize, mapBlockDataTextBuild, type MapBlockLine } from './MapBlockData'
import { drawingBlockStyleGet, drawingLineLookGet, mapBlockDrawingNormalize, mapBlockDrawingTextBuild, mapBlockDrawingTextParse, mapBlockLineDrawBuild } from './MapBlockDrawing'
import { mapBlockResolve } from './MapBlockResolve'
import { createMapBlockStore } from './MapBlockStore'
import { tokyoRailBuild, tokyoRailDrawingList } from '../../script-data/tokyo_rail.ts'

// Lines and drawings (doc/map-block-line.md): a line is key points on the grid and their names,
// nothing of a look; a drawing, given by whoever shows the map, says how lines and blocks are
// drawn by class; the lines ready to draw; the changes of a line in the store; the railway map.

const mapBuild = (compList: unknown[]) => mapBlockDataNormalize({ label: 'test', grid: { rowStart: 1, rowEnd: 10, colStart: 1, colEnd: 12 }, compList })
const round = (value: number) => Math.round(value * 1000) / 1000

test('a line is kept as key points on the grid, named or not', () => {
  const data = mapBuild([
    { id: 'a', kind: 'line', label: 'A', pointList: [[1.4, 2.6], [1, 3], [1, 3, ' Mid '], [4, 3, 'End', 'above'], [4, 3], [5, 3, 'Last', 'right'], ['x', 1], [6]], classList: ['rail', 'rail', 'no good', 'jr-1'], isClosed: true },
    { id: 'b', kind: 'line', label: 'B', pointList: [[1, 1]] },
    { id: 'c', kind: 'block', label: 'C', shape: { type: 'rect', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 1 }, classList: 'park  green' },
  ])
  const line = data.compList[0] as MapBlockLine
  // rounded to points of the grid; the same point twice is one, with the name either has
  assert.deepEqual(line.pointList, [[1, 3, 'Mid'], [4, 3, 'End', 'above'], [5, 3, 'Last']])
  assert.deepEqual(line.classList, ['rail', 'jr-1'])
  assert.equal(line.isClosed, true)
  // a line of one point is none; a block has classes too
  assert.deepEqual(data.compList.map((comp) => comp.id), ['a', 'c'])
  assert.deepEqual(data.compList[1].classList, ['park', 'green'])
  assert.equal(mapBlockDataTextBuild(mapBlockDataNormalize(JSON.parse(mapBlockDataTextBuild(data)))), mapBlockDataTextBuild(data))
  // a map of lines is drawn as it is: nothing to resolve; a hidden line is left out
  assert.equal(mapBlockResolve(data).data, data)
  const hidden = mapBlockDataNormalize({ ...data, compList: data.compList.map((comp) => (comp.id === 'a' ? { ...comp, isHidden: true } : comp)) })
  assert.deepEqual(mapBlockResolve(hidden).data.compList.map((comp) => comp.id), ['c'])
})

test('a drawing says how a class is drawn; the map says nothing of it', () => {
  const drawing = mapBlockDrawingNormalize({
    label: 'Test',
    bundle: 'beside',
    ruleList: [
      { class: 'rail', strokeList: [{ color: 'own', width: 0.3 }, { width: 0 }, 'no'], point: { size: 0.5, stroke: 'own', shape: 'star' }, text: { size: 0.6, isDownAboveBelow: true } },
      { class: 'jr', strokeList: [{ color: '#222222', width: 0.4 }, { color: '#FFFFFF', width: 0.1, dash: [0.5, 0.5] }] },
      { id: 'a', color: '#FF0000' },
      { class: 'park', block: { fill: '#00FF00', radius: 0.2, pattern: 'no' } },
      { color: 'not a color' },
      'nothing',
    ],
  })
  assert.equal(drawing.ruleList.length, 5)
  assert.equal(mapBlockDrawingTextParse(mapBlockDrawingTextBuild(drawing)).data?.ruleList.length, 5)
  const data = mapBuild([
    { id: 'a', kind: 'line', label: 'A', pointList: [[1, 1], [1, 5]], classList: ['rail'] },
    { id: 'b', kind: 'line', label: 'B', pointList: [[2, 1], [2, 5]], classList: ['rail', 'jr'] },
    { id: 'c', kind: 'line', label: 'C', pointList: [[3, 1], [3, 5]] },
    { id: 'p', kind: 'block', label: 'P', shape: { type: 'rect', rowStart: 5, rowEnd: 5, colStart: 1, colEnd: 1 }, classList: ['park'] },
  ])
  const [a, b, c] = data.compList as MapBlockLine[]
  // "own" is the color the rules give the line; a later rule goes over an earlier one
  const lookA = drawingLineLookGet(drawing, a)
  assert.deepEqual(lookA.strokeList, [{ color: '#FF0000', width: 0.3 }])
  assert.equal(lookA.point.stroke, '#FF0000')
  assert.equal(lookA.point.shape, 'circle')
  assert.equal(lookA.text.isDownAboveBelow, true)
  assert.deepEqual(drawingLineLookGet(drawing, b).strokeList.map((stroke) => stroke.color), ['#222222', '#FFFFFF'])
  // no rule about it, or no drawing at all: plainly
  assert.deepEqual(drawingLineLookGet(drawing, c), drawingLineLookGet(null, c))
  // a block: its style in the map, and over it what the drawing says of its class
  const block = data.compList[3] as any
  assert.deepEqual(drawingBlockStyleGet(drawing, block, { id: 's', label: 'S', fill: '#000000', border: '#111111' }), { id: 's', label: 'S', fill: '#00FF00', border: '#111111', radius: 0.2 })
  assert.equal(drawingBlockStyleGet(null, block, null), null)
})

test('lines running together are drawn beside one another, a mark on the lines that stop', () => {
  const data = mapBuild([
    { id: 'a', kind: 'line', label: 'A', pointList: [[2, 1, 'West'], [2, 4, 'Mid'], [2, 7, 'East']], classList: ['rail'] },
    { id: 'b', kind: 'line', label: 'B', pointList: [[5, 1, 'South'], [2, 4], [2, 7, 'East', 'above'], [2, 9]], classList: ['rail'] },
  ])
  const rule = { class: 'rail', strokeList: [{ color: 'own', width: 0.4 }], point: { size: 0.5, strokeWidth: 0.1, strokeShared: '#000000' }, text: { isDownAboveBelow: true, isBoldShared: true } }
  // one over the other: the strokes run through the points of the grid
  const over = mapBlockLineDrawBuild(data, mapBlockDrawingNormalize({ ruleList: [rule] }))
  assert.deepEqual(over.strokeList.map((stroke) => stroke.pointList), [[[2, 1], [2, 7]], [[5, 1], [2, 4], [2, 9]]])
  // beside one another: from Mid to East each is moved half its width, A to the left of the way it runs
  const beside = mapBlockLineDrawBuild(data, mapBlockDrawingNormalize({ bundle: 'beside', ruleList: [rule] }))
  const [strokeA, strokeB] = beside.strokeList
  assert.deepEqual(strokeA.pointList.map((point) => point.map(round)), [[2, 1], [2, 4], [1.8, 4], [1.8, 7]])
  assert.deepEqual(strokeB.pointList.slice(-2).map((point) => point.map(round)), [[2.2, 7], [2, 7], [2, 9]].slice(-2))
  assert.equal(round(strokeB.pointList.find((point) => round(point[1]) === 7 && round(point[0]) !== 2)![0]), 2.2)
  // a mark a named point of the grid: East is one mark over both lines, Mid lies on A alone (B only passes)
  assert.deepEqual(beside.markList.map((mark) => mark.key), ['2:1', '2:4', '2:7', '5:1'])
  const markEast = beside.markList.find((mark) => mark.key === '2:7')!
  assert.deepEqual(markEast.lineIdList, ['a', 'b'])
  assert.equal(markEast.stroke, '#000000')
  assert.deepEqual(markEast.at.map(round), [2, 7])
  assert.equal(round(markEast.size), 1.08)
  const markMid = beside.markList.find((mark) => mark.key === '2:4')!
  assert.deepEqual(markMid.at.map(round), [1.8, 4])
  // as wide as its line and its own ring at least
  assert.equal(round(markMid.size), 0.68)
  // its name: the first line's, where that line puts it; bold where lines meet
  const textEast = beside.textList.find((text) => text.key === '2:7')!
  assert.equal(textEast.text, 'East')
  assert.equal(textEast.place, 'right')
  assert.equal(textEast.isBold, true)
  assert.equal(beside.textList.find((text) => text.key === '2:4')!.isBold, false)
  // a loop is closed, and a line of a map without lines costs nothing
  const loop = mapBuild([{ id: 'l', kind: 'line', label: 'L', pointList: [[1, 1], [1, 3], [3, 3]], isClosed: true }])
  assert.equal(mapBlockLineDrawBuild(loop, null).strokeList[0].isClosed, true)
  assert.deepEqual(mapBlockLineDrawBuild(mapBuild([]), null), { strokeList: [], markList: [], textList: [] })
})

test('the store: a line drawn point after point, its key points moved, named and removed', () => {
  const store = createMapBlockStore(mapBuild([]))
  store.setMode('edit')
  store.handleEvent('setEditTool', { tool: 'line' })
  store.handleEvent('addLineDrawPoint', { pointerGridRow: 2.2, pointerGridCol: 1.9 })
  assert.equal(store.handleEvent('commitLineDraw', {}).code, -1)
  store.handleEvent('addLineDrawPoint', { pointerGridRow: 2.1, pointerGridCol: 5.4 })
  store.handleEvent('addLineDrawPoint', { pointerGridRow: 2.1, pointerGridCol: 5.4 })
  store.handleEvent('addLineDrawPoint', { pointerGridRow: 6, pointerGridCol: 9 })
  store.handleEvent('removeLineDrawPointLast', {})
  store.handleEvent('addLineDrawPoint', { pointerGridRow: 5.6, pointerGridCol: 8.7 })
  const made = store.handleEvent('commitLineDraw', {}) as { code: number; data?: { componentId: string } }
  const lineId = String(made.data?.componentId)
  const line = () => store.componentById.get(lineId) as MapBlockLine
  assert.deepEqual(line().pointList, [[2, 2], [2, 5], [6, 9]])
  assert.equal(line().label, 'Line 1')
  assert.equal(store.editState.tool, 'select')
  assert.equal(store.editState.selectedComponentId, lineId)
  // a key point moved, one put in, one named and its name placed, one removed
  store.handleEvent('setLinePoint', { componentId: lineId, index: 1, pointerGridRow: 3.2, pointerGridCol: 5 })
  store.handleEvent('insertLinePoint', { componentId: lineId, index: 2, pointerGridRow: 4, pointerGridCol: 7 })
  assert.equal(store.setLinePointName(lineId, 1, ' 渋谷 ').code, 0)
  assert.equal(store.setLinePointPlace(lineId, 1, 'above').code, 0)
  assert.equal(store.setLinePointPlace(lineId, 0, 'above').code, -1)
  assert.deepEqual(line().pointList, [[2, 2], [3, 5, '渋谷', 'above'], [4, 7], [6, 9]])
  store.handleEvent('removeLinePoint', { componentId: lineId, index: 2 })
  store.handleEvent('moveLine', { componentId: lineId, rowDelta: 1, colDelta: -1 })
  assert.deepEqual(line().pointList, [[3, 1], [4, 4, '渋谷', 'above'], [7, 8]])
  // it keeps two points; its classes are words a drawing goes by; a loop needs three points
  store.removeLinePoint(lineId, 0)
  assert.equal(store.removeLinePoint(lineId, 0).code, -1)
  assert.equal(store.setComponentPropEditorValue(lineId, 'classList', 'rail  jr,rail').code, 0)
  assert.deepEqual(line().classList, ['rail', 'jr'])
  assert.equal(store.setComponentPropEditorValue(lineId, 'isClosed', true).code, -1)
  // density: a point of the grid moves as a corner does, and comes back
  const textBefore = store.dataTextTight
  store.increaseGridDensity()
  assert.deepEqual(line().pointList, [[7, 7, '渋谷', 'above'], [13, 15]])
  assert.equal(store.isDensityHalveExact, true)
  store.decreaseGridDensity()
  assert.equal(store.dataTextTight, textBefore)
  while (store.isUndoAvailable) store.undo()
  assert.equal(store.data.compList.length, 0)
})

test('the store: key points selected one by one, by a run along the line, moved and removed together', () => {
  const store = createMapBlockStore(mapBuild([
    { id: 'tozai', kind: 'line', label: '東西線', pointList: [[2, 2, 'A'], [2, 4], [2, 6, 'B'], [4, 8], [6, 8, 'C'], [8, 8]] },
    { id: 'loop', kind: 'line', label: 'Loop', isClosed: true, pointList: [[2, 10], [2, 12], [4, 12], [6, 12], [6, 10], [4, 10]] },
  ]))
  store.setMode('edit')
  const line = () => store.componentById.get('tozai') as MapBlockLine
  const select = (index: number, operation?: string) => store.handleEvent('selectLinePoint', { componentId: 'tozai', index, operation })
  // a click selects the line and the point; Shift the run from it; Ctrl one more or less
  select(1)
  assert.equal(store.editState.selectedComponentId, 'tozai')
  assert.deepEqual(store.linePointSelectedIndexList, [1])
  select(4, 'range')
  assert.deepEqual(store.linePointSelectedIndexList, [1, 2, 3, 4])
  // a second Shift-click ends the run elsewhere, counted from the same point
  select(0, 'range')
  assert.deepEqual(store.linePointSelectedIndexList, [0, 1])
  select(0, 'toggle')
  select(5, 'toggle')
  assert.deepEqual(store.linePointSelectedIndexList, [1, 5])
  // with Ctrl too, the run from the point Ctrl-clicked last is added
  select(3, 'rangeAdd')
  assert.deepEqual(store.linePointSelectedIndexList, [1, 3, 4, 5])
  assert.equal(select(9).code, -1)
  assert.equal(store.handleEvent('selectLinePoint', { componentId: 'tozai', index: 1, operation: 'every' }).code, -1)
  // moved together, by whole cells, kept on the grid (rows 1 to 11): one step of undo
  select(0)
  select(2, 'range')
  assert.equal(store.handleEvent('moveLinePointList', { componentId: 'tozai', indexList: [0, 1, 2], rowDelta: -4, colDelta: 1 }).code, 0)
  assert.deepEqual(line().pointList.slice(0, 3), [[1, 3, 'A'], [1, 5], [1, 7, 'B']])
  assert.deepEqual(store.linePointSelectedIndexList, [0, 1, 2])
  store.undo()
  assert.deepEqual(line().pointList.slice(0, 3), [[2, 2, 'A'], [2, 4], [2, 6, 'B']])
  // a point put in before them shifts them; one removed drops out
  select(2)
  select(4, 'range')
  store.insertLinePoint('tozai', 1, 2, 3)
  assert.deepEqual(store.linePointSelectedIndexList, [3, 4, 5])
  store.removeLinePoint('tozai', 4)
  assert.deepEqual(store.linePointSelectedIndexList, [3, 4])
  // removed together; a line keeps two points
  assert.equal(store.handleEvent('removeLinePointList', { componentId: 'tozai', indexList: [3, 4] }).code, 0)
  assert.deepEqual(line().pointList, [[2, 2, 'A'], [2, 3], [2, 4], [8, 8]])
  assert.deepEqual(store.linePointSelectedIndexList, [])
  assert.equal(store.removeLinePointList('tozai', [0, 1, 2]).code, -1)
  // selecting the line again, another component, or nothing lets the points go
  select(1)
  store.selectEditComponent('tozai')
  assert.deepEqual(store.linePointSelectedIndexList, [])
  select(1)
  store.clearEditSelection()
  assert.deepEqual(store.linePointSelectedIndexList, [])
  // round a loop, a run goes the shorter way
  store.selectLinePoint('loop', 1)
  store.selectLinePoint('loop', 5, 'range')
  assert.deepEqual(store.linePointSelectedIndexList, [0, 1, 5])
  assert.equal(store.editState.selectedComponentId, 'loop')
})

test('the railways of Tokyo: every line with every station, each station on one point', () => {
  const { data, problemList, stationCount } = tokyoRailBuild()
  assert.deepEqual(problemList, [])
  const map = mapBlockDataNormalize({ formatVersion: 2, ...data })
  const lineById = new Map(map.compList.filter((comp): comp is MapBlockLine => comp.kind === 'line').map((line) => [line.id, line]))
  const nameListOf = (id: string) => lineById.get(id)!.pointList.filter((point) => point[2]).map((point) => point[2])
  // the stations of the subway lines, counted as their operators count them
  const countById: Record<string, number> = {
    'metro-ginza': 19, 'metro-marunouchi': 25, 'metro-marunouchi-branch': 4, 'metro-hibiya': 22, 'metro-tozai': 23, 'metro-chiyoda': 20,
    'metro-yurakucho': 24, 'metro-fukutoshin': 16, 'metro-hanzomon': 14, 'metro-namboku': 19,
    'toei-asakusa': 20, 'toei-mita': 27, 'toei-shinjuku': 21, 'jr-yamanote': 30,
  }
  for (const [id, count] of Object.entries(countById)) assert.equal(nameListOf(id).length, count, id)
  // the Oedo line passes 都庁前 twice: 38 stations
  assert.equal(new Set(nameListOf('toei-oedo')).size, 38)
  assert.equal(nameListOf('toei-oedo').length, 39)
  assert.deepEqual(nameListOf('metro-ginza').slice(0, 3), ['渋谷', '表参道', '外苑前'])
  assert.equal(nameListOf('metro-ginza').at(-1), '浅草')
  // the name of a station is its operator's: 市ケ谷 on Tokyo Metro and JR, 市ヶ谷 on Toei, one place
  assert.ok(nameListOf('metro-yurakucho').includes('市ケ谷') && nameListOf('toei-shinjuku').includes('市ヶ谷'))
  const atOf = (id: string, name: string) => lineById.get(id)!.pointList.find((point) => point[2] === name)!.slice(0, 2)
  assert.deepEqual(atOf('metro-yurakucho', '市ケ谷'), atOf('toei-shinjuku', '市ヶ谷'))
  assert.equal(lineById.get('jr-yamanote')!.isClosed, true)
  assert.equal(lineById.size, 37)
  assert.ok(stationCount > 300)
  // the map holds no look: no style, and every line only classes; the drawings are apart from it
  assert.equal(map.styleList, undefined)
  for (const line of lineById.values()) assert.deepEqual(Object.keys(line).sort(), line.isClosed ? ['classList', 'id', 'isClosed', 'kind', 'label', 'pointList'] : ['classList', 'id', 'kind', 'label', 'pointList'])
  for (const drawing of tokyoRailDrawingList) {
    const draw = mapBlockLineDrawBuild(map, mapBlockDrawingNormalize(drawing.data))
    assert.ok(draw.strokeList.length >= 37, drawing.key)
    assert.equal(draw.markList.length, stationCount, drawing.key)
  }
  // every key point lies on a point of the grid, inside its range
  for (const line of lineById.values()) {
    for (const [row, col] of line.pointList) {
      assert.ok(Number.isInteger(row) && Number.isInteger(col))
      assert.ok(row >= map.grid.rowStart && row <= map.grid.rowEnd + 1 && col >= map.grid.colStart && col <= map.grid.colEnd + 1, `${line.label} ${row},${col}`)
    }
  }
})
