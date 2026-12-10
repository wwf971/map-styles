// The hundred famous mountains of Japan as a climbing log (doc/climb-log.md#the-hundred-famous-mountains):
// the icon set of the mountains, its base map (the land seen through a lens), its looks and the records
// of the climbs (a climber's, and the one a try-out begins with), made of
// the table of hyakumeizan_data.ts and written into the object 日本百名山 through the api of a running
// doc page, as map_block_seed.ts writes its maps: an asset the object has not is made, one whose text
// differs gets its next version, one that is the same is left alone.
//
//   node <react-doc>/main/frontend/cli/doc-cli.js dev <this package> --port 45187     the page, open in a browser
//   npx tsx script-data/hyakumeizan.ts --server http://localhost:45187                write
//   npx tsx script-data/hyakumeizan.ts --preview <file.svg>                           the map as an image, no page
//   npx tsx script-data/hyakumeizan.ts --print icon-set|land|look|record              one text
//
// How the map is laid out (doc/climb-log.md#the-layout): every summit is put where it lies
// (latitude and longitude, the longitude shortened by the cosine of 36°) and seen through a lens over
// the middle of Honshu, which magnifies the crowd there and only moves the rest outward, so every summit
// keeps its bearing; then the icons still too close push one another apart, each held near its place by
// a firm spring. The coast goes through the same lens (and the small moves of the icons near it), the
// land is every point inside the coast or under an icon, and its outline is traced through the middles
// of the grid's steps, so its edges run straight or at 45°. Nothing is random: the same table gives
// the same map.
import { mapBlockDataNormalize, mapBlockDataTextBuild } from '../comp-mdx/map-block/MapBlockData.ts'
import { iconLookNormalize } from '../comp-mdx/icon-map/IconLook.ts'
import { climbRecordNormalize, climbRecordTextBuild } from '../comp-mdx/climb-log/ClimbRecord.ts'
import { iconGeometryGet, iconSetNormalize, iconSetTextBuild, type IconSetData } from '../comp-mdx/icon-map/IconSetData.ts'
import { ACTIVE_VOLCANO_BY_NO, COAST_LIST, MOUNTAIN_GROUP_LIST, MOUNTAIN_LIST, SUMMIT_ROCK_BY_NO, type MountainRow } from './hyakumeizan_data.ts'
import { writeFileSync } from 'node:fs'

// the object 日本百名山 (type climb-log.log), made once through the api (object/create with typeId and label)
const OBJECT_REF = 'frontend:w7jh8ton1i7'
const KEY_SET = 'hyakumeizan'
const KEY_LAND = 'jp-hyakumeizan-land'
// the looks the reader chooses between: by area, by kind of mountain, by the age of its rock
const KEY_LOOK = 'hyakumeizan-area-color'
const KEY_LOOK_KIND = 'hyakumeizan-kind-color'
const KEY_LOOK_AGE = 'hyakumeizan-age-color'
const KEY_RECORD = 'record-climber'
// what a reader trying the climbing log out begins with (record: session, recordFrom): the mountains the
// user asked to be marked climbed, days not known
const KEY_RECORD_TRYOUT = 'record-tryout'
const TRYOUT_MOUNTAIN_ID_LIST = ['fuji', 'tanigawa', 'tsukuba', 'hiuchigatake']

// ---------- the layout ----------

// a unit of the layout is the room of one icon; a cell of the base map is a quarter of it. The numbers
// below can be tried out without changing the file (HYAKUMEIZAN_LENS_MAGNIFY=5 npx tsx … --preview x.svg);
// the script says how far the icons moved after the lens and which near summits the push turned round
const CELL_PER_UNIT = 4
const envNumber = (name: string, fallback: number) => Number(process.env[name] ?? fallback)
// how far a degree of latitude is, in units, away from the middle
const UNIT_PER_DEGREE = envNumber('HYAKUMEIZAN_UNIT_PER_DEGREE', 1.3)
// the lens over the middle of Honshu, where 63 of the hundred lie within three degrees: it magnifies
// the middle LENS_MAGNIFY times and less and less further out, never squeezing anything (the distance
// from the middle r becomes r + (LENS_MAGNIFY - 1) * LENS_RADIUS * tanh(r / LENS_RADIUS), which grows
// at least as fast as r), so every summit keeps its bearing from the middle and its order along any
// line through it; far away the land is only moved out, as it was
const LENS_MAGNIFY = envNumber('HYAKUMEIZAN_LENS_MAGNIFY', 6)
const LENS_RADIUS = envNumber('HYAKUMEIZAN_LENS_RADIUS', 1.1) * UNIT_PER_DEGREE
// the room an icon and its name take, in units
const ROOM_WIDTH = envNumber('HYAKUMEIZAN_ROOM_WIDTH', 1.0)
const ROOM_HEIGHT = envNumber('HYAKUMEIZAN_ROOM_HEIGHT', 1.2)
// how two rooms measure their distance: 2 an ellipse (pushed straight apart, the order of a crowd
// kept best), larger a rounder box (rooms packed closer, more often reordered)
const POWER = envNumber('HYAKUMEIZAN_POWER', 2)
const LAT_MIDDLE = 36.2
const LON_MIDDLE = 138

