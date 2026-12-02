import type { MapBlockStore } from './MapBlockStore'
import {
	MAP_BLOCK_LENGTH_MAX,
	MAP_BLOCK_NOTE_PLACE_LIST,
	MAP_BLOCK_NOTE_SYMBOL_LIST,
	MAP_BLOCK_STYLE_LINE_LIST,
	MAP_BLOCK_STYLE_PATTERN_LIST,
	colorValueNormalize,
	gridLineDouble,
	type GridPoint,
	type MapBlockNote,
	type MapBlockStyle,
} from './MapBlockData'

// The look of a map beyond its shapes (doc/map-block-style.md): its styles, which blocks refer
// to, and its notes, words and marks standing at points of the map. Both are changed here, every
// change through store.dataChange, so undo covers them like a move of a block.
//
//   a style   made, changed a value at a time, deleted (its blocks are then drawn without it)
//   a block   given a style, or none; its label written across or downward
//   a note    made where the grid was clicked, selected, dragged, its words typed in place,
//             its values changed, deleted
//
// A note stands at a point between the grid lines too: a pointer is rounded to a quarter of a
// cell, which keeps notes in line with one another without tying them to the cells.

const noteSnapPerCell = 4
// the fills new styles take in turn
const styleFillList = ['#FFD9D4FF', '#FFE9A8FF', '#D5F0DAFF', '#CFE3FFFF', '#E6DAF7FF', '#FFFFFFFF']

export type StyleValueKey = Exclude<keyof MapBlockStyle, 'id'>
export type NoteValueKey = Exclude<keyof MapBlockNote, 'id' | 'at'>

// ---------- styles ----------

export function styleListGet(store: MapBlockStore): MapBlockStyle[] {
	return store.data.styleList ?? []
}

export function styleCreate(store: MapBlockStore) {
	const styleList = styleListGet(store)
	const idSet = new Set(styleList.map((style) => style.id))
	const labelSet = new Set(styleList.map((style) => style.label))
	let index = styleList.length + 1
	while (labelSet.has(`Style ${index}`)) index += 1
	const style: MapBlockStyle = {
		id: idNew(idSet),
		label: `Style ${index}`,
		fill: styleFillList[styleList.length % styleFillList.length],
	}
	store.dataChange(() => {
		store.data.styleList = [...styleList, style]
	})
	return { code: 0, data: { styleId: style.id } }
}

export function styleDelete(store: MapBlockStore, styleId: string) {
	const styleList = styleListGet(store)
	if (!styleList.some((style) => style.id === styleId)) return { code: -1, message: 'Style not found' }
	store.dataChange(() => {
		const styleListNext = styleList.filter((style) => style.id !== styleId)
		if (styleListNext.length > 0) store.data.styleList = styleListNext
		else delete store.data.styleList
		for (const component of store.data.compList) {
			if (component.kind === 'block' && component.styleId === styleId) delete component.styleId
		}
	})
	return { code: 0 }
}

// one value of a style. an empty value (a color cleared, a length of 0, a line of "solid", a
// pattern of "none") takes the key away: the style then says nothing of it
export function styleValueSet(store: MapBlockStore, styleId: string, key: StyleValueKey, valueRaw: unknown) {
	const style = styleListGet(store).find((styleItem) => styleItem.id === styleId)
	if (!style) return { code: -1, message: 'Style not found' }
	const valueNext = styleValueRead(key, valueRaw)
	if (valueNext.code !== 0) return { code: valueNext.code, message: valueNext.message }
	store.dataChange(() => {
		const target = style as Record<string, unknown>
		if (valueNext.value === undefined && key !== 'label') delete target[key]
		else target[key] = valueNext.value ?? ''
	})
	return { code: 0 }
}

