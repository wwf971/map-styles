import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mapBlockAxisTickListGet } from './MapBlockAxis'

const numbered = (option: Parameters<typeof mapBlockAxisTickListGet>[0]) => mapBlockAxisTickListGet(option).filter((tick) => tick.isNumbered).map((tick) => tick.index)

test('the first and the last cell always have a tick and their number', () => {
  for (const [start, end, lengthPx] of [[0, 39, 900], [3, 7, 120], [-4, 250, 300], [12, 105, 980], [5, 5, 400], [0, 1, 40]]) {
    const tickList = mapBlockAxisTickListGet({ start, end, lengthPx, numberSpacePx: 26 })
    assert.equal(tickList[0].index, start)
    assert.equal(tickList[0].isNumbered, true)
    assert.equal(tickList[tickList.length - 1].index, end)
    assert.equal(tickList[tickList.length - 1].isNumbered, true)
    assert.ok(tickList.every((tick) => tick.at > 0 && tick.at < 1))
  }
})

test('numbers at a round step, far enough apart, none crowding an end', () => {
  // 40 cells over 900 px: 22.5 px a cell, numbers 26 px apart at least -> every 2nd
  assert.deepEqual(numbered({ start: 0, end: 39, lengthPx: 900, numberSpacePx: 26 }), [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 39])
  // 94 cells over 980 px: 10.4 px a cell -> every 5th
  assert.deepEqual(numbered({ start: 12, end: 105, lengthPx: 980, numberSpacePx: 26 }), [12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105])
  // below zero too; -5 and 10 are two cells (20 px) from an end: left out, the ends keep theirs
  assert.deepEqual(numbered({ start: -7, end: 12, lengthPx: 200, numberSpacePx: 26 }), [-7, 0, 5, 12])
})

test('small ticks at a finer step that divides the step of the numbers', () => {
  const tickList = mapBlockAxisTickListGet({ start: 12, end: 105, lengthPx: 980, numberSpacePx: 26 })
  const minorList = tickList.filter((tick) => !tick.isMajor).map((tick) => tick.index)
  // 10.4 px a cell: a small tick at every cell
  assert.ok(minorList.includes(13) && minorList.includes(14) && minorList.includes(16))
  const dense = mapBlockAxisTickListGet({ start: 0, end: 399, lengthPx: 900, numberSpacePx: 26 })
  // 2.25 px a cell: numbers every 20, small ticks every 5
  assert.deepEqual(dense.filter((tick) => !tick.isEnd).slice(0, 5).map((tick) => [tick.index, tick.isMajor]), [[5, false], [10, false], [15, false], [20, true], [25, false]])
})

test('no number under the controls in the middle', () => {
  const list = numbered({ start: 0, end: 39, lengthPx: 900, numberSpacePx: 26, hiddenFromPx: 350, hiddenToPx: 550 })
  assert.ok(list.includes(0) && list.includes(39))
  assert.ok(list.every((index) => { const px = (index + 0.5) / 40 * 900; return index === 0 || index === 39 || px < 337 || px > 563 }))
  assert.ok(!list.includes(20))
})

test('no length measured yet: the two ends alone', () => {
  assert.deepEqual(mapBlockAxisTickListGet({ start: 0, end: 39, lengthPx: 0, numberSpacePx: 26 }).map((tick) => tick.index), [0, 39])
  assert.deepEqual(mapBlockAxisTickListGet({ start: 4, end: 2, lengthPx: 300, numberSpacePx: 26 }), [])
})