const project = (lat: number, lon: number) => {
  const x = (lon - LON_MIDDLE) * Math.cos((36 * Math.PI) / 180) * UNIT_PER_DEGREE
  const y = -(lat - LAT_MIDDLE) * UNIT_PER_DEGREE
  const r = Math.hypot(x, y)
  if (r < 1e-9) return { x, y }
  const rLens = r + (LENS_MAGNIFY - 1) * LENS_RADIUS * Math.tanh(r / LENS_RADIUS)
  return { x: (x * rLens) / r, y: (y * rLens) / r }
}

type Placed = { row: MountainRow; x0: number; y0: number; x: number; y: number }

function layoutBuild(): Placed[] {
  const placedList: Placed[] = MOUNTAIN_LIST.map((row) => {
    const { x, y } = project(row.lat, row.lon)
    return { row, x0: x, y0: y, x, y }
  })
  // what is left of a crowd after the lens is pushed apart, each summit held to its place by a firm
  // spring: a room may still touch a neighbour's, the order of the summits is kept
  const stepCount = 3000
  const spring = envNumber('HYAKUMEIZAN_SPRING', 0.02)
  for (let step = 0; step < stepCount; step += 1) {
    const grow = Math.min(1, 0.2 + step / (stepCount * 0.5))
    const width = ROOM_WIDTH * grow
    const height = ROOM_HEIGHT * grow
    for (const placed of placedList) {
      placed.x += (placed.x0 - placed.x) * spring
      placed.y += (placed.y0 - placed.y) * spring
    }
    for (let index = 0; index < placedList.length; index += 1) {
      for (let indexOther = index + 1; indexOther < placedList.length; indexOther += 1) {
        const a = placedList[index]
        const b = placedList[indexOther]
        let dx = (b.x - a.x) / width
        let dy = (b.y - a.y) / height
        if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1) continue
        if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
          dx = (b.x0 - a.x0) || 0.01
          dy = (b.y0 - a.y0) || 0.01
        }
        // a rounded box (a superellipse of power 3): rooms side by side or one above the other are
        // apart at their full size, and two rooms are pushed nearly along the line between them, so
        // that a crowd opens out the way it lies rather than into rows and columns
        const distance = (Math.abs(dx) ** POWER + Math.abs(dy) ** POWER) ** (1 / POWER)
        if (distance >= 1) continue
        const gx = Math.sign(dx) * Math.abs(dx) ** (POWER - 1)
        const gy = Math.sign(dy) * Math.abs(dy) ** (POWER - 1)
        const gLength = Math.hypot(gx, gy) || 1
        const push = ((1 - distance) / 2) * 0.5
        a.x -= (gx / gLength) * push * width
        a.y -= (gy / gLength) * push * height
        b.x += (gx / gLength) * push * width
        b.y += (gy / gLength) * push * height
      }
    }
  }
  return placedList
}

// the pairs of icons closer than nine tenths of a room (as the push measures it)
export function layoutOverlapList(placedList: Placed[]) {
  const list: string[] = []
  for (let index = 0; index < placedList.length; index += 1) {
    for (let indexOther = index + 1; indexOther < placedList.length; indexOther += 1) {
      const a = placedList[index]
      const b = placedList[indexOther]
      if ((Math.abs((a.x - b.x) / ROOM_WIDTH) ** POWER + Math.abs((a.y - b.y) / ROOM_HEIGHT) ** POWER) ** (1 / POWER) < 0.9) list.push(`${a.row.label} ${b.row.label}`)
    }
  }
  return list
}

// the pairs of near summits (within two rooms) whose order north to south or east to west the push
// turned round, where it was plain after the lens (a fifth of a room apart or more)
export function layoutOrderFlipList(placedList: Placed[]) {
  const list: string[] = []
  for (let index = 0; index < placedList.length; index += 1) {
    for (let indexOther = index + 1; indexOther < placedList.length; indexOther += 1) {
      const a = placedList[index]
      const b = placedList[indexOther]
      if (Math.hypot(a.x0 - b.x0, a.y0 - b.y0) > 2) continue
      const isFlipY = Math.abs(a.y0 - b.y0) > 0.2 * ROOM_HEIGHT && Math.sign(a.y0 - b.y0) !== Math.sign(a.y - b.y)
      const isFlipX = Math.abs(a.x0 - b.x0) > 0.2 * ROOM_WIDTH && Math.sign(a.x0 - b.x0) !== Math.sign(a.x - b.x)
      if (isFlipX || isFlipY) list.push(`${a.row.label} ${b.row.label}`)
    }
  }
  return list
}

// how far the summits were moved from where the lens put them, in units: the mean and the most
export function layoutShiftGet(placedList: Placed[]) {
  const shiftList = placedList.map((one) => ({ label: one.row.label, shift: Math.hypot(one.x - one.x0, one.y - one.y0) }))
  const most = shiftList.reduce((best, one) => (one.shift > best.shift ? one : best))
  return { mean: shiftList.reduce((sum, one) => sum + one.shift, 0) / shiftList.length, most }
}

