// A look (doc/icon-map.md#a-look): how the items of an icon set and the land under them are drawn,
// given by whoever shows a set, never by the set (doc/map-block.md#a-map-is-geometry-its-look-is-given).
// Rules name a group, a class or an item, and say its color, how its icon is drawn and how its name
// is written; the later rule goes over the earlier. The classes a rule goes by are the item's own
// (IconSetData.ts) and the ones whoever shows the set adds for the while (the state an application
// keeps: an item visited, chosen): a look of that application names them, the views know none.
// Lengths on the map are in cells of the base map; those of an icon in its box of 100.
//
//   { "label": "…", "land": { "fill": "#f4efe1" }, "iconSize": 3.6, "icon": { "fill": "own", "cap": "#ffffff" },
//     "ruleList": [{ "group": "hokkaido", "color": "#0ea5e9", "label": "北海道" },
//                  { "class": "climbed", "icon": { "mark": "flag", "markColor": "#e0262f" }, "name": { "isBold": true } }] }
//
//   iconLookNormalize(raw)                     a look made valid, the plain one filling what it leaves out
//   iconLookIconGet(look, item, classList)     how one icon is drawn and its name written
//   iconLookScaleGet(look, item)               the size of an icon by a fact of its item
//   iconLookLegendGet(look, itemList)          what the colors mean, with how many items each
//   iconLookGroupColorGet(look, id)            the color of a group
import type { IconItem } from './IconSetData'

// a color a look may give: a hex color, or "own", the color the rules give the item
export const ICON_COLOR_OWN = 'own'

// what may stand on the top of an icon: nothing, or a flag on a pole
export const ICON_MARK_LIST = ['', 'flag'] as const
export type IconMark = typeof ICON_MARK_LIST[number]

export type IconOutlineLook = {
  fill: string
  stroke: string
  // in the icon's box of 100
  strokeWidth: number
  // the color of the top of the outline (snow on a high mountain); '' for none
  cap: string
  // how far down from the top the cap reaches, as a share of the outline's height
  capDepth: number
  plume: string
  // how much white is mixed into the fill and the cap, 0 to 1: paler, the color still told
  tint: number
  // what stands on the top, and its color
  mark: IconMark
  markColor: string
}

export type IconNameLook = { color: string; isBold: boolean }

export type IconLook = {
  label: string
  description?: string
  // the background, the land of the base map (every block of it, no border between them) and its notes
  sea: string
  land: { fill: string; stroke: string; strokeWidth: number }
  note: { color: string; size: number }
  // the size of an icon on the map, in cells
  iconSize: number
  // the size of an icon by a fact of its item (a height), as a share of iconSize; absent, one size
  iconScale?: IconScale
  icon: IconOutlineLook
  // the name under an icon on the map, its size in cells (0 for none), its color and weight
  name: { size: number } & IconNameLook
  ruleList: IconLookRule[]
}

// a fact (a number) read as a size: from domain[0] to domain[1] the share grows from range[0] to
// range[1], along a curve of the power given (below 1, the small ones are told apart better and the
// large ones less); a value outside the domain takes its end, an item without the fact the largest
export type IconScale = {
  fact: string
  domain: [number, number]
  range: [number, number]
  power: number
}

export type IconLookRule = {
  // what the rule means, said in the legend (活火山); empty, it is not in the legend
  label?: string
  // what the rule is about: the items of a group, of a class, or one item; none: every item
  group?: string
  class?: string
  id?: string
  color?: string
  icon?: Partial<IconOutlineLook>
  name?: Partial<IconNameLook>
}

export const ICON_LOOK_DEFAULT: IconLook = {
  label: '',
  sea: '#eaf5ff',
  land: { fill: '#f3efe3', stroke: '#d6ccb4', strokeWidth: 0.08 },
  note: { color: '#8a94a6', size: 0.9 },
  iconSize: 3.6,
  icon: { fill: ICON_COLOR_OWN, stroke: '#1f2937', strokeWidth: 2.4, cap: '', capDepth: 0.24, plume: '#cbd5e1', tint: 0, mark: '', markColor: '#e0262f' },
  name: { size: 0.82, color: '#1f2937', isBold: false },
  ruleList: [],
}
const COLOR_PLAIN = '#64748b'

