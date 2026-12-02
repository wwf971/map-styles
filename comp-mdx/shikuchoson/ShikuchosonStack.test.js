import assert from 'node:assert/strict';
import test from 'node:test';
import {
  shikuchosonInstanceKeyBuild,
  shikuchosonInstanceNameFree,
  shikuchosonInstanceNameOf,
  shikuchosonInstancePathBuild,
  shikuchosonPartitionRankBuild,
  shikuchosonStackBuild,
} from './ShikuchosonStack.js';

// the parts of a Japanese area selector stacked (doc/shikuchoson.md#parts-and-plugins)

const instanceOf = (kind, partition, name, data, extra = {}) => ({
  kind, partition, name, key: shikuchosonInstanceKeyBuild(kind, partition, name), status: 'done', data, message: '', ...extra,
});
const rank = ['example', 'playground'];
const stateList = (stack, kind) => stack.byKind[kind].instanceList.map((one) => `${one.key}:${one.state}`);

test('keys, paths and names of instances', () => {
  assert.equal(shikuchosonInstanceKeyBuild('name-alias', 'example', 'kana-kanji'), 'name-alias.example.kana-kanji');
  assert.equal(shikuchosonInstancePathBuild('name-alias', 'example', 'kana-kanji'), '/example/name-alias/kana-kanji');
  assert.equal(shikuchosonInstanceNameOf({ key: 'x', pathList: ['/example/group/designated-city'] }), 'designated-city');
  assert.equal(shikuchosonInstanceNameOf({ key: 'group.playground.mine', pathList: [] }), 'mine');
  const list = [instanceOf('group', 'playground', 'mine', {})];
  assert.equal(shikuchosonInstanceNameFree(list, 'group', 'playground', 'Mine'), 'mine-2');
  assert.equal(shikuchosonInstanceNameFree(list, 'group', 'example', 'Mine'), 'mine');
});

test('partitions: the order given, then the declared ones, then the others alphabetically', () => {
  assert.deepEqual(shikuchosonPartitionRankBuild(['example', 'playground']), ['example', 'playground']);
  assert.deepEqual(shikuchosonPartitionRankBuild(['example', 'playground'], ['playground']), ['playground', 'example']);
  assert.deepEqual(shikuchosonPartitionRankBuild(['example'], [], ['zeta', 'alpha', 'example']), ['example', 'alpha', 'zeta']);
});

test('name aliases: every enabled instance adds its names, lower ones first, each once', () => {
  const stack = shikuchosonStackBuild([
    instanceOf('name-alias', 'example', 'kana-kanji', { label: 'kanji', entryList: [{ municipalityId: '02208', nameList: ['陸奥市'] }] }),
    instanceOf('name-alias', 'example', 'old-name', { order: 5, entryList: [{ municipalityId: '02208', nameList: ['大畑町', '陸奥市'] }] }),
  ], rank);
  assert.deepEqual(stateList(stack, 'name-alias'), ['name-alias.example.kana-kanji:in-effect', 'name-alias.example.old-name:in-effect']);
  const { entryList, nameTextById } = stack.byKind['name-alias'].effective;
  assert.deepEqual(entryList[0].nameList.map((one) => [one.name, one.instanceKey]), [
    ['陸奥市', 'name-alias.example.kana-kanji'],
    ['大畑町', 'name-alias.example.old-name'],
  ]);
  assert.equal(nameTextById['02208'], '陸奥市 大畑町');
});