// a point of the coast, after the lens, moved as the icons near it were moved after it (their moves
// weighed by nearness): little, as the icons were
function warpBuild(placedList: Placed[]) {
  const sigma = 0.6
  return (x: number, y: number) => {
    let sumX = 0
    let sumY = 0
    let sumWeight = 0
    for (const placed of placedList) {
      const weight = Math.exp(-((placed.x0 - x) ** 2 + (placed.y0 - y) ** 2) / (2 * sigma * sigma)) + 1e-12
      sumX += weight * (placed.x - placed.x0)
      sumY += weight * (placed.y - placed.y0)
      sumWeight += weight
    }
    return { x: x + sumX / sumWeight, y: y + sumY / sumWeight }
  }
}

const pointInPolygon = (x: number, y: number, polygon: { x: number; y: number }[]) => {
  let isInside = false
  for (let index = 0, indexBefore = polygon.length - 1; index < polygon.length; indexBefore = index, index += 1) {
    const a = polygon[index]
    const b = polygon[indexBefore]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) isInside = !isInside
  }
  return isInside
}

type Built = {
  placedList: Placed[]
  // the grid: a point (x, y) in units is the grid point [rowOf(y), colOf(x)]
  rowOf: (y: number) => number
  colOf: (x: number) => number
  rowCount: number
  colCount: number
  landList: [number, number][][]
  seaNoteList: { id: string; text: string; at: [number, number] }[]
}

function build(): Built {
  const placedList = layoutBuild()
  const warp = warpBuild(placedList)
  const coastList = Object.values(COAST_LIST).map((ring) => ring.map(([lat, lon]) => {
    const point = project(lat, lon)
    return warp(point.x, point.y)
  }))
  const xList = [...placedList.map((one) => one.x), ...coastList.flat().map((one) => one.x)]
  const yList = [...placedList.map((one) => one.y), ...coastList.flat().map((one) => one.y)]
  const margin = 1
  const xMin = Math.floor((Math.min(...xList) - margin) * 2) / 2
  const yMin = Math.floor((Math.min(...yList) - margin) * 2) / 2
  const xMax = Math.ceil((Math.max(...xList) + margin) * 2) / 2
  const yMax = Math.ceil((Math.max(...yList) + margin) * 2) / 2
  // grid lines from 1: a unit is CELL_PER_UNIT lines
  const colOf = (x: number) => Math.round((x - xMin) * CELL_PER_UNIT) + 1
  const rowOf = (y: number) => Math.round((y - yMin) * CELL_PER_UNIT) + 1
  const colCount = Math.round((xMax - xMin) * CELL_PER_UNIT)
  const rowCount = Math.round((yMax - yMin) * CELL_PER_UNIT)

  // the land sampled every half unit (every second grid line), island by island: a sample is an
  // island's when it is inside its moved coast or under one of its icons (an icon wins over a coast,
  // the island listed first over a later one), and a sample beside another island's is left to the
  // sea, so that the straits stay open
  const step = 2 / CELL_PER_UNIT
  const iCount = Math.floor(rowCount / 2) + 1
  const jCount = Math.floor(colCount / 2) + 1
  const islandIdList = Object.keys(COAST_LIST)
  const claim: number[][] = []
  const isIconClaim: boolean[][] = []
  for (let i = 0; i < iCount; i += 1) {
    claim.push([])
    isIconClaim.push([])
    for (let j = 0; j < jCount; j += 1) {
      const x = xMin + j * step
      const y = yMin + i * step
      const isEdge = i === 0 || j === 0 || i === iCount - 1 || j === jCount - 1
      const iconOwner = placedList.find((one) => Math.abs(x - one.x) <= 0.6 && y - one.y >= -0.6 && y - one.y <= 0.76)
      const iconIsland = iconOwner ? islandIdList.indexOf(islandOf(iconOwner.row)) : -1
      const coastIsland = islandIdList.findIndex((_id, index) => pointInPolygon(x, y, coastList[index]))
      claim[i].push(isEdge ? -1 : iconIsland >= 0 ? iconIsland : coastIsland)
      isIconClaim[i].push(!isEdge && iconIsland >= 0)
    }
  }
  for (let i = 1; i + 1 < iCount; i += 1) {
    for (let j = 1; j + 1 < jCount; j += 1) {
      const own = claim[i][j]
      if (own < 0) continue
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const other = claim[i + di][j + dj]
        if (other >= 0 && other < own && !(isIconClaim[i][j] && !isIconClaim[i + di][j + dj])) {
          claim[i][j] = -1
          break
        }
      }
    }
  }
  // an island is its largest piece, and any other piece an icon stands on: a sliver the samples cut
  // off a narrow cape is dropped
  const ringArea = (ring: [number, number][]) => Math.abs(ring.reduce((sum, [row, col], index) => {
    const [rowNext, colNext] = ring[(index + 1) % ring.length]
    return sum + col * rowNext - colNext * row
  }, 0)) / 2
  const ringHas = (ring: [number, number][], row: number, col: number) => pointInPolygon(col, row, ring.map(([r, c]) => ({ x: c, y: r })))
  const landList = islandIdList.flatMap((_id, island) => {
    const ringList = outlineTrace(landFill(claim.map((line) => line.map((one) => one === island))))
    const largest = ringList.reduce<[number, number][] | null>((best, ring) => (!best || ringArea(ring) > ringArea(best) ? ring : best), null)
    return ringList.filter((ring) => ring === largest || placedList.some((one) => ringHas(ring, (one.y - yMin) * CELL_PER_UNIT + 1, (one.x - xMin) * CELL_PER_UNIT + 1)))
  })
  return { placedList, rowOf, colOf, rowCount, colCount, landList, seaNoteList: seaNoteBuild(warp, rowOf, colOf) }
}

