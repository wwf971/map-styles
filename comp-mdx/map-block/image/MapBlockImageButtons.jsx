import { useState } from 'react';
import { mapBlockWord } from '../map-block-word';
import { mapBlockImageDownload } from './map-block-image-browser.js';
import { mapBlockImageFileName } from './map-block-image.js';

// A map taken home as an image (doc/map-block-image.md): a picture of pixels (PNG) or a drawing
// of lines and words (SVG), both made from the map's data, never from the screen. The map is read
// when a button is pressed, as it is then; what is selected in it is drawn selected.
//
//   <MapBlockImageButtons mapDataGet={() => store.data} fileKey="jp-prefecture"
//     selectedIdListGet={() => [...]} drawing={drawing} label="Image" buttonClassName="…" />
//
// drawing: how the objects of the map are drawn (MapBlockDrawing.ts), as where the map is shown

export function MapBlockImageButtons({ mapDataGet, fileKey = 'map', selectedIdListGet, drawing = null, label, className = '', buttonClassName = 'map-block-header-button' }) {
	const [busy, busySet] = useState('');
	const [message, messageSet] = useState('');
	const download = async (format) => {
		const mapData = mapDataGet?.();
		if (!mapData || busy) return;
		busySet(format);
		messageSet('');
		const answer = await mapBlockImageDownload(mapData, { format, fileName: mapBlockImageFileName(fileKey, format), selectedIdList: selectedIdListGet?.() ?? [], drawing });
		busySet('');
		messageSet(answer?.code === 0 ? '' : answer?.message || mapBlockWord('The image was not made'));
	};
	return (
		<span className={`map-block-image-buttons ${className}`} role="group" aria-label={mapBlockWord('Download as an image')}>
			{label ? <span className="map-block-image-label">{label}</span> : null}
			<button type="button" className={buttonClassName} disabled={busy !== ''} aria-busy={busy === 'png'} title={mapBlockWord('A picture of pixels, twice as sharp as the map on a screen')} onClick={() => download('png')}>PNG</button>
			<button type="button" className={buttonClassName} disabled={busy !== ''} aria-busy={busy === 'svg'} title={mapBlockWord('A drawing of lines and words, sharp at any size')} onClick={() => download('svg')}>SVG</button>
			{message ? <span className="map-block-image-message" role="alert">{message}</span> : null}
		</span>
	);
}
