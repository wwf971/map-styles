import { LoaderCircle } from 'lucide-react';
import { SegmentedControl } from '@wwf971/react-comp-misc';
import { t } from '../i18n/map-styles-i18n.js';
import { keepPlaceIconGet } from './KeepPlaceMark.jsx';
import { KEEP_PLACE_LIST, keepPlaceLabelGet, keepPlaceMoveSaysGet, keepPlaceSaysGet } from './map-styles-keep.js';
import './MapStylesKeep.css';

// Where a thing is kept, as a state the reader changes (map-styles-keep.js): the two places side
// by side, the one the thing is in marked. A press on the other asks for the move; what the move
// needs first (somebody signed in) is asked for by whoever is told of the press.
//
//   [ ▣ This browser | ☁ Your account ]        the place it is in, marked
//   [ ▣ This browser | ◌ Your account ]        on its way to the account: the switch waits
//
//   place          the place the thing is kept in now
//   movingTo       the place it is being moved to ('' when it is not): the switch waits, and the
//                  icon of that place turns
//   onAsk          (place) => the reader pressed the other place
//   label          what is kept, for whoever does not see the page ("Where this map is kept")
//   titleByPlace   optional: what a press on a place does, in place of the words of the places
export function KeepPlaceSwitch({ place, movingTo = '', onAsk, label, titleByPlace = {} }) {
	const movingSays = movingTo === 'account' ? t('Moving to your account…') : movingTo ? t('Moving to this browser…') : '';
	const optionList = KEEP_PLACE_LIST.map((one) => {
		// the place the thing is on its way to turns, where its icon stands: nothing beside the switch
		// comes and goes, so what stands after it does not move
		const Icon = one === movingTo ? LoaderCircle : keepPlaceIconGet(one);
		const title = movingTo ? movingSays : titleByPlace[one] ?? (one === place ? keepPlaceSaysGet(one) : keepPlaceMoveSaysGet(one));
		return {
			value: one,
			label: <span className="map-styles-keep-switch-label" title={title}><Icon className={one === movingTo ? 'map-styles-keep-spin' : undefined} size={14} strokeWidth={2} aria-hidden="true" />{keepPlaceLabelGet(one)}</span>,
		};
	});
	return (
		<span className="map-styles-keep-switch" role="group" aria-label={label} aria-busy={movingTo ? true : undefined}>
			<SegmentedControl
				data={{ valueSelected: place, options: optionList }}
				config={{ color: '#1c2430', classNameTrack: 'map-styles-keep-switch-track', isDisabled: movingTo !== '' }}
				onEvent={(_eventName, eventData) => {
					if (eventData?.valueSelected && eventData.valueSelected !== place) onAsk?.(eventData.valueSelected);
				}}
			/>
			{/* said to whoever does not see the icon turn */}
			<span className="map-styles-keep-switch-state" role="status">{movingSays}</span>
		</span>
	);
}