// the island a mountain is on
const islandOf = (row: MountainRow) => (row.no === 1 ? 'rishiri' : row.no <= 9 ? 'hokkaido' : row.no <= 92 ? 'honshu' : row.no <= 94 ? 'shikoku' : row.no <= 99 ? 'kyushu' : 'yakushima')

// the samples of one island made whole: no lake (what the sea outside does not reach is land), and
// two samples touching only at a corner joined, so that every outline is one ring
function landFill(land: boolean[][]) {
  const iCount = land.length
  const jCount = land[0].length
  const reached = land.map((line) => line.map(() => false))
  const queue: [number, number][] = [[0, 0]]
  reached[0][0] = true
  while (queue.length) {
    const [i, j] = queue.pop()!
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const iNext = i + di
      const jNext = j + dj
      if (iNext < 0 || jNext < 0 || iNext >= iCount || jNext >= jCount || reached[iNext][jNext] || land[iNext][jNext]) continue
      reached[iNext][jNext] = true
      queue.push([iNext, jNext])
    }
  }
  for (let i = 0; i < iCount; i += 1) for (let j = 0; j < jCount; j += 1) if (!reached[i][j]) land[i][j] = true
  for (let isChanged = true; isChanged;) {
    isChanged = false
    for (let i = 0; i + 1 < iCount; i += 1) {
      for (let j = 0; j + 1 < jCount; j += 1) {
        const a = land[i][j], b = land[i][j + 1], c = land[i + 1][j + 1], d = land[i + 1][j]
        if ((a && c && !b && !d) || (b && d && !a && !c)) {
          land[i][j] = land[i][j + 1] = land[i + 1][j + 1] = land[i + 1][j] = true
          isChanged = true
        }
      }
    }
  }
  return land
}

// the outlines of the land by marching squares: through the middle of every step between a sample of
// land and one of sea, which falls on a grid point (samples lie on every second line); [row, col]
function outlineTrace(land: boolean[][]): [number, number][][] {
  const iCount = land.length
  const jCount = land[0].length
  const key = (row: number, col: number) => `${row},${col}`
  const linkByPoint = new Map<string, string[]>()
  const pointByKey = new Map<string, [number, number]>()
  const link = (p: [number, number], q: [number, number]) => {
    for (const [from, to] of [[p, q], [q, p]]) {
      const fromKey = key(...from)
      pointByKey.set(fromKey, from)
      if (!linkByPoint.has(fromKey)) linkByPoint.set(fromKey, [])
      linkByPoint.get(fromKey)!.push(key(...to))
    }
  }
  for (let i = 0; i + 1 < iCount; i += 1) {
    for (let j = 0; j + 1 < jCount; j += 1) {
      // the middles of the four sides of the square, as grid points (row, col): samples at (2i+1, 2j+1)
      const top: [number, number] = [2 * i + 1, 2 * j + 2]
      const right: [number, number] = [2 * i + 2, 2 * j + 3]
      const bottom: [number, number] = [2 * i + 3, 2 * j + 2]
      const left: [number, number] = [2 * i + 2, 2 * j + 1]
      const index = (land[i][j] ? 8 : 0) + (land[i][j + 1] ? 4 : 0) + (land[i + 1][j + 1] ? 2 : 0) + (land[i + 1][j] ? 1 : 0)
      const segmentList: Record<number, [number, number][][]> = {
        1: [[left, bottom]], 2: [[bottom, right]], 3: [[left, right]], 4: [[top, right]], 6: [[top, bottom]], 7: [[left, top]],
        8: [[left, top]], 9: [[top, bottom]], 11: [[top, right]], 12: [[left, right]], 13: [[bottom, right]], 14: [[left, bottom]],
      }
      for (const [p, q] of segmentList[index] ?? []) link(p, q)
    }
  }
  const ringList: [number, number][][] = []
  const used = new Set<string>()
  for (const start of linkByPoint.keys()) {
    if (used.has(start)) continue
    const ring: [number, number][] = []
    let previous = ''
    let current = start
    while (!used.has(current)) {
      used.add(current)
      ring.push(pointByKey.get(current)!)
      const next = linkByPoint.get(current)!.find((one) => one !== previous && !used.has(one))
      if (!next) break
      previous = current
      current = next
    }
    if (ring.length >= 3) ringList.push(ring)
  }
  return ringList
}

