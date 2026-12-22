// The parts of a Japanese area selector kept as data of its object (doc/shikuchoson.md#parts-and-plugins),
// stacked as config layers are (react-doc: package/app-config/doc/README.md#the-stack). Pure: the
// selector, the mode Contents and the tests read the same rules.
//
//   part kind       what its data is                         how its instances combine
//   basis           the list of municipalities               the top-most enabled one is the basis
//   name-alias      other names a municipality is found by   every enabled one adds its names
//   (plugin)        (kana names written in kanji: むつ市 陸奥市)
//   group           a special filter (政令指定都市): groups    every enabled one is a filter, in stack
//   (plugin)        of municipalities                        order (the order of the filter buttons)
//
// An instance is one data item of a part kind: an envelope said the same for every kind, and the
// data of its kind beside it:
//
//   label: 漢字表記             for people
//   description: …
//   order: 0                   within its partition: a lower order is lower in the stack
//   isDisabled: false          a disabled instance gives nothing
//   entryList: [ … ]           the data of its kind (municipalityList, entryList, groupList)
//
// The stack of a kind, bottom first:
//   1. an instance is named by the last segment of its path (/example/name-alias/kana-kanji: kana-kanji);
//      in a partition ranked higher, an instance of the same name SHADOWS the one below: only the
//      highest stands (a copy in playground changes, or disables, the tracked one without touching it)
//   2. the standing instances are ranked by partition (entry metadata partitionOrder, else the order
//      the type declares its partitions: example, then real, then playground), then order, then name
//   3. the enabled ones that could be read take effect, as their kind combines them

export const SHIKUCHOSON_KIND_BASIS = 'basis';
export const SHIKUCHOSON_KIND_NAME_ALIAS = 'name-alias';
export const SHIKUCHOSON_KIND_GROUP = 'group';

// the part kinds, in the order the mode Contents lists them. isPlugin: it changes or adds to what
// the selector does with the basis; the basis itself is not a plugin
export const shikuchosonPartKindList = Object.freeze([
  {
    kind: SHIKUCHOSON_KIND_BASIS,
    label: 'Basis',
    labelPlural: 'Bases',
    description: 'the list of municipalities the selector starts from',
    isPlugin: false,
    combineText: 'the top-most enabled one is the basis',
  },
  {
    kind: SHIKUCHOSON_KIND_NAME_ALIAS,
    label: 'Name aliases',
    labelPlural: 'Name aliases',
    description: 'other names a municipality is found by, such as the kanji of a name written in kana (むつ市: 陸奥市)',
    isPlugin: true,
    combineText: 'every enabled one adds its names',
  },
  {
    kind: SHIKUCHOSON_KIND_GROUP,
    label: 'Groups',
    labelPlural: 'Groups',
    description: 'special filters of the municipality selector, each a set of groups of municipalities (政令指定都市)',
    isPlugin: true,
    combineText: 'every enabled one is a filter, in stack order',
  },
]);

export function shikuchosonPartKindGet(kind) {
  return shikuchosonPartKindList.find((one) => one.kind === kind) ?? null;
}

// the name of an instance: the last segment of its first path, else of its key
export function shikuchosonInstanceNameOf(asset) {
  const path = (asset?.pathList ?? [])[0] ?? '';
  const segment = String(path).split('/').filter(Boolean).pop();
  if (segment) return segment;
  return String(asset?.key ?? '').split('.').pop() ?? '';
}

// the key and the path of an instance: one name per partition and kind
export function shikuchosonInstanceKeyBuild(kind, partition, name) {
  return [kind, partition, name].filter(Boolean).join('.');
}

export function shikuchosonInstancePathBuild(kind, partition, name) {
  return `${partition ? `/${partition}` : ''}/${kind}/${name}`;
}

// a name free for a new instance of a kind in a partition: the base itself, else base-2, base-3, …
export function shikuchosonInstanceNameFree(instanceList, kind, partition, base) {
  const segment = String(base ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || kind;
  const taken = new Set(instanceList.filter((one) => one.kind === kind && one.partition === partition).map((one) => one.name));
  for (let index = 1; ; index += 1) {
    const name = index === 1 ? segment : `${segment}-${index}`;
    if (!taken.has(name)) return name;
  }
}

// the rank of every partition, lowest first: partitionOrder (the object's metadata) when given,
// then the declared partitions it does not name, in their order, then any other alphabetically
export function shikuchosonPartitionRankBuild(partitionDeclaredList = [], partitionOrder = [], partitionPresentList = []) {
  const idList = [];
  const add = (id) => { if (id && !idList.includes(id)) idList.push(id); };
  (Array.isArray(partitionOrder) ? partitionOrder : []).forEach(add);
  partitionDeclaredList.forEach(add);
  [...partitionPresentList].filter((id) => !idList.includes(id)).sort().forEach(add);
  return idList;
}

// the envelope of an instance, read from its data; problems said, never thrown
//   -> { isMapping, label, description, order, isDisabled, problemList }
export function shikuchosonInstanceEnvelopeRead(data) {
  const problemList = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { isMapping: false, label: '', description: '', order: 0, isDisabled: false, problemList: ['its data is not a mapping'] };
  }
  const order = Number(data.order ?? 0);
  if (!Number.isFinite(order)) problemList.push('order is not a number');
  return {
    isMapping: true,
    label: typeof data.label === 'string' ? data.label : '',
    description: typeof data.description === 'string' ? data.description : '',
    order: Number.isFinite(order) ? order : 0,
    isDisabled: data.isDisabled === true,
    problemList,
  };
}

