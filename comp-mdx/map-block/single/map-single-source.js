// The text of each part of the single-file component, as the page reads it: the same files the
// page runs for the preview (map-single-build.js puts a file together from them).
import cssSource from './map-single-css.js?raw';
import drawSource from './MapSingleDraw.jsx?raw';
import selectCoreSource from './map-single-select.js?raw';
import viewSource from './MapSingleView.jsx?raw';
import viewMobxSource from './MapSingleViewMobx.jsx?raw';
import selectSource from './MapSingleSelect.jsx?raw';
import selectMobxSource from './MapSingleSelectMobx.jsx?raw';

export const MAP_SINGLE_SOURCE_BY_NAME = {
	'map-single-css.js': cssSource,
	'MapSingleDraw.jsx': drawSource,
	'map-single-select.js': selectCoreSource,
	'MapSingleView.jsx': viewSource,
	'MapSingleViewMobx.jsx': viewMobxSource,
	'MapSingleSelect.jsx': selectSource,
	'MapSingleSelectMobx.jsx': selectMobxSource,
};
