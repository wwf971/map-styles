import { prefectureRegionByLabel } from './prefectureRegionConfig.js';
import {
  SHIKUCHOSON_KIND_BASIS,
  SHIKUCHOSON_KIND_GROUP,
  SHIKUCHOSON_KIND_NAME_ALIAS,
  shikuchosonPartKindGet,
} from './ShikuchosonStack.js';

// The places of the mode Contents (ShikuchosonContents.jsx, doc/shikuchoson.md#the-mode-contents),
// walked by the path bar of react-doc's package cloud-dev-vis (PathNav.js: a path-based view). A
// place is a part of the object as the selector sees it, or one instance of it; the instances keep
// their own asset paths (/example/name-alias/kana-kanji), which each instance place shows:
//
//   /                              the parts of the object at a glance
//   /municipality                  the municipalities in effect, by prefecture
//   /municipality/{code}           those of one prefecture (13: 東京都), with their other names and groups
//   /name-alias                    the municipalities found by other names, and the stack of name aliases
//   /name-alias/{name}             one instance (the one standing, and the ones it shadows)
//   /group, /group/{name}          the special filters and their stack; one instance
//   /basis, /basis/{name}          the lists of municipalities and their stack; one instance
//   /map, /map/{key}               the block maps of the object; one map
//
// A provider of a path-based view: { root, labelGet, childListGet, isFound }, and placeGet(path):
// what a place is ({ kind, path, label, ... }), null for a path that names none.

export const SHIKUCHOSON_CONTENTS_ROOT = '/';
export const SHIKUCHOSON_CONTENTS_MUNICIPALITY = '/municipality';
export const SHIKUCHOSON_CONTENTS_MAP = '/map';

// the part kinds in the order of the top: the list asked for most first
const partKindOrder = [SHIKUCHOSON_KIND_NAME_ALIAS, SHIKUCHOSON_KIND_GROUP, SHIKUCHOSON_KIND_BASIS];

