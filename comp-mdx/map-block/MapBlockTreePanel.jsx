import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { observer } from 'mobx-react-lite';
import { TreeView } from '@wwf971/react-comp-misc';
import { Eye, EyeOff, FlipHorizontal2, Folder, FolderOpen, FolderPlus, Grid3x3, Link2, Pentagon, RotateCw, Spline, Square, TriangleAlert } from 'lucide-react';
import { mapBlockWord } from './map-block-word';

// The tree of the components of a map (doc/map-block-tree.md#the-tree-in-the-editor), the left side
// of the editor in its edit mode. It shows who holds whom: a group its blocks, its groups and its
// transforms. What a transform is bound to is not its place in the tree: its row says it in words.
//
//   click            select (Shift adds, Ctrl or ⌘ toggles); while a transform waits to be bound: bind
//   double-click     the properties
//   right-click      the menu of the item (the same as on the map); on the empty part: what can be made
//   drag             to another place: between two rows, or onto a group
//   the eye          hide or show the item, and with a group everything in it
//
// The tree is the tree view of react-comp-misc; this file gives it the rows and takes its events.

const TreeContext = createContext(null);

const transformIconByType = { array: Grid3x3, mirror: FlipHorizontal2, rotate: RotateCw };
const transformWordByType = { array: 'Array', mirror: 'Mirror', rotate: 'Rotate' };

// what a transform does, in a few characters after its name
function transformBriefGet(transform) {
	if (transform.type === 'array') return `×${transform.count}`;
	if (transform.type === 'mirror') return transform.axis === 'vertical' ? '↔' : '↕';
	return `${transform.angle}°`;
}

function operationOf(event) {
	if (event?.ctrlKey || event?.metaKey) return 'toggle';
	if (event?.shiftKey) return 'add';
	return 'replace';
}

// one row: the icon of its kind, its name, what a transform is of, what is wrong with it, its eye
const MapBlockTreeRow = observer(function MapBlockTreeRow({ itemData }) {
	const store = useContext(TreeContext);
	const component = store?.componentById.get(itemData.id);
	if (!store || !component) return null;
	const tree = store.tree;
	const isHidden = component.isHidden === true;
	const isOpen = !store.treeState.closedById[component.id];
	const Icon = component.kind === 'group' ? (isOpen ? FolderOpen : Folder)
		: component.kind === 'transform' ? transformIconByType[component.type]
			: component.kind === 'line' ? Spline
				: component.shape.type === 'polygon' ? Pentagon : Square;
	const problem = component.kind === 'transform' ? store.resolved.problemById.get(component.id) ?? '' : '';
	const boundLabelList = component.kind === 'transform'
		? Object.values(component.bind).filter(Boolean).map((boundId) => tree.compById.get(boundId)?.label || mapBlockWord('missing'))
		: [];
	const drawnByList = tree.transformListByBoundId.get(component.id) ?? [];
	return (
		<span className={`map-block-tree-row is-kind-${component.kind} ${itemData.isHiddenInTree ? 'is-hidden' : ''}`} title={itemData.pickProblem ? mapBlockWord(itemData.pickProblem) : undefined}>
			<Icon className="map-block-tree-row-icon" size={13} strokeWidth={1.8} aria-hidden />
			<span className="map-block-tree-row-name" title={itemData.pickProblem ? undefined : component.label}>{component.label || component.id}</span>
			{component.kind === 'transform' ? (
				<span className="map-block-tree-row-brief" title={mapBlockWord('{type} of {name}', { type: mapBlockWord(transformWordByType[component.type]), name: boundLabelList.join(', ') || mapBlockWord('nothing') })}>
					{transformBriefGet(component)}{boundLabelList.length ? ` · ${boundLabelList.join(', ')}` : ''}
				</span>
			) : null}
			{component.kind === 'line' ? (
				<span className="map-block-tree-row-brief" title={mapBlockWord('{count} key points, {named} of them named', { count: component.pointList.length, named: component.pointList.filter((point) => point[2]).length })}>
					{component.pointList.filter((point) => point[2]).length || component.pointList.length}
				</span>
			) : null}
			{drawnByList.length > 0 ? (
				<span className="map-block-tree-row-mark" title={mapBlockWord('Drawn by {name}, which is bound to it', { name: drawnByList.map((transform) => transform.label).join(', ') })}>
					<Link2 size={12} strokeWidth={1.8} aria-hidden />
				</span>
			) : null}
			{problem ? (
				<span className="map-block-tree-row-mark is-problem" title={mapBlockWord(problem)} role="img" aria-label={mapBlockWord(problem)}>
					<TriangleAlert size={12} strokeWidth={2} aria-hidden />
				</span>
			) : null}
			<button
				type="button"
				className={`map-block-tree-row-eye ${isHidden ? 'is-off' : ''}`}
				title={isHidden ? mapBlockWord('Hidden: show it') : itemData.isHiddenInTree ? mapBlockWord('Shown, but held by a hidden group') : mapBlockWord('Shown: hide it')}
				aria-pressed={!isHidden}
				onPointerDown={(event) => event.stopPropagation()}
				onClick={(event) => {
					event.stopPropagation();
					store.setComponentHidden(component.id, !isHidden);
				}}
				onDoubleClick={(event) => event.stopPropagation()}
			>
				{isHidden ? <EyeOff size={13} strokeWidth={1.8} aria-hidden /> : <Eye size={13} strokeWidth={1.8} aria-hidden />}
			</button>
		</span>
	);
});

