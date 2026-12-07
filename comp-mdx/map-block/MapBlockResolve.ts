// What a map draws (doc/map-block-tree.md#what-a-map-draws). The components of a map are a tree:
// groups hold blocks, groups and transforms, any of them may be hidden, and a transform draws
// what it is bound to again, moved. Whoever draws a map, selects in it or exports it does not
// read that tree: it reads the map RESOLVED, in the shape every map had before the tree, a flat
// list of blocks and of groups naming their blocks.
//
//   mapBlockTreeGet(data)        who holds whom, the rows of the tree
//   mapBlockResolve(data)        the map as drawn: hidden things left out, transforms drawn out
//
// A map that uses none of this (no transform, nothing hidden, every group drawn and holding
// blocks only) resolves to itself, the same object: nothing of it is copied or looked at twice.
import {
  shapePointListGet,
  type GridLineBox,
  type GridPoint,
  type MapBlockBlock,
  type MapBlockComp,
  type MapBlockCounter,
  type MapBlockData,
  type MapBlockGroup,
  type MapBlockShape,
  type MapBlockTransform,
} from './MapBlockData'

// the blocks one transform may draw: past it, it draws nothing and says so
export const MAP_BLOCK_TRANSFORM_BLOCK_MAX = 4000

// ---------- the tree ----------

export type MapBlockTree = {
  compById: Map<string, MapBlockComp>
  // the group holding a component; a component of the top level has none
  parentIdById: Map<string, string>
  // the top level, in the order of the map's list
  rootIdList: string[]
  // what a group holds, in its own order: only what exists and is held by it
  childIdListById: Map<string, string[]>
  // the transforms bound to a component, by the id of what they are bound to
  transformListByBoundId: Map<string, MapBlockTransform[]>
}

export function mapBlockTreeGet(data: MapBlockData): MapBlockTree {
  const compById = new Map(data.compList.map((comp) => [comp.id, comp]))
  const parentIdById = new Map<string, string>()
  // a block named by two groups (a map of before) is the last one's, as its color always was
  for (const comp of data.compList) {
    if (comp.kind !== 'group') continue
    for (const childId of comp.childIdList ?? []) if (compById.has(childId) && childId !== comp.id) parentIdById.set(childId, comp.id)
  }
  const childIdListById = new Map<string, string[]>()
  const transformListByBoundId = new Map<string, MapBlockTransform[]>()
  for (const comp of data.compList) {
    if (comp.kind === 'group') {
      childIdListById.set(comp.id, [...new Set(comp.childIdList ?? [])].filter((childId) => parentIdById.get(childId) === comp.id))
    }
    if (comp.kind === 'transform') {
      for (const boundId of Object.values(comp.bind ?? {})) {
        if (!boundId) continue
        transformListByBoundId.set(boundId, [...(transformListByBoundId.get(boundId) ?? []), comp])
      }
    }
  }
  return {
    compById,
    parentIdById,
    rootIdList: data.compList.filter((comp) => !parentIdById.has(comp.id)).map((comp) => comp.id),
    childIdListById,
    transformListByBoundId,
  }
}

// the groups holding a component, from the nearest
export function treeAncestorIdListGet(tree: MapBlockTree, compId: string): string[] {
  const idList: string[] = []
  for (let id = tree.parentIdById.get(compId); id && !idList.includes(id); id = tree.parentIdById.get(id)) idList.push(id)
  return idList
}

// a component and everything held under it
export function treeSubtreeIdListGet(tree: MapBlockTree, compId: string): string[] {
  const idList: string[] = []
  const walk = (id: string) => {
    if (idList.includes(id)) return
    idList.push(id)
    for (const childId of tree.childIdListById.get(id) ?? []) walk(childId)
  }
  walk(compId)
  return idList
}

// hidden itself, or held by something hidden
export function treeIsHidden(tree: MapBlockTree, compId: string) {
  if (tree.compById.get(compId)?.isHidden) return true
  return treeAncestorIdListGet(tree, compId).some((id) => tree.compById.get(id)?.isHidden)
}

