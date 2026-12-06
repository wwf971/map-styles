import type { MapBlockStore } from './MapBlockStore'
import {
	MAP_BLOCK_ARRAY_COUNT_MAX,
	MAP_BLOCK_MIRROR_AXIS_LIST,
	counterNormalize,
	shapePointListGet,
	type GridPoint,
	type MapBlockComp,
	type MapBlockCounter,
	type MapBlockGroup,
	type MapBlockTransform,
	type MapBlockTransformType,
} from './MapBlockData'
import {
	counterValueGet,
	mapBlockItemBoxGet,
	treeAncestorIdListGet,
	treeBindProblemGet,
	treeSubtreeIdListGet,
} from './MapBlockResolve'

// The tree of a map changed (doc/map-block-tree.md): an item hidden or shown, items put into a
// group, a group let go, an item moved to another place of the tree, a transform made, bound and
// given its values. Every change goes through store.dataChange, so undo covers it.

export type TreeDrop = {
	// the group it goes into; null: the top level
	parentId: string | null
	// its neighbours there: the one before it, the one after it (null: none, or not known)
	beforeId?: string | null
	afterId?: string | null
}

const ok = (data?: Record<string, unknown>) => ({ code: 0, ...(data ? { data } : {}) })
const refuse = (message: string) => ({ code: -1, message })

const idNew = (store: MapBlockStore) => {
	for (;;) {
		const id = Math.random().toString(36).slice(2, 10)
		if (/^[a-z]/.test(id) && !store.componentById.has(id)) return id
	}
}

// a name of its kind not taken yet: Group 2, Array 1
export function compLabelNew(store: MapBlockStore, word: string) {
	const labelSet = new Set(store.data.compList.map((comp) => comp.label))
	for (let index = 1; ; index += 1) if (!labelSet.has(`${word} ${index}`)) return `${word} ${index}`
}

// the items of a list that are not held by another item of it, in the order of the tree
function topIdListGet(store: MapBlockStore, compIdList: readonly string[]) {
	const tree = store.tree
	const idSet = new Set(compIdList.filter((compId) => tree.compById.has(compId)))
	const orderById = new Map(treeOrderIdListGet(store).map((compId, index) => [compId, index]))
	return [...idSet]
		.filter((compId) => !treeAncestorIdListGet(tree, compId).some((ancestorId) => idSet.has(ancestorId)))
		.sort((idA, idB) => (orderById.get(idA) ?? 0) - (orderById.get(idB) ?? 0))
}

// every item, as the rows of the tree follow each other with every group open
export function treeOrderIdListGet(store: MapBlockStore) {
	const tree = store.tree
	return tree.rootIdList.flatMap((compId) => treeSubtreeIdListGet(tree, compId))
}

// taken out of whatever group names it
function compDetach(store: MapBlockStore, compId: string) {
	for (const group of store.groupComponents) {
		if (group.childIdList.includes(compId)) group.childIdList = group.childIdList.filter((childId) => childId !== compId)
	}
}

// put at a place of the map's list: before another item, or after one, or at the end
function compListPlace(store: MapBlockStore, comp: MapBlockComp, place: { beforeId?: string | null; afterId?: string | null }) {
	const compList = store.data.compList.filter((one) => one.id !== comp.id)
	const indexBefore = place.beforeId ? compList.findIndex((one) => one.id === place.beforeId) : -1
	const indexAfter = place.afterId ? compList.findIndex((one) => one.id === place.afterId) : -1
	const index = indexBefore >= 0 ? indexBefore : indexAfter >= 0 ? indexAfter + 1 : compList.length
	compList.splice(index, 0, comp)
	store.data.compList = compList
}

// ---------- visibility ----------

export function compHiddenSet(store: MapBlockStore, compId: string, isHidden: boolean) {
	const comp = store.componentById.get(compId)
	if (!comp) return refuse('Component not found')
	if ((comp.isHidden === true) === isHidden) return ok()
	store.dataChange(() => {
		if (isHidden) comp.isHidden = true
		else delete comp.isHidden
	})
	return ok()
}