// the names of the seas, put where the sea is after the warp
function seaNoteBuild(warp: ReturnType<typeof warpBuild>, rowOf: (y: number) => number, colOf: (x: number) => number) {
  const at = (lat: number, lon: number): [number, number] => {
    const point = project(lat, lon)
    const moved = warp(point.x, point.y)
    return [rowOf(moved.y), colOf(moved.x)]
  }
  return [
    { id: 'sea-japan', text: '日本海', at: at(39.6, 136.6) },
    { id: 'sea-pacific', text: '太平洋', at: at(32.9, 138.6) },
    { id: 'sea-okhotsk', text: 'オホーツク海', at: at(45.0, 144.3) },
  ]
}

// ---------- the order: from the north to the south, from the east to the west ----------

// along the arc of the islands, from its northeast end to its southwest end: latitude and longitude
// counted alike, so that a summit further north or further east comes first. The groups follow the
// order of their summits, and within a group its summits do
const orderKey = (row: MountainRow) => row.lat + row.lon

function groupOf(row: MountainRow) {
  return MOUNTAIN_GROUP_LIST.find((group) => row.no <= group.noLast)!
}

function orderedList() {
  const groupKey = new Map(MOUNTAIN_GROUP_LIST.map((group) => {
    const rowList = MOUNTAIN_LIST.filter((row) => groupOf(row) === group)
    return [group.id, rowList.reduce((sum, row) => sum + orderKey(row), 0) / rowList.length]
  }))
  return [...MOUNTAIN_LIST].sort((a, b) => (groupKey.get(groupOf(b).id)! - groupKey.get(groupOf(a).id)!) || orderKey(b) - orderKey(a))
}

// ---------- the kind of a mountain and the age of its rock ----------

// The kind of a mountain (doc/climb-log.md#kinds-and-ages): an active volcano of the
// Japan Meteorological Agency first, else by the rock of its summit on the geological map
export const MOUNTAIN_KIND_LIST = [
  { id: 'active-volcano', label: '活火山', color: '#d62828' },
  { id: 'volcano', label: '第四紀の火山・火山岩', color: '#f4845f' },
  { id: 'old-volcanic', label: '古い火山岩・カルデラ', color: '#9d4edd' },
  { id: 'plutonic', label: '花崗岩などの深成岩', color: '#e5989b' },
  { id: 'ultramafic', label: '蛇紋岩・かんらん岩', color: '#2a9d8f' },
  { id: 'accretionary', label: '付加体・堆積岩', color: '#3a6ea5' },
  { id: 'metamorphic', label: '変成岩', color: '#6c757d' },
]

export function mountainKindGet(row: MountainRow) {
  if (row.no in ACTIVE_VOLCANO_BY_NO) return 'active-volcano'
  const [symbol, , group] = SUMMIT_ROCK_BY_NO[row.no]
  const isYoung = /^(H|Q)/.test(symbol)
  if (group === '付加体' || group === '堆積岩') return 'accretionary'
  if (group === '変成岩') return 'metamorphic'
  if (/_pu_/.test(symbol)) return 'ultramafic'
  if (/_p[a-z]+_/.test(symbol)) return 'plutonic'
  // a large pyroclastic flow (_ap) is what is left of a caldera, a volcano no more
  if (/_v/.test(symbol)) return isYoung && !/_ap$/.test(symbol) ? 'volcano' : 'old-volcanic'
  return 'accretionary'
}

// The age of the rock at the summit, by the older end of what the map gives it: young to old
export const ROCK_AGE_LIST = [
  { id: 'holocene', label: '完新世（1.2万年前〜）', color: '#ffd166', prefix: /^H/ },
  { id: 'late-pleistocene', label: '後期更新世（13万〜1.2万年前）', color: '#f8961e', prefix: /^Q3/ },
  { id: 'pleistocene', label: '前期・中期更新世（258万〜13万年前）', color: '#f3722c', prefix: /^Q[12]/ },
  { id: 'neogene', label: '新第三紀（2300万〜258万年前）', color: '#c9184a', prefix: /^N/ },
  { id: 'paleogene', label: '古第三紀（6600万〜2300万年前）', color: '#9d4edd', prefix: /^Pg/ },
  { id: 'cretaceous', label: '白亜紀（1億4500万〜6600万年前）', color: '#4361ee', prefix: /^K/ },
  { id: 'jurassic-triassic', label: '三畳紀・ジュラ紀（2億5200万〜1億4500万年前）', color: '#1b4965', prefix: /^(J|Tr)/ },
  { id: 'paleozoic', label: '古生代（〜2億5200万年前）', color: '#14213d', prefix: /^(P|C|O|S|D)/ },
]

export function rockAgeGet(row: MountainRow) {
  const [symbol] = SUMMIT_ROCK_BY_NO[row.no]
  return ROCK_AGE_LIST.find((age) => age.prefix.test(symbol))!.id
}

const heightClass = (height: number) => (height >= 3000 ? 'height-3000' : height >= 2500 ? 'height-2500' : height >= 2000 ? 'height-2000' : height >= 1500 ? 'height-1500' : 'height-low')

// ---------- the assets ----------

