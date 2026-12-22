import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Download, FileJson, Image as ImageIcon, PenTool } from 'lucide-react';
import { MenuDropDown } from '@wwf971/react-comp-misc';
import { mapBlockDataTextBuild } from '../MapBlockData';
import { mapBlockWord } from '../map-block-word';
import { fileDownload, mapBlockImageDownload } from './map-block-image-browser.js';
import { mapBlockImageFileName } from './map-block-image.js';

// A map taken home as a file (doc/map-block-image.md#where-it-is-offered): one button, Download, with
// the download sign, and under it the files the map can be: a picture of pixels (PNG), a drawing of
// lines and words (SVG), both made from the map's data and never from the screen (what is selected is
// drawn selected), and its data (JSON). The map is read when a file is chosen, as it is then.
//
//   <MapBlockDownloadButton mapDataGet={() => store.data} fileKey="jp-prefecture"
//     selectedIdListGet={() => [...]} drawing={drawing} dataGet={() => …} buttonClassName="…" />
//
// drawing: how the objects of the map are drawn (MapBlockDrawing.ts), as where the map is shown.
// dataGet: the map its data is taken from, where that is not the one drawn (a map as last saved);
// absent, the one drawn.

const MENU_WIDTH = 280;

export function MapBlockDownloadButton({ mapDataGet, dataGet, fileKey = 'map', selectedIdListGet, drawing = null, className = '', buttonClassName = 'map-block-header-button' }) {
	const buttonRef = useRef(null);
	const menuRef = useRef(null);
	const [menuAt, setMenuAt] = useState(null);
	const [busy, setBusy] = useState('');
	const [message, setMessage] = useState('');
	const isMenuOpen = menuAt !== null;
	// open, the menu goes at a press anywhere else (the press still does what it does there), or at
	// Escape. a press on the button is the button's: it closes the menu itself
	useEffect(() => {
		if (!isMenuOpen) return undefined;
		const isOfMenu = (target) => Boolean(buttonRef.current?.contains(target) || menuRef.current?.contains(target));
		const pressOutside = (event) => {
			if (!isOfMenu(event.target)) setMenuAt(null);
		};
		const keyDown = (event) => {
			if (event.key === 'Escape') setMenuAt(null);
		};
		document.addEventListener('pointerdown', pressOutside, true);
		document.addEventListener('contextmenu', pressOutside, true);
		document.addEventListener('keydown', keyDown, true);
		return () => {
			document.removeEventListener('pointerdown', pressOutside, true);
			document.removeEventListener('contextmenu', pressOutside, true);
			document.removeEventListener('keydown', keyDown, true);
		};
	}, [isMenuOpen]);
	// under the button, its left edge on the button's, or its right edge where the window ends first
	const menuOpen = () => {
		const rect = buttonRef.current?.getBoundingClientRect();
		if (!rect) return;
		const x = rect.left + MENU_WIDTH > window.innerWidth - 8 ? Math.max(8, rect.right - MENU_WIDTH) : rect.left;
		setMenuAt({ x, y: rect.bottom + 4 });
	};
	const imageDownload = async (format) => {
		const mapData = mapDataGet?.();
		if (!mapData || busy) return;
		setBusy(format);
		setMessage('');
		const answer = await mapBlockImageDownload(mapData, { format, fileName: mapBlockImageFileName(fileKey, format), selectedIdList: selectedIdListGet?.() ?? [], drawing });
		setBusy('');
		setMessage(answer?.code === 0 ? '' : answer?.message || mapBlockWord('The image was not made'));
	};
	const dataDownload = () => {
		const mapData = (dataGet ?? mapDataGet)?.();
		if (!mapData) return;
		fileDownload(mapBlockDataTextBuild(mapData, 'pretty'), mapBlockImageFileName(fileKey, 'json'), 'application/json;charset=utf-8');
	};
	const itemLabel = (Icon, title, text) => (
		<span className="map-block-download-item">
			<Icon size={15} strokeWidth={2} aria-hidden="true" />
			<span className="map-block-download-item-words">
				<span className="map-block-download-item-title">{title}</span>
				<span className="map-block-download-item-text">{text}</span>
			</span>
		</span>
	);
	return (
		<span className={`map-block-download ${className}`}>
			<button
				ref={buttonRef}
				type="button"
				className={`${buttonClassName} map-block-download-button`}
				disabled={busy !== ''}
				aria-busy={busy !== ''}
				aria-haspopup="menu"
				aria-expanded={menuAt ? 'true' : 'false'}
				title={mapBlockWord('Download the map as an image or as data')}
				onClick={() => (menuAt ? setMenuAt(null) : menuOpen())}
			>
				<Download size={15} strokeWidth={2.2} aria-hidden="true" />
				<span>{mapBlockWord('Download')}</span>
				<ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" />
			</button>
			{message ? <span className="map-block-download-message" role="alert">{message}</span> : null}
			{/* over the page, never inside the place of the button (a card that clips what leaves it) */}
			{menuAt ? createPortal((
				<div ref={menuRef}>
					<MenuDropDown
						data={{
							items: [
								{ id: 'png', label: itemLabel(ImageIcon, mapBlockWord('Image (PNG)'), mapBlockWord('A picture of pixels, twice as sharp as the map on a screen')) },
								{ id: 'svg', label: itemLabel(PenTool, mapBlockWord('Image (SVG)'), mapBlockWord('A drawing of lines and words, sharp at any size')) },
								{ id: 'json', label: itemLabel(FileJson, mapBlockWord('Data (JSON)'), mapBlockWord('The map as data, to keep or to open again')) },
							],
						}}
						config={{ posOpen: menuAt, minWidth: MENU_WIDTH, isClickPropagationStopped: true, className: 'map-block-download-menu' }}
						onEvent={(eventType, eventData) => {
							if (eventType === 'closeRequest' || eventType === 'close' || eventType === 'backdropContextMenu') {
								setMenuAt(null);
								return;
							}
							if (eventType !== 'itemClick') return;
							setMenuAt(null);
							if (eventData.itemId === 'png' || eventData.itemId === 'svg') imageDownload(eventData.itemId);
							if (eventData.itemId === 'json') dataDownload();
						}}
					/>
				</div>
			), document.body) : null}
		</span>
	);
}

export default MapBlockDownloadButton;