// ---------- groups ----------

// a new group holding the items given, where the first of them lies; with none, an empty group at
// the end of the top level. a group made here only holds: it is not drawn itself
export function groupCreate(store: MapBlockStore, compIdList: readonly string[] = []) {
	const tree = store.tree
	const idList = topIdListGet(store, compIdList)
	const group: MapBlockGroup = { id: idNew(store), kind: 'group', label: compLabelNew(store, 'Group'), childIdList: idList }
	const parentId = idList.length ? tree.parentIdById.get(idList[0]) ?? null : null
	store.dataChange(() => {
		const parent = parentId ? store.componentById.get(parentId) : null
		const indexInParent = parent?.kind === 'group' ? parent.childIdList.indexOf(idList[0]) : -1
		for (const compId of idList) compDetach(store, compId)
		if (parent?.kind === 'group') {
			const childIdList = [...parent.childIdList]
			childIdList.splice(Math.max(0, Math.min(indexInParent, childIdList.length)), 0, group.id)
			parent.childIdList = childIdList
		}
		compListPlace(store, group, { beforeId: idList[0] ?? null })
	})
	store.treeRowOpenSet(group.id, true)
	store.setEditSelectionByComponentIds([group.id])
	return ok({ componentId: group.id })
}

// a group let go: what it holds takes its place in the group holding it (or at the top level)
export function groupDissolve(store: MapBlockStore, groupId: string) {
	const group = store.componentById.get(groupId)
	if (group?.kind !== 'group') return refuse('Group not found')
	const childIdList = store.tree.childIdListById.get(groupId) ?? []
	store.deleteComponent(groupId)
	store.setEditSelectionByComponentIds(childIdList)
	return ok()
}

// why an item cannot go into a group, or '' when it can
export function compMoveProblemGet(store: MapBlockStore, compId: string, parentId: string | null) {
	if (!store.componentById.has(compId)) return 'Component not found'
	if (parentId === null) return ''
	if (store.componentById.get(parentId)?.kind !== 'group') return 'Only a group holds other items'
	if (parentId === compId || treeAncestorIdListGet(store.tree, parentId).includes(compId)) return 'A group cannot be put into itself'
	return ''
}

// an item moved to another place of the tree: into a group or to the top level, between two items
export function compMove(store: MapBlockStore, compId: string, drop: TreeDrop) {
	const comp = store.componentById.get(compId)
	const problem = compMoveProblemGet(store, compId, drop.parentId)
	if (!comp || problem) return refuse(problem || 'Component not found')
	store.dataChange(() => {
		compDetach(store, compId)
		const parent = drop.parentId ? store.componentById.get(drop.parentId) : null
		if (parent?.kind === 'group') {
			const childIdList = [...parent.childIdList]
			const indexAfter = drop.afterId ? childIdList.indexOf(drop.afterId) : -1
			const indexBefore = drop.beforeId ? childIdList.indexOf(drop.beforeId) : -1
			childIdList.splice(indexAfter >= 0 ? indexAfter : indexBefore >= 0 ? indexBefore + 1 : childIdList.length, 0, compId)
			parent.childIdList = childIdList
		}
		// the map's list is the order things are drawn in: the item follows its new neighbours there too
		if (drop.afterId || drop.beforeId) compListPlace(store, comp, { beforeId: drop.afterId, afterId: drop.beforeId })
	})
	if (drop.parentId) store.treeRowOpenSet(drop.parentId, true)
	return ok()
}

// a group drawn with its name, or only holding: its block is made where what it holds begins
export function groupDrawnSet(store: MapBlockStore, groupId: string, isDrawn: boolean) {
	const group = store.componentById.get(groupId)
	if (group?.kind !== 'group') return refuse('Group not found')
	if (Boolean(group.shape) === isDrawn) return ok()
	store.dataChange(() => {
		if (!isDrawn) {
			delete group.shape
			return
		}
		const grid = store.data.grid
		const box = mapBlockItemBoxGet(store.data, groupId)
		const row = Math.min(grid.rowEnd, Math.max(grid.rowStart, Math.floor(box ? box.rowStart - 1 : grid.rowStart)))
		const col = Math.min(grid.colEnd, Math.max(grid.colStart, Math.floor(box ? box.colStart : grid.colStart)))
		group.shape = { type: 'rect', rowStart: row, rowEnd: row, colStart: col, colEnd: Math.min(grid.colEnd, col + 1) }
	})
	return ok()
}