function iconSetBuild(built: Built): IconSetData {
  const placedById = new Map(built.placedList.map((one) => [one.row.id, one]))
  return iconSetNormalize({
    label: '日本百名山',
    description: '深田久弥が選んだ百の山。北から南へ、東から西へ並べています。地図は縮尺どおりではなく、山の混み合う本州の中央をレンズで拡大したように描いています。山頂の岩石は産総研地質調査総合センターの20万分の1日本シームレス地質図V2（CC BY 4.0）、活火山は気象庁の活火山一覧によります。',
    baseMap: KEY_LAND,
    groupList: MOUNTAIN_GROUP_LIST.map((group) => ({ id: group.id, label: group.label })),
    factList: [
      { id: 'height', label: '標高', unit: 'm' },
      { id: 'prefecture', label: '所在地' },
      { id: 'no', label: '百名山の番号' },
      { id: 'kind', label: '山の種類' },
      { id: 'rock', label: '山頂の岩石' },
      { id: 'rockAge', label: '岩石の年代' },
    ],
    itemList: orderedList().map((row) => {
      const placed = placedById.get(row.id)!
      return {
        id: row.id,
        label: row.label,
        subLabel: row.reading,
        groupId: groupOf(row).id,
        at: [built.rowOf(placed.y), built.colOf(placed.x)],
        classList: [heightClass(row.height), `kind-${mountainKindGet(row)}`, `age-${rockAgeGet(row)}`, ...(row.plumeX === undefined ? [] : ['smoking'])],
        icon: { profile: row.profile, ...(row.plumeX === undefined ? {} : { featureList: [{ kind: 'plume', x: row.plumeX }] }) },
        fact: {
          height: row.height,
          prefecture: row.prefecture,
          no: row.no,
          // an active volcano says the agency's name for it where that is not the mountain's (横岳 of 八ヶ岳)
          kind: `${MOUNTAIN_KIND_LIST.find((kind) => kind.id === mountainKindGet(row))!.label}${ACTIVE_VOLCANO_BY_NO[row.no] ? `（${ACTIVE_VOLCANO_BY_NO[row.no]}）` : ''}`,
          rock: SUMMIT_ROCK_BY_NO[row.no][3].replace(/\s+/g, ' '),
          rockAge: SUMMIT_ROCK_BY_NO[row.no][1].replace(/^(新生代|中生代|古生代)\s*/, ''),
        },
        link: `https://www.momonayama.net/hundred_mt_individually_data/basic_data/basic_data-${String(row.no).padStart(3, '0')}.html`,
      }
    }),
  })
}

function landBuild(built: Built) {
  return mapBlockDataNormalize({
    formatVersion: 2,
    label: '日本百名山の絵地図（陸）',
    description: 'The land under the hundred famous mountains, seen through a lens over the middle of Honshu, where the mountains crowd: every summit keeps its bearing, the crowd is magnified. No border between prefectures.',
    subject: { area: 'jp', unit: 'land', variant: 'hyakumeizan' },
    grid: { rowStart: 1, rowEnd: built.rowCount, colStart: 1, colEnd: built.colCount, cellAspectRatio: { width: 1, height: 1 } },
    view: { mapWidthMax: 760, backgroundColor: '#eaf5ff', groupGreyedIdList: [] },
    noteList: built.seaNoteList.map((note) => ({ ...note, place: 'center', size: 1.2, color: '#7f9cb8' })),
    compList: built.landList.map((pointList, index) => ({ id: `land-${index + 1}`, kind: 'block', label: '', shape: { type: 'polygon', pointList } })),
  })
}

// what the three looks share: the land, the names, the snow on the high tops, and the size of an icon
// by the height of its mountain (not in proportion: the lowest, 開聞岳 924 m, is still half the
// highest, and the curve tells the low ones apart better than the high ones)
const LOOK_BASE = {
  sea: '#e3f0fb',
  land: { fill: '#f6f1e4', stroke: '#c9bea3', strokeWidth: 0.1 },
  note: { color: '#7f9cb8', size: 1.2 },
  iconSize: 3.6,
  iconScale: { fact: 'height', domain: [900, 3800], range: [0.52, 1], power: 0.75 },
  icon: { fill: 'own', stroke: '#26303d', strokeWidth: 2.6, cap: '', capDepth: 0.26, plume: '#d5dbe3' },
  name: { size: 0.8, color: '#1f2937' },
}
// what the climbing log gives every mountain while a record is shown (ClimbLogView.jsx): climbed, a red
// flag on the top and the name in bold; not yet, a paler color, no snow and a grey name. Last, so that
// they go over the colors
const CLIMB_RULE_LIST = [
  { class: 'climbed', icon: { mark: 'flag', markColor: '#e0262f' }, name: { isBold: true } },
  { class: 'not-climbed', icon: { tint: 0.68, stroke: '#8e99a8', cap: '' }, name: { color: '#667085' } },
]
// the rules every look ends with: snow on the high tops, then the climbing log's two states
const RULE_LIST_SHARED = [
  { class: 'height-3000', icon: { cap: '#ffffff', capDepth: 0.3 } },
  { class: 'height-2500', icon: { cap: '#ffffff' } },
  ...CLIMB_RULE_LIST,
]

