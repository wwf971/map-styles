import { mapBlockImageFileName, mapBlockSvgBuild } from './map-block-image.js';

// A block map as an image, in the browser (doc/map-block-image.md): the SVG of map-block-image.js
// drawn onto a canvas for a pixel image, and either one handed to the reader as a download.
//
//   await mapBlockImageDownload(mapData, { format: 'png', scale: 2, selectedIdList })  -> { code, message?, data? }
//   await mapBlockPngBuild(mapBlockSvgBuild(mapData), { scale: 2 })                     -> Blob (image/png)
//   fileDownload(textOrBlob, 'jp-prefecture.svg', 'image/svg+xml')

// the longest side of a pixel image: browsers refuse a canvas much larger
const PNG_SIDE_MAX = 8192;

// a file handed to the reader: a link to it pressed, and let go of a moment later
export function fileDownload(blobOrText, fileName, type = 'application/octet-stream') {
	const blob = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = fileName;
	link.rel = 'noopener';
	document.body.appendChild(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// the SVG drawn as pixels, `scale` pixels to a px of it (2: sharp on a screen of double density)
export async function mapBlockPngBuild(svg, { scale = 2 } = {}) {
	// the fonts the page has loaded are the ones the image is drawn with
	if (typeof document !== 'undefined' && document.fonts?.ready) await document.fonts.ready;
	const scaleUsed = Math.max(0.1, Math.min(scale, PNG_SIDE_MAX / Math.max(svg.width, svg.height)));
	const url = URL.createObjectURL(new Blob([svg.text], { type: 'image/svg+xml;charset=utf-8' }));
	try {
		const image = new Image();
		image.decoding = 'async';
		await new Promise((resolve, reject) => {
			image.onload = resolve;
			image.onerror = () => reject(new Error('The browser could not draw the SVG of the map'));
			image.src = url;
		});
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(svg.width * scaleUsed));
		canvas.height = Math.max(1, Math.round(svg.height * scaleUsed));
		const context = canvas.getContext('2d');
		if (!context) throw new Error('The browser gave no canvas to draw on');
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
		if (!blob) throw new Error('The browser did not make the PNG');
		return blob;
	} finally {
		URL.revokeObjectURL(url);
	}
}

// the map downloaded as an image: format 'svg' (vector) or 'png' (pixels); the rest of the
// options are those of mapBlockSvgBuild. The file is named after fileName, else the map's label
export async function mapBlockImageDownload(mapDataRaw, { format = 'svg', fileName, scale = 2, ...svgOption } = {}) {
	try {
		if (format !== 'svg' && format !== 'png') return { code: -1, message: `No image format ${format}: svg or png` };
		const svg = mapBlockSvgBuild(mapDataRaw, svgOption);
		const name = fileName ? mapBlockImageFileName(String(fileName).replace(/\.(svg|png)$/i, ''), format) : mapBlockImageFileName(mapDataRaw?.label, format);
		if (format === 'svg') {
			fileDownload(svg.text, name, 'image/svg+xml;charset=utf-8');
			return { code: 0, data: { fileName: name, width: svg.width, height: svg.height } };
		}
		const blob = await mapBlockPngBuild(svg, { scale });
		fileDownload(blob, name, 'image/png');
		return { code: 0, data: { fileName: name, size: blob.size } };
	} catch (error) {
		return { code: -1, message: error?.message || String(error) };
	}
}