const rowCompGet = () => MapBlockTreeRow;

const MapBlockTreePanel = observer(function MapBlockTreePanel({ store, onItemMenu, onEmptyMenu, onItemProps }) {
	const bodyRef = useRef(null);
	const tree = store.tree;
	const selectedIdList = Array.from(store.getEditSelectionIds());
	const selectedOneId = selectedIdList.length === 1 ? selectedIdList[0] : null;
	const bindPick = store.treeState.bindPick;
	const pickTransform = bindPick ? store.componentById.get(bindPick.transformId) : null;
	const closedById = store.treeState.closedById;

	// the rows of the tree view: every component an item, a group with what it holds
	const itemDataById = {};
	const walk = (compId, isHiddenAbove) => {
		const component = tree.compById.get(compId);
		if (!component) return;
		const isHiddenInTree = isHiddenAbove || component.isHidden === true;
		const childrenIds = component.kind === 'group' ? tree.childIdListById.get(compId) ?? [] : [];
		itemDataById[compId] = {
			id: compId,
			text: component.label || compId,
			isLeaf: component.kind !== 'group',
			isExpanded: component.kind === 'group' && !closedById[compId],
			childrenIds,
			childrenLoadState: 'loaded',
			isHiddenInTree,
			pickProblem: bindPick ? store.getBindPickProblem(compId) : '',
		};
		for (const childId of childrenIds) walk(childId, isHiddenInTree);
	};
	for (const compId of tree.rootIdList) walk(compId, false);

	// what is selected is there to be seen: the groups holding it are opened, its row scrolled to.
	// only the tree's own list is scrolled, never what holds the tree: where the tree stands under
	// the map (a narrow editor), a block selected on the map must not scroll the map out of sight
	const selectedKey = selectedIdList.join('|');
	useEffect(() => {
		if (!selectedOneId) return;
		store.treeRowReveal(selectedOneId);
		const frame = requestAnimationFrame(() => {
			const body = bodyRef.current;
			const row = body?.querySelector(`.tree-view-row[data-tree-item-id="${CSS.escape(selectedOneId)}"]`);
			if (!body || !row) return;
			const bodyRect = body.getBoundingClientRect();
			const rowRect = row.getBoundingClientRect();
			if (rowRect.top < bodyRect.top) body.scrollTop -= bodyRect.top - rowRect.top;
			else if (rowRect.bottom > bodyRect.bottom) body.scrollTop += rowRect.bottom - bodyRect.bottom;
		});
		return () => cancelAnimationFrame(frame);
	}, [selectedKey]); // eslint-disable-line react-hooks/exhaustive-deps

	const treeConfig = useMemo(() => ({
		className: 'map-block-tree-view',
		indentPx: 14,
		isToggleExpandOnItemClick: false,
		isItemDragEnabled: true,
		getItemComp: rowCompGet,
		getItemRowClassName: (itemData) => (itemData.pickProblem ? 'is-pick-blocked' : ''),
		getItemDropStatus: ({ itemId, drop }) => !store.getComponentMoveProblem(itemId, drop?.itemParentId ?? null),
	}), [store]);

	const handleTreeEvent = (eventType, eventData) => {
		const itemId = eventData?.itemId;
		if (eventType === 'toggleExpand') return void store.treeRowOpenSet(itemId, eventData.nextIsExpanded === true);
		if (eventType === 'itemClick') {
			if (bindPick) return void store.bindPickTake(itemId);
			return void store.selectTreeItem(itemId, operationOf(eventData.event));
		}
		if (eventType === 'itemDoubleClick') {
			const rowElement = bodyRef.current?.querySelector(`.tree-view-row[data-tree-item-id="${CSS.escape(itemId)}"]`);
			if (rowElement) onItemProps?.(itemId, rowElement.getBoundingClientRect());
			return undefined;
		}
		if (eventType === 'itemContextMenu') {
			// a right click on a row outside what is selected is about that row alone
			if (!store.getEditSelectionIds().has(itemId)) store.selectTreeItem(itemId);
			return void onItemMenu?.(itemId, eventData.event);
		}
		if (eventType === 'moveItem') {
			return void store.moveComponentInTree(itemId, { parentId: eventData.drop?.itemParentId ?? null, beforeId: eventData.drop?.itemBeforeId ?? null, afterId: eventData.drop?.itemAfterId ?? null });
		}
		return undefined;
	};

	// a transform is of one item: the buttons say so while none, or several, are selected
	const transformReason = selectedOneId ? '' : mapBlockWord('Select one item first: what the transform is of');
	const transformButton = (type, Icon, word) => (
		<button
			type="button"
			className="map-block-tree-tool"
			disabled={!selectedOneId}
			title={transformReason || mapBlockWord(word)}
			aria-label={mapBlockWord(word)}
			onClick={() => store.createTransform(type, selectedOneId)}
		>
			<Icon size={14} strokeWidth={1.8} aria-hidden />
		</button>
	);

	return (
		<aside className={`map-block-tree-panel ${bindPick ? 'is-picking' : ''}`} aria-label={mapBlockWord('Components')}>
			<div className="map-block-tree-head">
				<span className="map-block-tree-title">{mapBlockWord('Components')}</span>
				<span className="map-block-tree-count">{store.data.compList.length}</span>
				<span className="map-block-tree-tool-list">
					<button
						type="button"
						className="map-block-tree-tool"
						title={selectedIdList.length ? mapBlockWord('A new group holding what is selected (Ctrl+G)') : mapBlockWord('A new group')}
						aria-label={mapBlockWord('A new group')}
						onClick={() => store.createGroupOf(selectedIdList)}
					>
						<FolderPlus size={14} strokeWidth={1.8} aria-hidden />
					</button>
					{transformButton('array', Grid3x3, 'Array: what is selected drawn again, step by step')}
					{transformButton('mirror', FlipHorizontal2, 'Mirror: what is selected drawn again across a line')}
					{transformButton('rotate', RotateCw, 'Rotate: what is selected turned about a point')}
				</span>
			</div>
			{bindPick && pickTransform ? (
				<div className="map-block-tree-pick" role="status">
					<span>{mapBlockWord('Click an item, here or on the map: what {name} is bound to', { name: pickTransform.label })}</span>
					<button type="button" className="map-block-header-button" onClick={() => store.bindPickCancel()}>{mapBlockWord('Cancel')}</button>
				</div>
			) : null}
			<div
				className="map-block-tree-body"
				ref={bodyRef}
				onContextMenu={(event) => {
					if (event.target.closest('.tree-view-row')) return;
					event.preventDefault();
					onEmptyMenu?.(event);
				}}
				onClick={(event) => {
					// a click on the empty part lets the selection go, as on the empty grid
					if (!event.target.closest('.tree-view-row') && !bindPick) store.clearEditSelection();
				}}
			>
				<TreeContext.Provider value={store}>
					<TreeView
						data={{ itemRootIds: tree.rootIdList, itemDataById, itemSelectedIdList: selectedIdList }}
						config={treeConfig}
						onEvent={handleTreeEvent}
					/>
				</TreeContext.Provider>
				{tree.rootIdList.length === 0 ? <p className="map-block-tree-empty">{mapBlockWord('Nothing on the map yet: draw a block with the tools above')}</p> : null}
			</div>
		</aside>
	);
});

export default MapBlockTreePanel;