// ---------- transforms ----------

const transformWordByType: Record<MapBlockTransformType, string> = { array: 'Array', mirror: 'Mirror', rotate: 'Rotate' }

// a new transform of an item, with values that show at once what it does: an array of three side by
// side, a mirror across the item's right edge, a quarter turn about its middle. it lies after the
// item in the tree, and is selected
export function transformCreate(store: MapBlockStore, type: MapBlockTransformType, sourceId: string) {
	const source = store.componentById.get(sourceId)
	if (!source) return refuse('Select what the transform is of first')
	const box = mapBlockItemBoxGet(store.data, sourceId)
	if (!box) return refuse('It draws nothing to transform: it is hidden, or holds nothing')
	const half = (value: number) => Math.round(value * 2) / 2
	// the keys in the order the format keeps them (MapBlockData.ts: transformNormalize), so that the
	// map reads back to the same text
	const head = { id: idNew(store), kind: 'transform' as const, label: compLabelNew(store, transformWordByType[type]) }
	const bind = { source: sourceId }
	const transform: MapBlockTransform = type === 'array'
		? { ...head, type, bind, count: 3, step: [0, Math.max(1, Math.ceil(box.colEnd - box.colStart))] }
		: type === 'mirror'
			? { ...head, type, bind, axis: 'vertical', at: half(box.colEnd), isSourceKept: true }
			: { ...head, type, bind, angle: 90, center: [half((box.rowStart + box.rowEnd) / 2), half((box.colStart + box.colEnd) / 2)], isSourceKept: false }
	const parentId = store.tree.parentIdById.get(sourceId) ?? null
	store.dataChange(() => {
		const parent = parentId ? store.componentById.get(parentId) : null
		if (parent?.kind === 'group') {
			const childIdList = [...parent.childIdList]
			childIdList.splice(childIdList.indexOf(sourceId) + 1, 0, transform.id)
			parent.childIdList = childIdList
		}
		compListPlace(store, transform, { afterId: sourceId })
		gridGrowToDrawn(store)
	})
	store.setEditSelectionByComponentIds([transform.id])
	return ok({ componentId: transform.id })
}

// a transform bound to another item, under the name of the parameter it fills
export function transformBind(store: MapBlockStore, transformId: string, name: string, boundId: string) {
	const transform = store.componentById.get(transformId)
	if (transform?.kind !== 'transform' || !(name in transform.bind)) return refuse('Transform not found')
	const problem = treeBindProblemGet(store.tree, transformId, boundId)
	if (problem) return refuse(problem)
	if (transform.bind[name] === boundId) return ok()
	store.dataChange(() => {
		transform.bind = { ...transform.bind, [name]: boundId }
	})
	return ok()
}

export type CounterKind = 'none' | 'number' | 'letter' | 'list'

export function counterKindGet(counter: MapBlockCounter | undefined | null): CounterKind {
	if (!counter) return 'none'
	if (counter.list?.length) return 'list'
	return typeof counter.start === 'string' ? 'letter' : 'number'
}

// how many copies a transform draws of its source: what a counter counts
export function transformCopyCountGet(transform: MapBlockTransform) {
	return transform.type === 'array' ? transform.count : 2
}

