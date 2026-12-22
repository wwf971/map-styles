import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { stageLineRangeOfRect } from '../map-block/MapBlockStageView';
import { t } from '../i18n/map-styles-i18n.js';

// A part of the map dragged out by the person, to put a picture of it into their message
// (doc/map-assistant.md#a-picture-from-the-person). While it is asked for, a layer lies over the
// window: a drag that begins on the map draws a frame, and letting go hands the cells under it
// (whole cells: one touched is taken whole) to the assistant; Esc, or a click beside the map,
// gives up. The map under the layer takes no press meanwhile, so nothing is selected or moved.
//
//   assistant   the MapAssistantStore: its host gives the stage of the map shown, areaPickEnd takes
//               the part (in grid lines) or null

// a drag shorter than this is a click: nothing is picked
const DRAG_MIN_PX = 6;

export function MapAssistantAreaPick({ assistant }) {
	const [frame, frameSet] = useState(null);
	const dragRef = useRef(null);
	const mapRectGet = () => assistant.host.stageGet()?.elementGet().map?.getBoundingClientRect() ?? null;
	const stageRectGet = () => assistant.host.stageGet()?.elementGet().stage.getBoundingClientRect() ?? null;

	useEffect(() => {
		const keyDown = (event) => {
			if (event.key !== 'Escape') return;
			event.preventDefault();
			event.stopPropagation();
			assistant.areaPickEnd(null);
		};
		window.addEventListener('keydown', keyDown, true);
		return () => window.removeEventListener('keydown', keyDown, true);
	}, [assistant]);

	// the rect dragged, kept inside what is seen of the map
	const rectGet = (drag, x, y) => {
		const mapRect = mapRectGet();
		const stageRect = stageRectGet();
		if (!mapRect || !stageRect) return null;
		const bound = { left: Math.max(mapRect.left, stageRect.left), top: Math.max(mapRect.top, stageRect.top), right: Math.min(mapRect.right, stageRect.right), bottom: Math.min(mapRect.bottom, stageRect.bottom) };
		const clampX = (value) => Math.min(bound.right, Math.max(bound.left, value));
		const clampY = (value) => Math.min(bound.bottom, Math.max(bound.top, value));
		return { left: Math.min(clampX(drag.x), clampX(x)), top: Math.min(clampY(drag.y), clampY(y)), right: Math.max(clampX(drag.x), clampX(x)), bottom: Math.max(clampY(drag.y), clampY(y)) };
	};

	const pointerDown = (event) => {
		if (event.button !== 0) return;
		const mapRect = mapRectGet();
		const isOnMap = mapRect && event.clientX >= mapRect.left && event.clientX <= mapRect.right && event.clientY >= mapRect.top && event.clientY <= mapRect.bottom;
		// a press beside the map gives up
		if (!isOnMap) {
			assistant.areaPickEnd(null);
			return;
		}
		event.preventDefault();
		event.currentTarget.setPointerCapture(event.pointerId);
		dragRef.current = { x: event.clientX, y: event.clientY };
		frameSet(null);
	};
	const pointerMove = (event) => {
		if (!dragRef.current) return;
		frameSet(rectGet(dragRef.current, event.clientX, event.clientY));
	};
	const pointerUp = (event) => {
		const drag = dragRef.current;
		dragRef.current = null;
		if (!drag) return;
		const rect = rectGet(drag, event.clientX, event.clientY);
		const mapRect = mapRectGet();
		const grid = assistant.host.mapDataGet(assistant.host.mapShownIdGet())?.grid;
		if (!rect || !mapRect || !grid || rect.right - rect.left < DRAG_MIN_PX || rect.bottom - rect.top < DRAG_MIN_PX) {
			frameSet(null);
			return;
		}
		const range = stageLineRangeOfRect(mapRect, rect, grid);
		// whole cells: one touched is taken whole
		assistant.areaPickEnd(range ? { rowStart: Math.floor(range.rowStart), rowEnd: Math.ceil(range.rowEnd), colStart: Math.floor(range.colStart), colEnd: Math.ceil(range.colEnd) } : null);
	};

	return createPortal(
		<div className="map-assistant-area-pick" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={() => { dragRef.current = null; frameSet(null); }}>
			<p className="map-assistant-area-pick-hint" role="status">{t('Drag over the part of the map to put into the message · Esc: give up')}</p>
			{frame ? <span className="map-assistant-area-pick-frame" style={{ left: `${frame.left}px`, top: `${frame.top}px`, width: `${frame.right - frame.left}px`, height: `${frame.bottom - frame.top}px` }} /> : null}
		</div>,
		document.body,
	);
}