const lookBuild = () => iconLookNormalize({
  ...LOOK_BASE,
  label: '山域',
  description: 'Each area in a color of its own, as the map of camp-outdoor.com has them; snow on the summits of 2500 m and higher; an icon as large as its mountain is high.',
  ruleList: [...MOUNTAIN_GROUP_LIST.map((group) => ({ group: group.id, color: group.color, label: group.label })), ...RULE_LIST_SHARED],
})

const lookKindBuild = () => iconLookNormalize({
  ...LOOK_BASE,
  label: '山の種類',
  description: 'By what the mountain is: an active volcano of the Japan Meteorological Agency, else the rock of its summit on the seamless geological map of the Geological Survey of Japan.',
  ruleList: [...MOUNTAIN_KIND_LIST.map((kind) => ({ class: `kind-${kind.id}`, color: kind.color, label: kind.label })), ...RULE_LIST_SHARED],
})

const lookAgeBuild = () => iconLookNormalize({
  ...LOOK_BASE,
  label: '岩石の年代',
  description: 'By the age of the rock at the summit (the older end of what the seamless geological map gives it), young in warm colors, old in dark ones.',
  ruleList: [...ROCK_AGE_LIST.map((age) => ({ class: `age-${age.id}`, color: age.color, label: age.label })), ...RULE_LIST_SHARED],
})

// a climber who began ten years ago near Tokyo: the role of the record is to show progress (a third done)
const RECORD_CLIMB_LIST: [string, string, string?][] = [
  ['fuji', '2016-07-24', '御来光'], ['tsukuba', '2016-11-03'], ['tanzawa', '2017-05-04'], ['kumotori', '2017-06-10', '雲取山荘泊'],
  ['daibosatsu', '2017-10-14'], ['akagi', '2018-05-20'], ['tanigawa', '2018-07-15'], ['hiuchigatake', '2018-08-11'], ['shibutsu', '2018-08-12'],
  ['yari', '2019-08-03', '穂先は渋滞'], ['hotaka-dake', '2019-08-04'], ['jonen', '2019-09-21'], ['yatsugatake', '2020-07-25'], ['tateshina', '2020-07-26'],
  ['utsukushigahara', '2020-10-10'], ['kirigamine', '2020-10-11'], ['kiso-komagatake', '2021-07-31'], ['kita', '2021-08-14'], ['aino', '2021-08-15'],
  ['kai-komagatake', '2022-07-23'], ['senjo', '2022-07-24'], ['tate', '2022-09-17'], ['haku', '2023-07-29'], ['ibuki', '2023-11-03'],
  ['daisen', '2024-05-03'], ['ishizuchi', '2024-05-05'], ['tsurugi-san', '2024-05-06'], ['bandai', '2025-06-14'], ['gassan', '2025-07-19'],
  ['chokai', '2025-07-20'], ['fuji', '2025-08-23', '二度目は吉田ルート'], ['nasu', '2025-10-12'],
]

const recordBuild = () => climbRecordNormalize({
  label: 'ある登山者の記録',
  set: KEY_SET,
  climbList: RECORD_CLIMB_LIST.map(([mountainId, date, note], index) => ({ id: `v${index + 1}`, mountainId, date, ...(note ? { note } : {}), time: `${date.replace(/-/g, '')}_21000000+09` })),
})

function textBuildAll() {
  const built = build()
  return {
    built,
    textByKey: {
      [KEY_SET]: { kind: 'icon-set', name: '日本百名山', text: iconSetTextBuild(iconSetBuild(built)) },
      [KEY_LAND]: { kind: 'map', name: '日本百名山の絵地図（陸）', text: mapBlockDataTextBuild(landBuild(built), 'tight') },
      [KEY_LOOK]: { kind: 'look', name: '山域の色', text: `${JSON.stringify(lookBuild(), null, 2)}\n` },
      [KEY_LOOK_KIND]: { kind: 'look', name: '山の種類の色', text: `${JSON.stringify(lookKindBuild(), null, 2)}\n` },
      [KEY_LOOK_AGE]: { kind: 'look', name: '岩石の年代の色', text: `${JSON.stringify(lookAgeBuild(), null, 2)}\n` },
      [KEY_RECORD]: { kind: 'climb-record', name: 'ある登山者の記録', text: climbRecordTextBuild(recordBuild()) },
      [KEY_RECORD_TRYOUT]: { kind: 'climb-record', name: 'お試しの記録', text: climbRecordTextBuild(climbRecordNormalize({ label: 'お試しの記録', set: KEY_SET, climbList: TRYOUT_MOUNTAIN_ID_LIST.map((mountainId, index) => ({ id: `v${index + 1}`, mountainId })) })) },
    } as Record<string, { kind: string; name: string; text: string }>,
  }
}

// ---------- a picture of the map, no page needed ----------