// what a transform reaches through what it is bound to: its sources, theirs, and everything they
// hold. a transform bound to something that reaches it would draw itself without end
export function treeReachIdSetGet(tree: MapBlockTree, compId: string): Set<string> {
  const idSet = new Set<string>()
  const walk = (id: string) => {
    if (idSet.has(id)) return
    idSet.add(id)
    const comp = tree.compById.get(id)
    if (comp?.kind === 'group') for (const childId of tree.childIdListById.get(id) ?? []) walk(childId)
    if (comp?.kind === 'transform') for (const boundId of Object.values(comp.bind)) if (boundId) walk(boundId)
  }
  walk(compId)
  return idSet
}

// why a transform cannot be bound to a component, or '' when it can
export function treeBindProblemGet(tree: MapBlockTree, transformId: string, boundId: string) {
  if (!tree.compById.has(boundId)) return 'It is no longer on the map'
  if (boundId === transformId) return 'A transform cannot be bound to itself'
  if (treeReachIdSetGet(tree, boundId).has(transformId)) return 'It is drawn from this transform already: the two would draw each other without end'
  return ''
}

// ---------- counters and labels ----------

// the value a counter has in the copy of an index (0: where the source is)
export function counterValueGet(counter: MapBlockCounter, index: number): string {
  if (counter.list?.length) return counter.list[index] ?? ''
  const step = counter.step ?? 1
  if (typeof counter.start === 'string') {
    const isLower = counter.start === counter.start.toLowerCase()
    const text = letterTextGet(letterNumberGet(counter.start) + index * step)
    return isLower ? text.toLowerCase() : text
  }
  return String((counter.start ?? 1) + index * step)
}

// A 1, B 2, …, Z 26, AA 27
function letterNumberGet(text: string) {
  let number = 0
  for (const letter of text.toUpperCase()) number = number * 26 + (letter.charCodeAt(0) - 64)
  return number
}

function letterTextGet(numberRaw: number) {
  let text = ''
  for (let number = numberRaw; number > 0; number = Math.floor((number - 1) / 26)) text = String.fromCharCode(65 + ((number - 1) % 26)) + text
  return text
}

// the label of a copy: every {name} of a counter that drew it becomes the counter's value
export function labelFill(label: string, valueByName: Record<string, string>) {
  if (!label.includes('{')) return label
  return label.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (whole, name) => (name in valueByName ? valueByName[name] : whole))
}

// ---------- moving a shape ----------

type PointMap = (point: GridPoint) => GridPoint

const round = (value: number) => {
  const valueRound = Math.round(value * 1e6) / 1e6
  return valueRound === 0 ? 0 : valueRound
}

// a turn about a point, clockwise as the map is seen, by an angle in degrees. the turn is of what
// is seen: where a cell is not a square, a quarter turn of a tall block is a wide one
function pointTurnMapBuild(angle: number, center: GridPoint, cell: { width: number; height: number }): PointMap {
  const radian = (angle * Math.PI) / 180
  const cos = Math.cos(radian)
  const sin = Math.sin(radian)
  return ([row, col]) => {
    const x = (col - center[1]) * cell.width
    const y = (row - center[0]) * cell.height
    return [center[0] + (x * sin + y * cos) / cell.height, center[1] + (x * cos - y * sin) / cell.width]
  }
}

// where a transform puts its copy of an index; null: where the source is (nothing is moved)
export function transformPointMapGet(transform: MapBlockTransform, index: number, cell: { width: number; height: number }): PointMap | null {
  if (index === 0) return null
  if (transform.type === 'array') {
    const turn = transform.turn && transform.center ? pointTurnMapBuild(transform.turn * index, transform.center, cell) : null
    const rowStep = transform.step[0] * index
    const colStep = transform.step[1] * index
    return (point) => {
      const [row, col] = turn ? turn(point) : point
      return [row + rowStep, col + colStep]
    }
  }
  if (transform.type === 'mirror') {
    return transform.axis === 'vertical'
      ? ([row, col]) => [row, 2 * transform.at - col]
      : ([row, col]) => [2 * transform.at - row, col]
  }
  return pointTurnMapBuild(transform.angle, transform.center, cell)
}

// the copies a transform draws of its source, by index: 0 is the source where it is
export function transformIndexListGet(transform: MapBlockTransform): number[] {
  if (transform.type === 'array') return Array.from({ length: transform.count }, (_one, index) => index)
  return transform.isSourceKept ? [0, 1] : [1]
}

