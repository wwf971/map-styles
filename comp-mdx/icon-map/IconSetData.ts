// An icon set (doc/icon-map.md#the-format-of-an-icon-set): items, each with a name, an icon of its
// own (an outline seen from the side) and a point on a base map, in groups and in an order. What the
// set holds is what each item is and where it lies; how it is drawn is given by whoever shows it
// (IconLook.ts), as for block maps (doc/map-block.md#a-map-is-geometry-its-look-is-given). It says
// nothing of what an application does with the items (a log of visits, a list to choose from).
//
//   { "formatVersion": 1, "label": "…", "baseMap": "jp-hyakumeizan-land",
//     "groupList": [{ "id": "hokkaido", "label": "北海道" }],
//     "factList": [{ "id": "height", "label": "標高", "unit": "m" }],
//     "itemList": [{ "id": "rishiri", "label": "利尻岳", "subLabel": "りしりだけ", "groupId": "hokkaido",
//                    "at": [12, 40], "classList": ["height-1500"], "fact": { "height": 1721 },
//                    "icon": { "profile": "0,0 18,22~ 46,92 50,100 54,94 84,24~ 100,0" } }] }
//
// The order of itemList is the order the items are shown in (a gallery, a card's before and after).
// An icon is a profile, the outline of the thing seen from the side, rising from a base line: what a
// mountain or a castle looks like is geometry of the item, not a look.
//
//   iconSetNormalize(raw)            an icon set made valid; what cannot be read is left out
//   iconSetTextParse(text)           { code, data?, message? }
//   iconSetTextBuild(data)           its text, one item a line
//   iconSetByGroupGet(data)          the items of each group, in the order of the set
//   iconProfileParse(profile)        the points of a profile, x across and y up, 0 to 100
//   iconGeometryGet(icon)            what an icon draws: the outline as a path, its top, its marks

export const ICON_SET_FORMAT_VERSION = 1

// a point of the base map, on its grid lines and between them: [row, col] as a block map says it
export type IconPoint = [number, number]

// a mark an icon carries beside its outline: a plume rising from the outline at x (a volcano that
// smokes, a chimney)
export const ICON_FEATURE_KIND_LIST = ['plume'] as const
export type IconFeature = { kind: typeof ICON_FEATURE_KIND_LIST[number]; x: number }

export type IconOutline = {
  // "x,y x,y …": the outline from left to right, x and y from 0 to 100, y up; a point written
  // "x,y~" is rounded off. The outline starts and ends on the base line
  profile: string
  featureList?: IconFeature[]
}

export type IconGroup = { id: string; label: string }

// a fact the items may have (a height, a number in a list), said as label: value unit
export type IconFact = { id: string; label: string; unit?: string }

export type IconItem = {
  id: string
  label: string
  // a second line under the label, in smaller words (how the label is read, a translation)
  subLabel?: string
  groupId?: string
  // where it lies on the base map; absent, it is in the gallery only
  at?: IconPoint
  // what it is, in the words of the set's author: what a look goes by (IconLook.ts)
  classList?: string[]
  icon?: IconOutline
  fact?: Record<string, string | number>
  // a page about it
  link?: string
}

export type IconSetData = {
  formatVersion: typeof ICON_SET_FORMAT_VERSION
  label: string
  description?: string
  // the block map the points of the items are on: an asset of the same object, by key
  baseMap?: string
  groupList: IconGroup[]
  factList: IconFact[]
  itemList: IconItem[]
}

const textGet = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const idIs = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(value)

function pointNormalize(raw: unknown): IconPoint | undefined {
  if (!Array.isArray(raw) || raw.length < 2) return undefined
  const [row, col] = raw.map(Number)
  return Number.isFinite(row) && Number.isFinite(col) ? [row, col] : undefined
}

function iconNormalize(raw: any): IconOutline | undefined {
  const profile = textGet(raw?.profile)
  if (!profile || iconProfileParse(profile).length < 2) return undefined
  const featureList = (Array.isArray(raw.featureList) ? raw.featureList : [])
    .filter((one: any) => ICON_FEATURE_KIND_LIST.includes(one?.kind) && Number.isFinite(Number(one?.x)))
    .map((one: any) => ({ kind: one.kind, x: Math.min(100, Math.max(0, Number(one.x))) }))
  return featureList.length ? { profile, featureList } : { profile }
}

