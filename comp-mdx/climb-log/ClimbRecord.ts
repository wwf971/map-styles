// A climbing log's record (doc/climb-log.md#a-record): the climbs one person made of the mountains of a
// set, each a day and, if they like, a few words. Whether a mountain is climbed is not kept: it is
// climbed when it has a climb (a state kept as its history). A wrong entry is taken out; nothing else
// is ever changed. The mountains are the items of an icon set (doc/icon-map.md), by id.
//
//   { "formatVersion": 1, "label": "…", "set": "hyakumeizan",
//     "climbList": [{ "id": "v1", "mountainId": "fuji", "date": "2019-08-03", "note": "御来光", "time": "20190805_21150000+09" }] }
//
//   climbRecordNormalize(raw)                     a record made valid
//   climbRecordTextParse(text), climbRecordTextBuild(record)
//   climbAdd(record, climb, option)               a new record with one climb more
//   climbRemove(record, climbId)                  a new record without it
//   climbRecordMerge(record, other)               two records as one
//   climbRecordByMountainGet(record)              mountain id -> its climbs, oldest first
//   climbProgressGet(iconSet, record)             how many are climbed, in all and by group
import type { IconSetData } from '../icon-map/IconSetData'

export const CLIMB_RECORD_FORMAT_VERSION = 1

export type Climb = {
  id: string
  mountainId: string
  // the day of the climb, as the climber counts it where they were: YYYY-MM-DD; absent, a climb whose
  // day is not known (marked done without one)
  date?: string
  note?: string
  // when it was written down, with its zone (20190805_21150000+09)
  time?: string
}

export type ClimbRecord = {
  formatVersion: typeof CLIMB_RECORD_FORMAT_VERSION
  label: string
  // the icon set (the mountains) it is a record of, by the key of its asset
  set?: string
  climbList: Climb[]
}

const textGet = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

export const climbDateIs = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function climbNormalize(raw: any): Climb | null {
  const id = textGet(raw?.id)
  const mountainId = textGet(raw?.mountainId)
  if (!id || !mountainId) return null
  // a day written wrong is no climb; no day at all is a climb whose day is not known
  if (raw?.date !== undefined && raw?.date !== '' && !climbDateIs(raw.date)) return null
  const climb: Climb = climbDateIs(raw?.date) ? { id, mountainId, date: raw.date } : { id, mountainId }
  const note = textGet(raw.note)
  if (note) climb.note = note
  const time = textGet(raw.time)
  if (time) climb.time = time
  return climb
}

export function climbRecordNormalize(raw: any): ClimbRecord {
  const climbList: Climb[] = []
  const idSet = new Set<string>()
  for (const one of Array.isArray(raw?.climbList) ? raw.climbList : []) {
    const climb = climbNormalize(one)
    if (!climb || idSet.has(climb.id)) continue
    idSet.add(climb.id)
    climbList.push(climb)
  }
  const record: ClimbRecord = { formatVersion: CLIMB_RECORD_FORMAT_VERSION, label: textGet(raw?.label), climbList }
  const set = textGet(raw?.set)
  if (set) record.set = set
  return record
}

export const climbRecordEmptyBuild = (label = '', set = ''): ClimbRecord => climbRecordNormalize({ label, set })

export function climbRecordTextParse(text: string): { code: number; data?: ClimbRecord; message?: string } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { code: 1, message: `Not json: ${(error as Error).message}` }
  }
  if (!raw || typeof raw !== 'object') return { code: 2, message: 'A record is an object' }
  return { code: 0, data: climbRecordNormalize(raw) }
}

export function climbRecordTextBuild(record: ClimbRecord) {
  const { climbList, ...head } = record
  const headText = JSON.stringify(head, null, 2).replace(/\n}$/, '')
  return `${headText},\n  "climbList": [${climbList.length ? '\n' + climbList.map((climb) => `    ${JSON.stringify(climb)}`).join(',\n') + '\n  ' : ''}]\n}\n`
}

