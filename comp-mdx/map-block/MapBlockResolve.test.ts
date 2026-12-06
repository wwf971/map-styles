import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mapBlockDataNormalize, mapBlockDataTextBuild, type MapBlockBlock, type MapBlockComp } from './MapBlockData'
import { counterValueGet, labelFill, mapBlockItemBoxGet, mapBlockResolve, mapBlockTreeGet, treeBindProblemGet } from './MapBlockResolve'
import { createMapBlockStore } from './MapBlockStore'

// The tree of a map and what it draws (doc/map-block-tree.md): groups holding groups, hidden
// items, transforms (array, mirror, rotate) and their counters, the map resolved, and the changes
// of the tree in the store.

const rect = (rowStart: number, rowEnd: number, colStart: number, colEnd: number) => ({ type: 'rect', rowStart, rowEnd, colStart, colEnd })
const mapBuild = (compList: unknown[], more: Record<string, unknown> = {}) => mapBlockDataNormalize({
  label: 'test',
  grid: { rowStart: 1, rowEnd: 12, colStart: 1, colEnd: 12 },
  compList,
  ...more,
})
const blockListGet = (compList: readonly MapBlockComp[]) => compList.filter((comp): comp is MapBlockBlock => comp.kind === 'block')
const placeOf = (block: MapBlockBlock) => (block.shape.type === 'rect' ? [block.shape.rowStart, block.shape.rowEnd, block.shape.colStart, block.shape.colEnd] : block.shape.pointList)

// a row of seats: a seat, the bench of three it is arrayed into, and the rows the bench is arrayed into
const seatMap = () => mapBuild([
  { id: 'car', kind: 'group', label: 'Car', childIdList: ['row', 'rows'] },
  { id: 'row', kind: 'group', label: 'Row', childIdList: ['seat', 'bench'] },
  { id: 'seat', kind: 'block', label: '{row}{seat}', shape: rect(1, 1, 1, 1) },
  { id: 'bench', kind: 'transform', type: 'array', label: 'Bench', bind: { source: 'seat' }, count: 3, step: [0, 1], counter: { name: 'seat', start: 'A' } },
  { id: 'rows', kind: 'transform', type: 'array', label: 'Rows', bind: { source: 'row' }, count: 2, step: [2, 0], counter: { name: 'row', start: 1 } },
])

test('a map without a tree resolves to itself', () => {
  const data = mapBuild([
    { id: 'g', kind: 'group', label: 'G', shape: rect(1, 1, 1, 2), childIdList: ['a', 'b'] },
    { id: 'a', kind: 'block', label: 'A', shape: rect(3, 3, 1, 1) },
    { id: 'b', kind: 'block', label: 'B', shape: rect(3, 3, 2, 2) },
  ])
  const resolved = mapBlockResolve(data)
  assert.equal(resolved.isPlain, true)
  assert.equal(resolved.data, data)
  assert.equal(mapBlockResolve(data, { isSourceShown: true }).data, data)
})

test('the maps of the package read and write to the same text', () => {
  const objectDir = join(dirname(fileURLToPath(import.meta.url)), '../../.doc-page/object-frontend')
  let mapCount = 0
  for (const objectName of readdirSync(objectDir)) {
    const mapDir = join(objectDir, objectName, 'item/example/map')
    if (!existsSync(mapDir)) continue
    for (const itemId of readdirSync(mapDir)) {
      for (const fileName of readdirSync(join(mapDir, itemId)).filter((name) => name.endsWith('.json'))) {
        const text = readFileSync(join(mapDir, itemId, fileName), 'utf8')
        assert.equal(mapBlockDataTextBuild(mapBlockDataNormalize(JSON.parse(text)), 'tight'), text.trimEnd(), `${objectName}/${itemId}/${fileName}`)
        mapCount += 1
      }
    }
  }
  assert.ok(mapCount >= 10, `${mapCount} maps found`)
})

test('an array draws its source again, step by step, and an array of it the whole of it', () => {
  const resolved = mapBlockResolve(seatMap())
  const blockList = blockListGet(resolved.data.compList)
  assert.deepEqual(blockList.map((block) => `${block.id} ${block.label} ${placeOf(block).join(',')}`), [
    'seat 1A 1,1,1,1',
    'seat@bench.1 1B 1,1,2,2',
    'seat@bench.2 1C 1,1,3,3',
    'seat@rows.1 2A 3,3,1,1',
    'seat@bench.1@rows.1 2B 3,3,2,2',
    'seat@bench.2@rows.1 2C 3,3,3,3',
  ])
  // a copy says where it comes from; the block where the source is says nothing: it is the block
  assert.equal(blockList[0].drawn, undefined)
  assert.deepEqual(blockList[4].drawn, { sourceId: 'seat', by: 'rows', byList: ['bench', 'rows'] })
  assert.deepEqual([...resolved.problemById], [])
})

