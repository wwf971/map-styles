import { useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { SegmentedControl } from '@wwf971/react-comp-misc';
import { IconGalleryView } from './IconGalleryView.jsx';
import { IconItemCard } from './IconItemCard.jsx';
import { IconLegend } from './IconLegend.jsx';
import { ICON_LOOK_DEFAULT } from './IconLook';
import { iconMapBoxGet, iconMapLandGet } from './IconMapLand.js';
import { IconMapView } from './IconMapView.jsx';
import { IconViewStore, ICON_VIEW_LIST } from './IconViewStore.js';
import { iconMapWord as w } from './icon-map-word';
import './IconMap.css';

// The map and the gallery of an icon set laid out together (doc/icon-map.md#the-layout): a head (the
// caller's, then the switch Map | Both | Gallery), the legend of the looks, the map and the gallery
// (one, or both side by side), and the card of the item open. A layout and nothing else: what an
// application keeps of the items comes in as classes the looks go by, words beside the groups, its
// own head and its own part of the card.
//
//   data.iconSet, data.baseMap   the set (IconSetData.ts) and the block map its points are on, or null
//   data.lookList     [{ id, label, look }] (two or more: the reader chooses); data.look: a single one
//   config.view       map | both | gallery: what is shown first; config.lookId: the look shown first
//   config.isFilled   it fills the place it is given (a portal card, a panel): the head and the legend
//                     are a column beside the map, the map takes the whole height, the wheel is the
//                     map's; else it stands in the flow of a document
//   head              the caller's head (a title, what it keeps of the items)
//   classListById, groupNoteById   as for the views (IconMapView.jsx, IconGalleryView.jsx)
//   cardContentGet    item -> the caller's part of the card of that item

export const IconMapGallery = observer(function IconMapGallery({ data = {}, config = {}, head = null, classListById, groupNoteById, cardContentGet }) {
	const [store] = useState(() => new IconViewStore({ view: config.view }));
	const iconSet = data.iconSet;
	const lookList = useMemo(() => data.lookList ?? (data.look ? [{ id: 'look', label: data.look.label, look: data.look }] : []), [data.lookList, data.look]);
	// the reader's choice, else the one the caller shows first, else the first, else the plain look
	const look = (lookList.find((one) => one.id === (store.lookId || config.lookId)) ?? lookList[0])?.look ?? ICON_LOOK_DEFAULT;
	const land = useMemo(() => iconMapLandGet(data.baseMap), [data.baseMap]);
	const box = useMemo(() => (iconSet ? iconMapBoxGet(land, iconSet, look.iconSize) : null), [land, iconSet, look.iconSize]);
	if (!iconSet) return null;
	const isFilled = config.isFilled === true;
	const hasMap = Boolean(box);
	const view = hasMap ? store.view : 'gallery';
	const itemOpen = iconSet.itemList.find((item) => item.id === store.openId) ?? null;
	return (
		<div className={`icon-map not-prose ${isFilled ? 'is-filled' : ''}`} style={box ? { '--icon-map-aspect': box.width / box.height } : undefined}>
			<IconHoverStyle store={store} />
			<div className="icon-map-layout">
				{/* the head and the legend: above the map in a document, a column beside it where the map fills its place */}
				<div className="icon-map-side">
					<header className="icon-map-head">
						<div className="icon-map-title">{head}</div>
						{hasMap ? (
							<SegmentedControl
								data={{ valueSelected: view, options: ICON_VIEW_LIST.map((value) => ({ value, label: w({ map: 'Map', both: 'Both', gallery: 'Gallery' }[value]) })) }}
								config={{ widthMode: 'equal', color: '#1c2430', classNameTrack: 'icon-map-view-track' }}
								onEvent={(_eventName, eventData) => { if (eventData?.valueSelected) store.viewSet(eventData.valueSelected); }}
							/>
						) : null}
					</header>
					<IconLegend store={store} lookList={lookList} look={look} itemList={iconSet.itemList} />
				</div>
				<div className={`icon-map-body is-${view}`}>
					{view !== 'gallery' ? <IconMapView store={store} iconSet={iconSet} land={land} box={box} look={look} classListById={classListById} wheel={isFilled ? 'zoom' : 'modifier'} /> : null}
					{view !== 'map' ? <IconGalleryView store={store} iconSet={iconSet} look={look} classListById={classListById} groupNoteById={groupNoteById} isScrolledInside={view === 'both' || isFilled} /> : null}
				</div>
			</div>
			{itemOpen ? (
				<IconItemCard store={store} item={itemOpen} iconSet={iconSet} look={look} classList={classListById?.get(itemOpen.id) ?? []}>
					{cardContentGet ? cardContentGet(itemOpen) : null}
				</IconItemCard>
			) : null}
		</div>
	);
});

export default IconMapGallery;

// the item the pointer is on, marked in the map and the gallery at once: one rule of css written for
// it, so that no item is drawn again when the pointer moves
const IconHoverStyle = observer(function IconHoverStyle({ store }) {
	const id = store.hoverId;
	if (!id || !/^[A-Za-z0-9_.-]+$/.test(id)) return null;
	return <style>{`.icon-map [data-item-id="${id}"] { --icon-hover: 1; }`}</style>;
});
