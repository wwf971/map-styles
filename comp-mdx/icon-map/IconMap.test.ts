// The data of icon maps (doc/icon-map.md): the set, its icons, the look and the camera, without a page.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { colorTint, iconLookIconGet, iconLookGroupColorGet, iconLookLegendGet, iconLookNormalize, iconLookScaleGet } from './IconLook.ts'
import { iconGeometryGet, iconProfileParse, iconSetByGroupGet, iconSetNormalize, iconSetTextBuild, iconSetTextParse } from './IconSetData.ts'

const setRaw = {
  label: 'Peaks',
  baseMap: 'land',
  groupList: [{ id: 'north', label: 'North' }, { id: 'south', label: 'South' }, { id: 'north', label: 'twice' }],
  factList: [{ id: 'height', label: 'Height', unit: 'm' }],
  itemList: [
    { id: 'a', label: 'A', groupId: 'north', at: [3, 4], icon: { profile: '0,0 50,100 100,0' }, fact: { height: 1200 }, classList: ['high', 'high'] },
    { id: 'b', label: 'B', groupId: 'south', icon: { profile: '0,0 30,60~ 70,60~ 100,0', featureList: [{ kind: 'plume', x: 50 }, { kind: 'flag', x: 10 }] } },
    { id: 'c', groupId: 'nowhere', at: ['x', 1], icon: { profile: 'nothing' }, link: 'javascript:alert(1)' },
    { id: 'a', label: 'again' },
    { label: 'no id' },
  ],
}

test('an icon set is made valid: one of each id, groups that exist, points and icons that can be read', () => {
  const data = iconSetNormalize(setRaw)
  assert.deepEqual(data.groupList.map((group) => group.id), ['north', 'south'])
  assert.deepEqual(data.itemList.map((item) => item.id), ['a', 'b', 'c'])
  const [a, b, c] = data.itemList
  assert.deepEqual(a.at, [3, 4])
  assert.deepEqual(a.classList, ['high'])
  assert.deepEqual(b.icon?.featureList, [{ kind: 'plume', x: 50 }])
  assert.equal(c.label, 'c')
  assert.equal(c.groupId, undefined)
  assert.equal(c.at, undefined)
  assert.equal(c.icon, undefined)
  assert.equal(c.link, undefined)
})

test('the text of an icon set reads back as the same set, an item a line', () => {
  const data = iconSetNormalize(setRaw)
  const text = iconSetTextBuild(data)
  assert.equal(text.split('\n').filter((line) => line.includes('"id":"')).length, data.groupList.length + data.factList.length + data.itemList.length)
  assert.deepEqual(iconSetTextParse(text).data, data)
  assert.equal(iconSetTextParse('{').code, 1)
  assert.equal(iconSetTextParse('{}').code, 2)
})

test('the items by group keep the order of the set, those without a group last', () => {
  const sectionList = iconSetByGroupGet(iconSetNormalize(setRaw))
  assert.deepEqual(sectionList.map((section) => [section.group.id, section.itemList.map((item) => item.id)]), [['north', ['a']], ['south', ['b']], ['', ['c']]])
})

test('an outline: rounded points become curves, it is closed along the base line, a plume stands on it', () => {
  assert.deepEqual(iconProfileParse('0,0 50,120~ bad 100,0'), [{ x: 0, y: 0, isRound: false }, { x: 50, y: 100, isRound: true }, { x: 100, y: 0, isRound: false }])
  const geometry = iconGeometryGet({ profile: '10,20 50,100~ 90,20', featureList: [{ kind: 'plume', x: 30 }] })!
  assert.match(geometry.path, /^M10 100 /)
  assert.match(geometry.path, /Q50 16/)
  assert.match(geometry.path, /L90 100 Z$/)
  assert.equal(geometry.top, 16)
  assert.equal(geometry.topX, 50)
  // a flat top: the flag stands in its middle
  assert.equal(iconGeometryGet({ profile: '0,0 20,80 60,80 100,0' })!.topX, 40)
  assert.equal(geometry.plumeList.length, 1)
  assert.ok(geometry.plumeList[0].y > 16 && geometry.plumeList[0].y < 100)
  assert.equal(iconGeometryGet({ profile: '1,1' }), null)
})