// an id no climb of the record has: v and a number counting up
export function climbIdNew(record: ClimbRecord) {
  const idSet = new Set(record.climbList.map((climb) => climb.id))
  let index = record.climbList.length + 1
  while (idSet.has(`v${index}`)) index += 1
  return `v${index}`
}

// climbs kept in the order of their days (those whose day is not known first), the order they were
// written in on one day
const climbOrder = (a: Climb, b: Climb) => {
  const dayA = a.date ?? ''
  const dayB = b.date ?? ''
  return dayA < dayB ? -1 : dayA > dayB ? 1 : 0
}

// two records as one: the climbs of both, a climb the first has already (the same mountain and day) once,
// given new ids in the order of their days
export function climbRecordMerge(record: ClimbRecord, other: ClimbRecord | null | undefined): ClimbRecord {
  const seen = new Set(record.climbList.map((climb) => `${climb.mountainId}\u0000${climb.date ?? ''}`))
  const climbList = [...record.climbList]
  for (const climb of other?.climbList ?? []) {
    const key = `${climb.mountainId}\u0000${climb.date ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    climbList.push(climb)
  }
  return { ...record, climbList: climbList.sort(climbOrder).map((climb, index) => ({ ...climb, id: `v${index + 1}` })) }
}

export function climbAdd(record: ClimbRecord, climbRaw: { mountainId: string; date: string; note?: string }, option: { time?: string } = {}) {
  if (!textGet(climbRaw.mountainId)) return { code: 1, message: 'No mountain is named' }
  if (!climbDateIs(climbRaw.date)) return { code: 2, message: 'The day is written YYYY-MM-DD' }
  const climb: Climb = { id: climbIdNew(record), mountainId: climbRaw.mountainId, date: climbRaw.date }
  const note = textGet(climbRaw.note)
  if (note) climb.note = note
  if (option.time) climb.time = option.time
  const climbList = [...record.climbList, climb].sort(climbOrder)
  return { code: 0, data: { ...record, climbList }, climb }
}

export function climbRemove(record: ClimbRecord, climbId: string): ClimbRecord {
  return { ...record, climbList: record.climbList.filter((climb) => climb.id !== climbId) }
}

export function climbRecordByMountainGet(record: ClimbRecord | null | undefined) {
  const climbListByMountain = new Map<string, Climb[]>()
  for (const climb of record?.climbList ?? []) {
    if (!climbListByMountain.has(climb.mountainId)) climbListByMountain.set(climb.mountainId, [])
    climbListByMountain.get(climb.mountainId)!.push(climb)
  }
  for (const climbList of climbListByMountain.values()) climbList.sort(climbOrder)
  return climbListByMountain
}

export type ClimbProgress = {
  climbedCount: number
  mountainCount: number
  byGroup: { groupId: string; climbedCount: number; mountainCount: number }[]
  // climbs of mountains the set does not have (one taken out of it): kept, but counted nowhere
  strayCount: number
}

export function climbProgressGet(iconSet: IconSetData, record: ClimbRecord | null | undefined): ClimbProgress {
  const climbedMap = climbRecordByMountainGet(record)
  const countByGroup = new Map<string, { climbedCount: number; mountainCount: number }>()
  let climbedCount = 0
  for (const item of iconSet.itemList) {
    const key = item.groupId ?? ''
    if (!countByGroup.has(key)) countByGroup.set(key, { climbedCount: 0, mountainCount: 0 })
    const count = countByGroup.get(key)!
    count.mountainCount += 1
    if (climbedMap.has(item.id)) {
      count.climbedCount += 1
      climbedCount += 1
    }
  }
  const mountainIdSet = new Set(iconSet.itemList.map((item) => item.id))
  const strayCount = [...climbedMap.keys()].filter((mountainId) => !mountainIdSet.has(mountainId)).length
  return {
    climbedCount,
    mountainCount: iconSet.itemList.length,
    byGroup: [...countByGroup.entries()].map(([groupId, count]) => ({ groupId, ...count })),
    strayCount,
  }
}
