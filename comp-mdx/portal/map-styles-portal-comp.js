import { compDefine, compIconDefine } from '@wwf971/react-doc';
import { createElement, Fragment } from 'react';
import { MapStylesShowcase } from './showcase/MapStylesShowcase.jsx';

// The components of the portals of the package, each exposing "portal": what makes a component
// one that can draw a portal (react-doc: main/doc_page_impl_portal.md#the-component-of-a-portal).
//
//   showcase/   the portal Showcase: the home page of the package (doc/map-styles-showcase.md)

// tiles of a map, one of them taken
const MapStylesShowcaseIcon = compIconDefine(createElement(Fragment, null,
	createElement('rect', { x: 3, y: 4, width: 7, height: 7, rx: 1.2 }),
	createElement('rect', { x: 12, y: 4, width: 9, height: 7, rx: 1.2 }),
	createElement('rect', { x: 3, y: 13, width: 11, height: 7, rx: 1.2 }),
	createElement('rect', { x: 16, y: 13, width: 5, height: 7, rx: 1.2, fill: 'currentColor' }),
));

// a home page has no switcher over it: its bar leads to the documents
export const MapStylesShowcaseDefine = compDefine(MapStylesShowcase, {
	placementList: ['portal'],
	expose: {
		meta: { label: 'map-styles: the portal Showcase', description: 'The home page of the package: its maps, its components and its editor, as demonstrations passing by under three topics', isNotInDoc: true },
		icon: MapStylesShowcaseIcon,
		portal: { switcherPlace: 'none' },
	},
});
