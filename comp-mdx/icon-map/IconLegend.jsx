import { observer } from 'mobx-react-lite';
import { SegmentedControl } from '@wwf971/react-comp-misc';
import { iconLookLegendGet } from './IconLook';
import { iconMapWord as w } from './icon-map-word';

// The looks a reader may choose between, and what the colors of the one chosen mean
// (doc/icon-map.md#the-legend): a segmented control of the looks (a state: the one marked is shown),
// and under it every labelled rule of the look with its swatch and how many items it colors; an
// entry no item falls in is pale.
//
//   store      IconViewStore (lookId)
//   lookList   [{ id, label, look }]; look: the one shown

export const IconLegend = observer(function IconLegend({ store, lookList, look, itemList }) {
	const legendList = iconLookLegendGet(look, itemList);
	const lookIdShown = lookList.find((one) => one.look === look)?.id ?? lookList[0]?.id ?? '';
	return (
		<div className="icon-legend">
			{lookList.length > 1 ? (
				<>
					<span className="icon-legend-word">{w('Colors')}</span>
					<SegmentedControl
						data={{ valueSelected: lookIdShown, options: lookList.map((one) => ({ value: one.id, label: one.label || one.id })) }}
						config={{ widthMode: 'auto', color: '#1c2430', classNameTrack: 'icon-legend-track' }}
						onEvent={(_eventName, eventData) => { if (eventData?.valueSelected) store.lookIdSet(eventData.valueSelected); }}
					/>
				</>
			) : null}
			{legendList.length ? (
				<ul className="icon-legend-list" aria-label={w('What the colors mean')}>
					{legendList.map((entry) => (
						<li key={entry.label} className={entry.count ? '' : 'is-empty'}>
							<span className="icon-legend-swatch" style={{ background: entry.color }} aria-hidden="true" />
							<span>{entry.label}</span>
							<span className="icon-legend-count">{entry.count}</span>
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
});

export default IconLegend;
