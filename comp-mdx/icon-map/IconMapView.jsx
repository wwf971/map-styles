import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { MinusIcon, PlusIcon } from '@wwf971/react-comp-misc';
import { IconOutlineGraphic } from './IconOutline.jsx';
import { iconLookIconGet, iconLookScaleGet } from './IconLook';
import { cameraPanBy, cameraViewGet, cameraZoomAt, ICON_MAP_ZOOM_MAX } from './IconMapCamera.js';
import { iconMapPointGet } from './IconMapLand.js';
import { iconMapWord as w } from './icon-map-word';

// The map of an icon set (doc/icon-map.md#the-map): the land of its base map and every item at its
// point, as its icon and its name, in the frame it is given. The wheel zooms about the pointer and a
// drag moves the map ([Zoom and pan](doc/icon-map.md#zoom-and-pan)); a press opens the item (the
// store's openId). It knows nothing of what the items are to an application: the classes an
// application gives an item for the while (classListById) are only what the look goes by.
//
//   store          IconViewStore: the camera, the item under the pointer, the item open
//   iconSet, land, box, look   the set, its land and box (IconMapLand.js), the look
//   classListById  Map: item id -> classes given for the while (keep the arrays the same while
//                  nothing changes: an item whose classes are the same array is not drawn again)
//   wheel          zoom: the wheel is the map's (it fills its place); modifier: the wheel scrolls the
//                  page past it unless Ctrl or ⌘ is held or the map was pressed

const ZOOM_STEP = 1.6;
const CLASS_LIST_NONE = [];

export const IconMapView = observer(function IconMapView({ store, iconSet, land, box, look, classListById, wheel = 'modifier' }) {
	const frameRef = useRef(null);
	const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
	useLayoutEffect(() => {
		const frame = frameRef.current;
		if (!frame) return undefined;
		const measure = () => setFrameSize((size) => (size.width === frame.clientWidth && size.height === frame.clientHeight ? size : { width: frame.clientWidth, height: frame.clientHeight }));
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(frame);
		return () => observer.disconnect();
	}, []);
	// what the handlers of the frame read: the box and the size as they are now
	const nowRef = useRef({ box, frameSize });
	nowRef.current = { box, frameSize };
	const gesture = useMapGesture(frameRef, nowRef, store, wheel === 'zoom');
	// the point of each item, made once, so that a zoom or a pan draws no item again
	const pointById = useMemo(() => new Map(iconSet.itemList.filter((item) => item.at).map((item) => [item.id, iconMapPointGet(land, item.at)])), [iconSet, land]);
	const isMeasured = frameSize.width > 0 && frameSize.height > 0;
	const view = isMeasured && box ? cameraViewGet(store.camera, box, frameSize) : null;
	const zoomBy = (factor) => store.cameraSet(cameraZoomAt(store.camera, box, frameSize, factor));
	const isZoomed = view ? view.zoom > 1.001 : false;
	return (
		<div className="icon-map-stage">
			<div
				className={`icon-map-frame ${gesture.isPanning ? 'is-panning' : ''} ${isZoomed ? 'is-zoomed' : ''}`}
				ref={frameRef}
				style={{ background: look.sea }}
				onPointerDown={gesture.onPointerDown}
			>
				{view ? (
					<svg className="icon-map-svg" width={frameSize.width} height={frameSize.height} viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}>
						{land ? <IconMapLandGraphic land={land} look={look} /> : null}
						{iconSet.itemList.filter((item) => item.at).map((item) => (
							<IconMapItem key={item.id} store={store} item={item} point={pointById.get(item.id)} look={look} classList={classListById?.get(item.id) ?? CLASS_LIST_NONE} gesture={gesture.stable} />
						))}
					</svg>
				) : null}
				{gesture.isHintShown ? <div className="icon-map-hint" aria-live="polite">{w('Hold Ctrl or ⌘, or click the map first, to zoom with the wheel')}</div> : null}
			</div>
			<div className="icon-map-zoom" onPointerDown={(event) => event.stopPropagation()}>
				<button type="button" className="icon-map-zoom-button" aria-label={w('Zoom in')} title={w('Zoom in')} disabled={!view || view.zoom >= ICON_MAP_ZOOM_MAX} onClick={() => zoomBy(ZOOM_STEP)}><PlusIcon /></button>
				<button type="button" className="icon-map-zoom-button" aria-label={w('Zoom out')} title={isZoomed ? w('Zoom out') : w('The whole map is shown')} disabled={!isZoomed} onClick={() => zoomBy(1 / ZOOM_STEP)}><MinusIcon /></button>
				<button type="button" className="icon-map-zoom-button" aria-label={w('The whole map')} title={isZoomed ? w('The whole map') : w('The whole map is shown')} disabled={!isZoomed} onClick={store.cameraFit}><FitIcon /></button>
			</div>
		</div>
	);
});

export default IconMapView;

// four corners: the whole map in the frame
function FitIcon() {
	return (
		<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" />
		</svg>
	);
}

