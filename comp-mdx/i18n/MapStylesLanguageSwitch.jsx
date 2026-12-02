import { observer } from 'mobx-react-lite';
import { SegmentedControl } from '@wwf971/react-comp-misc';
import { MAP_STYLES_LANGUAGE_LIST, mapStylesLanguage } from './map-styles-i18n.js';

// The choice of a language (doc/map-styles-language.md): the page's segmented control, the language
// shown selected; the choice is remembered in this browser for every part of the package.
export const MapStylesLanguageSwitch = observer(function MapStylesLanguageSwitch({ className = '' }) {
	return (
		<div className={`map-styles-language ${className}`} aria-label="Language / 言語">
			<SegmentedControl
				data={{ valueSelected: mapStylesLanguage.code, options: MAP_STYLES_LANGUAGE_LIST.map((one) => ({ value: one.code, label: one.short })) }}
				config={{ color: '#1c2430', widthMode: 'auto' }}
				onEvent={(_eventName, eventData) => { if (eventData?.valueSelected) mapStylesLanguage.set(eventData.valueSelected); }}
			/>
		</div>
	);
});