const colorGet = (raw: unknown, isOwnAllowed = true, isNoneAllowed = false): string | undefined => {
  const value = String(raw ?? '').trim()
  if (isNoneAllowed && value === '') return ''
  if (isOwnAllowed && value === ICON_COLOR_OWN) return value
  return /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value) ? value : undefined
}
const numberGet = (raw: unknown, min: number, max: number) => {
  const value = Number(raw)
  return raw !== undefined && raw !== null && raw !== '' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : undefined
}

function iconLookPartNormalize(raw: any): Partial<IconOutlineLook> {
  const look: Partial<IconOutlineLook> = {}
  if (!raw || typeof raw !== 'object') return look
  for (const key of ['fill', 'stroke', 'plume', 'markColor'] as const) {
    const color = colorGet(raw[key])
    if (color !== undefined) look[key] = color
  }
  const strokeWidth = numberGet(raw.strokeWidth, 0, 12)
  if (strokeWidth !== undefined) look.strokeWidth = strokeWidth
  const cap = colorGet(raw.cap, true, true)
  if (cap !== undefined && 'cap' in raw) look.cap = cap
  const capDepth = numberGet(raw.capDepth, 0, 1)
  if (capDepth !== undefined) look.capDepth = capDepth
  const tint = numberGet(raw.tint, 0, 1)
  if (tint !== undefined) look.tint = tint
  if ('mark' in raw && ICON_MARK_LIST.includes(raw.mark)) look.mark = raw.mark
  return look
}

function nameLookPartNormalize(raw: any): Partial<IconNameLook> {
  const look: Partial<IconNameLook> = {}
  if (!raw || typeof raw !== 'object') return look
  const color = colorGet(raw.color, false)
  if (color) look.color = color
  if (typeof raw.isBold === 'boolean') look.isBold = raw.isBold
  return look
}

function iconScaleNormalize(raw: any): IconScale | undefined {
  const fact = String(raw?.fact ?? '').trim()
  const pairGet = (value: unknown) => (Array.isArray(value) && value.length === 2 && value.every((one) => Number.isFinite(Number(one))) ? [Number(value[0]), Number(value[1])] as [number, number] : undefined)
  const domain = pairGet(raw?.domain)
  const range = pairGet(raw?.range)
  if (!fact || !domain || !range || domain[0] === domain[1] || range.some((one) => one <= 0 || one > 4)) return undefined
  return { fact, domain, range, power: numberGet(raw?.power, 0.1, 4) ?? 1 }
}

export function iconLookNormalize(raw: any): IconLook {
  const base = ICON_LOOK_DEFAULT
  const ruleList: IconLookRule[] = []
  for (const one of Array.isArray(raw?.ruleList) ? raw.ruleList : []) {
    if (!one || typeof one !== 'object') continue
    const rule: IconLookRule = {}
    for (const key of ['group', 'class', 'id'] as const) if (typeof one[key] === 'string' && one[key].trim()) rule[key] = one[key].trim()
    const color = colorGet(one.color, false)
    if (color) rule.color = color
    const label = String(one.label ?? '').trim()
    if (label) rule.label = label
    const icon = iconLookPartNormalize(one.icon)
    if (Object.keys(icon).length) rule.icon = icon
    const name = nameLookPartNormalize(one.name)
    if (Object.keys(name).length) rule.name = name
    if (rule.color || rule.icon || rule.name) ruleList.push(rule)
  }
  const look: IconLook = {
    label: String(raw?.label ?? '').trim(),
    sea: colorGet(raw?.sea, false) ?? base.sea,
    land: {
      fill: colorGet(raw?.land?.fill, false) ?? base.land.fill,
      stroke: colorGet(raw?.land?.stroke, false) ?? base.land.stroke,
      strokeWidth: numberGet(raw?.land?.strokeWidth, 0, 2) ?? base.land.strokeWidth,
    },
    note: { color: colorGet(raw?.note?.color, false) ?? base.note.color, size: numberGet(raw?.note?.size, 0, 8) ?? base.note.size },
    iconSize: numberGet(raw?.iconSize, 0.5, 20) ?? base.iconSize,
    icon: { ...base.icon, ...iconLookPartNormalize(raw?.icon) },
    name: { ...base.name, size: numberGet(raw?.name?.size, 0, 8) ?? base.name.size, ...nameLookPartNormalize(raw?.name) },
    ruleList,
  }
  const description = String(raw?.description ?? '').trim()
  if (description) look.description = description
  const iconScale = iconScaleNormalize(raw?.iconScale)
  if (iconScale) look.iconScale = iconScale
  return look
}

