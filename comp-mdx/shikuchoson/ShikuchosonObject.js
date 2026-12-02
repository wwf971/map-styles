import { parseDocument } from 'yaml';
import {
  SHIKUCHOSON_KIND_BASIS,
  SHIKUCHOSON_KIND_GROUP,
  SHIKUCHOSON_KIND_NAME_ALIAS,
  shikuchosonInstanceKeyBuild,
  shikuchosonInstanceNameFree,
  shikuchosonInstanceNameOf,
  shikuchosonInstancePathBuild,
  shikuchosonPartKindList,
  shikuchosonPartitionRankBuild,
  shikuchosonStackBuild,
} from './ShikuchosonStack.js';

// The parts of a Japanese area selector as items of its frontend object (doc/shikuchoson.md#parts-and-plugins):
// reading them through the api of a mode (config.objectFrontend), stacking them (ShikuchosonStack.js),
// and the writes the mode Contents offers. A write changes the text of an item where it must and
// nothing else of it: a key of the envelope is set in place (its comments and layout kept), never
// the whole data written anew.

// every instance of every part kind, read (loaded on demand by the api):
// [{ kind, partition, key, name, status, data, message, problemList, asset }]
export function shikuchosonInstanceListRead(service) {
  const instanceList = [];
  for (const { kind } of shikuchosonPartKindList) {
    for (const asset of service?.assetList(kind) ?? []) {
      if (asset.status === 'deleted') continue;
      const read = service.assetDataGet(asset.key);
      instanceList.push({
        kind,
        partition: asset.partition ?? '',
        key: asset.key,
        name: shikuchosonInstanceNameOf(asset),
        status: read.status,
        data: read.status === 'done' ? read.data : null,
        message: read.message ?? '',
        problemList: read.kindProblemList ?? [],
        asset,
      });
    }
  }
  return instanceList;
}

// the partitions of the object as the mode lists them: { id, label, isGitIgnored, isDefault }
export function shikuchosonPartitionListGet(service) {
  return (service?.partitionList ?? []).map((one) => ({
    id: one.id,
    label: one.label || one.id,
    isGitIgnored: one.isGitIgnored === true,
    isDefault: one.isDefault === true,
    isDeclared: one.isDeclared !== false,
  }));
}

// the stack of the object: { byKind, instanceList, partitionRankList }; instanceList: every instance
// as its stack placed it (envelope, state), the kinds one after the other
export function shikuchosonStackOf(service) {
  const instanceReadList = shikuchosonInstanceListRead(service);
  const partitionDeclaredList = shikuchosonPartitionListGet(service).filter((one) => one.isDeclared).map((one) => one.id);
  const partitionOrder = service?.object?.metadata?.partitionOrder ?? [];
  const partitionRankList = shikuchosonPartitionRankBuild(partitionDeclaredList, partitionOrder, instanceReadList.map((one) => one.partition));
  const { byKind } = shikuchosonStackBuild(instanceReadList, partitionRankList);
  return { byKind, instanceList: Object.values(byKind).flatMap((one) => one.instanceList), partitionRankList };
}

// a text naming what is in effect: the same as long as the same instances, with the same data,
// are in effect (the api gives the same data object back for the same text of an item)
const dataIdByObject = new WeakMap();
let dataIdNext = 1;
function dataIdOf(data) {
  if (!data || typeof data !== 'object') return 0;
  if (!dataIdByObject.has(data)) dataIdByObject.set(data, dataIdNext++);
  return dataIdByObject.get(data);
}

export function shikuchosonEffectiveSignature(stack) {
  return shikuchosonPartKindList
    .map(({ kind }) => stack.byKind[kind].instanceList
      .filter((one) => one.state === 'in-effect')
      .map((one) => `${one.key}#${dataIdOf(one.data)}`)
      .join(','))
    .join('|');
}

// what the selector reads from the stack (StoreMunicipality.partDataSet)
export function shikuchosonPartDataOf(stack) {
  return {
    municipalityList: stack.byKind[SHIKUCHOSON_KIND_BASIS].effective.municipalityList,
    nameTextById: stack.byKind[SHIKUCHOSON_KIND_NAME_ALIAS].effective.nameTextById,
    filterList: stack.byKind[SHIKUCHOSON_KIND_GROUP].effective.filterList,
  };
}

// where an instance goes, said before it is made: its folder, and whether git keeps it
export function shikuchosonPartitionPlaceText(partition, kind) {
  if (!partition) return '';
  return `item/${partition.id}/${kind}/, ${partition.isGitIgnored ? 'kept out of git' : 'tracked by git'}`;
}

// ---------- the text of an instance ----------

function langOf(instance) {
  const lang = instance?.asset?.item?.lang ?? instance?.asset?.lang ?? '';
  if (lang) return lang;
  return instance?.kind === SHIKUCHOSON_KIND_BASIS ? 'json' : 'yaml';
}

// keys of the envelope set in a text, the rest of it as it was: yaml in place (comments kept),
// json written again in the layout of the instances (one entry of a list per line)
export function shikuchosonTextEnvelopeSet(text, lang, patch) {
  if (lang === 'json') {
    const data = JSON.parse(text);
    return shikuchosonJsonTextBuild({ ...data, ...patch });
  }
  const document = parseDocument(text);
  for (const [key, value] of Object.entries(patch)) document.set(key, value);
  return document.toString({ flowCollectionPadding: false });
}

