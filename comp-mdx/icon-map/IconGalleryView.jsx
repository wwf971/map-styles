import { memo, useMemo } from 'react';
import { observer } from 'mobx-react-lite';
import { IconOutlineSvg } from './IconOutline.jsx';
import { iconLookGroupColorGet, iconLookIconGet, iconLookIsByGroup, iconLookScaleGet } from './IconLook';
import { iconSetByGroupGet } from './IconSetData';

// The gallery of an icon set (doc/icon-map.md#the-gallery): the items by group, in the order of the
// set, each as its icon, its name and its first fact; a press opens the item (the store's openId).
// Each group says how many items it has, or what the caller says of it (groupNoteById: "3 / 14").
//
//   store, iconSet, look, classListById   as for the map (IconMapView.jsx)
//   groupNoteById    Map: group id -> words at the end of its head; absent, the count of its items
//   isScrolledInside it is as tall as its place and scrolls inside it (beside the map, or filling)

const CLASS_LIST_NONE = [];

export const factTextGet = (fact, value) => (value === undefined || value === '' ? '' : `${typeof value === 'number' ? value.toLocaleString('en-US') : value}${fact.unit ? ` ${fact.unit}` : ''}`);

export const IconGalleryView = observer(function IconGalleryView({ store, iconSet, look, classListById, groupNoteById, isScrolledInside = false }) {
	const sectionList = useMemo(() => iconSetByGroupGet(iconSet), [iconSet]);
	const isGroupColored = iconLookIsByGroup(look);
	return (
		<div className={`icon-gallery ${isScrolledInside ? 'is-scrolled-inside' : ''}`}>
			<div className="icon-gallery-scroll">
				{sectionList.map(({ group, itemList }) => (
					<section key={group.id || '-'} className={`icon-gallery-group ${isGroupColored ? 'is-colored' : ''}`} style={{ '--icon-group-color': iconLookGroupColorGet(look, group.id) }}>
						{group.label ? (
							<h4 className="icon-gallery-head">
								<span className="icon-gallery-swatch" aria-hidden="true" />
								<span>{group.label}</span>
								<span className="icon-gallery-count">{groupNoteById?.get(group.id) ?? itemList.length}</span>
							</h4>
						) : null}
						<div className="icon-gallery-grid">
							{itemList.map((item) => (
								<IconGalleryItem key={item.id} store={store} item={item} iconSet={iconSet} look={look} classList={classListById?.get(item.id) ?? CLASS_LIST_NONE} />
							))}
						</div>
					</section>
				))}
			</div>
		</div>
	);
});

export default IconGalleryView;

const IconGalleryItem = memo(function IconGalleryItem({ store, item, iconSet, look, classList }) {
	const iconLook = iconLookIconGet(look, item, classList);
	const scale = iconLookScaleGet(look, item);
	const factFirst = iconSet.factList[0];
	const factText = factFirst ? factTextGet(factFirst, item.fact?.[factFirst.id]) : '';
	return (
		<button
			type="button"
			className="icon-gallery-item"
			data-item-id={item.id}
			onPointerEnter={() => store.hoverSet(item.id)}
			onPointerLeave={() => store.hoverSet('')}
			onClick={() => store.open(item.id)}
		>
			<span className="icon-gallery-picture" style={scale === 1 ? undefined : { '--icon-scale': scale }}>
				<IconOutlineSvg icon={item.icon} look={iconLook} markSize={1 / scale} />
			</span>
			<span className="icon-gallery-name" style={{ color: iconLook.name.color, fontWeight: iconLook.name.isBold ? 700 : 500 }}>{item.label}</span>
			{factText ? <span className="icon-gallery-fact">{factText}</span> : null}
		</button>
	);
});
