import { makeAutoObservable } from 'mobx';
import { ICON_MAP_CAMERA_FIT } from './IconMapCamera.js';

// What the views of one icon set share while they are shown (doc/icon-map.md#the-views): which of them
// is shown (the map, the gallery or both), the look chosen, where the map is looked at from, the item
// the pointer is on (marked in every view at once) and the item open in its card. The set, the looks
// and what an application keeps of the items are the caller's: this store keeps nothing of them.

export const ICON_VIEW_LIST = ['map', 'both', 'gallery'];

export class IconViewStore {
	view = 'map';
	// the look the reader chose among those given ('' none yet: the caller's first)
	lookId = '';
	// where the map is looked at from (IconMapCamera.js): the zoom, and the point in the middle
	camera = ICON_MAP_CAMERA_FIT;
	hoverId = '';
	openId = '';

	constructor({ view } = {}) {
		if (ICON_VIEW_LIST.includes(view)) this.view = view;
		makeAutoObservable(this, {}, { autoBind: true });
	}

	viewSet(view) {
		if (ICON_VIEW_LIST.includes(view)) this.view = view;
	}

	lookIdSet(lookId) {
		this.lookId = lookId;
	}

	cameraSet(camera) {
		this.camera = camera;
	}

	cameraFit() {
		this.camera = ICON_MAP_CAMERA_FIT;
	}

	hoverSet(itemId) {
		this.hoverId = itemId || '';
	}

	open(itemId) {
		this.openId = itemId || '';
	}

	close() {
		this.openId = '';
	}
}