test('a copy is named by the groups of its block and of its transform, nearest last', () => {
  const resolved = mapBlockResolve(seatMap())
  const groupList = resolved.data.compList.filter((comp) => comp.kind === 'group')
  assert.deepEqual(groupList.map((group) => group.id), ['car', 'row'])
  for (const group of groupList) assert.equal(group.kind === 'group' && group.childIdList.length, 6)
  assert.equal(resolved.blockIdListById.get('rows')?.length, 6)
  // the data of the map is not touched
  assert.deepEqual(resolved.tree.childIdListById.get('row'), ['seat', 'bench'])
})

test('a mirror draws across a grid line, a turn about a point', () => {
  const data = mapBuild([
    { id: 'a', kind: 'block', label: 'A', shape: rect(2, 3, 1, 2) },
    { id: 'm', kind: 'transform', type: 'mirror', label: 'M', bind: { source: 'a' }, axis: 'vertical', at: 5, isSourceKept: true, counter: { name: 'side', list: ['L', 'R'] } },
    { id: 'b', kind: 'block', label: 'B{side}', shape: rect(7, 7, 8, 9) },
    { id: 'r', kind: 'transform', type: 'rotate', label: 'R', bind: { source: 'b' }, angle: 90, center: [8, 8] },
    { id: 'c', kind: 'block', label: 'C', shape: rect(10, 10, 1, 1) },
    { id: 't', kind: 'transform', type: 'rotate', label: 'T', bind: { source: 'c' }, angle: 45, center: [10, 1], isSourceKept: true },
  ])
  const blockById = new Map(blockListGet(mapBlockResolve(data).data.compList).map((block) => [block.id, block]))
  assert.deepEqual(placeOf(blockById.get('a')!), [2, 3, 1, 2])
  // lines 1..3 mirrored at line 5 are lines 7..9: cells 7 and 8
  assert.deepEqual(placeOf(blockById.get('a@m.1')!), [2, 3, 7, 8])
  // a quarter turn clockwise of a block lying right of the point puts it below the point; it does
  // not keep its source, which is drawn only in the edit mode
  assert.equal(blockById.has('b'), false)
  assert.deepEqual(placeOf(blockById.get('b@r.1')!), [8, 9, 8, 8])
  // a turn that is no quarter makes a polygon of the corners
  const turned = blockById.get('c@t.1')!
  assert.equal(turned.shape.type, 'polygon')
  assert.deepEqual(placeOf(turned)[1].map((value) => Math.round(value * 1000) / 1000), [10.707, 1.707])
  const edit = mapBlockResolve(data, { isSourceShown: true })
  assert.deepEqual(blockListGet(edit.data.compList).filter((block) => block.drawn?.isSourceOnly).map((block) => block.id), ['b'])
})

test('an array may turn each copy about a point', () => {
  const data = mapBuild([
    { id: 'a', kind: 'block', label: '{no}', shape: rect(5, 5, 8, 8) },
    { id: 'fan', kind: 'transform', type: 'array', label: 'Fan', bind: { source: 'a' }, count: 4, step: [0, 0], turn: 90, center: [5, 5], counter: { name: 'no', start: 1 } },
  ])
  const blockList = blockListGet(mapBlockResolve(data).data.compList)
  assert.deepEqual(blockList.map((block) => block.label), ['1', '2', '3', '4'])
  // around the point: right of it, below it, left of it, above it
  assert.deepEqual(blockList.map((block) => placeOf(block).join(',')), ['5,5,8,8', '8,8,4,4', '4,4,1,1', '1,1,5,5'])
})

test('a counter counts in numbers, letters or a list', () => {
  assert.deepEqual([0, 1, 2].map((index) => counterValueGet({ name: 'n', start: 5 }, index)), ['5', '6', '7'])
  assert.deepEqual([0, 1, 2].map((index) => counterValueGet({ name: 'n', start: 1, step: 2 }, index)), ['1', '3', '5'])
  assert.deepEqual([0, 1, 25, 26].map((index) => counterValueGet({ name: 'n', start: 'A' }, index)), ['A', 'B', 'Z', 'AA'])
  assert.deepEqual([0, 1].map((index) => counterValueGet({ name: 'n', start: 'y' }, index)), ['y', 'z'])
  assert.deepEqual([0, 1, 2].map((index) => counterValueGet({ name: 'n', list: ['J', 'K'] }, index)), ['J', 'K', ''])
  assert.equal(labelFill('{row}{seat} {other}', { row: '3', seat: 'B' }), '3B {other}')
})

