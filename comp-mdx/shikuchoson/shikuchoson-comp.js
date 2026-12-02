import { compDefine } from '@wwf971/react-doc';
import { ShikuchosonSelector } from './ShikuchosonSelector.jsx';
import { ShikuchosonContents } from './ShikuchosonContents.jsx';

// the mode of a frontend object of the type shikuchoson.jp, never written as a block itself
export const ShikuchosonSelectorDefine = compDefine(ShikuchosonSelector, {
	placementList: ['objectFrontend'],
	expose: { meta: { label: 'Japanese area selector', description: 'Regions, prefectures and municipalities of Japan, selected together', isNotInDoc: true } },
});

// the mode Contents: what the object holds (its parts, their stacks of instances, its maps), walked by paths
export const ShikuchosonContentsDefine = compDefine(ShikuchosonContents, {
	placementList: ['objectFrontend'],
	expose: { meta: { label: 'Japanese areas: contents', description: 'The parts of a Japanese area selector and their stacks, walked by paths', isNotInDoc: true } },
});