test('a copy of the same name in a higher partition shadows the one below: changed or disabled without touching it', () => {
  const tracked = instanceOf('name-alias', 'example', 'kana-kanji', { entryList: [{ municipalityId: '02208', nameList: ['陸奥市'] }] });
  const changed = shikuchosonStackBuild([
    tracked,
    instanceOf('name-alias', 'playground', 'kana-kanji', { entryList: [{ municipalityId: '11100', nameList: ['埼玉市'] }] }),
  ], rank);
  assert.deepEqual(stateList(changed, 'name-alias'), ['name-alias.example.kana-kanji:shadowed', 'name-alias.playground.kana-kanji:in-effect']);
  assert.deepEqual(Object.keys(changed.byKind['name-alias'].effective.nameTextById), ['11100']);
  const disabled = shikuchosonStackBuild([tracked, instanceOf('name-alias', 'playground', 'kana-kanji', { isDisabled: true })], rank);
  assert.deepEqual(stateList(disabled, 'name-alias'), ['name-alias.example.kana-kanji:shadowed', 'name-alias.playground.kana-kanji:disabled']);
  assert.deepEqual(disabled.byKind['name-alias'].effective.entryList, []);
  // the partition order of the object decides which is higher
  const reversed = shikuchosonStackBuild([tracked, instanceOf('name-alias', 'playground', 'kana-kanji', { isDisabled: true })], ['playground', 'example']);
  assert.equal(reversed.byKind['name-alias'].instanceList.find((one) => one.partition === 'example').state, 'in-effect');
});

test('groups: every enabled instance is a filter, by partition, then order, then name', () => {
  const groupOf = (id) => ({ id, label: id, municipalityIdList: ['01100'] });
  const stack = shikuchosonStackBuild([
    instanceOf('group', 'example', 'prefectural-capital', { label: '県庁所在地', order: 20, groupList: [groupOf('a')] }),
    instanceOf('group', 'example', 'designated-city', { label: '政令指定都市', order: 10, groupList: [groupOf('b')] }),
    instanceOf('group', 'playground', 'coast', { label: '海沿い', order: 0, groupList: [groupOf('c')] }),
    instanceOf('group', 'example', 'off', { isDisabled: true, groupList: [groupOf('d')] }),
  ], rank);
  assert.deepEqual(stack.byKind.group.effective.filterList.map((filter) => [filter.id, filter.label]), [
    ['designated-city', '政令指定都市'], ['prefectural-capital', '県庁所在地'], ['coast', '海沿い'],
  ]);
  assert.equal(stack.byKind.group.instanceList.find((one) => one.name === 'off').state, 'disabled');
});

test('the basis: the top-most enabled one; the ones below are overridden', () => {
  const stack = shikuchosonStackBuild([
    instanceOf('basis', 'example', 'chiiki', { municipalityList: [{ id: '01100' }, { id: '01101' }] }),
    instanceOf('basis', 'playground', 'small', { municipalityList: [{ id: '13101' }] }),
  ], rank);
  assert.deepEqual(stateList(stack, 'basis'), ['basis.example.chiiki:overridden', 'basis.playground.small:in-effect']);
  assert.equal(stack.byKind.basis.effective.instanceKey, 'basis.playground.small');
  assert.deepEqual(stack.byKind.basis.effective.municipalityList, [{ id: '13101' }]);
  const none = shikuchosonStackBuild([], rank);
  assert.deepEqual(none.byKind.basis.effective, { instanceKey: '', municipalityList: [], source: null, generatedAt: '' });
});

test('an instance being read, or that cannot be read, gives nothing and says so', () => {
  const stack = shikuchosonStackBuild([
    instanceOf('name-alias', 'example', 'reading', null, { status: 'loading' }),
    instanceOf('name-alias', 'example', 'broken', null, { status: 'error', message: 'no such item' }),
    instanceOf('name-alias', 'example', 'not-mapping', ['x']),
  ], rank);
  const byName = Object.fromEntries(stack.byKind['name-alias'].instanceList.map((one) => [one.name, one]));
  assert.equal(byName.reading.state, 'loading');
  assert.equal(byName.broken.state, 'unread');
  assert.equal(byName.broken.stateText, 'no such item');
  assert.equal(byName['not-mapping'].state, 'unread');
  assert.equal(byName['not-mapping'].stateText, 'its data is not a mapping');
  assert.deepEqual(stack.byKind['name-alias'].effective.entryList, []);
});