test('what is hidden is not drawn, nor what it holds, nor its copies', () => {
  const data = seatMap()
  const hide = (id: string) => mapBlockDataNormalize({ ...data, compList: data.compList.map((comp) => (comp.id === id ? { ...comp, isHidden: true } : comp)) })
  assert.equal(blockListGet(mapBlockResolve(hide('car')).data.compList).length, 0)
  assert.equal(blockListGet(mapBlockResolve(hide('rows')).data.compList).length, 0)
  // the bench hidden: nothing of the row is left to be arrayed
  assert.equal(blockListGet(mapBlockResolve(hide('bench')).data.compList).length, 0)
  assert.equal(blockListGet(mapBlockResolve(hide('seat')).data.compList).length, 0)
})

test('a transform that cannot draw says why, and the rest is drawn', () => {
  const data = mapBuild([
    { id: 'a', kind: 'block', label: 'A', shape: rect(1, 1, 1, 1) },
    { id: 'none', kind: 'transform', type: 'array', label: 'None', bind: {} },
    { id: 'gone', kind: 'transform', type: 'mirror', label: 'Gone', bind: { source: 'deleted' } },
    { id: 'x', kind: 'transform', type: 'array', label: 'X', bind: { source: 'y' } },
    { id: 'y', kind: 'transform', type: 'array', label: 'Y', bind: { source: 'x' } },
  ])
  const resolved = mapBlockResolve(data)
  assert.deepEqual(blockListGet(resolved.data.compList).map((block) => block.id), ['a'])
  assert.equal(resolved.problemById.get('none'), 'It is bound to nothing yet')
  assert.equal(resolved.problemById.get('gone'), 'What it was bound to is no longer on the map')
  assert.match(resolved.problemById.get('x') ?? '', /drawn from it/)
  assert.match(resolved.problemById.get('y') ?? '', /drawn from it/)
  const tree = mapBlockTreeGet(data)
  assert.equal(treeBindProblemGet(tree, 'none', 'a'), '')
  assert.match(treeBindProblemGet(tree, 'none', 'none'), /itself/)
  assert.match(treeBindProblemGet(tree, 'x', 'y'), /without end/)
})

test('the format keeps a transform whole and a tree one', () => {
  const data = mapBuild([
    { id: 'g', kind: 'group', label: 'G', childIdList: ['h', 'g', 'a'] },
    { id: 'h', kind: 'group', label: 'H', childIdList: ['g', 't'], isHidden: true },
    { id: 'i', kind: 'group', label: 'I', childIdList: ['t'] },
    { id: 'a', kind: 'block', label: 'A', shape: rect(1, 1, 1, 1) },
    { id: 't', kind: 'transform', type: 'array', label: 'T', bind: { source: 'a', other: 'x' }, count: 900, step: [1, 0], turn: 30 },
    { id: 'u', kind: 'transform', type: 'nothing', label: 'U' },
    { id: 'm', kind: 'transform', type: 'mirror', label: 'M', bind: { source: 'a' } },
  ])
  const byId = new Map(data.compList.map((comp) => [comp.id, comp as any]))
  // a group does not hold itself, nor a group holding it; a transform is held by one group
  assert.deepEqual(byId.get('g').childIdList, ['h', 'a'])
  assert.deepEqual(byId.get('h').childIdList, ['t'])
  assert.deepEqual(byId.get('i').childIdList, [])
  assert.equal(byId.get('g').shape, undefined)
  assert.equal(byId.get('h').isHidden, true)
  // a transform has the values of its type; a turn without its point is none; an unknown type is no component
  assert.deepEqual(byId.get('t'), { id: 't', kind: 'transform', label: 'T', type: 'array', bind: { source: 'a' }, count: 200, step: [1, 0] })
  assert.equal(byId.has('u'), false)
  assert.deepEqual(byId.get('m'), { id: 'm', kind: 'transform', label: 'M', type: 'mirror', bind: { source: 'a' }, axis: 'vertical', at: 1, isSourceKept: true })
  assert.equal(mapBlockDataTextBuild(mapBlockDataNormalize(JSON.parse(mapBlockDataTextBuild(data))), 'tight'), mapBlockDataTextBuild(data, 'tight'))
})