function factValueNormalize(raw: unknown) {
  const fact: Record<string, string | number> = {}
  if (!raw || typeof raw !== 'object') return fact
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'number' && Number.isFinite(value)) fact[key] = value
    else if (typeof value === 'string' && value.trim()) fact[key] = value.trim()
  }
  return fact
}

function itemNormalize(raw: any, groupIdSet: Set<string>): IconItem | null {
  if (!idIs(raw?.id)) return null
  const item: IconItem = { id: raw.id, label: textGet(raw.label) || raw.id }
  const subLabel = textGet(raw.subLabel)
  if (subLabel) item.subLabel = subLabel
  if (idIs(raw.groupId) && groupIdSet.has(raw.groupId)) item.groupId = raw.groupId
  const at = pointNormalize(raw.at)
  if (at) item.at = at
  const classList = (Array.isArray(raw.classList) ? raw.classList : []).filter(idIs)
  if (classList.length) item.classList = [...new Set(classList)] as string[]
  const icon = iconNormalize(raw.icon)
  if (icon) item.icon = icon
  const fact = factValueNormalize(raw.fact)
  if (Object.keys(fact).length) item.fact = fact
  const link = textGet(raw.link)
  if (/^https?:\/\//.test(link)) item.link = link
  return item
}

export function iconSetNormalize(raw: any): IconSetData {
  const groupList: IconGroup[] = []
  for (const one of Array.isArray(raw?.groupList) ? raw.groupList : []) {
    if (idIs(one?.id) && !groupList.some((group) => group.id === one.id)) groupList.push({ id: one.id, label: textGet(one.label) || one.id })
  }
  const factList: IconFact[] = []
  for (const one of Array.isArray(raw?.factList) ? raw.factList : []) {
    if (!idIs(one?.id) || factList.some((fact) => fact.id === one.id)) continue
    const unit = textGet(one.unit)
    factList.push({ id: one.id, label: textGet(one.label) || one.id, ...(unit ? { unit } : {}) })
  }
  const groupIdSet = new Set(groupList.map((group) => group.id))
  const itemList: IconItem[] = []
  const itemIdSet = new Set<string>()
  for (const one of Array.isArray(raw?.itemList) ? raw.itemList : []) {
    const item = itemNormalize(one, groupIdSet)
    if (!item || itemIdSet.has(item.id)) continue
    itemIdSet.add(item.id)
    itemList.push(item)
  }
  const data: IconSetData = { formatVersion: ICON_SET_FORMAT_VERSION, label: textGet(raw?.label), groupList, factList, itemList }
  const description = textGet(raw?.description)
  if (description) data.description = description
  const baseMap = textGet(raw?.baseMap)
  if (baseMap) data.baseMap = baseMap
  return data
}

export function iconSetTextParse(text: string): { code: number; data?: IconSetData; message?: string } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { code: 1, message: `Not json: ${(error as Error).message}` }
  }
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as any).itemList)) return { code: 2, message: 'An icon set has an itemList' }
  return { code: 0, data: iconSetNormalize(raw) }
}

// its text: the lists one entry a line, so that a change to one item is one line of a diff
export function iconSetTextBuild(data: IconSetData) {
  const head: Record<string, unknown> = { ...data }
  const listKeyList = ['groupList', 'factList', 'itemList'] as const
  for (const key of listKeyList) delete head[key]
  const headText = JSON.stringify(head, null, 2).replace(/\n}$/, '')
  const listText = listKeyList.map((key) => `  "${key}": [\n${data[key].map((one) => `    ${JSON.stringify(one)}`).join(',\n')}\n  ]`)
  return `${headText},\n${listText.join(',\n')}\n}\n`
}

