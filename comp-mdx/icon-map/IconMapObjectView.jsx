import { observer } from 'mobx-react-lite';
import { IconMapGallery } from './IconMapGallery.jsx';
import { iconMapViewRead } from './IconMapObject.js';
import { iconMapWord as w } from './icon-map-word';

// The mode "icons" of a frontend object holding an icon set (doc/icon-map.md#the-mode-icons): the set
// on its base map and in its gallery, colored by the looks of the object; nothing kept of the items.
//
//   param.set      the icon set (an asset reference); absent, the first of the object
//   param.look     the look shown first; the reader switches between all the looks of the object
//   param.view     map | both | gallery: what is shown first
//   param.layout   fill: it fills the place it is given (a portal card, a panel) and the wheel zooms its
//                  map; flow (default): it stands in a document, as tall as its width makes it

export const IconMapObjectView = observer(function IconMapObjectView({ data = {}, config = {} }) {
	const service = config.objectFrontend;
	if (!service) return <p className="doc-error">IconMapMode is a mode of a frontend object (ObjectFrontend).</p>;
	const param = data.param ?? {};
	const read = iconMapViewRead(service, param);
	if (read.status === 'error') return <p className="doc-error">{w('The icon set cannot be read: {message}', { message: read.message })}</p>;
	if (read.status !== 'done') return <p className="icon-map-wait">{w('Reading the icons…')}</p>;
	const isFilled = param.layout === 'fill';
	return (
		<div className={`icon-map-object not-prose ${isFilled ? 'is-filled' : ''}`}>
			{read.baseMessage ? <p className="doc-error">{w('The base map cannot be read: {message}', { message: read.baseMessage })}</p> : null}
			<IconMapGallery
				data={{ iconSet: read.iconSet, baseMap: read.baseMap, lookList: read.lookList }}
				config={{ view: param.view, lookId: read.lookFirstId, isFilled }}
				head={read.iconSet.label ? <strong>{read.iconSet.label}</strong> : null}
			/>
		</div>
	);
});

export default IconMapObjectView;