function styleValueRead(key: StyleValueKey, valueRaw: unknown): { code: number; message?: string; value?: unknown } {
	if (key === 'label') return { code: 0, value: String(valueRaw ?? '').trim() }
	if (key === 'fill' || key === 'border' || key === 'textColor' || key === 'patternColor') return { code: 0, value: colorRead(valueRaw) }
	if (key === 'borderWidth' || key === 'radius' || key === 'textSize') return lengthRead(valueRaw)
	if (key === 'borderLine') {
		if (valueRaw === 'solid' || valueRaw === '' || valueRaw === undefined) return { code: 0, value: undefined }
		if (!(MAP_BLOCK_STYLE_LINE_LIST as readonly unknown[]).includes(valueRaw)) return { code: -1, message: 'Unknown border line' }
		return { code: 0, value: valueRaw }
	}
	if (key === 'pattern') {
		if (valueRaw === 'none' || valueRaw === '' || valueRaw === undefined) return { code: 0, value: undefined }
		if (!(MAP_BLOCK_STYLE_PATTERN_LIST as readonly unknown[]).includes(valueRaw)) return { code: -1, message: 'Unknown pattern' }
		return { code: 0, value: valueRaw }
	}
	return { code: -1, message: `Unknown style value: ${String(key)}` }
}

export function componentStyleSet(store: MapBlockStore, componentId: string, styleId: string) {
	const component = store.componentById.get(componentId)
	if (!component || component.kind !== 'block') return { code: -1, message: 'Block not found' }
	if (styleId && !styleListGet(store).some((style) => style.id === styleId)) return { code: -1, message: 'Style not found' }
	if ((component.styleId ?? '') === styleId) return { code: 0 }
	store.dataChange(() => {
		if (styleId) component.styleId = styleId
		else delete component.styleId
	})
	return { code: 0 }
}

export function componentLabelDirectionSet(store: MapBlockStore, componentId: string, direction: string) {
	const component = store.componentById.get(componentId)
	if (!component || component.kind !== 'block') return { code: -1, message: 'Block not found' }
	if (direction !== 'vertical' && direction !== 'horizontal') return { code: -1, message: 'Unknown label direction' }
	if ((component.labelDirection ?? 'horizontal') === direction) return { code: 0 }
	store.dataChange(() => {
		if (direction === 'vertical') component.labelDirection = 'vertical'
		else delete component.labelDirection
	})
	return { code: 0 }
}

// ---------- notes ----------

export function noteListGet(store: MapBlockStore): MapBlockNote[] {
	return store.data.noteList ?? []
}

export function noteGet(store: MapBlockStore, noteId: string | null) {
	return noteId ? noteListGet(store).find((note) => note.id === noteId) ?? null : null
}

// a point for a note from where the pointer is: a quarter of a cell, inside the grid
export function notePointAtPointer(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number): GridPoint {
	const grid = store.data.grid
	const snap = (value: number) => Math.round(value * noteSnapPerCell) / noteSnapPerCell
	return [
		Math.min(grid.rowEnd + 1, Math.max(grid.rowStart, snap(pointerGridRow))),
		Math.min(grid.colEnd + 1, Math.max(grid.colStart, snap(pointerGridCol))),
	]
}

// a new note where the grid was clicked, selected, its words open to be typed at once
export function noteCreateAt(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number) {
	const noteList = noteListGet(store)
	// on a map whose labels are sized in cells, a note is half as large as a label and its mark
	// as large as one: read at once on a fine grid as on a coarse one
	const labelSize = store.data.view.labelSize
	const note: MapBlockNote = {
		id: idNew(new Set(noteList.map((noteItem) => noteItem.id))),
		text: 'Note',
		at: notePointAtPointer(store, pointerGridRow, pointerGridCol),
		...(labelSize ? { size: Math.round(labelSize * 50) / 100, symbolSize: Math.round(labelSize * 100) / 100 } : {}),
	}
	store.dataChange(() => {
		store.data.noteList = [...noteList, note]
	})
	noteSelect(store, note.id)
	store.editState.note.textEditId = note.id
	return { code: 0, data: { noteId: note.id } }
}