// The wheel and a drag on the map (doc/icon-map.md#zoom-and-pan). The wheel zooms about the pointer:
// always where the wheel is the map's, and else only with Ctrl or ⌘ held, or once the map was pressed
// (until the pointer leaves it), so that the wheel still scrolls the page past it; a wheel that
// scrolls the page past says how to zoom. A drag moves the map; a press that moved opens nothing.
// A press on the map selects no words, on the map or around it: the press is no start of a selection
// (its default is prevented), and while the drag lasts the whole page selects nothing (a class on the
// root of the document), so a drag that leaves the map runs over the page without marking its text.
function useMapGesture(frameRef, nowRef, store, isWheelZoom) {
	const [isPanning, setIsPanning] = useState(false);
	const [isHintShown, setIsHintShown] = useState(false);
	const movedRef = useRef(false);
	const activeRef = useRef(false);
	const hintTimerRef = useRef(0);
	const [stable] = useState(() => ({ wasMoved: () => movedRef.current }));
	useEffect(() => {
		const frame = frameRef.current;
		if (!frame) return undefined;
		const wheel = (event) => {
			const { box, frameSize } = nowRef.current;
			if (!box) return;
			if (!isWheelZoom && !event.ctrlKey && !event.metaKey && !activeRef.current) {
				setIsHintShown(true);
				clearTimeout(hintTimerRef.current);
				hintTimerRef.current = setTimeout(() => setIsHintShown(false), 1400);
				return;
			}
			event.preventDefault();
			const rect = frame.getBoundingClientRect();
			const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * 400 : event.deltaY;
			const factor = Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.0022));
			store.cameraSet(cameraZoomAt(store.camera, box, frameSize, factor, event.clientX - rect.left, event.clientY - rect.top));
		};
		const leave = () => { activeRef.current = false; };
		frame.addEventListener('wheel', wheel, { passive: false });
		frame.addEventListener('pointerleave', leave);
		return () => {
			frame.removeEventListener('wheel', wheel);
			frame.removeEventListener('pointerleave', leave);
			clearTimeout(hintTimerRef.current);
			document.documentElement.classList.remove('icon-map-is-panning');
		};
	}, [frameRef, nowRef, store, isWheelZoom]);
	const onPointerDown = (event) => {
		if (event.button !== 0) return;
		// no selection starts here (a mouse; a touch is left to scroll the page past a map in a document)
		if (event.pointerType === 'mouse') event.preventDefault();
		globalThis.getSelection?.()?.removeAllRanges();
		activeRef.current = true;
		setIsHintShown(false);
		const start = { x: event.clientX, y: event.clientY, camera: store.camera };
		movedRef.current = false;
		const move = (moveEvent) => {
			const dx = moveEvent.clientX - start.x;
			const dy = moveEvent.clientY - start.y;
			if (!movedRef.current && Math.hypot(dx, dy) < 4) return;
			if (!movedRef.current) {
				setIsPanning(true);
				document.documentElement.classList.add('icon-map-is-panning');
			}
			movedRef.current = true;
			const { box, frameSize } = nowRef.current;
			if (box) store.cameraSet(cameraPanBy(start.camera, box, frameSize, dx, dy));
		};
		const up = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			window.removeEventListener('pointercancel', up);
			document.documentElement.classList.remove('icon-map-is-panning');
			setIsPanning(false);
		};
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', up);
	};
	return { isPanning, isHintShown, onPointerDown, stable };
}

// the land drawn as one: every shape stroked first, then every shape filled over the strokes, so that
// only the coast keeps a line and no border is seen between the blocks
const IconMapLandGraphic = memo(function IconMapLandGraphic({ land, look }) {
	return (
		<g className="icon-map-land">
			{look.land.strokeWidth > 0 ? (
				<g fill={look.land.stroke} stroke={look.land.stroke} strokeWidth={look.land.strokeWidth * 2} strokeLinejoin="round">
					{land.polygonList.map((points, index) => <polygon key={index} points={points} />)}
				</g>
			) : null}
			<g fill={look.land.fill} stroke={look.land.fill} strokeWidth="0.04" strokeLinejoin="round">
				{land.polygonList.map((points, index) => <polygon key={index} points={points} />)}
			</g>
			{land.noteList.map((note) => (
				<text key={note.id} x={note.x} y={note.y} className="icon-map-note" fill={note.color ?? look.note.color} fontSize={(note.size ?? 0) > 0.6 ? note.size : look.note.size} textAnchor="middle" dominantBaseline="central">
					{note.text}
				</text>
			))}
		</g>
	);
});

const IconMapItem = memo(function IconMapItem({ store, item, point, look, classList, gesture }) {
	const size = look.iconSize;
	const iconLook = iconLookIconGet(look, item, classList);
	// an icon smaller by a fact of its item (a lower mountain) keeps its base line and its middle
	const iconSize = size * iconLookScaleGet(look, item);
	const nameSize = look.name.size;
	const nameWidthMax = size * 1.12;
	// a long name is pressed together rather than run into its neighbour
	const nameLength = [...item.label].length * nameSize;
	return (
		<g
			className="icon-map-item"
			data-item-id={item.id}
			transform={`translate(${point.x} ${point.y})`}
			role="button"
			tabIndex={0}
			aria-label={item.label}
			onPointerEnter={() => store.hoverSet(item.id)}
			onPointerLeave={() => store.hoverSet('')}
			onClick={() => { if (!gesture.wasMoved()) store.open(item.id); }}
			onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); store.open(item.id); } }}
		>
			<rect className="icon-map-item-hit" x={-size * 0.6} y={-size * 0.55} width={size * 1.2} height={size * 1.05 + nameSize * 1.3} rx={size * 0.12} />
			<svg x={-iconSize / 2} y={size / 2 - iconSize} width={iconSize} height={iconSize} viewBox="-4 -4 108 108" overflow="visible">
				<IconOutlineGraphic icon={item.icon} look={iconLook} markSize={size / iconSize} />
			</svg>
			{nameSize > 0 ? (
				<text
					className="icon-map-item-name"
					y={size / 2 + nameSize * 0.9}
					fontSize={nameSize}
					fill={iconLook.name.color}
					fontWeight={iconLook.name.isBold ? 700 : 500}
					textAnchor="middle"
					{...(nameLength > nameWidthMax ? { textLength: nameWidthMax, lengthAdjust: 'spacingAndGlyphs' } : {})}
				>
					{item.label}
				</text>
			) : null}
		</g>
	);
});