test('a look: rules by group, class and id, later over earlier; the classes given for the while count as its own', () => {
  const look = iconLookNormalize({
    icon: { fill: 'own', cap: '' },
    ruleList: [
      { group: 'north', color: '#ff0000' }, { class: 'high', icon: { cap: '#ffffff' } }, { id: 'a', color: '#0000ff' }, { color: 'red' },
      { class: 'chosen', icon: { mark: 'flag', markColor: 'own' }, name: { isBold: true } },
      { class: 'waiting', icon: { tint: 0.5, cap: '' }, name: { color: '#667085' } },
    ],
  })
  assert.equal(look.ruleList.length, 5)
  const [a, b] = iconSetNormalize(setRaw).itemList
  const plain = iconLookIconGet(look, a)
  assert.equal(plain.fill, '#0000ff')
  assert.equal(plain.cap, '#ffffff')
  assert.equal(plain.mark, '')
  const chosen = iconLookIconGet(look, a, ['chosen'])
  assert.deepEqual([chosen.mark, chosen.markColor, chosen.name.isBold], ['flag', '#0000ff', true])
  const waiting = iconLookIconGet(look, a, ['waiting'])
  assert.deepEqual([waiting.fill, waiting.cap, waiting.name.color], ['#8080ff', '', '#667085'])
  assert.equal(iconLookIconGet(look, b).fill, '#64748b')
  assert.equal(iconLookGroupColorGet(look, 'north'), '#ff0000')
  assert.equal(colorTint('#000000', 1), '#ffffff')
  assert.equal(colorTint('own', 0.5), 'own')
})

test('a look sizes an icon by a fact, along its curve, and says what its colors mean', () => {
  const look = iconLookNormalize({
    iconScale: { fact: 'height', domain: [1000, 3000], range: [0.5, 1], power: 0.5 },
    ruleList: [{ group: 'north', color: '#ff0000', label: 'North' }, { group: 'south', color: '#00ff00', label: 'South' }, { class: 'high', color: '#0000ff', label: 'High' }, { class: 'none', color: '#000000', label: 'Nobody' }, { color: '#111111' }],
  })
  const itemOf = (height?: number) => iconSetNormalize({ itemList: [{ id: 'x', ...(height === undefined ? {} : { fact: { height } }) }] }).itemList[0]
  assert.equal(iconLookScaleGet(look, itemOf(1000)), 0.5)
  assert.equal(iconLookScaleGet(look, itemOf(3000)), 1)
  assert.equal(iconLookScaleGet(look, itemOf(1500)), 0.75)
  assert.equal(iconLookScaleGet(look, itemOf(500)), 0.5)
  assert.equal(iconLookScaleGet(look, itemOf()), 1)
  assert.equal(iconLookScaleGet(iconLookNormalize({}), itemOf(1500)), 1)
  assert.equal(iconLookNormalize({ iconScale: { fact: 'height', domain: [1, 1], range: [0.5, 1] } }).iconScale, undefined)
  // an item counts for the last labelled rule about it: a, north and high, counts as High
  assert.deepEqual(iconLookLegendGet(look, iconSetNormalize(setRaw).itemList), [
    { label: 'North', color: '#ff0000', count: 0 },
    { label: 'South', color: '#00ff00', count: 1 },
    { label: 'High', color: '#0000ff', count: 1 },
    { label: 'Nobody', color: '#000000', count: 0 },
  ])
})

