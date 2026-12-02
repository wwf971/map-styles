import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMapBlockStore } from './MapBlockStore'
import { mapBlockDataNormalize, mapBlockDataTextBuild, mapBlockDataTextParse } from './MapBlockData'

// Styles and notes (doc/map-block-style.md): the format keeps them only where a map has them, the
// store changes them a value at a time with undo, and a change of density keeps what is drawn.

const mapBuild = () => ({
  formatVersion: 2,
  label: 'Look',
  grid: { rowStart: 1, rowEnd: 6, colStart: 1, colEnd: 8, cellAspectRatio: { width: 1, height: 1 } },
  view: { mapWidthMax: 620, backgroundColor: '#ffffff', groupGreyedIdList: [], labelSize: 0.4, isLegendShown: true },
  styleList: [
    { id: 'warm', label: 'Warm', fill: '#FFD9D4', border: '#111111', borderWidth: 0.1, radius: 0.2, textSize: 0.5 },
    { id: 'apart', label: '', fill: '#F4F4EF', borderLine: 'dashed', pattern: 'hatch', patternColor: '#D2D2C8' },
  ],
  compList: [
    { id: 'group-a', kind: 'group', label: 'A', shape: { type: 'rect', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 2 }, childIdList: ['a1'] },
    { id: 'a1', kind: 'block', label: 'One', shape: { type: 'rect', rowStart: 2, rowEnd: 3, colStart: 1, colEnd: 2 }, styleId: 'warm', labelDirection: 'vertical', labelAt: [3.5, 2] },
    { id: 'a2', kind: 'block', label: 'Two', shape: { type: 'polygon', pointList: [[4, 1], [4, 5], [6, 5], [6, 3], [7, 3], [7, 1]] }, styleId: 'apart' },
  ],
  noteList: [
    { id: 'n1', text: 'Border', at: [1.5, 6], symbol: 'cross', color: '#C81E1E', size: 0.4, symbolSize: 0.8 },
    { id: 'n2', text: 'Words', at: [3.25, 6], place: 'below', isBold: true },
  ],
})

