import React, { useLayoutEffect, useRef, useState } from 'react';
import { makeAutoObservable, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';
import { ArrowDown, ArrowUp, Copy, FileUp, House, Pencil, Plus, Trash2 } from 'lucide-react';
import { PanelPopup, useCompStateStore } from '@wwf971/react-doc';
import { FolderView } from '@wwf971/react-comp-misc';
import { PathNavStore, pathNavBuild } from '@react-doc-package/cloud-dev-vis/comp-mdx/card-diagram-switch/PathNav.js';
import { PathNavBar } from '@react-doc-package/cloud-dev-vis/comp-mdx/card-diagram-switch/PathNavBar.jsx';
import { MapBlockObjectView } from '../map-block/MapBlockObjectView.jsx';
import { mapBlockAssetListGet } from '../map-block/MapBlockObject.js';
import { prefectureSourceList } from './storePrefecture.js';
import {
  SHIKUCHOSON_CONTENTS_MUNICIPALITY,
  SHIKUCHOSON_CONTENTS_ROOT,
  shikuchosonContentsTreeBuild,
} from './ShikuchosonContentsTree.js';
import {
  shikuchosonInstanceCopy,
  shikuchosonInstanceCreate,
  shikuchosonInstanceEnvelopeWrite,
  shikuchosonInstanceIsCreatable,
  shikuchosonInstanceMove,
  shikuchosonInstanceRemove,
  shikuchosonInstanceTextGet,
  shikuchosonInstanceTextWrite,
  shikuchosonPartitionListGet,
  shikuchosonPartitionPlaceText,
  shikuchosonStackOf,
} from './ShikuchosonObject.js';
import {
  SHIKUCHOSON_KIND_BASIS,
  SHIKUCHOSON_KIND_GROUP,
  SHIKUCHOSON_KIND_NAME_ALIAS,
  shikuchosonInstanceNameFree,
} from './ShikuchosonStack.js';
import './ShikuchosonContents.css';

// The mode "contents" of a frontend object of the type shikuchoson.jp (doc/shikuchoson.md#the-mode-contents):
// what the object holds, walked by paths. Built of the shared parts, as the mode Documents of the package
// cv is (react-doc AGENTS.md: reuse before building): the path bar is the path-based view of react-doc's
// package cloud-dev-vis (PathNav.js, PathNavBar.jsx), every table the list of react-comp-misc
// (FolderView), the dialog the page's (PanelPopup).
//
//   [← → ↑]  ⌂ › Name aliases › かな書きの名前の漢字表記 ›
//   ┌──────────────────────────────────────────────────────────────┐
//   │ what the place says (its stack, its facts, its tools)          │  the panel keeps its height;
//   │ its table (FolderView): the rest of the panel, its head on top │  the rows scroll inside
//   └──────────────────────────────────────────────────────────────┘
//
// The places are in ShikuchosonContentsTree.js; the stacks in ShikuchosonStack.js. In reading mode
// it only shows; while the document is edited, the stacks are changed here (an instance enabled or
// disabled, moved, copied into playground to be changed there, made, edited, deleted), each control
// saying where it writes and whether git keeps it.
//
//   param.path     the place shown first: / (the parts), /name-alias, /municipality/13, …
//   param.height   the height of the panel under its path bar, in px (560)

const CONTENTS_HEIGHT = 560;
const CONTENTS_HEIGHT_MIN = 240;
const PARTITION_PLAY = 'playground';

// the panel's own state, kept with the block (the document entering or leaving edit mode mounts it
// again, and it is where it was): the place shown and the way there, what is being done, the text
// being edited, the partition a new instance goes to, the instance asked to be deleted, and how each
// table is shown (the widths and the order of its columns, as the reader dragged them)
class ShikuchosonContentsStore {
  status = 'idle';
  message = '';
  isMessageError = false;
  editKey = '';
  editText = '';
  editMessage = '';
  partitionNew = '';
  removeAskKey = '';
  tableViewById = {};

  constructor(path) {
    this.nav = new PathNavStore({ path });
    makeAutoObservable(this, { nav: false }, { autoBind: true });
  }

  messageSet(text, isError = false) {
    this.message = text;
    this.isMessageError = isError;
  }

  // one write at a time; its answer said under the path bar
  async run(textDone, write) {
    if (this.status !== 'idle') return { code: -1, message: 'a write is in progress' };
    this.status = 'busy';
    this.messageSet('');
    let result;
    try {
      result = await write();
    } catch (error) {
      result = { code: -1, message: error.message };
    }
    runInAction(() => {
      this.status = 'idle';
      this.messageSet(result.code === 0 ? textDone : (result.message || 'not written'), result.code !== 0);
    });
    return result;
  }

  editOpen(key, text) {
    this.editKey = key;
    this.editText = text;
    this.editMessage = '';
  }

  editTextSet(text) {
    this.editText = text;
  }

  editClose() {
    this.editKey = '';
    this.editText = '';
    this.editMessage = '';
  }

  editMessageSet(text) {
    this.editMessage = text;
  }

  partitionNewSet(id) {
    this.partitionNew = id;
  }

  removeAsk(key) {
    this.removeAskKey = key;
  }

  // a table's columns as the reader left them: widths by column, and their order
  tableViewGet(tableId) {
    return this.tableViewById[tableId] ?? { widthById: {}, order: [] };
  }

  tableWidthSet(tableId, widthById) {
    this.tableViewById[tableId] = { ...this.tableViewGet(tableId), widthById: { ...widthById } };
  }

  tableOrderSet(tableId, order) {
    this.tableViewById[tableId] = { ...this.tableViewGet(tableId), order: [...order] };
  }
}

export const ShikuchosonContents = observer(function ShikuchosonContents({ data = {}, config = {} }) {
  const service = config.objectFrontend;
  const param = data.param ?? {};
  const store = useCompStateStore(config, 'contents', () => new ShikuchosonContentsStore(typeof param.path === 'string' && param.path ? param.path : SHIKUCHOSON_CONTENTS_ROOT));
  const bodyRef = useRef(null);
  const stack = service ? shikuchosonStackOf(service) : null;
  const tree = stack ? shikuchosonContentsTreeBuild({
    stack,
    objectName: service.object?.name ?? '',
    mapList: mapBlockAssetListGet(service).map((asset) => ({ key: asset.key, name: asset.name, partition: asset.partition })),
    prefectureSourceList,
  }) : null;
  const nav = tree ? pathNavBuild(store.nav, tree) : null;
  const pathCurrent = nav?.pathCurrent ?? SHIKUCHOSON_CONTENTS_ROOT;

  // each place where it was left: back and forward arrive at the scroll they left (a table keeps its own)
  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = store.nav.scrollTopGet(pathCurrent);
  }, [store, pathCurrent]);

  if (!service) return <p className="doc-error">ShikuchosonContents is a mode of a frontend object (ObjectFrontend).</p>;
  const place = tree.placeGet(pathCurrent) ?? tree.placeGet(SHIKUCHOSON_CONTENTS_ROOT);
  const heightParam = Number(param.height);
  const height = Number.isFinite(heightParam) && heightParam >= CONTENTS_HEIGHT_MIN ? heightParam : CONTENTS_HEIGHT;
  const partitionList = shikuchosonPartitionListGet(service);
  const context = {
    service,
    config,
    store,
    stack,
    tree,
    partitionList,
    pathCurrent: place.path,
    isEditing: service.docState?.isEditing === true,
    go: (path) => nav.pathSet(path),
    // to a place a write has just made: taken before the tree knows it, shown once it does (until
    // then the place above it is shown)
    goMade: (path) => store.nav.go(nav.pathCurrent, path),
    writeReasonGet: (partition) => (service.isEditable ? (service.partitionWriteUnavailableReasonGet?.(partition) ?? '') : service.editUnavailableReason),
  };

  return (
    <div className="shikuchoson-contents not-prose" style={{ height }}>
      <PathNavBar nav={nav} label="Path of the parts" rootIcon={House} className="shikuchoson-contents-bar" />
      {store.message ? (
        <div className={`shikuchoson-contents-message ${store.isMessageError ? 'is-error' : ''}`} role="status">{store.message}</div>
      ) : null}
      <div
        className="shikuchoson-contents-body"
        ref={bodyRef}
        data-place={place.kind}
        onScroll={(event) => store.nav.scrollTopSet(pathCurrent, event.currentTarget.scrollTop)}
      >
        <PlaceView place={place} context={context} />
      </div>
      <InstanceTextPopup context={context} />
    </div>
  );
});

