import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { observer } from 'mobx-react-lite';
import { CrossIcon, LeftIcon, RightIcon } from '@wwf971/react-comp-misc';
import { factTextGet } from './IconGalleryView.jsx';
import { IconOutlineSvg } from './IconOutline.jsx';
import { iconLookIconGet } from './IconLook';
import { iconMapWord as w } from './icon-map-word';

// The card of an item (doc/icon-map.md#the-card): a dialog over the page with its icon, name, second
// line, group, facts and link, and the way to the item before and after in the order of the set (←, →;
// Escape closes it). What an application keeps of the item (the days it was visited, a form to add
// one) is its own, given as children: the card lays it out under the facts and knows nothing of it.
//
//   store       IconViewStore (openId)
//   item, iconSet, look, classList   the item, its set, the look and the classes given for the while
//   children    the application's part of the card

export const IconItemCard = observer(function IconItemCard({ store, item, iconSet, look, classList = [], children }) {
	const index = iconSet.itemList.indexOf(item);
	const itemBefore = iconSet.itemList[index - 1];
	const itemAfter = iconSet.itemList[index + 1];
	const group = iconSet.groupList.find((one) => one.id === item.groupId);
	const iconLook = iconLookIconGet(look, item, classList);
	useEffect(() => {
		// heard before anyone else (capture on the window) and kept from them: while the card is open, its
		// keys are its own, not those of a page or a portal around it (Escape leaving an enlarged view)
		const keyDown = (event) => {
			if (event.target instanceof HTMLInputElement && event.key !== 'Escape') return;
			const action = event.key === 'Escape' ? store.close
				: event.key === 'ArrowLeft' && itemBefore ? () => store.open(itemBefore.id)
					: event.key === 'ArrowRight' && itemAfter ? () => store.open(itemAfter.id) : null;
			if (!action) return;
			event.stopPropagation();
			event.preventDefault();
			action();
		};
		window.addEventListener('keydown', keyDown, true);
		return () => window.removeEventListener('keydown', keyDown, true);
	}, [store, itemBefore, itemAfter]);
	const factShownList = iconSet.factList.filter((fact) => item.fact?.[fact.id] !== undefined);
	const card = (
		<div className="icon-card-scrim" onPointerDown={(event) => { if (event.target === event.currentTarget) store.close(); }}>
			<div className="icon-card" role="dialog" aria-label={item.label} style={{ '--icon-group-color': iconLook.color }}>
				<header className="icon-card-head">
					<IconOutlineSvg icon={item.icon} look={iconLook} className="icon-card-icon" />
					<div className="icon-card-title">
						{group ? <span className="icon-card-group">{group.label}</span> : null}
						<strong>{item.label}</strong>
						{item.subLabel ? <span className="icon-card-sub-label">{item.subLabel}</span> : null}
					</div>
					<div className="icon-card-nav">
						<button type="button" className="icon-button" aria-label={w('Previous')} title={itemBefore ? itemBefore.label : w('The first of the set')} disabled={!itemBefore} onClick={() => store.open(itemBefore.id)}><LeftIcon /></button>
						<span className="icon-card-index">{index + 1} / {iconSet.itemList.length}</span>
						<button type="button" className="icon-button" aria-label={w('Next')} title={itemAfter ? itemAfter.label : w('The last of the set')} disabled={!itemAfter} onClick={() => store.open(itemAfter.id)}><RightIcon /></button>
						<button type="button" className="icon-button" aria-label={w('Close')} title={w('Close')} onClick={store.close}><CrossIcon /></button>
					</div>
				</header>
				{factShownList.length || item.link ? (
					<dl className="icon-card-fact-list">
						{factShownList.map((fact) => (
							<div key={fact.id} className="icon-card-fact">
								<dt>{fact.label}</dt>
								<dd>{factTextGet(fact, item.fact[fact.id])}</dd>
							</div>
						))}
						{item.link ? (
							<div className="icon-card-fact">
								<dt>{w('More about it')}</dt>
								<dd><a href={item.link} target="_blank" rel="noreferrer">{new URL(item.link).hostname}</a></dd>
							</div>
						) : null}
					</dl>
				) : null}
				{children}
			</div>
		</div>
	);
	return typeof document === 'undefined' ? card : createPortal(card, document.body);
});

export default IconItemCard;