test('the store: a transform made, given its values, bound, and undone', () => {
  const store = createMapBlockStore(mapBuild([
    { id: 'a', kind: 'block', label: '{n}', shape: rect(2, 3, 2, 3) },
    { id: 'b', kind: 'block', label: 'B', shape: rect(8, 8, 2, 2) },
  ]))
  store.setMode('edit')
  const made = store.createTransform('array', 'a')
  const arrayId = String(made.data?.componentId)
  // three side by side, a step the width of the source; it follows its source in the list
  assert.deepEqual(store.blockComponents.map((block) => placeOf(block).join(',')), ['2,3,2,3', '2,3,4,5', '2,3,6,7', '8,8,2,2'])
  assert.deepEqual(store.data.compList.map((comp) => comp.id), ['a', arrayId, 'b'])
  assert.equal(store.editState.selectedComponentId, arrayId)
  assert.equal(store.setTransformValue(arrayId, 'count', 5).code, 0)
  assert.equal(store.setTransformValue(arrayId, 'step.col', 3).code, 0)
  assert.equal(store.setTransformValue(arrayId, 'counter.name', 'n').code, 0)
  assert.equal(store.setTransformValue(arrayId, 'counter.kind', 'letter').code, 0)
  assert.deepEqual(store.blockComponents.slice(0, 5).map((block) => block.label), ['A', 'B', 'C', 'D', 'E'])
  assert.equal(store.setTransformValue(arrayId, 'counter.kind', 'list').code, 0)
  assert.deepEqual((store.componentById.get(arrayId) as any).counter, { name: 'n', list: ['A', 'B', 'C', 'D', 'E'] })
  assert.equal(store.setTransformValue(arrayId, 'count', 0).code, -1)
  assert.equal(store.setTransformValue(arrayId, 'counter.name', 'not a name').code, -1)
  // the last copy lies outside the grid, and the grid can be grown to it
  assert.equal(store.drawnOutsideCount, 1)
  store.growGridToDrawn()
  assert.equal(store.drawnOutsideCount, 0)
  assert.equal(store.data.grid.colEnd, 15)
  // bound to another item: picked, and a pick that would draw itself is refused
  const mirror = String(store.createTransform('mirror', arrayId).data?.componentId)
  store.bindPickBegin(arrayId, 'source')
  assert.match(store.getBindPickProblem(mirror), /without end/)
  assert.equal(store.bindPickTake(mirror).code, -1)
  assert.equal(store.bindPickTake('b').code, 0)
  assert.equal((store.componentById.get(arrayId) as any).bind.source, 'b')
  assert.equal(store.treeState.bindPick, null)
  // every change is a step of undo
  while (store.isUndoAvailable) store.undo()
  assert.deepEqual(store.data.compList.map((comp) => comp.id), ['a', 'b'])
  assert.equal(store.isDirty, false)
})

test('the store: groups made, moved into, let go, deleted', () => {
  const store = createMapBlockStore(mapBuild([
    { id: 'a', kind: 'block', label: 'A', shape: rect(1, 1, 1, 1) },
    { id: 'b', kind: 'block', label: 'B', shape: rect(1, 1, 3, 3) },
    { id: 'c', kind: 'block', label: 'C', shape: rect(1, 1, 5, 5) },
  ]))
  store.setMode('edit')
  const outer = String(store.createGroupOf(['b', 'c']).data?.componentId)
  const inner = String(store.createGroupOf(['c']).data?.componentId)
  assert.deepEqual(store.tree.rootIdList, ['a', outer])
  assert.deepEqual(store.tree.childIdListById.get(outer), ['b', inner])
  assert.deepEqual(store.tree.childIdListById.get(inner), ['c'])
  // a group only holds until it is given a name on the map
  assert.equal(store.componentById.get(outer)?.kind === 'group' && (store.componentById.get(outer) as any).shape, undefined)
  // moved between two rows of a group; never into itself
  assert.equal(store.moveComponentInTree('a', { parentId: outer, beforeId: 'b', afterId: inner }).code, 0)
  assert.deepEqual(store.tree.childIdListById.get(outer), ['b', 'a', inner])
  assert.equal(store.moveComponentInTree(outer, { parentId: inner }).code, -1)
  assert.equal(store.moveComponentInTree('a', { parentId: null }).code, 0)
  assert.equal(store.tree.parentIdById.has('a'), false)
  // hidden: the group and what it holds are not drawn, and nothing of them stays selected
  store.setMode('select')
  store.handleEvent('toggleBlockSelection', { componentId: 'c' })
  store.setComponentHidden(inner, true)
  assert.deepEqual(store.blockComponents.map((block) => block.id), ['b', 'a'])
  assert.deepEqual([...store.selectedBlockIdsFinal], [])
  assert.equal(store.isComponentHidden('c'), true)
  store.setComponentHidden(inner, false)
  // a group let go: what it held takes its place
  store.dissolveGroup(inner)
  assert.deepEqual(store.tree.childIdListById.get(outer), ['b', 'c'])
  store.deleteComponentWithContent(outer)
  assert.deepEqual(store.data.compList.map((comp) => comp.id), ['a'])
})