function previewBuild() {
  const { built, textByKey } = textBuildAll()
  const iconSet = JSON.parse(textByKey[KEY_SET].text)
  const look = lookBuild()
  const scale = 10
  const ringText = (ring: [number, number][]) => ring.map(([row, col]) => `${(col - 1) * scale},${(row - 1) * scale}`).join(' ')
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${built.colCount * scale} ${built.rowCount * scale}" width="${built.colCount * scale}" height="${built.rowCount * scale}" style="background:${look.sea};font-family:sans-serif">`
  svg += built.landList.map((ring) => `<polygon points="${ringText(ring)}" fill="${look.land.fill}" stroke="${look.land.stroke}" stroke-width="2"/>`).join('')
  for (const note of built.seaNoteList) svg += `<text x="${(note.at[1] - 1) * scale}" y="${(note.at[0] - 1) * scale}" font-size="${1.2 * scale}" fill="#7f9cb8" text-anchor="middle">${note.text}</text>`
  const colorByGroup = new Map(MOUNTAIN_GROUP_LIST.map((group) => [group.id, group.color]))
  for (const item of iconSet.itemList) {
    const geometry = iconGeometryGet(item.icon)!
    const size = look.iconSize * scale
    const x = (item.at[1] - 1) * scale - size / 2
    const y = (item.at[0] - 1) * scale - size / 2
    svg += `<g transform="translate(${x} ${y}) scale(${size / 100})"><path d="${geometry.path}" fill="${colorByGroup.get(item.groupId)}" stroke="#26303d" stroke-width="2.6"/></g>`
    svg += `<text x="${x + size / 2}" y="${y + size + 0.8 * scale}" font-size="${0.8 * scale}" text-anchor="middle">${item.label}</text>`
  }
  return `${svg}</svg>`
}

// ---------- the api of the page ----------

async function apiCall(server: string, api: string, params: Record<string, unknown>) {
  const response = await fetch(`${server}/__doc-api/call`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ api, params }) })
  const answer = await response.json() as { code: number; message?: string; data?: any }
  if (answer.code !== 0) throw new Error(`${api}: ${answer.message ?? `code ${answer.code}`}`)
  return answer.data
}

async function write(server: string, objectRef: string) {
  const { textByKey } = textBuildAll()
  const data = await apiCall(server, 'object/read', { ref: objectRef })
  const assetList = (data?.content?.assetList ?? data?.assetList ?? []) as { key: string; itemId: string; kind: string }[]
  const assetByKey = new Map(assetList.map((asset) => [asset.key, asset]))
  for (const [key, { kind, name, text }] of Object.entries(textByKey)) {
    const asset = assetByKey.get(key)
    if (!asset) {
      await apiCall(server, 'object/create', {
        memberOf: { ref: objectRef, key, data: { kind, name, pathList: [`/example/${kind}/${key}`], partition: 'example' } },
        content: { text, lang: 'json', name },
      })
      console.log(`made     ${key}`)
      continue
    }
    const textNow = String((await apiCall(server, 'object/read', { ref: `asset:local/${asset.itemId}` }))?.content?.text ?? '')
    if (textNow === text) {
      console.log(`same     ${key}`)
      continue
    }
    await apiCall(server, 'object/update', { ref: `asset:local/${asset.itemId}`, patch: { text } })
    console.log(`updated  ${key}`)
  }
}

const argList = process.argv.slice(2)
const argGet = (name: string) => (argList.includes(name) ? argList[argList.indexOf(name) + 1] ?? '' : '')
if (argGet('--preview')) {
  writeFileSync(argGet('--preview'), previewBuild())
  console.log(`written ${argGet('--preview')}`)
} else if (argGet('--print')) {
  const { textByKey } = textBuildAll()
  const key = { 'icon-set': KEY_SET, land: KEY_LAND, look: KEY_LOOK, 'look-kind': KEY_LOOK_KIND, 'look-age': KEY_LOOK_AGE, record: KEY_RECORD, 'record-tryout': KEY_RECORD_TRYOUT }[argGet('--print')]
  if (!key) throw new Error('--print icon-set | land | look | look-kind | look-age | record | record-tryout')
  console.log(textByKey[key].text)
} else if (argGet('--server')) {
  const server = argGet('--server').replace(/\/$/, '')
  const objectRef = argGet('--object') || OBJECT_REF
  await write(server, objectRef)
} else {
  const { built, textByKey } = textBuildAll()
  console.log(`grid ${built.colCount} x ${built.rowCount} cells, ${built.landList.length} pieces of land`)
  const shift = layoutShiftGet(built.placedList)
  console.log(`moved after the lens: ${shift.mean.toFixed(2)} units on average, ${shift.most.shift.toFixed(2)} the most (${shift.most.label})`)
  console.log(`rooms overlapping by more than a tenth: ${layoutOverlapList(built.placedList).length}`)
  const flipList = layoutOrderFlipList(built.placedList)
  console.log(`near summits turned round: ${flipList.length}${flipList.length ? ` (${flipList.join(', ')})` : ''}`)
  for (const [key, one] of Object.entries(textByKey)) console.log(`${key} (${one.kind}): ${one.text.length} characters`)
  console.log('nothing written: --server <the address of the doc page> writes, --preview <file.svg> draws the map')
}
