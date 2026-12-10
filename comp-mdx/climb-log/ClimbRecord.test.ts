// The record of a climbing log (doc/climb-log.md#a-record), without a page.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { iconSetNormalize } from '../icon-map/IconSetData.ts'
import { climbAdd, climbDateIs, climbProgressGet, climbRecordByMountainGet, climbRecordMerge, climbRecordNormalize, climbRecordTextBuild, climbRecordTextParse, climbRemove } from './ClimbRecord.ts'

const setRaw = {
  groupList: [{ id: 'north', label: 'North' }, { id: 'south', label: 'South' }],
  itemList: [{ id: 'a', groupId: 'north' }, { id: 'b', groupId: 'south' }, { id: 'c' }],
}

test('a record: climbs added in the order of their days, taken out, counted by group', () => {
  const set = iconSetNormalize(setRaw)
  let record = climbRecordNormalize({ label: 'Mine', climbList: [{ id: 'v1', mountainId: 'a', date: '2020-05-01' }, { id: 'v1', mountainId: 'b', date: '2020-05-02' }, { id: 'v9', mountainId: 'b', date: '2020-02-30' }] })
  assert.equal(record.climbList.length, 1)
  const added = climbAdd(record, { mountainId: 'b', date: '2019-01-01', note: ' first ' }, { time: '20190101_12000000+09' })
  assert.equal(added.code, 0)
  record = added.data!
  assert.deepEqual(record.climbList.map((visit) => visit.id), ['v2', 'v1'])
  assert.equal(record.climbList[0].note, 'first')
  assert.equal(climbAdd(record, { mountainId: 'a', date: '2019-13-01' }).code, 2)
  record = climbAdd(record, { mountainId: 'gone', date: '2021-01-01' }).data!
  const progress = climbProgressGet(set, record)
  assert.equal(progress.climbedCount, 2)
  assert.equal(progress.mountainCount, 3)
  assert.equal(progress.strayCount, 1)
  assert.deepEqual(progress.byGroup, [{ groupId: 'north', climbedCount: 1, mountainCount: 1 }, { groupId: 'south', climbedCount: 1, mountainCount: 1 }, { groupId: '', climbedCount: 0, mountainCount: 1 }])
  record = climbRemove(record, 'v1')
  assert.equal(climbRecordByMountainGet(record).has('a'), false)
  assert.deepEqual(climbRecordTextParse(climbRecordTextBuild(record)).data, record)
  assert.equal(climbDateIs('2024-02-29'), true)
  assert.equal(climbDateIs('2023-02-29'), false)
})

test('a climb whose day is not known; two records as one', () => {
  const start = climbRecordNormalize({ climbList: [{ id: 'v1', mountainId: 'fuji' }, { id: 'v2', mountainId: 'tsukuba', date: '' }, { id: 'v3', mountainId: 'x', date: '2020-13-01' }] })
  assert.deepEqual(start.climbList, [{ id: 'v1', mountainId: 'fuji' }, { id: 'v2', mountainId: 'tsukuba' }])
  const kept = climbRecordNormalize({ climbList: [{ id: 'v1', mountainId: 'fuji' }, { id: 'v2', mountainId: 'yari', date: '2019-08-03' }] })
  const merged = climbRecordMerge(start, kept)
  assert.deepEqual(merged.climbList, [{ id: 'v1', mountainId: 'fuji' }, { id: 'v2', mountainId: 'tsukuba' }, { id: 'v3', mountainId: 'yari', date: '2019-08-03' }])
  assert.deepEqual(climbRecordMerge(start, null).climbList.length, 2)
})