test('the camera: fits at zoom 1, zooms about a point that stays put, pans no further than the map', async () => {
  const { cameraClamp, cameraPanBy, cameraViewGet, cameraZoomAt, ICON_MAP_CAMERA_FIT, ICON_MAP_ZOOM_MAX } = await import('./IconMapCamera.js')
  const box = { x: 0, y: 0, width: 100, height: 200 }
  const frame = { width: 400, height: 400 }
  const fit = cameraViewGet(ICON_MAP_CAMERA_FIT, box, frame)
  // the map is taller than wide: it fits the height, with sea on both sides
  assert.deepEqual([fit.scale, fit.x, fit.y, fit.width, fit.height], [2, -50, 0, 200, 200])
  // a pan at zoom 1 moves nothing
  assert.deepEqual(cameraPanBy(ICON_MAP_CAMERA_FIT, box, frame, 50, 50), { zoom: 1, x: 50, y: 100 })
  // the point under the pointer stays under it
  const zoomed = cameraZoomAt(ICON_MAP_CAMERA_FIT, box, frame, 4, 200, 100)
  const view = cameraViewGet(zoomed, box, frame)
  assert.equal(view.zoom, 4)
  assert.ok(Math.abs(view.x + 200 / view.scale - 50) < 1e-9 && Math.abs(view.y + 100 / view.scale - 50) < 1e-9)
  // the middle of the frame no further than the edge of the map
  const panned = cameraPanBy(zoomed, box, frame, -10000, -10000)
  assert.deepEqual([panned.x, panned.y], [100, 200])
  assert.equal(cameraClamp({ zoom: 1000, x: 0, y: 0 }, box, frame).zoom, ICON_MAP_ZOOM_MAX)
  assert.equal(cameraZoomAt(zoomed, box, frame, 0.001).zoom, 1)
})

test('a standalone icon map numbers distinct marked points in legend order', async () => {
  const { iconMapSvgBuild } = await import('../../script-data/icon-map-svg.mjs')
  const map = { formatVersion: 2, label: 'Land', grid: { rowStart: 1, rowEnd: 20, colStart: 1, colEnd: 20 },
    compList: [{ id: 'land', kind: 'block', shape: { type: 'polygon', pointList: [[1, 1], [1, 10], [10, 10]] } }] }
  const set = { ...setRaw, label: 'A & B', itemList: [setRaw.itemList[0], { ...setRaw.itemList[1], at: [10, 10] }] }
  const svg = iconMapSvgBuild(set, map, ['b', 'a', 'b'])
  assert.deepEqual(svg.legend, ['B', 'A'])
  assert.equal(svg.count, 2)
  assert.match(svg.text, /A &amp; B/)
  assert.match(svg.text, /<polygon/)
  assert.match(svg.text, /data-mark="b".*?>1<\/text>.*data-mark="a".*?>2<\/text>/)
  assert.throws(() => iconMapSvgBuild(set, map, ['missing']), /Missing map point/)
})

test('a landscape map keeps every mountain name with its profile and uses flags only for the chosen summits', async () => {
  const { iconMapNamedSvgBuild } = await import('../../script-data/icon-map-svg.mjs')
  const map = { formatVersion: 2, label: 'Land', grid: { rowStart: 1, rowEnd: 136, colStart: 1, colEnd: 126 },
    compList: [{ id: 'land', kind: 'block', shape: { type: 'polygon', pointList: [[1, 1], [1, 10], [10, 10]] } }] }
  const set = { ...setRaw, itemList: [setRaw.itemList[0], { ...setRaw.itemList[1], label: 'B & C', at: [3, 5] }] }
  const svg = iconMapNamedSvgBuild(set, map, ['b'])
  assert.equal(svg.count, 2)
  assert.match(svg.text, />B &amp; C<\/text>/)
  assert.match(svg.text, />A<\/text>/)
  assert.match(svg.text, /data-mark="b"/)
  assert.doesNotMatch(svg.text, /data-mark="a"/)
  assert.doesNotMatch(svg.text, /data-smoke|data-plan/)
  const annotated = iconMapNamedSvgBuild(set, map, [], { smoke: ['a'], planned: ['b'] })
  assert.match(annotated.text, /data-smoke="a"/)
  assert.match(annotated.text, /<path data-plan="b"[^>]*fill="none"[^>]*stroke-linecap="round"/)
  assert.doesNotMatch(annotated.text, /data-mark/)
  assert.throws(() => iconMapNamedSvgBuild(set, map, [], { planned: ['missing'] }), /Missing map point/)
  assert.throws(() => iconMapNamedSvgBuild(set, map, ['missing']), /Missing map point/)
})