// one value of a transform, by its key: count, step.row, step.col, turn, center (a point),
// center.row, center.col, axis, at, angle, isSourceKept, counter.name, counter.kind, counter.start, counter.step, counter.list
export function transformValueSet(store: MapBlockStore, transformId: string, key: string, valueRaw: unknown) {
	const transform = store.componentById.get(transformId)
	if (transform?.kind !== 'transform') return refuse('Transform not found')
	const number = Number(valueRaw)
	const numberNeed = () => (valueRaw === '' || valueRaw === null || !Number.isFinite(number) ? 'A number is needed' : '')
	const round = (value: number) => Math.round(value * 1000) / 1000
	const centerNext = (index: 0 | 1, centerNow: GridPoint): GridPoint => (index === 0 ? [round(number), centerNow[1]] : [centerNow[0], round(number)])
	// the point a turn is about, where none was given yet: the middle of what is turned
	const centerDefault = (): GridPoint => {
		const box = mapBlockItemBoxGet(store.data, transform.bind.source)
		return box ? [(box.rowStart + box.rowEnd) / 2, (box.colStart + box.colEnd) / 2] : [store.data.grid.rowStart, store.data.grid.colStart]
	}
	let problem = ''
	const change = (run: () => void) => {
		if (!problem) store.dataChange(run)
	}

	if (key.startsWith('counter.')) return counterValueSet(store, transform, key.slice(8), valueRaw)
	if (key === 'isSourceKept' && transform.type !== 'array') change(() => { transform.isSourceKept = Boolean(valueRaw) })
	else if (transform.type === 'array' && key === 'count') {
		problem = numberNeed() || (number < 1 ? 'An array draws once at least' : '')
		change(() => { transform.count = Math.min(MAP_BLOCK_ARRAY_COUNT_MAX, Math.round(number)) })
	} else if (transform.type === 'array' && (key === 'step.row' || key === 'step.col')) {
		problem = numberNeed()
		change(() => { transform.step = key === 'step.row' ? [round(number), transform.step[1]] : [transform.step[0], round(number)] })
	} else if (transform.type === 'array' && key === 'turn') {
		problem = numberNeed()
		change(() => {
			if (round(number) === 0) {
				delete transform.turn
				delete transform.center
				return
			}
			transform.turn = round(number)
			if (!transform.center) transform.center = centerDefault()
		})
	} else if (key === 'center' && (transform.type === 'rotate' || (transform.type === 'array' && transform.turn))) {
		// the point as a whole (dragged on the map): one step of undo
		const point = Array.isArray(valueRaw) ? [Number(valueRaw[0]), Number(valueRaw[1])] : []
		problem = point.length === 2 && point.every(Number.isFinite) ? '' : 'A point is a row and a column'
		change(() => { transform.center = [round(point[0]), round(point[1])] })
	} else if (transform.type === 'array' && (key === 'center.row' || key === 'center.col')) {
		problem = numberNeed() || (transform.turn ? '' : 'The point is what a turn is about: give the turn first')
		change(() => { transform.center = centerNext(key === 'center.row' ? 0 : 1, transform.center ?? centerDefault()) })
	} else if (transform.type === 'mirror' && key === 'axis') {
		problem = MAP_BLOCK_MIRROR_AXIS_LIST.includes(valueRaw as never) ? '' : 'Unknown axis'
		// the other axis, through the middle of what is mirrored: a line kept would be a line of the other kind
		change(() => {
			if (transform.axis === valueRaw) return
			const box = mapBlockItemBoxGet(store.data, transform.bind.source)
			transform.axis = valueRaw as typeof transform.axis
			if (box) transform.at = transform.axis === 'vertical' ? box.colEnd : box.rowEnd
		})
	} else if (transform.type === 'mirror' && key === 'at') {
		problem = numberNeed()
		change(() => { transform.at = round(number) })
	} else if (transform.type === 'rotate' && key === 'angle') {
		problem = numberNeed()
		change(() => { transform.angle = round(number) })
	} else if (transform.type === 'rotate' && (key === 'center.row' || key === 'center.col')) {
		problem = numberNeed()
		change(() => { transform.center = centerNext(key === 'center.row' ? 0 : 1, transform.center) })
	} else problem = `Unknown value of a transform: ${key}`
	return problem ? refuse(problem) : ok()
}