export function noteSelect(store: MapBlockStore, noteId: string) {
	if (!noteGet(store, noteId)) return { code: -1, message: 'Note not found' }
	store.clearEditSelection()
	store.editState.note.selectedId = noteId
	return { code: 0 }
}

export function noteSelectionClear(store: MapBlockStore) {
	const noteState = store.editState.note
	noteState.selectedId = null
	noteState.textEditId = null
	noteDragClear(store)
}

export function noteDelete(store: MapBlockStore, noteId: string) {
	const noteList = noteListGet(store)
	if (!noteList.some((note) => note.id === noteId)) return { code: -1, message: 'Note not found' }
	store.dataChange(() => {
		const noteListNext = noteList.filter((note) => note.id !== noteId)
		if (noteListNext.length > 0) store.data.noteList = noteListNext
		else delete store.data.noteList
	})
	const noteState = store.editState.note
	if (noteState.selectedId === noteId) noteState.selectedId = null
	if (noteState.textEditId === noteId) noteState.textEditId = null
	if (store.editPropEditorState.noteId === noteId) store.closePropEditor()
	return { code: 0 }
}

// one value of a note; an empty one takes the key away, as for a style. its words may be
// empty: a note of a mark alone
export function noteValueSet(store: MapBlockStore, noteId: string, key: NoteValueKey, valueRaw: unknown) {
	const note = noteGet(store, noteId)
	if (!note) return { code: -1, message: 'Note not found' }
	const valueNext = noteValueRead(key, valueRaw)
	if (valueNext.code !== 0) return { code: valueNext.code, message: valueNext.message }
	if (key === 'text' && !valueNext.value && !note.symbol) return { code: -1, message: 'A note without a mark needs words' }
	if (key === 'symbol' && valueNext.value === undefined && !note.text) return { code: -1, message: 'A note without words needs a mark' }
	store.dataChange(() => {
		const target = note as Record<string, unknown>
		if (valueNext.value === undefined && key !== 'text') delete target[key]
		else target[key] = valueNext.value ?? ''
	})
	return { code: 0 }
}

function noteValueRead(key: NoteValueKey, valueRaw: unknown): { code: number; message?: string; value?: unknown } {
	if (key === 'text') return { code: 0, value: String(valueRaw ?? '') }
	if (key === 'color') return { code: 0, value: colorRead(valueRaw) }
	if (key === 'size' || key === 'symbolSize') return lengthRead(valueRaw)
	if (key === 'isBold') return { code: 0, value: valueRaw === true ? true : undefined }
	if (key === 'place') {
		if (valueRaw === 'right' || valueRaw === '' || valueRaw === undefined) return { code: 0, value: undefined }
		if (!(MAP_BLOCK_NOTE_PLACE_LIST as readonly unknown[]).includes(valueRaw)) return { code: -1, message: 'Unknown place' }
		return { code: 0, value: valueRaw }
	}
	if (key === 'symbol') {
		if (valueRaw === 'none' || valueRaw === '' || valueRaw === undefined) return { code: 0, value: undefined }
		if (!(MAP_BLOCK_NOTE_SYMBOL_LIST as readonly unknown[]).includes(valueRaw)) return { code: -1, message: 'Unknown mark' }
		return { code: 0, value: valueRaw }
	}
	return { code: -1, message: `Unknown note value: ${String(key)}` }
}

// the words of a note typed where they stand
export function noteTextEditBegin(store: MapBlockStore, noteId: string) {
	const result = noteSelect(store, noteId)
	if (result.code !== 0) return result
	store.editState.note.textEditId = noteId
	return { code: 0 }
}

export function noteTextEditCommit(store: MapBlockStore, noteId: string, text: string) {
	const noteState = store.editState.note
	if (noteState.textEditId === noteId) noteState.textEditId = null
	const note = noteGet(store, noteId)
	if (!note) return { code: -1, message: 'Note not found' }
	if (note.text === text) return { code: 0 }
	// words emptied on a note that has no mark: nothing would be left to see, so the words stay
	if (!text && !note.symbol) return { code: -1, message: 'A note without a mark needs words' }
	return noteValueSet(store, noteId, 'text', text)
}

