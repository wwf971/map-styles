import { useRef, useState } from 'react';

// Selecting on the map: what a press and a dragged box select, and the gesture of the box. The
// selection itself is kept by the component using these (in its state, or in a store).

// the selection after a press: a block is taken or let go; a group takes all of its blocks, or
// lets them go when all of them were taken already
export function tileMapPress(selectedIdSet, offIdSet, shape) {
	const next = new Set(selectedIdSet);
	if (shape.kind === 'block') {
		if (next.has(shape.id)) next.delete(shape.id);
		else next.add(shape.id);
		return next;
	}
	const blockIdList = shape.blockIdList.filter((blockId) => !offIdSet?.has(blockId));
	const isAllSelected = blockIdList.length > 0 && blockIdList.every((blockId) => next.has(blockId));
	for (const blockId of blockIdList) {
		if (isAllSelected) next.delete(blockId);
		else next.add(blockId);
	}
	return next;
}

// the blocks a box takes (the box in percent of the board): those it touches, or, isWhole, those
// it holds whole
export function tileMapBoxTake(map, box, offIdSet) {
	const right = box.left + box.width;
	const bottom = box.top + box.height;
	return map.shapeList
		.filter((shape) => shape.kind === 'block' && !offIdSet?.has(shape.id))
		.filter((shape) => {
			const [left, top, width, height] = shape.at;
			if (box.isWhole) return left >= box.left && top >= box.top && left + width <= right && top + height <= bottom;
			return left < right && left + width > box.left && top < bottom && top + height > box.top;
		})
		.map((shape) => shape.id);
}

// the selection after a box: it replaces the selection, is added to it (Shift), or turns each of
// its blocks over (Ctrl, Cmd)
export function tileMapBoxMerge(selectedIdSet, idTakenList, how) {
	if (!how.isAdd && !how.isToggle) return new Set(idTakenList);
	const next = new Set(selectedIdSet);
	for (const id of idTakenList) {
		if (how.isToggle && next.has(id)) next.delete(id);
		else next.add(id);
	}
	return next;
}

// a set of ids as a list in the order of the map
export function tileMapIdListGet(map, idSet) {
	return map.shapeList.filter((shape) => shape.kind === 'block' && idSet.has(shape.id)).map((shape) => shape.id);
}

// The box: a press on the board that moves four pixels becomes a box following the pointer,
// dragged downward it takes what it touches, upward what it holds whole. onTake(idList, how) is
// called when it is let go. A press that does not move stays a click of the shape under it.
export function useTileMapBox(map, offIdSet, onTake) {
	const boardRef = useRef(null);
	const dragRef = useRef(null);
	const clickSwallowUntilRef = useRef(0);
	const [box, boxSet] = useState(null);
	const pointGet = (event) => {
		const rect = boardRef.current.getBoundingClientRect();
		return [
			Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
			Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
		];
	};
	const end = (isTaken) => {
		const drag = dragRef.current;
		dragRef.current = null;
		if (!drag?.box) return;
		boxSet(null);
		clickSwallowUntilRef.current = performance.now() + 350;
		if (isTaken) onTake(tileMapBoxTake(map, drag.box, offIdSet), drag);
	};
	const boardProps = {
		onPointerDown(event) {
			if (event.button !== 0 || !boardRef.current) return;
			dragRef.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, start: pointGet(event), box: null, isAdd: event.shiftKey, isToggle: event.ctrlKey || event.metaKey };
		},
		onPointerMove(event) {
			const drag = dragRef.current;
			if (!drag || drag.pointerId !== event.pointerId) return;
			if (!drag.box) {
				if (Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < 4) return;
				boardRef.current.setPointerCapture?.(event.pointerId);
			}
			const [x, y] = pointGet(event);
			drag.box = { left: Math.min(x, drag.start[0]), top: Math.min(y, drag.start[1]), width: Math.abs(x - drag.start[0]), height: Math.abs(y - drag.start[1]), isWhole: y < drag.start[1] };
			boxSet(drag.box);
		},
		onPointerUp: () => end(true),
		onPointerCancel: () => end(false),
		// the click that ends a drag is no press of a shape
		onClickCapture(event) {
			if (performance.now() >= clickSwallowUntilRef.current) return;
			event.stopPropagation();
			event.preventDefault();
		},
	};
	return { boardRef, boardProps, box };
}