// a shape moved by a map of its points. a rectangle that is still one, on whole lines, stays a
// rectangle (a move by whole cells, a quarter turn, a mirror); any other becomes the polygon of
// its corners
export function shapeMapBy(shape: MapBlockShape, pointMap: PointMap): MapBlockShape {
  const pointList = shapePointListGet(shape).map(pointMap).map(([row, col]) => [round(row), round(col)] as GridPoint)
  if (pointList.length === 4) {
    const rowList = pointList.map((point) => point[0])
    const colList = pointList.map((point) => point[1])
    const rowStart = Math.min(...rowList)
    const rowEnd = Math.max(...rowList)
    const colStart = Math.min(...colList)
    const colEnd = Math.max(...colList)
    const isWhole = [rowStart, rowEnd, colStart, colEnd].every(Number.isInteger) && rowEnd > rowStart && colEnd > colStart
    const cornerSet = new Set(pointList.map(([row, col]) => `${row}:${col}`))
    const isBox = pointList.every(([row, col]) => (row === rowStart || row === rowEnd) && (col === colStart || col === colEnd))
    if (isWhole && isBox && cornerSet.size === 4) return { type: 'rect', rowStart, rowEnd: rowEnd - 1, colStart, colEnd: colEnd - 1 }
  }
  return { type: 'polygon', pointList }
}

// ---------- the map as drawn ----------

export type MapBlockResolved = {
  // the map as drawn: its compList holds blocks, lines and groups only, each group naming every
  // block drawn under it. a map that needs no resolving is this very object
  data: MapBlockData
  isPlain: boolean
  tree: MapBlockTree
  // why a transform draws nothing, by its id
  problemById: Map<string, string>
  // the blocks an item draws: a transform its copies, a group everything under it
  blockIdListById: Map<string, string[]>
}

type Instance = {
  block: MapBlockBlock
  shape: MapBlockShape
  labelAt: GridPoint | null
  valueByName: Record<string, string>
  // '@transform.index' for every transform that moved it, from the innermost: with the id of the
  // block, the id of the copy
  path: string
  byList: string[]
}

function mapIsPlain(data: MapBlockData, tree: MapBlockTree) {
  return !data.compList.some((comp) => comp.kind === 'transform'
    || comp.isHidden === true
    || (comp.kind === 'group' && (!comp.shape || (comp.childIdList ?? []).some((childId) => {
      const child = tree.compById.get(childId)
      return child !== undefined && child.kind !== 'block'
    }))))
}