const ruleIsAbout = (rule: IconLookRule, item: IconItem, classList: readonly string[]) =>
  (!rule.group || rule.group === item.groupId)
  && (!rule.class || (item.classList ?? []).includes(rule.class) || classList.includes(rule.class))
  && (!rule.id || rule.id === item.id)

export type IconOutlineLookResolved = IconOutlineLook & { color: string; name: IconNameLook }

// how one icon is drawn: the item's color, the rules about it (by its classes and by the classes
// given for the while), in their order
export function iconLookIconGet(look: IconLook, item: IconItem, classList: readonly string[] = []): IconOutlineLookResolved {
  let color = COLOR_PLAIN
  let icon: IconOutlineLook = { ...look.icon }
  let name: IconNameLook = { color: look.name.color, isBold: look.name.isBold }
  for (const rule of look.ruleList) {
    if (!ruleIsAbout(rule, item, classList)) continue
    if (rule.color) color = rule.color
    if (rule.icon) icon = { ...icon, ...rule.icon }
    if (rule.name) name = { ...name, ...rule.name }
  }
  const own = (value: string) => (value === ICON_COLOR_OWN ? color : value)
  return {
    ...icon,
    fill: colorTint(own(icon.fill), icon.tint),
    stroke: own(icon.stroke),
    cap: icon.cap ? colorTint(own(icon.cap), icon.tint) : '',
    plume: own(icon.plume),
    markColor: own(icon.markColor),
    color,
    name,
  }
}

// a hex color with a share of white mixed into it
export function colorTint(color: string, share: number) {
  if (!share || !/^#[0-9a-fA-F]{6}/.test(color)) return color
  const channel = (index: number) => {
    const value = parseInt(color.slice(1 + index * 2, 3 + index * 2), 16)
    return Math.round(value + (255 - value) * share).toString(16).padStart(2, '0')
  }
  return `#${channel(0)}${channel(1)}${channel(2)}`
}

// the size of an item's icon as a share of iconSize
export function iconLookScaleGet(look: IconLook, item: IconItem) {
  const scale = look.iconScale
  if (!scale) return 1
  const value = Number(item.fact?.[scale.fact])
  if (!Number.isFinite(value)) return scale.range[1]
  const share = Math.min(1, Math.max(0, (value - scale.domain[0]) / (scale.domain[1] - scale.domain[0])))
  return scale.range[0] + (scale.range[1] - scale.range[0]) * share ** scale.power
}

// what the colors mean: every rule with a label and a color, in the order of the look, with how many
// of the items it is about (an item counts for the last labelled rule about it, as it is drawn)
export function iconLookLegendGet(look: IconLook, itemList: IconItem[]) {
  const entryList = look.ruleList
    .map((rule, index) => ({ rule, index }))
    .filter(({ rule }) => rule.label && rule.color)
    .map(({ rule, index }) => ({ index, label: rule.label!, color: rule.color!, count: 0 }))
  for (const item of itemList) {
    let entryLast = null
    for (const entry of entryList) if (ruleIsAbout(look.ruleList[entry.index], item, [])) entryLast = entry
    if (entryLast) entryLast.count += 1
  }
  return entryList.map(({ label, color, count }) => ({ label, color, count }))
}

// the color of a group, where the look colors by group
export function iconLookGroupColorGet(look: IconLook, groupId: string) {
  let color = COLOR_PLAIN
  for (const rule of look.ruleList) if (rule.group === groupId && !rule.class && !rule.id && rule.color) color = rule.color
  return color
}

// whether the look colors by group (the gallery shows a swatch by each group then)
export const iconLookIsByGroup = (look: IconLook) => look.ruleList.some((rule) => rule.group && rule.color)
