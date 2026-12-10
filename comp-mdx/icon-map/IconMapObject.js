import { mapBlockAssetRead } from '../map-block/MapBlockObject.js';
import { iconLookNormalize } from './IconLook';
import { iconSetTextParse } from './IconSetData';

// Icon sets kept as a frontend object (doc/icon-map.md#a-frontend-object): an icon set and the looks
// it is shown in are assets of kinds icon-set and look; the base map is a block map of the same object
// (kind map). What a mode reads is here: an asset by reference, parsed once per text, so that the same
// text gives the same object back; and everything a view of the set needs, read together.

export const ICON_MAP_KIND_SET = 'icon-set';
export const ICON_MAP_KIND_LOOK = 'look';

const parsedByKindText = new Map();
const parsedCountMax = 24;

// a parse kept by the text it was made of
export function iconMapParsedGet(kind, text, parse) {
	const key = `${kind}\u0000${text}`;
	if (!parsedByKindText.has(key)) {
		parsedByKindText.set(key, parse(text));
		if (parsedByKindText.size > parsedCountMax) parsedByKindText.delete(parsedByKindText.keys().next().value);
	}
	return parsedByKindText.get(key);
}

const lookTextParse = (text) => {
	try {
		return { code: 0, data: iconLookNormalize(JSON.parse(text)) };
	} catch (error) {
		return { code: 1, message: `Not json: ${error.message}` };
	}
};
const PARSE_BY_KIND = { [ICON_MAP_KIND_SET]: iconSetTextParse, [ICON_MAP_KIND_LOOK]: lookTextParse };

// the assets of a kind, in the order of the object's lists
export function iconMapAssetListGet(service, kind) {
	return (service?.assetList(kind) ?? []).filter((asset) => asset.status !== 'deleted');
}

// an asset of a kind by reference (key, path, name:…), else the first of its kind when isFirstTaken:
// { status: none | loading | done | error, data?, text?, asset?, message }. parse: for a kind this
// file does not know (an application's)
export function iconMapAssetRead(service, kind, ref, { isFirstTaken = false, parse = PARSE_BY_KIND[kind] } = {}) {
	if (!service) return { status: 'error', message: 'No object' };
	const asset = ref ? service.assetGet(ref) : isFirstTaken ? iconMapAssetListGet(service, kind)[0] : null;
	if (!asset) {
		if (!ref && !isFirstTaken) return { status: 'none', message: '' };
		if (service.object?.status !== 'done') return { status: 'loading', message: '' };
		return { status: 'error', message: ref ? `The object has no ${kind} ${ref}` : `The object has no ${kind} yet` };
	}
	const read = service.assetTextGet(asset.key);
	if (read.status !== 'done') return { status: read.status, asset, message: read.message ?? '' };
	const parsed = iconMapParsedGet(kind, read.text, parse);
	if (parsed.code !== 0) return { status: 'error', asset, text: read.text, message: parsed.message };
	return { status: 'done', asset, text: read.text, data: parsed.data, message: '' };
}

// what a view of a set needs: the set (param.set, else the first), its base map, every look of the
// object (the one named by param.look shown first): { status: loading | error | done, message,
// iconSet, setAsset, baseMap, baseMessage, lookList, lookFirstId }
export function iconMapViewRead(service, param = {}) {
	const setRead = iconMapAssetRead(service, ICON_MAP_KIND_SET, param.set, { isFirstTaken: true });
	if (setRead.status === 'error') return { status: 'error', message: setRead.message };
	if (setRead.status !== 'done') return { status: 'loading', message: '' };
	const iconSet = setRead.data;
	const baseRead = iconSet.baseMap ? mapBlockAssetRead(service, iconSet.baseMap) : null;
	if (baseRead && baseRead.status !== 'done' && baseRead.status !== 'error') return { status: 'loading', message: '' };
	const lookList = iconMapAssetListGet(service, ICON_MAP_KIND_LOOK)
		.map((asset) => ({ asset, read: iconMapAssetRead(service, ICON_MAP_KIND_LOOK, asset.key) }))
		.filter(({ read }) => read.status === 'done')
		.map(({ asset, read }) => ({ id: asset.key, label: read.data.label || asset.name || asset.key, look: read.data }));
	return {
		status: 'done',
		message: '',
		iconSet,
		setAsset: setRead.asset,
		baseMap: baseRead?.status === 'done' ? baseRead.data : null,
		baseMessage: baseRead?.status === 'error' ? baseRead.message : '',
		lookList,
		lookFirstId: param.look ? service.assetGet(param.look)?.key ?? '' : '',
	};
}
