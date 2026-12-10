import { compDefine } from '@wwf971/react-doc';
import { ClimbLogView } from './ClimbLogView.jsx';

// the mode of a climbing log (doc/climb-log.md), never written as a block itself
export const ClimbLogModeDefine = compDefine(ClimbLogView, {
	placementList: ['objectFrontend'],
	expose: { meta: { label: 'Climbing log', description: 'Mountains on their map and in a gallery, with the climbs of one person', isNotInDoc: true } },
});
