import assert from 'node:assert/strict';
import test from 'node:test';
import { shikuchosonContentsTreeBuild } from './ShikuchosonContentsTree.js';
import { shikuchosonInstanceKeyBuild, shikuchosonStackBuild } from './ShikuchosonStack.js';

// the places of the mode Contents (doc/shikuchoson.md#the-mode-contents)

const instanceOf = (kind, partition, name, data) => ({
  kind, partition, name, key: shikuchosonInstanceKeyBuild(kind, partition, name), status: 'done', data, message: '',
});
const stack = shikuchosonStackBuild([
  instanceOf('basis', 'example', 'chiiki', { label: '市区町村', municipalityList: [
    { id: '02208', displayName: '青森県むつ市', kind: 'city' },
    { id: '13101', displayName: '東京都千代田区', kind: 'ward' },
  ] }),
  instanceOf('name-alias', 'example', 'kana-kanji', { label: 'かな書き', entryList: [{ municipalityId: '02208', nameList: ['陸奥市'] }] }),
  instanceOf('name-alias', 'playground', 'kana-kanji', { label: 'かな書き (copy)', entryList: [] }),
], ['example', 'playground']);
const tree = shikuchosonContentsTreeBuild({
  stack,
  objectName: 'Japanese areas',
  mapList: [{ key: 'jp-prefecture', name: '日本都道府県タイルマップ', partition: 'example' }],
  prefectureSourceList: [['02', '青森県'], ['13', '東京都'], ['47', '沖縄県']],
});

test('the top: the municipalities, the parts, the maps', () => {
  assert.equal(tree.labelGet('/'), 'Japanese areas');
  assert.deepEqual(tree.childListGet('/').map((child) => child.path), ['/municipality', '/name-alias', '/group', '/basis', '/map']);
  assert.equal(tree.childListGet('/').find((child) => child.path === '/name-alias').description, '0 municipalities, 1 of 2 in effect');
});

test('the municipalities by prefecture: only prefectures holding some', () => {
  assert.deepEqual(tree.childListGet('/municipality').map((child) => [child.path, child.label]), [['/municipality/02', '青森県'], ['/municipality/13', '東京都']]);
  assert.equal(tree.placeGet('/municipality/13').prefecture.regionLabel, '関東');
  assert.equal(tree.isFound('/municipality/47'), false);
});

test('an instance place is the standing copy, with the ones it shadows', () => {
  const place = tree.placeGet('/name-alias/kana-kanji');
  assert.equal(place.instance.partition, 'playground');
  assert.equal(place.label, 'かな書き (copy)');
  assert.deepEqual(place.shadowedList.map((one) => one.partition), ['example']);
  assert.deepEqual(tree.childListGet('/name-alias').map((child) => child.path), ['/name-alias/kana-kanji']);
  assert.equal(tree.isFound('/map/jp-prefecture'), true);
  assert.equal(tree.isFound('/name-alias/nothing'), false);
});
