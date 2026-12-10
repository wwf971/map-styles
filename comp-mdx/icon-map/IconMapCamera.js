// Where the map of an icon map is looked at from (doc/icon-map.md#zoom-and-pan): a zoom (1: the whole
// map fits the frame) and the point of the map in the middle of the frame. What is drawn is the svg's
// viewBox, so a zoom or a pan scrolls nothing and moves no element: the frame keeps its size, and the
// wheel and a drag are the map's own. Pure functions: a camera, the box of the map (in its units) and
// the size of the frame (in pixels) in, a camera or a view out.
//
//   camera   { zoom, x, y }   x, y: the point of the map in the middle; null, the middle of the map

export const ICON_MAP_ZOOM_MAX = 12;
export const ICON_MAP_CAMERA_FIT = { zoom: 1, x: null, y: null };

// pixels per unit of the map when the whole map fits the frame
const fitScaleGet = (box, frame) => Math.min(frame.width / box.width, frame.height / box.height);

// the camera kept where it shows the map: the zoom between 1 and the most, the middle over the map
export function cameraClamp(camera, box, frame) {
	const zoom = Math.min(ICON_MAP_ZOOM_MAX, Math.max(1, Number.isFinite(camera.zoom) ? camera.zoom : 1));
	if (!box || frame.width <= 0 || frame.height <= 0) return { zoom, x: null, y: null };
	// along one axis, the middle of the frame stays over the map: a zoom about any point of the map keeps
	// that point under the pointer, and the map is never dragged out of sight (at most half the frame
	// shows sea beyond its edge). The whole map, as it is fitted, stands in the middle
	const axis = (value, start, length) => {
		const middle = start + length / 2;
		const at = zoom <= 1.0001 ? middle : value ?? middle;
		return Math.min(start + length, Math.max(start, at));
	};
	return { zoom, x: axis(camera.x, box.x, box.width), y: axis(camera.y, box.y, box.height) };
}

// what the frame shows: the viewBox, in units of the map, and how many pixels a unit is
export function cameraViewGet(camera, box, frame) {
	const clamped = cameraClamp(camera, box, frame);
	const scale = fitScaleGet(box, frame) * clamped.zoom;
	const width = frame.width / scale;
	const height = frame.height / scale;
	return { x: clamped.x - width / 2, y: clamped.y - height / 2, width, height, scale, zoom: clamped.zoom };
}

// zoomed by a factor about a point of the frame (in pixels from its top left), which stays where it is
export function cameraZoomAt(camera, box, frame, factor, frameX = frame.width / 2, frameY = frame.height / 2) {
	const view = cameraViewGet(camera, box, frame);
	const pointX = view.x + frameX / view.scale;
	const pointY = view.y + frameY / view.scale;
	const zoom = Math.min(ICON_MAP_ZOOM_MAX, Math.max(1, view.zoom * factor));
	const scale = view.scale * (zoom / view.zoom);
	const x = pointX - frameX / scale + frame.width / scale / 2;
	const y = pointY - frameY / scale + frame.height / scale / 2;
	return cameraClamp({ zoom, x, y }, box, frame);
}

// moved by a drag of so many pixels: the map follows the pointer
export function cameraPanBy(camera, box, frame, deltaX, deltaY) {
	const view = cameraViewGet(camera, box, frame);
	return cameraClamp({ zoom: view.zoom, x: view.x + view.width / 2 - deltaX / view.scale, y: view.y + view.height / 2 - deltaY / view.scale }, box, frame);
}
