import { compDefine } from '@wwf971/react-doc';
import { IconMapObjectView } from './IconMapObjectView.jsx';

// the mode of a frontend object holding an icon set (doc/icon-map.md#the-mode-icons), never written as
// a block itself
export const IconMapModeDefine = compDefine(IconMapObjectView, {
	placementList: ['objectFrontend'],
	expose: { meta: { label: 'Icon map', description: 'An icon set on its base map and in a gallery', isNotInDoc: true } },
});