test('the format keeps styles and notes, and writes a map without them as it always was', () => {
  const data = mapBlockDataNormalize(mapBuild())
  assert.equal(data.styleList?.length, 2)
  assert.equal(data.noteList?.length, 2)
  // the text read back is the same map
  const text = mapBlockDataTextBuild(data, 'tight')
  assert.deepEqual(mapBlockDataTextParse(text).data, data)
  assert.match(text, /^  "styleList": \[$/m)
  assert.match(text, /^  "noteList": \[$/m)
  // a map with neither has neither key, and no key of the view it does not use
  const plain = mapBlockDataNormalize({ compList: [{ id: 'b', kind: 'block', label: 'B', shape: { type: 'rect', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 1 } }] })
  assert.deepEqual(Object.keys(plain), ['formatVersion', 'label', 'grid', 'view', 'compList'])
  assert.deepEqual(Object.keys(plain.view), ['mapWidthMax', 'backgroundColor', 'groupGreyedIdList'])
  assert.deepEqual(Object.keys(plain.compList[0]), ['id', 'kind', 'label', 'shape'])
})

test('what is wrong in styles and notes is left out, never kept half', () => {
  const data = mapBlockDataNormalize({
    ...mapBuild(),
    styleList: [{ id: 'warm', label: 'Warm', fill: 'red', borderWidth: -1, borderLine: 'wavy', pattern: 'zigzag' }, { id: 'warm', label: 'Twice' }, { label: 'No id' }],
    noteList: [{ id: 'n1', text: 'Kept', at: [1, 2], place: 'right', symbol: 'star' }, { id: 'n2', text: 'No point' }, { id: 'n1', text: 'Twice', at: [1, 1] }],
  })
  assert.deepEqual(data.styleList, [{ id: 'warm', label: 'Warm' }])
  assert.deepEqual(data.noteList, [{ id: 'n1', text: 'Kept', at: [1, 2] }])
  // a block naming a style the map has not is drawn as without one
  assert.equal(data.compList.find((component) => component.id === 'a2')?.kind === 'block' && 'styleId' in data.compList.find((component) => component.id === 'a2')!, false)
})

test('a style is made, changed a value at a time, and deleted with what named it', () => {
  const store = createMapBlockStore(mapBuild())
  const created = store.styleCreate()
  assert.equal(created.code, 0)
  const styleId = created.data!.styleId
  assert.equal(store.styleList.length, 3)
  assert.equal(store.mapConfigEditorState.levelTopSelectedId, 'style')
  assert.equal(store.setMapConfigValue(`style.${styleId}.label`, 'Cold').code, 0)
  assert.equal(store.setMapConfigValue(`style.${styleId}.borderWidth`, 0.2).code, 0)
  assert.equal(store.setMapConfigValue(`style.${styleId}.pattern`, 'dots').code, 0)
  assert.deepEqual({ ...store.styleById.get(styleId) }, { id: styleId, label: 'Cold', fill: store.styleById.get(styleId)!.fill, borderWidth: 0.2, pattern: 'dots' })
  // a value emptied is a key taken away
  assert.equal(store.setMapConfigValue(`style.${styleId}.borderWidth`, 0).code, 0)
  assert.equal(store.setMapConfigValue(`style.${styleId}.pattern`, 'none').code, 0)
  assert.equal('borderWidth' in store.styleById.get(styleId)!, false)
  assert.equal('pattern' in store.styleById.get(styleId)!, false)
  assert.equal(store.setMapConfigValue(`style.${styleId}.borderLine`, 'wavy').code, -1)
  // a block takes it, and loses it when the style is deleted
  assert.equal(store.setComponentStyle('a2', styleId).code, 0)
  assert.equal(store.setComponentStyle('a2', 'gone').code, -1)
  assert.equal(store.setComponentStyle('group-a', styleId).code, -1)
  assert.equal(store.styleDelete(styleId).code, 0)
  assert.equal(store.componentById.get('a2')?.kind === 'block' && 'styleId' in store.componentById.get('a2')!, false)
  // undo brings the style and the block's style back
  store.undo()
  assert.equal(store.styleList.length, 3)
  assert.equal((store.componentById.get('a2') as { styleId?: string }).styleId, styleId)
})

test('the last style deleted leaves a map without the key', () => {
  const store = createMapBlockStore(mapBuild())
  store.styleDelete('warm')
  store.styleDelete('apart')
  assert.equal('styleList' in store.data, false)
  assert.equal(store.data.compList.some((component) => 'styleId' in component), false)
})

test('a note is made where the grid was clicked, by quarters of a cell, its words open', () => {
  const store = createMapBlockStore(mapBuild())
  store.setMode('edit')
  store.setEditTool('note')
  store.selectEditComponent('a1')
  const result = store.handleEvent('createNoteAt', { pointerGridRow: 2.4, pointerGridCol: 99 }) as { code: number; data: { noteId: string } }
  assert.equal(result.code, 0)
  const note = store.noteList.find((one) => one.id === result.data.noteId)!
  // kept inside the grid, on a quarter; half the size of a label, as the map sizes its labels in cells
  assert.deepEqual(note.at, [2.5, 9])
  assert.equal(note.size, 0.2)
  assert.equal(store.editState.tool, 'select')
  assert.equal(store.editState.note.selectedId, note.id)
  assert.equal(store.editState.note.textEditId, note.id)
  // a note and a block are never selected together
  assert.equal(store.editState.selectedComponentId, null)
  store.selectEditComponent('a1')
  assert.equal(store.editState.note.selectedId, null)
})

test('the words of a note are typed in place; a note keeps its words or its mark', () => {
  const store = createMapBlockStore(mapBuild())
  store.setMode('edit')
  assert.equal(store.handleEvent('beginNoteTextEdit', { noteId: 'n2' }).code, 0)
  assert.equal(store.handleEvent('commitNoteTextEdit', { noteId: 'n2', text: 'Other words' }).code, 0)
  assert.equal(store.noteList.find((note) => note.id === 'n2')!.text, 'Other words')
  assert.equal(store.editState.note.textEditId, null)
  // n2 has no mark: emptied, nothing would be left to see
  assert.equal(store.commitNoteTextEdit('n2', '').code, -1)
  assert.equal(store.noteList.find((note) => note.id === 'n2')!.text, 'Other words')
  // n1 has a mark: its words may go, its mark then may not
  assert.equal(store.commitNoteTextEdit('n1', '').code, 0)
  assert.equal(store.setNoteValue('n1', 'symbol', 'none').code, -1)
  assert.equal(store.setNoteValue('n1', 'symbol', 'circle').code, 0)
  assert.equal(store.setNoteValue('n1', 'place', 'right').code, 0)
  assert.equal('place' in store.noteList.find((note) => note.id === 'n1')!, false)
})

test('a note is dragged, deleted, and both are undone', () => {
  const store = createMapBlockStore(mapBuild())
  store.setMode('edit')
  store.handleEvent('selectNote', { noteId: 'n1' })
  store.handleEvent('beginNoteDrag', { noteId: 'n1', pointerGridRow: 1.6, pointerGridCol: 6.1 })
  store.handleEvent('updateNoteDrag', { pointerGridRow: 3.6, pointerGridCol: 4.12 })
  assert.deepEqual(store.editState.note.drag.atCandidate, [3.5, 4])
  // until it is let go, the note is where it was
  assert.deepEqual(store.noteList[0].at, [1.5, 6])
  assert.equal(store.handleEvent('commitNoteDrag', {}).code, 0)
  assert.deepEqual(store.noteList[0].at, [3.5, 4])
  assert.equal(store.deleteNote('n1').code, 0)
  assert.equal(store.noteList.length, 1)
  assert.equal(store.editState.note.selectedId, null)
  store.undo()
  store.undo()
  assert.deepEqual(store.noteList[0].at, [1.5, 6])
})

test('the density doubled and halved again gives the map back, lengths and points included', () => {
  const store = createMapBlockStore(mapBuild())
  const textBefore = store.dataTextTight
  store.increaseGridDensity()
  // what is drawn keeps its size: a length in cells is twice as many of the smaller cells
  assert.equal(store.data.view.labelSize, 0.8)
  assert.equal(store.styleById.get('warm')!.borderWidth, 0.2)
  assert.deepEqual(store.noteList[0].at, [2, 11])
  assert.equal(store.noteList[0].size, 0.8)
  assert.deepEqual((store.componentById.get('a1') as { labelAt?: number[] }).labelAt, [6, 3])
  assert.equal(store.decreaseGridDensity().code, 0)
  assert.equal(store.dataTextTight, textBefore)
})

test('a block moved takes the point of its label with it', () => {
  const store = createMapBlockStore(mapBuild())
  store.setMode('edit')
  store.beginMoveDrag('a1', 2.5, 1.5)
  store.updateMoveDrag(2.5, 4.5)
  assert.equal(store.commitMoveDrag().code, 0)
  const block = store.componentById.get('a1') as { labelAt?: number[]; shape: { colStart: number } }
  assert.equal(block.shape.colStart, 4)
  assert.deepEqual(block.labelAt, [3.5, 5])
})
