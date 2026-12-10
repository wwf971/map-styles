import { memo, useId } from 'react';
import { iconGeometryGet } from './IconSetData';

// The icon of an item (doc/icon-map.md#the-icon): its outline (IconSetData.ts, the profile), drawn in
// the look it is given (IconLook.ts, iconLookIconGet): a fill, a stroke, the top in another color
// (snow) with a ragged lower edge, a plume where the item says it has one, and the mark the look puts
// on its top (a flag). Drawn in a box of 100 x 100: IconOutlineGraphic inside an svg of the caller (the
// map), IconOutlineSvg as an svg of its own.

const geometryByProfile = new Map();
function geometryGet(icon) {
	if (!icon) return null;
	const key = `${icon.profile}|${(icon.featureList ?? []).map((one) => `${one.kind}${one.x}`).join(',')}`;
	if (!geometryByProfile.has(key)) geometryByProfile.set(key, iconGeometryGet(icon));
	return geometryByProfile.get(key);
}

// the lower edge of the cap: a few teeth across, as snow lies in the gullies
function capPathBuild(top, cut) {
	const pointList = [];
	for (let x = 100, index = 0; x >= 0; x -= 8, index += 1) pointList.push(`L${x} ${cut + (index % 2 === 0 ? 0 : 5)}`);
	return `M0 ${top - 4} H100 V${cut} ${pointList.join(' ')} Z`;
}

// a flag planted on the top (the look's mark): a tall pole and a large cloth in the wind, on the side
// away from the nearer edge of the box, drawn with a white edge so that it stands out over any land or
// icon. size: the mark's own scale, so that a small icon still carries a flag as large as any other
function IconFlag({ geometry, look, size = 1 }) {
	const x = geometry.topX;
	const base = geometry.top + 2;
	const poleTop = geometry.top - 40 * size;
	const side = x > 72 ? -1 : 1;
	const width = 30 * size;
	const height = 20 * size;
	const tip = x + side * width;
	const wave = (share) => x + side * width * share;
	const cloth = `M${x} ${poleTop} C${wave(0.35)} ${poleTop - height * 0.22} ${wave(0.65)} ${poleTop + height * 0.22} ${tip} ${poleTop + height * 0.06} L${tip} ${poleTop + height * 0.94} C${wave(0.65)} ${poleTop + height * 1.1} ${wave(0.35)} ${poleTop + height * 0.66} ${x} ${poleTop + height} Z`;
	return (
		<g className="icon-outline-flag">
			<line x1={x} y1={base} x2={x} y2={poleTop - 2 * size} stroke="#ffffff" strokeWidth={6 * size} strokeLinecap="round" />
			<line x1={x} y1={base} x2={x} y2={poleTop - 2 * size} stroke="#1f2937" strokeWidth={3 * size} strokeLinecap="round" />
			<path d={cloth} fill={look.markColor} stroke="#ffffff" strokeWidth={5 * size} strokeLinejoin="round" paintOrder="stroke" />
			<path d={cloth} fill="none" stroke="#7a0b12" strokeWidth={1.4 * size} strokeLinejoin="round" />
		</g>
	);
}

export const IconOutlineGraphic = memo(function IconOutlineGraphic({ icon, look, markSize = 1 }) {
	const clipId = useId().replace(/:/g, '');
	const geometry = geometryGet(icon);
	if (!geometry) {
		// no outline: a plain mark, so that the item is still seen
		return <circle cx="50" cy="60" r="26" fill={look.fill} stroke={look.stroke} strokeWidth={look.strokeWidth} />;
	}
	const cut = geometry.top + (100 - geometry.top) * look.capDepth;
	return (
		<g className="icon-outline-graphic">
			{geometry.plumeList.map((plume, index) => (
				<g key={index} className="icon-outline-plume" fill={look.plume} stroke={look.stroke} strokeWidth={look.strokeWidth * 0.5} opacity="0.9">
					<circle cx={plume.x + 3} cy={plume.y - 7} r="4.5" />
					<circle cx={plume.x + 9} cy={plume.y - 12} r="5.5" />
					<circle cx={plume.x + 16} cy={plume.y - 15} r="4.5" />
				</g>
			))}
			<path d={geometry.path} fill={look.fill} />
			{look.cap ? (
				<>
					<clipPath id={clipId}>
						<path d={geometry.path} />
					</clipPath>
					<path d={capPathBuild(geometry.top, cut)} fill={look.cap} clipPath={`url(#${clipId})`} />
				</>
			) : null}
			<path d={geometry.path} fill="none" stroke={look.stroke} strokeWidth={look.strokeWidth} strokeLinejoin="round" />
			{look.mark === 'flag' ? <IconFlag geometry={geometry} look={look} size={markSize} /> : null}
		</g>
	);
});

export const IconOutlineSvg = memo(function IconOutlineSvg({ icon, look, markSize = 1, className = '', title }) {
	return (
		<svg className={`icon-outline ${className}`} viewBox="-4 -4 108 108" overflow="visible" role="img" aria-label={title}>
			<IconOutlineGraphic icon={icon} look={look} markSize={markSize} />
		</svg>
	);
});
