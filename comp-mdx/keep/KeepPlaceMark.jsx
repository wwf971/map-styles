import { Cloud, HardDrive } from 'lucide-react';
import { KEEP_PLACE_ACCOUNT, keepPlaceLabelGet, keepPlaceSaysGet } from './map-styles-keep.js';
import './MapStylesKeep.css';

// The mark of the place a thing is kept in (map-styles-keep.js): a small icon beside the thing, the
// same for a map and for a conversation. A drive for this browser, a cloud for the account; what it
// means is its title, and its label where there is room for one.
//
//   place          browser | account
//   size           of the icon, in px
//   isLabelShown   the name of the place after the icon

export const KEEP_PLACE_ICON_BY_ID = { browser: HardDrive, account: Cloud };

export function keepPlaceIconGet(place) {
	return place === KEEP_PLACE_ACCOUNT ? Cloud : HardDrive;
}

export function KeepPlaceMark({ place, size = 13, isLabelShown = false, className = '' }) {
	const Icon = keepPlaceIconGet(place);
	const label = keepPlaceLabelGet(place);
	return (
		<span className={`map-styles-keep-mark ${className}`} data-place={place} title={keepPlaceSaysGet(place)} aria-label={isLabelShown ? undefined : label} role={isLabelShown ? undefined : 'img'}>
			<Icon size={size} strokeWidth={2} aria-hidden="true" />
			{isLabelShown ? <span className="map-styles-keep-mark-label">{label}</span> : null}
		</span>
	);
}