// what an item of the tree draws, as instances of blocks: a block itself, a group what it holds, a
// transform its copies. a hidden item draws nothing, wherever it is read
function instanceReaderBuild(data: MapBlockData, tree: MapBlockTree, problemById: Map<string, string>) {
  const { compById } = tree
  const cell = data.grid.cellAspectRatio
  const isBound = (compId: string) => tree.transformListByBoundId.has(compId)
  const instanceListByDone = new Map<string, Instance[]>()
  const instanceListGet = (compId: string, pathIdList: string[]): Instance[] => {
    const comp = compById.get(compId)
    if (!comp || comp.isHidden) return []
    const done = instanceListByDone.get(compId)
    if (done) return done
    if (pathIdList.includes(compId)) {
      for (const id of pathIdList) if (compById.get(id)?.kind === 'transform') problemById.set(id, 'It is bound to something that is drawn from it: nothing is drawn')
      return []
    }
    // a line is not drawn again by a transform: it lies where it is
    if (comp.kind === 'line') return []
    let instanceList: Instance[] = []
    if (comp.kind === 'block') {
      instanceList = [{ block: comp, shape: comp.shape, labelAt: comp.labelAt ?? null, valueByName: {}, path: '', byList: [] }]
    } else if (comp.kind === 'group') {
      // a group draws what it holds, but for what is bound: that is drawn by its transform
      for (const childId of tree.childIdListById.get(compId) ?? []) {
        if (isBound(childId)) continue
        instanceList.push(...instanceListGet(childId, [...pathIdList, compId]))
      }
    } else {
      instanceList = transformInstanceListGet(comp, [...pathIdList, compId])
    }
    // a result reached through a loop is not the item's own: it is not kept
    if (![...pathIdList, compId].some((id) => problemById.has(id))) instanceListByDone.set(compId, instanceList)
    return instanceList
  }

  const transformInstanceListGet = (transform: MapBlockTransform, pathIdList: string[]): Instance[] => {
    const sourceId = transform.bind.source
    if (!sourceId) {
      problemById.set(transform.id, 'It is bound to nothing yet')
      return []
    }
    if (!compById.has(sourceId)) {
      problemById.set(transform.id, 'What it was bound to is no longer on the map')
      return []
    }
    const sourceList = instanceListGet(sourceId, pathIdList)
    if (problemById.has(transform.id)) return []
    const indexList = transformIndexListGet(transform)
    if (sourceList.length * indexList.length > MAP_BLOCK_TRANSFORM_BLOCK_MAX) {
      problemById.set(transform.id, 'It would draw too many blocks: nothing is drawn')
      return []
    }
    const instanceList: Instance[] = []
    for (const index of indexList) {
      const pointMap = transformPointMapGet(transform, index, cell)
      const value = transform.counter ? { [transform.counter.name]: counterValueGet(transform.counter, index) } : null
      for (const source of sourceList) {
        instanceList.push({
          block: source.block,
          shape: pointMap ? shapeMapBy(source.shape, pointMap) : source.shape,
          labelAt: source.labelAt && pointMap ? pointMap(source.labelAt).map(round) as GridPoint : source.labelAt,
          valueByName: value ? { ...source.valueByName, ...value } : source.valueByName,
          path: pointMap ? `${source.path}@${transform.id}.${index}` : source.path,
          byList: pointMap ? [...source.byList, transform.id] : source.byList,
        })
      }
    }
    return instanceList
  }
  return instanceListGet
}

// the box of everything an item draws, on the grid lines: where a new transform of it starts from
// (the width of a step, the line of a mirror, the point of a turn). null: it draws nothing
export function mapBlockItemBoxGet(data: MapBlockData, compId: string): GridLineBox | null {
  const instanceList = instanceReaderBuild(data, mapBlockTreeGet(data), new Map())(compId, [])
  const pointList = instanceList.flatMap((instance) => shapePointListGet(instance.shape))
  if (pointList.length === 0) return null
  return {
    rowStart: Math.min(...pointList.map((point) => point[0])),
    rowEnd: Math.max(...pointList.map((point) => point[0])),
    colStart: Math.min(...pointList.map((point) => point[1])),
    colEnd: Math.max(...pointList.map((point) => point[1])),
  }
}

