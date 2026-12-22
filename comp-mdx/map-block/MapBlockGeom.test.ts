import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  polygonArea,
  polygonBoxOverlapArea,
  polygonIsRect,
  polygonLabelPointGet,
  polygonNormalize,
  polygonPointIsInside,
  polygonProblemGet,
  polygonRoundedPointListGet,
  type GridPoint,
} from './MapBlockGeom'

// an L: a 4 x 4 square of cells without its top right 2 x 2 quarter
const shapeL: GridPoint[] = [[3, 7], [3, 9], [5, 9], [5, 11], [7, 11], [7, 7]]

test('the area of a polygon counts its cells', () => {
  assert.equal(polygonArea(shapeL), 12)
  assert.equal(polygonArea([[0, 0], [0, 2], [2, 0]]), 2)
})

test('normalizing drops repeated points and points in the middle of a straight run', () => {
  assert.deepEqual(polygonNormalize([[0, 0], [0, 1], [0, 2], [2, 2], [2, 2], [2, 0], [0, 0]]), [[0, 0], [0, 2], [2, 2], [2, 0]])
})

test('a polygon crossing itself, or without area, is refused with the reason', () => {
  assert.equal(polygonProblemGet(shapeL), '')
  assert.match(polygonProblemGet([[0, 0], [0, 2], [2, 0], [2, 2]]), /crosses itself/)
  assert.match(polygonProblemGet([[0, 0], [0, 2], [0, 4]]), /run over each other|no area/)
  assert.match(polygonProblemGet([[0, 0], [0, 2]]), /three points/)
})

test('a box over the empty corner of an L does not overlap it; a box over its body does', () => {
  assert.equal(polygonBoxOverlapArea(shapeL, { rowStart: 3.2, rowEnd: 4.8, colStart: 9.2, colEnd: 10.8 }), 0)
  assert.ok(polygonBoxOverlapArea(shapeL, { rowStart: 5.5, rowEnd: 6, colStart: 9.5, colEnd: 10 }) > 0)
  // touching the border only is no overlap
  assert.equal(polygonBoxOverlapArea(shapeL, { rowStart: 1, rowEnd: 3, colStart: 7, colEnd: 9 }), 0)
})

test('the label of an L lies inside it', () => {
  const point = polygonLabelPointGet(shapeL)
  assert.ok(polygonPointIsInside(shapeL, point))
})

test('a polygon of four right angles is a rectangle', () => {
  assert.equal(polygonIsRect([[1, 1], [1, 3], [4, 3], [4, 1]]), true)
  assert.equal(polygonIsRect(shapeL), false)
})

test('round corners: a rectangle off the cells with its corners rounded by a radius in cells', () => {
  // a station mark: 0.34 high, 0.55 wide, on fractions of lines
  const box: GridPoint[] = [[10.83, 14.62], [10.83, 15.17], [11.17, 15.17], [11.17, 14.62]]
  assert.deepEqual(polygonRoundedPointListGet(box, 0), box)
  assert.deepEqual(polygonRoundedPointListGet(box, undefined), box)
  const round = polygonRoundedPointListGet(box, 0.08)
  // every point stays inside the box, the corners themselves are cut away
  for (const [row, col] of round) {
    assert.ok(row >= 10.83 - 1e-9 && row <= 11.17 + 1e-9 && col >= 14.62 - 1e-9 && col <= 15.17 + 1e-9)
  }
  for (const corner of box) assert.ok(!round.some(([row, col]) => row === corner[0] && col === corner[1]))
  // the arcs touch the sides 0.08 from each corner, and the area lost is (4 - pi) r²
  assert.ok(round.some(([row, col]) => Math.abs(row - 10.83) < 1e-9 && Math.abs(col - 14.70) < 1e-9))
  assert.ok(Math.abs(polygonArea(round) - (0.34 * 0.55 - (4 - Math.PI) * 0.08 * 0.08)) < 1e-4)
  // a radius larger than a side allows is made smaller: half the shorter side (the arcs are drawn
  // by short segments, a little inside the circle)
  const pill = polygonRoundedPointListGet(box, 5)
  assert.ok(Math.abs(polygonArea(pill) - (0.34 * 0.55 - (4 - Math.PI) * 0.17 * 0.17)) < 5e-4)
  assert.equal(polygonProblemGet(polygonNormalize(round)), '')
})

test('round corners are circles on the screen where a cell is not square', () => {
  // a cell twice as high as wide: 0.2 of a cell across is 0.1 of a cell down
  const round = polygonRoundedPointListGet([[0, 0], [0, 4], [4, 4], [4, 0]], 0.2, 2)
  assert.ok(round.some(([row, col]) => Math.abs(row - 0) < 1e-9 && Math.abs(col - 0.2) < 1e-9))
  assert.ok(round.some(([row, col]) => Math.abs(row - 0.1) < 1e-9 && Math.abs(col - 0) < 1e-9))
})