export function noteTextEditCancel(store: MapBlockStore) {
	store.editState.note.textEditId = null
}

// a note dragged: it follows the pointer by quarters of a cell, and is written when let go
export function noteDragBegin(store: MapBlockStore, noteId: string, pointerGridRow: number, pointerGridCol: number) {
	const note = noteGet(store, noteId)
	if (!note) return
	const drag = store.editState.note.drag
	drag.isDragging = true
	drag.noteId = noteId
	drag.offsetRow = pointerGridRow - note.at[0]
	drag.offsetCol = pointerGridCol - note.at[1]
	drag.atCandidate = [note.at[0], note.at[1]]
}

export function noteDragUpdate(store: MapBlockStore, pointerGridRow: number, pointerGridCol: number) {
	const drag = store.editState.note.drag
	if (!drag.isDragging) return
	drag.atCandidate = notePointAtPointer(store, pointerGridRow - drag.offsetRow, pointerGridCol - drag.offsetCol)
}

export function noteDragCommit(store: MapBlockStore) {
	const drag = store.editState.note.drag
	const note = noteGet(store, drag.noteId)
	const atCandidate = drag.atCandidate
	noteDragClear(store)
	if (!note || !atCandidate) return { code: -1, message: 'No note was dragged' }
	store.dataChange(() => {
		note.at = [atCandidate[0], atCandidate[1]]
	})
	return { code: 0 }
}

export function noteDragClear(store: MapBlockStore) {
	const drag = store.editState.note.drag
	drag.isDragging = false
	drag.noteId = null
	drag.offsetRow = 0
	drag.offsetCol = 0
	drag.atCandidate = null
}

// ---------- the density of the grid ----------

// the lengths kept in cells, and the points of the notes, when every cell is split in two
// (factor 2) or every two are merged (factor 0.5): what is drawn keeps its size on the screen
export function lookDensityScale(store: MapBlockStore, factor: 2 | 0.5) {
	const lengthScale = (value: number | undefined) => (value === undefined ? undefined : Math.min(MAP_BLOCK_LENGTH_MAX, Math.round(value * factor * 1000) / 1000))
	const view = store.data.view
	if (view.labelSize !== undefined) view.labelSize = lengthScale(view.labelSize)
	for (const style of styleListGet(store)) {
		if (style.borderWidth !== undefined) style.borderWidth = lengthScale(style.borderWidth)
		if (style.radius !== undefined) style.radius = lengthScale(style.radius)
		if (style.textSize !== undefined) style.textSize = lengthScale(style.textSize)
	}
	for (const note of noteListGet(store)) {
		note.at = factor === 2
			? [gridLineDouble(note.at[0]), gridLineDouble(note.at[1])]
			: [(note.at[0] + 1) / 2, (note.at[1] + 1) / 2]
		if (note.size !== undefined) note.size = lengthScale(note.size)
		if (note.symbolSize !== undefined) note.symbolSize = lengthScale(note.symbolSize)
	}
}

// ---------- helpers ----------

function colorRead(valueRaw: unknown): string | undefined {
	return colorValueNormalize(valueRaw, '') || undefined
}

function lengthRead(valueRaw: unknown): { code: number; message?: string; value?: unknown } {
	if (valueRaw === '' || valueRaw === undefined || valueRaw === null) return { code: 0, value: undefined }
	const value = Number(valueRaw)
	if (!Number.isFinite(value) || value < 0) return { code: -1, message: 'A length is a number of cells, 0 or more' }
	if (value === 0) return { code: 0, value: undefined }
	return { code: 0, value: Math.min(MAP_BLOCK_LENGTH_MAX, Math.round(value * 1000) / 1000) }
}

// a new id: random letters and digits, which say nothing
function idNew(idSet: ReadonlySet<string>) {
	for (;;) {
		const id = Math.random().toString(36).slice(2, 10)
		if (/^[a-z]/.test(id) && !idSet.has(id)) return id
	}
}