// stack: shikuchosonStackOf(service); objectName: the words of the root;
// mapList: [{ key, name, partition }]; prefectureSourceList: [[code, name, reading, kindWord]]
export function shikuchosonContentsTreeBuild({ stack, objectName = '', mapList = [], prefectureSourceList = [] }) {
  const placeByPath = new Map();
  const childPathListByPath = new Map();
  const add = (parentPath, place) => {
    placeByPath.set(place.path, place);
    if (parentPath === null) return;
    if (!childPathListByPath.has(parentPath)) childPathListByPath.set(parentPath, []);
    childPathListByPath.get(parentPath).push(place.path);
  };

  add(null, { kind: 'root', path: SHIKUCHOSON_CONTENTS_ROOT, label: objectName || 'Japanese areas' });

  // the municipalities in effect, by prefecture
  const basis = stack.byKind[SHIKUCHOSON_KIND_BASIS].effective;
  const nameAlias = stack.byKind[SHIKUCHOSON_KIND_NAME_ALIAS].effective;
  const groupFilterList = stack.byKind[SHIKUCHOSON_KIND_GROUP].effective.filterList;
  const municipalityIndex = shikuchosonMunicipalityIndexBuild(basis.municipalityList, prefectureSourceList);
  add(SHIKUCHOSON_CONTENTS_ROOT, {
    kind: 'municipality',
    path: SHIKUCHOSON_CONTENTS_MUNICIPALITY,
    label: 'Municipalities',
    description: `${basis.municipalityList.length} in effect`,
  });
  for (const prefecture of municipalityIndex.prefectureList) {
    if (prefecture.municipalityList.length === 0) continue;
    add(SHIKUCHOSON_CONTENTS_MUNICIPALITY, {
      kind: 'prefecture',
      path: `${SHIKUCHOSON_CONTENTS_MUNICIPALITY}/${prefecture.code}`,
      label: prefecture.name,
      description: `${prefecture.municipalityList.length}`,
      prefecture,
    });
  }

  // a stack per part kind, and its instances by name
  for (const kind of partKindOrder) {
    const partKind = shikuchosonPartKindGet(kind);
    const stackOfKind = stack.byKind[kind];
    const pathKind = `/${kind}`;
    add(SHIKUCHOSON_CONTENTS_ROOT, {
      kind: 'stack',
      path: pathKind,
      label: partKind.label,
      description: stackDescriptionOf(kind, stackOfKind),
      partKind,
    });
    const nameList = [];
    for (const instance of stackOfKind.instanceList) if (!nameList.includes(instance.name)) nameList.push(instance.name);
    for (const name of nameList) {
      const copyList = stackOfKind.instanceList.filter((one) => one.name === name);
      const standing = copyList.find((one) => one.state !== 'shadowed') ?? copyList[copyList.length - 1];
      add(pathKind, {
        kind: 'instance',
        path: `${pathKind}/${name}`,
        label: standing.envelope.label || standing.asset?.name || name,
        description: standing.stateText,
        partKind,
        name,
        instance: standing,
        shadowedList: copyList.filter((one) => one !== standing),
      });
    }
  }

  add(SHIKUCHOSON_CONTENTS_ROOT, { kind: 'map-list', path: SHIKUCHOSON_CONTENTS_MAP, label: 'Maps', description: `${mapList.length}` });
  for (const map of mapList) {
    add(SHIKUCHOSON_CONTENTS_MAP, { kind: 'map', path: `${SHIKUCHOSON_CONTENTS_MAP}/${map.key}`, label: map.name || map.key, map });
  }

  const childListGet = (path) => (childPathListByPath.get(path) ?? []).map((childPath) => {
    const place = placeByPath.get(childPath);
    return { path: childPath, label: place.label, description: place.description };
  });
  return {
    root: SHIKUCHOSON_CONTENTS_ROOT,
    labelGet: (path) => placeByPath.get(path)?.label ?? String(path).split('/').filter(Boolean).pop() ?? '',
    childListGet,
    isFound: (path) => placeByPath.has(path),
    placeGet: (path) => placeByPath.get(path) ?? null,
    municipalityIndex,
    nameAlias,
    groupFilterList,
  };
}

function stackDescriptionOf(kind, stackOfKind) {
  const countInEffect = stackOfKind.instanceList.filter((one) => one.state === 'in-effect').length;
  const countAll = stackOfKind.instanceList.length;
  if (kind === SHIKUCHOSON_KIND_NAME_ALIAS) return `${stackOfKind.effective.entryList.length} municipalities, ${countInEffect} of ${countAll} in effect`;
  if (kind === SHIKUCHOSON_KIND_GROUP) return `${stackOfKind.effective.filterList.length} filters, ${countInEffect} of ${countAll} in effect`;
  return `${countInEffect} of ${countAll} in effect`;
}

// the municipalities of a basis by id and by prefecture (the first two digits of the code):
// { byId: Map, prefectureList: [{ code, name, regionLabel, municipalityList }] }
export function shikuchosonMunicipalityIndexBuild(municipalityList = [], prefectureSourceList = []) {
  const byId = new Map();
  const prefectureByCode = new Map(prefectureSourceList.map(([code, name]) => [code, {
    code,
    name,
    regionLabel: prefectureRegionByLabel[name.replace(/[都道府県]$/, '')]?.label
      ?? prefectureRegionByLabel[name]?.label ?? '',
    municipalityList: [],
  }]));
  for (const municipality of municipalityList) {
    const id = String(municipality?.id ?? '');
    if (!id) continue;
    byId.set(id, municipality);
    const code = id.slice(0, 2);
    if (!prefectureByCode.has(code)) prefectureByCode.set(code, { code, name: code, regionLabel: '', municipalityList: [] });
    prefectureByCode.get(code).municipalityList.push(municipality);
  }
  return { byId, prefectureList: [...prefectureByCode.values()] };
}