const PlaceView = observer(function PlaceView({ place, context }) {
  if (place.kind === 'root') return <RootView context={context} />;
  if (place.kind === 'municipality') return <MunicipalityView context={context} />;
  if (place.kind === 'prefecture') return <PrefectureView place={place} context={context} />;
  if (place.kind === 'stack') return <StackView place={place} context={context} />;
  if (place.kind === 'instance') return <InstanceView place={place} context={context} />;
  if (place.kind === 'map-list') return <MapListView context={context} />;
  if (place.kind === 'map') {
    return (
      <div className="shikuchoson-contents-map">
        <MapBlockObjectView data={{ param: { map: place.map.key, interaction: 'select' } }} config={context.config} />
      </div>
    );
  }
  return null;
});

// ---------- the tables: the list of react-comp-misc ----------

// a table of the panel: FolderView of react-comp-misc, drawn as the mode Documents of the package cv
// draws its tables (its config, a cell component asking its row, its look restyled in
// ShikuchosonContents.css). Never a <table> of the mode's own.
//
//   tableId      the table's name in the panel's store: its column widths and order are kept by it
//   columnList   [{ id, label, width, minWidth?, align? }], in their default order
//   rowList      [{ id, className?, ... }]: what cellRender reads
//   cellRender   (row, colId) => node
//   isFill       it takes the room the place leaves below what it says, its head staying on top
//                while its rows scroll inside (bodyHeight, measured before the browser paints);
//                else it is as tall as its rows
const ContentsTable = observer(function ContentsTable({ tableId, columnList, rowList, cellRender, context, isFill = false, emptyText = '' }) {
  const { store } = context;
  const wrapRef = useRef(null);
  const [bodyHeight, bodyHeightSet] = useState(0);
  useLayoutEffect(() => {
    const element = wrapRef.current;
    if (!isFill || !element) return undefined;
    const measure = () => bodyHeightSet(Math.max(80, Math.floor(element.clientHeight)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isFill]);
  const isShown = !isFill || bodyHeight > 0;
  // the rows of a filled table where they were scrolled, per place
  const scrollKey = `${context.pathCurrent}#${tableId}`;
  useLayoutEffect(() => {
    const scroller = wrapRef.current?.querySelector('.folder-view-switcher-content');
    if (!isFill || !scroller) return undefined;
    scroller.scrollTop = store.nav.scrollTopGet(scrollKey);
    const onScroll = () => store.nav.scrollTopSet(scrollKey, scroller.scrollTop);
    scroller.addEventListener('scroll', onScroll);
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [isFill, isShown, scrollKey, store]);

  const view = store.tableViewGet(tableId);
  const columnIdList = columnList.map((column) => column.id);
  const order = [...view.order.filter((id) => columnIdList.includes(id)), ...columnIdList.filter((id) => !view.order.includes(id))];
  const rowById = new Map(rowList.map((row) => [row.id, row]));
  const folderData = {
    columns: Object.fromEntries(columnList.map((column) => [column.id, { data: column.label, align: column.align ?? 'left' }])),
    colsOrder: order,
    rows: rowList.map((row) => ({ id: row.id, data: {}, rowClassName: row.className ?? '' })),
    rowIdsSelected: [],
    getRowData: (rowId) => ({ row: rowById.get(rowId), cellRender }),
  };
  const folderConfig = {
    colSizeById: Object.fromEntries(columnList.map((column) => [column.id, { width: column.width, minWidth: column.minWidth ?? 48, resizable: true }])),
    colWidthById: Object.fromEntries(columnList.map((column) => [column.id, view.widthById[column.id] ?? column.width])),
    isColReorderAllowed: true,
    isLastColFilled: true,
    isListOnly: true,
    isStatusBarVisible: false,
    selectionMode: 'none',
    ...(isFill ? { bodyHeight } : {}),
    compBodyByColId: contentsCellCompGet,
    colResizeDragMode: 'preview',
    isContextMenuBuiltInDisabled: true,
  };
  const onEvent = async (eventType, eventData) => {
    if (eventType === 'colResize' && eventData?.colWidthByIdNext) store.tableWidthSet(tableId, eventData.colWidthByIdNext);
    else if (eventType === 'colReorder' && eventData?.colsOrderNext) store.tableOrderSet(tableId, eventData.colsOrderNext);
    return { code: 0 };
  };
  return (
    <div ref={wrapRef} className={`shikuchoson-contents-table ${isFill ? 'is-fill' : ''}`}>
      {isShown ? <FolderView data={folderData} config={folderConfig} onEvent={onEvent} /> : null}
      {isShown && rowList.length === 0 && emptyText ? <p className="shikuchoson-contents-note shikuchoson-contents-table-empty">{emptyText}</p> : null}
    </div>
  );
});

// a cell, whatever its column: FolderView asks for a component per column and gets this one, which
// draws its row as the table's cellRender says (getRowData: { row, cellRender })
const ContentsCell = observer(function ContentsCell({ data, colId }) {
  if (!data?.row) return null;
  return data.cellRender(data.row, colId) ?? null;
});
const contentsCellCompGet = () => ContentsCell;

// ---------- the places ----------

function PlaceLink({ path, context, children }) {
  return (
    <button type="button" className="shikuchoson-contents-link" onClick={() => context.go(path)}>
      {children}
    </button>
  );
}

function partitionWordOf(partitionList, id) {
  const partition = partitionList.find((one) => one.id === id);
  if (!partition) return { label: id || '(none)', note: '' };
  return { label: partition.label, note: partition.isGitIgnored ? 'kept out of git' : 'tracked by git' };
}

function PartitionCell({ partition }) {
  return <span title={partition.note}>{partition.label} <span className="shikuchoson-contents-muted">{partition.note}</span></span>;
}

const RootView = observer(function RootView({ context }) {
  const { service, tree, stack, partitionList } = context;
  const countByPartition = new Map();
  for (const instance of stack.instanceList) countByPartition.set(instance.partition, (countByPartition.get(instance.partition) ?? 0) + 1);
  const rowList = tree.childListGet(SHIKUCHOSON_CONTENTS_ROOT).map((child) => ({ id: child.path, ...child }));
  return (
    <div className="shikuchoson-contents-place">
      <div className="shikuchoson-contents-head">
        {service.object?.description ? <p className="shikuchoson-contents-lead">{service.object.description}</p> : null}
        <p className="shikuchoson-contents-note">
          {'Partitions: '}
          {partitionList.map((partition, index) => (
            <span key={partition.id}>
              {index > 0 ? ' · ' : ''}
              <strong>{partition.label}</strong>
              {` (${partition.isGitIgnored ? 'kept out of git' : 'tracked by git'}, ${countByPartition.get(partition.id) ?? 0} instances)`}
            </span>
          ))}
        </p>
      </div>
      <ContentsTable
        tableId="parts"
        isFill
        context={context}
        columnList={[
          { id: 'part', label: 'Part', width: 180 },
          { id: 'effect', label: 'In effect', width: 280 },
          { id: 'path', label: 'Path', width: 160 },
        ]}
        rowList={rowList}
        cellRender={(row, colId) => {
          if (colId === 'part') return <PlaceLink path={row.path} context={context}>{row.label}</PlaceLink>;
          if (colId === 'effect') return row.description;
          if (colId === 'path') return <span className="shikuchoson-contents-muted">{row.path}</span>;
          return null;
        }}
      />
    </div>
  );
});

const MunicipalityView = observer(function MunicipalityView({ context }) {
  const { tree, stack } = context;
  const basis = stack.byKind[SHIKUCHOSON_KIND_BASIS];
  if (!basis.effective.instanceKey) {
    return <p className="shikuchoson-contents-note shikuchoson-contents-pad">No list of municipalities is in effect: see <PlaceLink path="/basis" context={context}>Basis</PlaceLink>.</p>;
  }
  const basisInstance = basis.instanceList.find((one) => one.key === basis.effective.instanceKey);
  const countOf = (prefecture, kind) => prefecture.municipalityList.filter((one) => one.kind === kind).length;
  const rowList = tree.municipalityIndex.prefectureList
    .filter((one) => one.municipalityList.length > 0)
    .map((prefecture) => ({ id: prefecture.code, prefecture }));
  return (
    <div className="shikuchoson-contents-place">
      <div className="shikuchoson-contents-head">
        <p className="shikuchoson-contents-lead">
          {`${basis.effective.municipalityList.length} municipalities, from the basis `}
          <PlaceLink path={`/basis/${basisInstance?.name}`} context={context}>{basisInstance?.envelope.label || basis.effective.instanceKey}</PlaceLink>
          {', with the other names of the name aliases and the groups in effect.'}
        </p>
      </div>
      <ContentsTable
        tableId="prefectures"
        isFill
        context={context}
        columnList={[
          { id: 'region', label: 'Region', width: 130 },
          { id: 'prefecture', label: 'Prefecture', width: 120 },
          { id: 'count', label: 'Municipalities', width: 110, align: 'right' },
          { id: 'city', label: '市', width: 56, align: 'right' },
          { id: 'ward', label: '区', width: 56, align: 'right' },
          { id: 'town', label: '町', width: 56, align: 'right' },
          { id: 'village', label: '村', width: 56, align: 'right' },
        ]}
        rowList={rowList}
        cellRender={({ prefecture }, colId) => {
          if (colId === 'region') return prefecture.regionLabel;
          if (colId === 'prefecture') return <PlaceLink path={`${SHIKUCHOSON_CONTENTS_MUNICIPALITY}/${prefecture.code}`} context={context}>{prefecture.name}</PlaceLink>;
          if (colId === 'count') return prefecture.municipalityList.length;
          return countOf(prefecture, colId);
        }}
      />
    </div>
  );
});

const kindWordByKind = { city: '市', ward: '区', town: '町', village: '村' };

// a municipality's name without its prefecture: 青森県むつ市 -> むつ市
function nameShortOf(municipality, prefectureName) {
  const name = String(municipality?.displayName ?? '');
  return prefectureName && name.startsWith(prefectureName) ? name.slice(prefectureName.length) : name;
}

function NameChipList({ nameList, stack }) {
  const instanceList = stack.byKind[SHIKUCHOSON_KIND_NAME_ALIAS].instanceList;
  return nameList.map((one) => {
    const instance = instanceList.find((candidate) => candidate.key === one.instanceKey);
    return (
      <span key={`${one.name}-${one.instanceKey}`} className="shikuchoson-contents-chip" title={one.instanceKey ? `from ${instance?.envelope.label || one.instanceKey} (${one.instanceKey})` : undefined}>
        {one.name}
      </span>
    );
  });
}

const PrefectureView = observer(function PrefectureView({ place, context }) {
  const { tree, stack } = context;
  const nameListById = new Map(tree.nameAlias.entryList.map((entry) => [entry.municipalityId, entry.nameList]));
  const groupTextListById = new Map();
  for (const filter of tree.groupFilterList) {
    for (const group of filter.groupList) {
      for (const id of group.municipalityIdList) {
        if (!groupTextListById.has(id)) groupTextListById.set(id, []);
        groupTextListById.get(id).push(`${filter.label}: ${group.label}`);
      }
    }
  }
  return (
    <div className="shikuchoson-contents-place">
      <ContentsTable
        tableId="municipalities"
        isFill
        context={context}
        columnList={[
          { id: 'code', label: 'Code', width: 70 },
          { id: 'name', label: 'Name', width: 170 },
          { id: 'kind', label: 'Kind', width: 56 },
          { id: 'alias', label: 'Other names', width: 170 },
          { id: 'group', label: 'Groups', width: 200 },
        ]}
        rowList={place.prefecture.municipalityList.map((municipality) => ({ id: municipality.id, municipality }))}
        cellRender={({ municipality }, colId) => {
          if (colId === 'code') return <span className="shikuchoson-contents-muted">{municipality.id}</span>;
          if (colId === 'name') return nameShortOf(municipality, place.prefecture.name);
          if (colId === 'kind') return kindWordByKind[municipality.kind] ?? municipality.kind;
          if (colId === 'alias') return <NameChipList nameList={nameListById.get(municipality.id) ?? []} stack={stack} />;
          if (colId === 'group') return <span className="shikuchoson-contents-muted">{(groupTextListById.get(municipality.id) ?? []).join(' · ')}</span>;
          return null;
        }}
      />
    </div>
  );
});

// how many entries an instance holds, in the words of its kind
function instanceSizeText(instance) {
  const data = instance.data ?? {};
  const countText = (list, one, many) => {
    const count = Array.isArray(list) ? list.length : 0;
    return `${count} ${count === 1 ? one : many}`;
  };
  if (instance.kind === SHIKUCHOSON_KIND_BASIS) return countText(data.municipalityList, 'municipality', 'municipalities');
  if (instance.kind === SHIKUCHOSON_KIND_NAME_ALIAS) return countText(data.entryList, 'municipality', 'municipalities');
  if (instance.kind === SHIKUCHOSON_KIND_GROUP) return countText(data.groupList, 'group', 'groups');
  return '';
}

// words as a sentence: a capital first, a full stop last
function sentenceOf(text) {
  const words = String(text ?? '');
  return words ? `${words[0].toUpperCase()}${words.slice(1)}.` : '';
}

function partitionPlayGet(partitionList) {
  return partitionList.find((one) => one.id === PARTITION_PLAY) ?? partitionList.find((one) => one.isGitIgnored) ?? null;
}

const StackView = observer(function StackView({ place, context }) {
  const { stack, store, partitionList, isEditing, service } = context;
  const { kind } = place.partKind;
  const stackOfKind = stack.byKind[kind];
  const partitionNew = partitionList.find((one) => one.id === store.partitionNew) ?? partitionPlayGet(partitionList) ?? partitionList[0];
  const isCreatable = shikuchosonInstanceIsCreatable(kind);
  const writeReason = partitionNew ? context.writeReasonGet(partitionNew.id) : 'the object has no partition';
  const create = async () => {
    const name = shikuchosonInstanceNameFree(stack.instanceList, kind, partitionNew.id, 'mine');
    const result = await store.run(`made in ${partitionNew.label}`, () => shikuchosonInstanceCreate(service, stack, kind, partitionNew.id));
    if (result.code === 0) context.goMade(`/${kind}/${name}`);
  };
  return (
    <div className="shikuchoson-contents-place">
      <div className="shikuchoson-contents-head">
        <p className="shikuchoson-contents-lead">
          {`${sentenceOf(place.partKind.description)} `}
          {place.partKind.isPlugin ? `A plugin: ${place.partKind.combineText}. ` : `${sentenceOf(place.partKind.combineText)} `}
          Ranked by partition, then order, then name; a copy of the same name in a higher partition shadows the one below.
        </p>
        {isEditing && isCreatable ? (
          <div className="shikuchoson-contents-tools">
            <button type="button" className="shikuchoson-contents-button" disabled={Boolean(writeReason) || store.status !== 'idle'} title={writeReason || `A new instance: ${shikuchosonPartitionPlaceText(partitionNew, kind)}`} onClick={create}>
              <Plus size={13} /> New
            </button>
            <span className="shikuchoson-contents-muted">in</span>
            {partitionList.map((partition) => (
              <button
                key={partition.id}
                type="button"
                className={`shikuchoson-contents-chip-button ${partition.id === partitionNew?.id ? 'is-active' : ''}`}
                onClick={() => store.partitionNewSet(partition.id)}
              >
                {partition.label}
              </button>
            ))}
            <span className="shikuchoson-contents-muted">{`goes to ${shikuchosonPartitionPlaceText(partitionNew, kind)}`}</span>
          </div>
        ) : null}
        <h4 className="shikuchoson-contents-heading">The stack, the lowest first</h4>
        <StackTable kind={kind} context={context} />
        {kind === SHIKUCHOSON_KIND_NAME_ALIAS ? <h4 className="shikuchoson-contents-heading">{`Found by other names (${context.tree.nameAlias.entryList.length})`}</h4> : null}
        {kind === SHIKUCHOSON_KIND_GROUP ? <h4 className="shikuchoson-contents-heading">{`Filters in effect (${context.tree.groupFilterList.length}), in the order of their buttons`}</h4> : null}
        {kind === SHIKUCHOSON_KIND_BASIS ? <BasisEffectiveView context={context} stackOfKind={stackOfKind} /> : null}
      </div>
      {kind === SHIKUCHOSON_KIND_NAME_ALIAS ? <NameAliasEffectiveTable context={context} /> : null}
      {kind === SHIKUCHOSON_KIND_GROUP ? <GroupEffectiveTable context={context} /> : null}
    </div>
  );
});

// the instances of a kind in stack order, as tall as they are; while the document is edited, the
// buttons of each in a column of their own
const StackTable = observer(function StackTable({ kind, context }) {
  const { stack, partitionList, isEditing } = context;
  const instanceList = stack.byKind[kind].instanceList;
  // as wide as the panel: while the document is edited, the buttons take the place of what it
  // holds (the instance's own place says it)
  const columnList = [
    { id: 'index', label: '#', width: 34, minWidth: 30, align: 'right' },
    { id: 'instance', label: 'Instance', width: isEditing ? 165 : 180 },
    { id: 'partition', label: 'Partition', width: 120 },
    { id: 'order', label: 'Order', width: 54, align: 'right' },
    { id: 'state', label: 'State', width: 145 },
    ...(isEditing ? [{ id: 'change', label: 'Change', width: 100 }] : [{ id: 'holds', label: 'Holds', width: 100 }]),
  ];
  return (
    <ContentsTable
      tableId={`stack-${kind}${isEditing ? '-edit' : ''}`}
      context={context}
      columnList={columnList}
      rowList={instanceList.map((instance, index) => ({ id: instance.key, instance, index, className: `is-state-${instance.state}` }))}
      emptyText="No instance."
      cellRender={({ instance, index }, colId) => {
        if (colId === 'index') return index + 1;
        if (colId === 'instance') {
          return (
            <span>
              <PlaceLink path={`/${kind}/${instance.name}`} context={context}>{instance.envelope.label || instance.asset?.name || instance.name}</PlaceLink>
              {' '}<span className="shikuchoson-contents-muted">{instance.name}</span>
            </span>
          );
        }
        if (colId === 'partition') return <PartitionCell partition={partitionWordOf(partitionList, instance.partition)} />;
        if (colId === 'order') return instance.envelope.order;
        if (colId === 'state') return <span className={`shikuchoson-contents-state is-${instance.state}`}>{instance.stateText}</span>;
        if (colId === 'holds') return <span className="shikuchoson-contents-muted">{instanceSizeText(instance)}</span>;
        if (colId === 'change') return <InstanceRowControls instance={instance} context={context} />;
        return null;
      }}
    />
  );
});

// the buttons of an instance in a row of the stack, in slots of their own (a button absent keeps
// its place, so the columns stand still): enabled, up, down
const InstanceRowControls = observer(function InstanceRowControls({ instance, context }) {
  const { service, stack, store } = context;
  if (instance.state === 'shadowed') return <span className="shikuchoson-contents-muted">change the copy above</span>;
  const writeReason = context.writeReasonGet(instance.partition);
  const isBusy = store.status !== 'idle' || instance.status !== 'done';
  const samePartitionList = stack.byKind[instance.kind].instanceList.filter((one) => one.partition === instance.partition && one.state !== 'shadowed');
  const position = samePartitionList.findIndex((one) => one.key === instance.key);
  const placeText = `writes ${instance.asset?.pathList?.[0] ?? instance.key}`;
  return (
    <span className="shikuchoson-contents-row-controls">
      <label className="shikuchoson-contents-toggle" title={writeReason || `${instance.envelope.isDisabled ? 'Enable' : 'Disable'}: ${placeText}`}>
        <input
          type="checkbox"
          checked={!instance.envelope.isDisabled}
          disabled={Boolean(writeReason) || isBusy}
          onChange={(event) => store.run(event.target.checked ? 'enabled' : 'disabled', () => shikuchosonInstanceEnvelopeWrite(service, instance, { isDisabled: !event.target.checked }))}
        />
      </label>
      <button type="button" className="shikuchoson-contents-icon-button" disabled={Boolean(writeReason) || isBusy || position >= samePartitionList.length - 1} title={writeReason || `Up in its partition: ${placeText}`} onClick={() => store.run('moved up', () => shikuchosonInstanceMove(service, stack, instance, 'up'))}>
        <ArrowUp size={13} />
      </button>
      <button type="button" className="shikuchoson-contents-icon-button" disabled={Boolean(writeReason) || isBusy || position <= 0} title={writeReason || `Down in its partition: ${placeText}`} onClick={() => store.run('moved down', () => shikuchosonInstanceMove(service, stack, instance, 'down'))}>
        <ArrowDown size={13} />
      </button>
    </span>
  );
});

const prefectureNameByCode = new Map(prefectureSourceList.map(([code, name]) => [code, name]));

const NameAliasEffectiveTable = observer(function NameAliasEffectiveTable({ context }) {
  const { tree, stack } = context;
  return (
    <ContentsTable
      tableId="name-alias-effective"
      isFill
      context={context}
      emptyText="No name alias is in effect."
      columnList={[
        { id: 'code', label: 'Code', width: 70 },
        { id: 'prefecture', label: 'Prefecture', width: 100 },
        { id: 'name', label: 'Name', width: 170 },
        { id: 'alias', label: 'Other names', width: 220 },
      ]}
      rowList={tree.nameAlias.entryList.map((entry) => ({ id: entry.municipalityId, entry }))}
      cellRender={({ entry }, colId) => {
        const code = entry.municipalityId.slice(0, 2);
        const prefectureName = prefectureNameByCode.get(code) ?? '';
        const municipality = tree.municipalityIndex.byId.get(entry.municipalityId);
        if (colId === 'code') return <span className="shikuchoson-contents-muted">{entry.municipalityId}</span>;
        if (colId === 'prefecture') return <PlaceLink path={`${SHIKUCHOSON_CONTENTS_MUNICIPALITY}/${code}`} context={context}>{prefectureName}</PlaceLink>;
        if (colId === 'name') return municipality ? nameShortOf(municipality, prefectureName) : <span className="shikuchoson-contents-muted">not in the basis</span>;
        if (colId === 'alias') return <NameChipList nameList={entry.nameList} stack={stack} />;
        return null;
      }}
    />
  );
});

const GroupEffectiveTable = observer(function GroupEffectiveTable({ context }) {
  const { tree } = context;
  return (
    <ContentsTable
      tableId="group-effective"
      isFill
      context={context}
      emptyText="No group is in effect."
      columnList={[
        { id: 'filter', label: 'Filter', width: 150 },
        { id: 'groups', label: 'Groups', width: 70, align: 'right' },
        { id: 'municipalities', label: 'Municipalities', width: 110, align: 'right' },
        { id: 'first', label: 'Groups (the first ones)', width: 260 },
      ]}
      rowList={tree.groupFilterList.map((filter) => ({ id: filter.instanceKey, filter }))}
      cellRender={({ filter }, colId) => {
        if (colId === 'filter') return <PlaceLink path={`/${SHIKUCHOSON_KIND_GROUP}/${filter.id}`} context={context}>{filter.label}</PlaceLink>;
        if (colId === 'groups') return filter.groupList.length;
        if (colId === 'municipalities') return new Set(filter.groupList.flatMap((group) => group.municipalityIdList)).size;
        if (colId === 'first') return <span className="shikuchoson-contents-muted">{`${filter.groupList.slice(0, 6).map((group) => group.label).join(' · ')}${filter.groupList.length > 6 ? ' …' : ''}`}</span>;
        return null;
      }}
    />
  );
});

const BasisEffectiveView = observer(function BasisEffectiveView({ context, stackOfKind }) {
  const instance = stackOfKind.instanceList.find((one) => one.key === stackOfKind.effective.instanceKey);
  return (
    <>
      <h4 className="shikuchoson-contents-heading">In effect</h4>
      {instance ? (
        <p className="shikuchoson-contents-note">
          <PlaceLink path={`/${SHIKUCHOSON_KIND_BASIS}/${instance.name}`} context={context}>{instance.envelope.label || instance.name}</PlaceLink>
          {`: ${stackOfKind.effective.municipalityList.length} municipalities`}
          {stackOfKind.effective.source?.file ? `, read from ${stackOfKind.effective.source.file}` : ''}
          {'. By prefecture: '}
          <PlaceLink path={SHIKUCHOSON_CONTENTS_MUNICIPALITY} context={context}>Municipalities</PlaceLink>
        </p>
      ) : <p className="shikuchoson-contents-note">No basis is in effect: the selector has no municipality.</p>}
    </>
  );
});

const InstanceView = observer(function InstanceView({ place, context }) {
  const { service, stack, store, partitionList, isEditing } = context;
  const { instance, shadowedList } = place;
  const partition = partitionWordOf(partitionList, instance.partition);
  const partitionPlay = partitionPlayGet(partitionList);
  const isCopyOffered = partitionPlay && instance.partition !== partitionPlay.id
    && !stack.instanceList.some((one) => one.kind === instance.kind && one.partition === partitionPlay.id && one.name === instance.name);
  const writeReason = context.writeReasonGet(instance.partition);
  const isBusy = store.status !== 'idle' || instance.status !== 'done';
  const fileRef = useRef(null);
  const isRemoveAsked = store.removeAskKey === instance.key;
  const fileRead = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = await file.text();
    store.run(`replaced from ${file.name}`, () => shikuchosonInstanceTextWrite(service, instance, text));
  };
  return (
    <div className="shikuchoson-contents-place">
      <div className="shikuchoson-contents-head">
        {instance.envelope.description ? <p className="shikuchoson-contents-lead">{instance.envelope.description}</p> : null}
        <dl className="shikuchoson-contents-facts">
          <dt>State</dt><dd><span className={`shikuchoson-contents-state is-${instance.state}`}>{instance.stateText}</span></dd>
          <dt>Partition</dt><dd><PartitionCell partition={partition} /></dd>
          <dt>Order</dt><dd>{instance.envelope.order}</dd>
          <dt>Path</dt><dd className="shikuchoson-contents-muted">{instance.asset?.pathList?.[0] ?? ''}</dd>
          <dt>Holds</dt><dd>{instanceSizeText(instance)}</dd>
          {shadowedList.length > 0 ? (
            <>
              <dt>Shadows</dt>
              <dd>{shadowedList.map((one) => `${one.asset?.pathList?.[0] ?? one.key} (${partitionWordOf(partitionList, one.partition).note})`).join(', ')}</dd>
            </>
          ) : null}
          {instance.problemList.length > 0 ? (
            <>
              <dt>Problems</dt>
              <dd className="is-error">{instance.problemList.slice(0, 5).map((problem) => `${problem.path ?? ''} ${problem.message ?? problem}`).join('; ')}</dd>
            </>
          ) : null}
        </dl>
        {isEditing ? (
          <div className="shikuchoson-contents-tools">
            <label className="shikuchoson-contents-toggle is-labelled" title={writeReason || `writes ${instance.asset?.pathList?.[0]}`}>
              <input
                type="checkbox"
                checked={!instance.envelope.isDisabled}
                disabled={Boolean(writeReason) || isBusy}
                onChange={(event) => store.run(event.target.checked ? 'enabled' : 'disabled', () => shikuchosonInstanceEnvelopeWrite(service, instance, { isDisabled: !event.target.checked }))}
              />
              Enabled
            </label>
            {instance.kind !== SHIKUCHOSON_KIND_BASIS ? (
              <button type="button" className="shikuchoson-contents-button" disabled={Boolean(writeReason) || isBusy} title={writeReason || 'Its text, as yaml'} onClick={() => store.editOpen(instance.key, shikuchosonInstanceTextGet(service, instance))}>
                <Pencil size={13} /> Edit…
              </button>
            ) : null}
            <button type="button" className="shikuchoson-contents-button" disabled={Boolean(writeReason) || isBusy} title={writeReason || 'Its text replaced by the text of a file (a basis: the output of script-data/shikuchoson_extract_chiiki.py)'} onClick={() => fileRef.current?.click()}>
              <FileUp size={13} /> Replace from a file…
            </button>
            <input ref={fileRef} type="file" accept=".json,.yaml,.yml" hidden onChange={fileRead} />
            {isCopyOffered ? (
              <button
                type="button"
                className="shikuchoson-contents-button"
                disabled={Boolean(context.writeReasonGet(partitionPlay.id)) || isBusy}
                title={context.writeReasonGet(partitionPlay.id) || `A copy in ${shikuchosonPartitionPlaceText(partitionPlay, instance.kind)}, shadowing this one, which stays as it is`}
                onClick={() => store.run(`copied into ${partitionPlay.label}`, () => shikuchosonInstanceCopy(service, stack, instance, partitionPlay.id))}
              >
                <Copy size={13} /> {`Copy to ${partitionPlay.label}`}
              </button>
            ) : null}
            {isRemoveAsked ? (
              <span className="shikuchoson-contents-ask">
                {`Delete ${instance.asset?.pathList?.[0]} (${partition.note})?`}
                <button type="button" className="shikuchoson-contents-button is-danger" onClick={() => { store.removeAsk(''); store.run('deleted', () => shikuchosonInstanceRemove(service, instance)); }}>Delete</button>
                <button type="button" className="shikuchoson-contents-button" onClick={() => store.removeAsk('')}>Keep</button>
              </span>
            ) : (
              <button type="button" className="shikuchoson-contents-button" disabled={Boolean(writeReason) || isBusy} title={writeReason || 'Delete this instance'} onClick={() => store.removeAsk(instance.key)}>
                <Trash2 size={13} /> Delete…
              </button>
            )}
          </div>
        ) : null}
        {instance.kind === SHIKUCHOSON_KIND_BASIS || instance.status !== 'done' ? <InstanceNote instance={instance} context={context} /> : null}
      </div>
      {instance.status === 'done' && instance.kind === SHIKUCHOSON_KIND_NAME_ALIAS ? <InstanceNameAliasTable instance={instance} context={context} /> : null}
      {instance.status === 'done' && instance.kind === SHIKUCHOSON_KIND_GROUP ? <InstanceGroupTable instance={instance} context={context} /> : null}
    </div>
  );
});

// what an instance holds that is no table: a basis (its counts, its source), or why it is not read
const InstanceNote = observer(function InstanceNote({ instance, context }) {
  if (instance.status === 'loading') return <p className="shikuchoson-contents-note">Reading…</p>;
  if (instance.status !== 'done') return <p className="shikuchoson-contents-note is-error">{instance.message || 'It cannot be read.'}</p>;
  const data = instance.data ?? {};
  const municipalityList = Array.isArray(data.municipalityList) ? data.municipalityList : [];
  const countByKind = {};
  for (const municipality of municipalityList) countByKind[municipality.kind] = (countByKind[municipality.kind] ?? 0) + 1;
  return (
    <p className="shikuchoson-contents-note">
      {`${municipalityList.length} municipalities: `}
      {Object.entries(countByKind).map(([kind, count]) => `${kindWordByKind[kind] ?? kind} ${count}`).join(', ')}
      {data.source?.file ? `. Read from ${data.source.file}${data.source.sheet ? ` (${data.source.sheet})` : ''}` : ''}
      {data.generatedAt ? `, ${String(data.generatedAt).slice(0, 10)}` : ''}
      {'. '}
      {instance.state === 'in-effect' ? <>By prefecture: <PlaceLink path={SHIKUCHOSON_CONTENTS_MUNICIPALITY} context={context}>Municipalities</PlaceLink></> : null}
    </p>
  );
});

const InstanceNameAliasTable = observer(function InstanceNameAliasTable({ instance, context }) {
  const { tree } = context;
  const entryList = Array.isArray(instance.data?.entryList) ? instance.data.entryList : [];
  return (
    <ContentsTable
      tableId="instance-name-alias"
      isFill
      context={context}
      emptyText="It holds no entry."
      columnList={[
        { id: 'code', label: 'Code', width: 70 },
        { id: 'prefecture', label: 'Prefecture', width: 100 },
        { id: 'name', label: 'Name', width: 160 },
        { id: 'alias', label: 'Other names', width: 180 },
        { id: 'note', label: 'Note', width: 120 },
      ]}
      rowList={entryList.map((entry, index) => ({ id: `${index}`, entry }))}
      cellRender={({ entry }, colId) => {
        const id = String(entry?.municipalityId ?? '');
        const prefectureName = prefectureNameByCode.get(id.slice(0, 2)) ?? '';
        const municipality = tree.municipalityIndex.byId.get(id);
        if (colId === 'code') return <span className="shikuchoson-contents-muted">{id}</span>;
        if (colId === 'prefecture') return prefectureName;
        if (colId === 'name') return municipality ? nameShortOf(municipality, prefectureName) : <span className="shikuchoson-contents-muted">not in the basis</span>;
        if (colId === 'alias') return <NameChipList nameList={(Array.isArray(entry?.nameList) ? entry.nameList : []).map((name) => ({ name, instanceKey: '' }))} stack={context.stack} />;
        if (colId === 'note') return <span className="shikuchoson-contents-muted">{entry?.note ?? ''}</span>;
        return null;
      }}
    />
  );
});

const InstanceGroupTable = observer(function InstanceGroupTable({ instance, context }) {
  const { tree } = context;
  const groupList = Array.isArray(instance.data?.groupList) ? instance.data.groupList : [];
  return (
    <ContentsTable
      tableId="instance-group"
      isFill
      context={context}
      emptyText="It holds no group."
      columnList={[
        { id: 'group', label: 'Group', width: 130 },
        { id: 'prefecture', label: 'Prefecture', width: 100 },
        { id: 'count', label: 'Count', width: 64, align: 'right' },
        { id: 'municipalities', label: 'Municipalities', width: 300 },
      ]}
      rowList={groupList.map((group, index) => ({ id: `${index}`, group }))}
      cellRender={({ group }, colId) => {
        const idList = Array.isArray(group?.municipalityIdList) ? group.municipalityIdList : [];
        if (colId === 'group') return group?.label ?? group?.id;
        if (colId === 'prefecture') return group?.prefectureLabel ?? '';
        if (colId === 'count') return idList.length;
        if (colId === 'municipalities') {
          return (
            <span className="shikuchoson-contents-muted">
              {idList.map((id) => {
                const municipality = tree.municipalityIndex.byId.get(id);
                return municipality ? nameShortOf(municipality, prefectureNameByCode.get(id.slice(0, 2)) ?? '') : id;
              }).join(' · ')}
            </span>
          );
        }
        return null;
      }}
    />
  );
});

const MapListView = observer(function MapListView({ context }) {
  const { tree, partitionList } = context;
  return (
    <div className="shikuchoson-contents-place">
      <div className="shikuchoson-contents-head">
        <p className="shikuchoson-contents-lead">The block maps of the object; the selector draws the prefectures on one (metadata.mapPrefecture). Its mode Editor edits them.</p>
      </div>
      <ContentsTable
        tableId="maps"
        isFill
        context={context}
        columnList={[
          { id: 'map', label: 'Map', width: 280 },
          { id: 'key', label: 'Key', width: 160 },
          { id: 'partition', label: 'Partition', width: 160 },
        ]}
        rowList={tree.childListGet('/map').map((child) => ({ id: child.path, path: child.path, label: child.label, map: tree.placeGet(child.path).map }))}
        cellRender={(row, colId) => {
          if (colId === 'map') return <PlaceLink path={row.path} context={context}>{row.label}</PlaceLink>;
          if (colId === 'key') return <span className="shikuchoson-contents-muted">{row.map.key}</span>;
          if (colId === 'partition') return <PartitionCell partition={partitionWordOf(partitionList, row.map.partition)} />;
          return null;
        }}
      />
    </div>
  );
});

// the text of an instance edited as a whole, in a dialog of the page
const InstanceTextPopup = observer(function InstanceTextPopup({ context }) {
  const { store, stack, service } = context;
  const instance = stack.instanceList.find((one) => one.key === store.editKey);
  const isOpen = Boolean(store.editKey && instance);
  const save = async () => {
    const result = await store.run('saved', () => shikuchosonInstanceTextWrite(service, instance, store.editText));
    if (result.code === 0) store.editClose();
    else store.editMessageSet(result.message);
  };
  return (
    <PanelPopup panelId="shikuchoson-instance-text" title={instance ? `Edit ${instance.envelope.label || instance.name}` : 'Edit'} isOpen={isOpen} onClose={store.editClose}>
      {isOpen ? (
        <div className="shikuchoson-contents-edit">
          <div className="shikuchoson-contents-note">{`Writes the next version of ${instance.asset?.pathList?.[0]} (${partitionWordOf(context.partitionList, instance.partition).note}).`}</div>
          <textarea className="shikuchoson-contents-edit-text" value={store.editText} spellCheck={false} onChange={(event) => store.editTextSet(event.target.value)} />
          {store.editMessage ? <div className="shikuchoson-contents-note is-error">{store.editMessage}</div> : null}
          <div className="shikuchoson-contents-tools">
            <button type="button" className="shikuchoson-contents-button is-primary" disabled={!service.isEditable || store.status !== 'idle'} onClick={save}>Save</button>
            <button type="button" className="shikuchoson-contents-button" onClick={store.editClose}>Cancel</button>
          </div>
        </div>
      ) : null}
    </PanelPopup>
  );
});

export default ShikuchosonContents;