// the counter of a transform: its name (none: no counter), what it counts in, where it starts
function counterValueSet(store: MapBlockStore, transform: MapBlockTransform, key: string, valueRaw: unknown) {
	const counterNow = transform.counter
	const text = String(valueRaw ?? '').trim()
	let counterRaw: Record<string, unknown> | null = counterNow ? { ...counterNow } : null
	if (key === 'name') {
		if (text && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(text)) return refuse('A counter is named in letters and digits, as it is written in a label: {row}')
		counterRaw = text ? { ...(counterNow ?? { start: 1 }), name: text } : null
	} else if (!counterNow) {
		return refuse('Name the counter first')
	} else if (key === 'kind') {
		if (text === 'none') counterRaw = null
		if (text === 'number') counterRaw = { name: counterNow.name, start: 1 }
		if (text === 'letter') counterRaw = { name: counterNow.name, start: 'A' }
		// the values it had, written out to be changed one by one
		if (text === 'list') counterRaw = { name: counterNow.name, list: Array.from({ length: transformCopyCountGet(transform) }, (_one, index) => counterValueGet(counterNow, index)) }
	} else if (key === 'start') {
		if (counterKindGet(counterNow) === 'letter' && !/^[A-Za-z]+$/.test(text)) return refuse('Letters start at a letter: A, or AA')
		if (counterKindGet(counterNow) === 'number' && !Number.isFinite(Number(text))) return refuse('Numbers start at a number')
		counterRaw = { ...counterNow, start: counterKindGet(counterNow) === 'letter' ? text : Number(text) }
	} else if (key === 'step') {
		if (!Number.isFinite(Number(valueRaw)) || Math.round(Number(valueRaw)) === 0) return refuse('A counter goes on by a whole number that is not 0')
		counterRaw = { ...counterNow, step: Math.round(Number(valueRaw)) }
	} else if (key === 'list') {
		const list = text.split(/[,、\s]+/).filter(Boolean)
		if (list.length === 0) return refuse('A list has one value at least: A, B, C')
		counterRaw = { name: counterNow.name, list }
	} else return refuse(`Unknown value of a counter: ${key}`)
	const counter = counterRaw ? counterNormalize(counterRaw) : null
	store.dataChange(() => {
		if (counter) transform.counter = counter
		else delete transform.counter
	})
	return ok()
}

// what is written in grid lines, at a change of density: a step is doubled or halved, a line or a
// point moves as a corner of a polygon does (doc/map-block-data.md#density)
export function transformDensityScale(transform: MapBlockTransform, factor: 2 | 0.5) {
	const line = (value: number) => (factor === 2 ? value * 2 - 1 : (value + 1) / 2)
	if (transform.type === 'array') {
		transform.step = [transform.step[0] * factor, transform.step[1] * factor]
		if (transform.center) transform.center = [line(transform.center[0]), line(transform.center[1])]
	}
	if (transform.type === 'mirror') transform.at = line(transform.at)
	if (transform.type === 'rotate') transform.center = [line(transform.center[0]), line(transform.center[1])]
}

// ---------- the grid and what is drawn ----------

// the blocks drawn that lie, in part at least, outside the range of the grid
export function drawnOutsideListGet(store: MapBlockStore) {
	const grid = store.data.grid
	return store.blockComponents.filter((block) => shapePointListGet(block.shape).some(([row, col]) => row < grid.rowStart || row > grid.rowEnd + 1 || col < grid.colStart || col > grid.colEnd + 1))
}

// the range of the grid grown to hold everything drawn (never shrunk). called inside a change
export function gridGrowToDrawn(store: MapBlockStore) {
	const grid = store.data.grid
	for (const block of store.resolved.data.compList) {
		if (block.kind !== 'block') continue
		for (const [row, col] of shapePointListGet(block.shape)) {
			grid.rowStart = Math.min(grid.rowStart, Math.floor(row))
			grid.rowEnd = Math.max(grid.rowEnd, Math.ceil(row) - 1)
			grid.colStart = Math.min(grid.colStart, Math.floor(col))
			grid.colEnd = Math.max(grid.colEnd, Math.ceil(col) - 1)
		}
	}
}