// isSourceShown (the edit mode): a block bound to a transform that does not keep it where it is
// is drawn all the same, marked (drawn.isSourceOnly), so that it can be moved and reshaped
export function mapBlockResolve(data: MapBlockData, option: { isSourceShown?: boolean } = {}): MapBlockResolved {
  const tree = mapBlockTreeGet(data)
  const problemById = new Map<string, string>()
  const blockIdListById = new Map<string, string[]>()
  if (mapIsPlain(data, tree)) return { data, isPlain: true, tree, problemById, blockIdListById }

  const { compById } = tree
  const isBound = (compId: string) => tree.transformListByBoundId.has(compId)
  // drawn through a transform, not by itself: bound, or held by something bound
  const isDrawnThrough = (compId: string) => isBound(compId) || treeAncestorIdListGet(tree, compId).some(isBound)
  const instanceListGet = instanceReaderBuild(data, tree, problemById)

  // the list as drawn, in the order of the map's list
  const compList: MapBlockComp[] = []
  const blockIdSet = new Set<string>()
  const groupDrawnById = new Map<string, MapBlockGroup>()
  const groupDrawnGet = (group: MapBlockGroup) => {
    if (!groupDrawnById.has(group.id)) groupDrawnById.set(group.id, { ...group, childIdList: [] })
    return groupDrawnById.get(group.id)!
  }
  // a block drawn by an item of the tree. the groups naming it: those holding that item, and,
  // for a copy, those holding the block it is a copy of (it has their color, and is selected and
  // greyed out with them)
  const blockPut = (block: MapBlockBlock, itemId: string, sourceId: string | null = null) => {
    if (blockIdSet.has(block.id)) return
    blockIdSet.add(block.id)
    compList.push(block)
    const holderIdSet = new Set([itemId, ...treeAncestorIdListGet(tree, itemId), ...(sourceId ? treeAncestorIdListGet(tree, sourceId) : [])])
    for (const holderId of holderIdSet) {
      const group = compById.get(holderId)
      if (group?.kind === 'group') groupDrawnGet(group).childIdList.push(block.id)
      if (!blockIdListById.has(holderId)) blockIdListById.set(holderId, [])
      blockIdListById.get(holderId)!.push(block.id)
    }
  }

  for (const comp of data.compList) {
    if (treeIsHidden(tree, comp.id)) continue
    // the block carrying a group's name is the group's own: drawn where it is, never copied
    if (comp.kind === 'group') {
      compList.push(groupDrawnGet(comp))
      continue
    }
    // a line lies where it is, whatever is done to the group holding it
    if (comp.kind === 'line') {
      compList.push(comp)
      continue
    }
    if (isDrawnThrough(comp.id)) continue
    if (comp.kind === 'block') {
      blockPut(comp, comp.id)
      continue
    }
    for (const instance of instanceListGet(comp.id, [])) {
      const label = labelFill(instance.block.label, instance.valueByName)
      // a copy that was not moved is the block itself, under its own id
      if (!instance.path && label === instance.block.label) {
        blockPut(instance.block, comp.id, instance.block.id)
        continue
      }
      const { labelAt: _labelAt, drawn: _drawn, ...blockRest } = instance.block
      blockPut({
        ...blockRest,
        id: `${instance.block.id}${instance.path}`,
        label,
        shape: instance.shape,
        ...(instance.labelAt ? { labelAt: instance.labelAt } : {}),
        ...(instance.path ? { drawn: { sourceId: instance.block.id, by: instance.byList[instance.byList.length - 1], byList: instance.byList } } : {}),
      }, comp.id, instance.block.id)
    }
  }

  // a transform nothing draws (bound to by another, hidden) is asked all the same: what is wrong
  // with it is said in the tree, drawn or not
  for (const comp of data.compList) if (comp.kind === 'transform' && !comp.isHidden) instanceListGet(comp.id, [])

  // they lie under everything else: the map in the edit mode looks as it does read, but where such
  // a block is not covered (selected, it comes to the top: MapBlock.css)
  if (option.isSourceShown) {
    const compListDrawn = compList.splice(0)
    for (const comp of data.compList) {
      if (comp.kind !== 'block' || blockIdSet.has(comp.id) || treeIsHidden(tree, comp.id) || !isDrawnThrough(comp.id)) continue
      blockPut({ ...comp, drawn: { isSourceOnly: true } }, comp.id)
    }
    compList.push(...compListDrawn)
  }

  // The group of a block is the last group naming it (as it always was: a color, a selection). So
  // the groups stand, in the places groups have in the list, in the order of the tree: a group
  // before the groups it holds, and the nearest group of a block is its group. Where a copy is
  // named by two groups that do not hold one another (the group of its block, the group of its
  // transform), it is the one lower in the tree.
  const orderById = new Map(tree.rootIdList.flatMap((compId) => treeSubtreeIdListGet(tree, compId)).map((compId, index) => [compId, index]))
  // a group that is not drawn itself and holds nothing drawn says nothing: it is left out
  const compListKept = compList.filter((comp) => comp.kind !== 'group' || comp.shape || comp.childIdList.length > 0)
  const groupListOrdered = compListKept.filter((comp) => comp.kind === 'group').sort((groupA, groupB) => (orderById.get(groupA.id) ?? 0) - (orderById.get(groupB.id) ?? 0))
  let groupIndex = 0
  const compListDrawn = compListKept.map((comp) => (comp.kind === 'group' ? groupListOrdered[groupIndex++] : comp))
  return { data: { ...data, compList: compListDrawn }, isPlain: false, tree, problemById, blockIdListById }
}

// the map as drawn, for whoever only draws it (an image, a component in one file)
export function mapBlockDataDrawnGet(data: MapBlockData): MapBlockData {
  return mapBlockResolve(data).data
}