// instanceList: [{ kind, partition, key, name, status ('done' | 'loading' | 'error'), data, message }]
// partitionRankList: the partitions, lowest first (shikuchosonPartitionRankBuild)
// -> { byKind: { [kind]: { kind, instanceList, effective } } }
//    instanceList: every instance of the kind in stack order (the shadowed ones under the one
//      standing over them), each with { rank, envelope, state, shadowedByKey, stateText }
//      state: in-effect | overridden (a basis below the top-most) | disabled | shadowed | loading | unread
//    effective: what the kind gives (shikuchosonEffectiveBuild)
export function shikuchosonStackBuild(instanceList = [], partitionRankList = []) {
  const rankOf = (partition) => {
    const index = partitionRankList.indexOf(partition);
    return index < 0 ? partitionRankList.length : index;
  };
  const byKind = {};
  for (const partKind of shikuchosonPartKindList) {
    const ofKind = instanceList
      .filter((one) => one.kind === partKind.kind)
      .map((one) => ({ ...one, rank: rankOf(one.partition), envelope: shikuchosonInstanceEnvelopeRead(one.data) }));
    // shadowing: per name, the instance of the highest partition stands
    const standingByName = new Map();
    for (const one of ofKind) {
      const standing = standingByName.get(one.name);
      if (!standing || one.rank > standing.rank) standingByName.set(one.name, one);
    }
    const sorted = [...ofKind].sort((a, b) => {
      const standingA = standingByName.get(a.name);
      const standingB = standingByName.get(b.name);
      // a shadowed instance stands just below the one shadowing it
      if (standingA !== standingB) return instanceCompare(standingA, standingB);
      return a.rank - b.rank;
    });
    const stackList = sorted.map((one) => {
      const standing = standingByName.get(one.name);
      if (standing !== one) {
        return { ...one, state: 'shadowed', shadowedByKey: standing.key, stateText: `shadowed by the one in ${standing.partition}` };
      }
      if (one.status === 'loading') return { ...one, state: 'loading', stateText: 'being read' };
      if (one.status !== 'done') return { ...one, state: 'unread', stateText: one.message || 'cannot be read' };
      if (!one.envelope.isMapping) return { ...one, state: 'unread', stateText: one.envelope.problemList[0] };
      if (one.envelope.isDisabled) return { ...one, state: 'disabled', stateText: 'disabled' };
      return { ...one, state: 'in-effect', stateText: 'in effect' };
    });
    // a basis: only the top-most enabled one is in effect
    if (partKind.kind === SHIKUCHOSON_KIND_BASIS) {
      const topIndex = stackList.map((one) => one.state).lastIndexOf('in-effect');
      stackList.forEach((one, index) => {
        if (one.state === 'in-effect' && index !== topIndex) {
          stackList[index] = { ...one, state: 'overridden', stateText: `overridden by ${stackList[topIndex].key}` };
        }
      });
    }
    byKind[partKind.kind] = {
      kind: partKind.kind,
      instanceList: stackList,
      effective: shikuchosonEffectiveBuild(partKind.kind, stackList.filter((one) => one.state === 'in-effect')),
    };
  }
  return { byKind };
}

function instanceCompare(a, b) {
  if (a.rank !== b.rank) return a.rank - b.rank;
  if (a.envelope.order !== b.envelope.order) return a.envelope.order - b.envelope.order;
  return String(a.name).localeCompare(String(b.name));
}

// what the instances in effect of a kind give, bottom first:
//   basis       { instanceKey, municipalityList: [{ id, displayName, kind, searchText }], source, generatedAt }
//               (an empty list and instanceKey '' without a basis)
//   name-alias  { entryList: [{ municipalityId, nameList: [{ name, instanceKey }] }], nameTextById: { id: '陸奥市 …' } }
//               names of every instance, lower ones first, each once
//   group       { filterList: [{ id, label, instanceKey, groupList: [{ id, label, regionLabel, prefectureLabel,
//               municipalityIdList }] }] }: one filter per instance, its id the instance's name
export function shikuchosonEffectiveBuild(kind, inEffectList) {
  if (kind === SHIKUCHOSON_KIND_BASIS) {
    const top = inEffectList[inEffectList.length - 1];
    const municipalityList = Array.isArray(top?.data?.municipalityList) ? top.data.municipalityList : [];
    return {
      instanceKey: top?.key ?? '',
      municipalityList,
      source: top?.data?.source ?? null,
      generatedAt: top?.data?.generatedAt ?? '',
    };
  }
  if (kind === SHIKUCHOSON_KIND_NAME_ALIAS) {
    const entryById = new Map();
    for (const instance of inEffectList) {
      for (const entry of Array.isArray(instance.data?.entryList) ? instance.data.entryList : []) {
        const municipalityId = String(entry?.municipalityId ?? '');
        if (!municipalityId) continue;
        if (!entryById.has(municipalityId)) entryById.set(municipalityId, { municipalityId, nameList: [] });
        const target = entryById.get(municipalityId);
        for (const name of Array.isArray(entry.nameList) ? entry.nameList : []) {
          const nameText = String(name ?? '').trim();
          if (nameText && !target.nameList.some((one) => one.name === nameText)) target.nameList.push({ name: nameText, instanceKey: instance.key });
        }
      }
    }
    const entryList = [...entryById.values()].filter((entry) => entry.nameList.length > 0);
    return {
      entryList,
      nameTextById: Object.fromEntries(entryList.map((entry) => [entry.municipalityId, entry.nameList.map((one) => one.name).join(' ')])),
    };
  }
  if (kind === SHIKUCHOSON_KIND_GROUP) {
    return {
      filterList: inEffectList.map((instance) => ({
        id: instance.name,
        label: instance.envelope.label || instance.name,
        instanceKey: instance.key,
        groupList: (Array.isArray(instance.data?.groupList) ? instance.data.groupList : [])
          .filter((group) => group && Array.isArray(group.municipalityIdList)),
      })),
    };
  }
  return {};
}