// json of an instance: a key a line, a list of mappings an entry a line (a basis of 1917
// municipalities stays readable in a diff)
export function shikuchosonJsonTextBuild(data) {
  const lineList = Object.entries(data).map(([key, value]) => {
    const keyText = JSON.stringify(key);
    if (Array.isArray(value) && value.some((entry) => entry && typeof entry === 'object')) {
      if (value.length === 0) return `  ${keyText}: []`;
      return `  ${keyText}: [\n${value.map((entry) => `    ${JSON.stringify(entry)}`).join(',\n')}\n  ]`;
    }
    return `  ${keyText}: ${JSON.stringify(value)}`;
  });
  return `{\n${lineList.join(',\n')}\n}\n`;
}

// the text of an instance as it is now ('' when it is not read)
export function shikuchosonInstanceTextGet(service, instance) {
  const read = service.assetTextGet(instance.key);
  return read.status === 'done' ? read.text : '';
}

// a new instance of a kind: one example entry in it, so its place shows what it holds
const instanceTextNewByKind = {
  [SHIKUCHOSON_KIND_NAME_ALIAS]: (label, order) => [
    `label: ${label}`,
    `order: ${order}`,
    'isDisabled: false',
    'entryList:',
    '  - { municipalityId: "13101", nameList: [千代田] }   # 東京都千代田区: found by 千代田 alone',
    '',
  ].join('\n'),
  [SHIKUCHOSON_KIND_GROUP]: (label, order) => [
    `label: ${label}`,
    `order: ${order}`,
    'isDisabled: false',
    'groupList:',
    '  - { id: tokyo-center, label: 都心, regionLabel: 関東, prefectureLabel: 東京都, municipalityIdList: ["13101", "13102", "13103"] }',
    '',
  ].join('\n'),
};

export function shikuchosonInstanceIsCreatable(kind) {
  return Boolean(instanceTextNewByKind[kind]);
}

// ---------- writes: each answers { code, message, data? } ----------

function orderTopOf(stack, kind, partition) {
  const orderList = stack.byKind[kind].instanceList.filter((one) => one.partition === partition).map((one) => one.envelope.order);
  return orderList.length ? Math.max(...orderList) + 10 : 0;
}

// a new instance of a kind in a partition, on top of what the partition has of the kind
export async function shikuchosonInstanceCreate(service, stack, kind, partition) {
  const textBuild = instanceTextNewByKind[kind];
  if (!textBuild) return { code: -1, message: `a new ${kind} is made by copying one` };
  const name = shikuchosonInstanceNameFree(stack.instanceList, kind, partition, 'mine');
  const label = kind === SHIKUCHOSON_KIND_GROUP ? 'New groups' : 'New name aliases';
  return service.assetCreate({
    key: shikuchosonInstanceKeyBuild(kind, partition, name),
    kind,
    name: label,
    pathList: [shikuchosonInstancePathBuild(kind, partition, name)],
    partition,
    lang: 'yaml',
    text: textBuild(label, orderTopOf(stack, kind, partition)),
  });
}

// a copy of an instance in another partition under the same name: ranked higher, it shadows the
// one copied, which stays as it is
export async function shikuchosonInstanceCopy(service, stack, instance, partition) {
  const text = shikuchosonInstanceTextGet(service, instance);
  if (!text) return { code: -1, message: 'the instance is not read yet' };
  const isTaken = stack.instanceList.some((one) => one.kind === instance.kind && one.partition === partition && one.name === instance.name);
  if (isTaken) return { code: -1, message: `${partition} has an instance named ${instance.name} already` };
  return service.assetCreate({
    key: shikuchosonInstanceKeyBuild(instance.kind, partition, instance.name),
    kind: instance.kind,
    name: instance.asset?.name || instance.envelope.label || instance.name,
    pathList: [shikuchosonInstancePathBuild(instance.kind, partition, instance.name)],
    partition,
    lang: langOf(instance),
    text,
  });
}

// keys of the envelope of an instance written (isDisabled, order, label)
export async function shikuchosonInstanceEnvelopeWrite(service, instance, patch) {
  const text = shikuchosonInstanceTextGet(service, instance);
  if (!text) return { code: -1, message: 'the instance is not read yet' };
  let textNext;
  try {
    textNext = shikuchosonTextEnvelopeSet(text, langOf(instance), patch);
  } catch (error) {
    return { code: -1, message: `its text cannot be read: ${error.message}` };
  }
  return service.assetWrite(instance.key, textNext);
}

// an instance moved one step up or down among those of its kind in its partition: the orders of
// that partition numbered again by tens, only the instances whose order changes written
export async function shikuchosonInstanceMove(service, stack, instance, direction) {
  const list = stack.byKind[instance.kind].instanceList.filter((one) => one.partition === instance.partition && one.state !== 'shadowed');
  const index = list.findIndex((one) => one.key === instance.key);
  const indexTo = direction === 'up' ? index + 1 : index - 1;
  if (index < 0 || indexTo < 0 || indexTo >= list.length) return { code: -1, message: 'it is at the end of its partition' };
  const listNext = [...list];
  [listNext[index], listNext[indexTo]] = [listNext[indexTo], listNext[index]];
  for (const [position, one] of listNext.entries()) {
    const order = (position + 1) * 10;
    if (one.envelope.order === order) continue;
    const result = await shikuchosonInstanceEnvelopeWrite(service, one, { order });
    if (result.code !== 0) return result;
  }
  return { code: 0, message: '' };
}

// the whole text of an instance written (the edit dialog); checked as yaml or json first
export async function shikuchosonInstanceTextWrite(service, instance, text) {
  try {
    if (langOf(instance) === 'json') JSON.parse(text);
    else {
      const document = parseDocument(text);
      if (document.errors.length > 0) throw new Error(document.errors[0].message);
    }
  } catch (error) {
    return { code: -1, message: `not written: ${error.message}` };
  }
  return service.assetWrite(instance.key, text);
}

export async function shikuchosonInstanceRemove(service, instance) {
  return service.assetRemove(instance.key);
}