test('the store: copies are selected like any block, and are no shapes to edit', () => {
  const store = createMapBlockStore(seatMap())
  store.setMode('select')
  store.handleEvent('toggleBlockSelection', { componentId: 'seat@bench.1@rows.1' })
  assert.deepEqual(store.selectedBlockLabelsFinal, ['2B'])
  store.handleEvent('beginSelectRectDrag', { pointerGridRow: 0.5, pointerGridCol: 0.5 })
  store.handleEvent('updateSelectRectDrag', { pointerGridRow: 2.5, pointerGridCol: 4.5 })
  store.handleEvent('commitSelectRectDrag', {})
  assert.deepEqual(store.selectedBlockLabelsFinal, ['1A', '1B', '1C'])
  // in the edit mode a box takes the blocks of the map's data only, and what is selected says its copies
  store.setMode('edit')
  store.handleEvent('beginEditMultiSelectRectDrag', { pointerGridRow: 0.5, pointerGridCol: 0.5 })
  store.handleEvent('updateEditMultiSelectRectDrag', { pointerGridRow: 4.5, pointerGridCol: 4.5 })
  store.handleEvent('commitEditMultiSelectRectDrag', {})
  assert.deepEqual([...store.getEditSelectionIds()], ['seat'])
  assert.equal(store.editRelatedIdSet.size, 5)
  store.selectTreeItem('rows')
  assert.deepEqual([...store.editRelatedIdSet].sort(), ['seat@bench.1@rows.1', 'seat@bench.2@rows.1', 'seat@rows.1'])
  // the source moved: every copy follows
  store.handleEvent('beginMoveDrag', { componentId: 'seat', pointerGridRow: 1.5, pointerGridCol: 1.5 })
  store.handleEvent('updateMoveDrag', { pointerGridRow: 2.5, pointerGridCol: 3.5 })
  store.handleEvent('commitMoveDrag', {})
  assert.deepEqual(store.blockComponents.map((block) => placeOf(block).slice(0, 4).join(',')), ['2,2,3,3', '2,2,4,4', '2,2,5,5', '4,4,3,3', '4,4,4,4', '4,4,5,5'])
})

test('the store: a change of density keeps what is drawn', () => {
  const store = createMapBlockStore(mapBuild([
    { id: 'a', kind: 'block', label: 'A', shape: rect(2, 2, 2, 2) },
    { id: 'arr', kind: 'transform', type: 'array', label: 'Arr', bind: { source: 'a' }, count: 3, step: [1, 2] },
    { id: 'mir', kind: 'transform', type: 'mirror', label: 'Mir', bind: { source: 'arr' }, axis: 'horizontal', at: 7, isSourceKept: true },
    { id: 'rot', kind: 'transform', type: 'rotate', label: 'Rot', bind: { source: 'mir' }, angle: 90, center: [6, 6], isSourceKept: true },
  ]))
  const textBefore = store.dataTextTight
  const placeList = () => store.blockComponents.map((block) => `${block.id} ${placeOf(block).join(',')}`)
  const placeListBefore = placeList()
  assert.equal(placeListBefore.length, 12)
  store.increaseGridDensity()
  // every block twice as large in cells, at the same place of the map
  assert.equal(store.blockComponents.every((block) => block.shape.type === 'rect' && block.shape.rowEnd === block.shape.rowStart + 1), true)
  assert.equal(mapBlockItemBoxGet(store.data, 'arr')?.colEnd, 13)
  assert.equal(store.isDensityHalveExact, true)
  store.decreaseGridDensity()
  assert.equal(store.dataTextTight, textBefore)
  assert.deepEqual(placeList(), placeListBefore)
})