// the items of each group, in the order of the set; items without a group last, under ''
export function iconSetByGroupGet(data: IconSetData) {
  const listByGroup = new Map<string, IconItem[]>(data.groupList.map((group) => [group.id, []]))
  for (const item of data.itemList) {
    const key = item.groupId ?? ''
    if (!listByGroup.has(key)) listByGroup.set(key, [])
    listByGroup.get(key)!.push(item)
  }
  return [...listByGroup.entries()].filter(([, itemList]) => itemList.length > 0).map(([groupId, itemList]) => ({
    group: data.groupList.find((group) => group.id === groupId) ?? { id: '', label: '' },
    itemList,
  }))
}

// ---------- the icon ----------

export type IconProfilePoint = { x: number; y: number; isRound: boolean }

export function iconProfileParse(profile: string): IconProfilePoint[] {
  const pointList: IconProfilePoint[] = []
  for (const token of String(profile ?? '').trim().split(/\s+/)) {
    const match = /^(-?[\d.]+),(-?[\d.]+)(~?)$/.exec(token)
    if (!match) continue
    const x = Math.min(100, Math.max(0, Number(match[1])))
    const y = Math.min(100, Math.max(0, Number(match[2])))
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    pointList.push({ x, y, isRound: match[3] === '~' })
  }
  return pointList
}

// the share of the icon's height the outline may take: the rest above it is room for its marks
export const ICON_OUTLINE_SHARE = 0.84
// how much of the way to a neighbour a rounded point is cut off
const ROUND_SHARE = 0.42

export type IconGeometry = {
  // the outline closed along the base line, in a box of 100 x 100 with y down (as svg draws)
  path: string
  // the highest point of the outline, y down, and where it is across (the middle of a flat top: where
  // a flag is planted); and the y of the outline at any x
  top: number
  topX: number
  yAt: (x: number) => number
  plumeList: { x: number; y: number }[]
}

const round = (value: number) => Math.round(value * 100) / 100

export function iconGeometryGet(icon: IconOutline | undefined | null): IconGeometry | null {
  const pointList = icon ? iconProfileParse(icon.profile) : []
  if (pointList.length < 2) return null
  const yDown = (y: number) => round(100 - y * ICON_OUTLINE_SHARE)
  // the outline starts and ends on the base line
  const ring: IconProfilePoint[] = [...pointList]
  if (ring[0].y > 0) ring.unshift({ x: ring[0].x, y: 0, isRound: false })
  if (ring[ring.length - 1].y > 0) ring.push({ x: ring[ring.length - 1].x, y: 0, isRound: false })
  const commandList = [`M${round(ring[0].x)} ${yDown(ring[0].y)}`]
  for (let index = 1; index < ring.length; index += 1) {
    const point = ring[index]
    const isEnd = index === ring.length - 1
    if (!point.isRound || isEnd) {
      commandList.push(`L${round(point.x)} ${yDown(point.y)}`)
      continue
    }
    const before = ring[index - 1]
    const after = ring[index + 1]
    const inX = point.x + (before.x - point.x) * ROUND_SHARE
    const inY = point.y + (before.y - point.y) * ROUND_SHARE
    const outX = point.x + (after.x - point.x) * ROUND_SHARE
    const outY = point.y + (after.y - point.y) * ROUND_SHARE
    commandList.push(`L${round(inX)} ${yDown(inY)}`, `Q${round(point.x)} ${yDown(point.y)} ${round(outX)} ${yDown(outY)}`)
  }
  commandList.push('Z')
  const yAt = (x: number) => {
    for (let index = 1; index < ring.length; index += 1) {
      const a = ring[index - 1]
      const b = ring[index]
      if (x < a.x || x > b.x) continue
      const share = b.x === a.x ? 0 : (x - a.x) / (b.x - a.x)
      return yDown(a.y + (b.y - a.y) * share)
    }
    return 100
  }
  const top = Math.min(...ring.map((point) => yDown(point.y)))
  const topXList = ring.filter((point) => yDown(point.y) === top).map((point) => point.x)
  const topX = round((Math.min(...topXList) + Math.max(...topXList)) / 2)
  const plumeList = (icon?.featureList ?? []).filter((one) => one.kind === 'plume').map((one) => ({ x: one.x, y: yAt(one.x) }))
  return { path: commandList.join(' '), top, topX, yAt, plumeList }
}
