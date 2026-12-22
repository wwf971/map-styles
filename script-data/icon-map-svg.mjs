// Standalone print view for icon sets. The caller supplies an optional list of
// marked ids in legend order. The SVG has no CSS, network or runtime dependencies.
import { iconGeometryGet, iconSetNormalize } from '../comp-mdx/icon-map/IconSetData.ts';
import { iconMapLandGet, iconMapPointGet } from '../comp-mdx/icon-map/IconMapLand.js';
import { mapBlockDataNormalize } from '../comp-mdx/map-block/MapBlockData.ts';
import { xmlEscape } from '../comp-mdx/map-block/image/map-block-image.js';

export function iconMapSvgBuild(set, map, marked = [], { landColor = '#D6EBE5', ink = '#393651', accent = '#F6B4B0' } = {}) {
	const land = iconMapLandGet(mapBlockDataNormalize(map));
	const items = iconSetNormalize(set).itemList.filter(item => item.at);
	const order = new Map([...new Set(marked)].map((id, index) => [id, index + 1]));
	const byId = new Map(items.map(item => [item.id, item]));
	const legend = [...order.keys()].map(id => {
		if (!byId.has(id)) throw new Error('Missing map point ' + id);
		return byId.get(id).label;
	});
	const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${land.width * 10}" height="${land.height * 10}" viewBox="0 0 ${land.width} ${land.height}">`,
		`<title>${xmlEscape([set.label, ...legend].join(' · '))}</title>`,
		`<g fill="${xmlEscape(landColor)}">`];
	for (const points of land.polygonList) out.push(`<polygon points="${points}"/>`);
	out.push('</g><g fill="#607C83">');
	for (const item of items) {
		const { x, y } = iconMapPointGet(land, item.at);
		const profile = iconGeometryGet(item.icon)?.path;
		out.push(`<g data-id="${xmlEscape(item.id)}" transform="translate(${x} ${y})"><title>${xmlEscape(item.label)}</title>` +
			(profile ? `<path d="${profile}" transform="translate(-1.75 -2.1) scale(.035)"/>` : '<circle r="1"/>') + '</g>');
	}
	out.push(`</g><g text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="4.3" fill="${xmlEscape(ink)}">`);
	for (const [id, number] of order) {
		const { x, y } = iconMapPointGet(land, byId.get(id).at);
		out.push(`<g data-mark="${xmlEscape(id)}" transform="translate(${x} ${y})"><circle r="3.55" stroke="white" stroke-width=".65" fill="${xmlEscape(accent)}"/><text y="1.55">${number}</text></g>`);
	}
	out.push('</g></svg>');
	return { text: out.join(''), width: land.width, height: land.height, legend, count: items.length };
}

// A landscape print view. Keep every name with its own profile. Allocate more
// space to the crowded middle latitudes, then move nearby labels as a unit.
export function iconMapNamedSvgBuild(set, map, marked = [], { smoke = [], planned = [] } = {}) {
	const land = iconMapLandGet(mapBlockDataNormalize(map));
	const items = iconSetNormalize(set).itemList.filter(item => item.at);
	const ids = new Set(marked), plumes = new Set(smoke), plans = new Set(planned);
	for (const id of [...plumes, ...plans]) {
		if (!items.some(item => item.id === id)) throw new Error('Missing map point ' + id);
	}
	const legend = [...ids].map(id => {
		const item = items.find(one => one.id === id);
		if (!item) throw new Error('Missing map point ' + id);
		return item.label;
	});
	const width = 1220, height = 666;
	const project = ([x,y]) => [Math.round(x*width/land.width),
		Math.round((y + 0.65 * Math.max(0, Math.min(y-51, 55))) * height / (land.height + 0.65*55))];
	const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
		`<title>${xmlEscape([set.label, ...legend].join(' · '))}</title><g fill="#D6EBE5">`];
	for (const points of land.polygonList) out.push(`<polygon points="${points.split(' ').map(pair => project(pair.split(',').map(Number)).join(',')).join(' ')}"/>`);
	out.push('</g><g text-anchor="middle" font-family="Hiragino Sans, Yu Gothic, sans-serif" fill="#393651" font-size="12">');
	const placed = [];
	const points = items.map(item => {
		const point = iconMapPointGet(land, item.at);
		const [x,y] = project([point.x,point.y]);
		const plan = plans.has(item.id);
		return { item,x,y,flag:ids.has(item.id),smoke:plumes.has(item.id),plan,
			w: Math.max(38, 12*[...item.label].length + (plan ? 30 : 4)) };
	});
	// Place flags and circled summits first, then the names with the least room to spare.
	const crowded = p => points.filter(q => Math.abs(q.x-p.x)<68 && Math.abs(q.y-p.y)<43).length;
	points.sort((a,b) => Number(b.flag)-Number(a.flag) || Number(b.plan)-Number(a.plan) || crowded(b)-crowded(a) || b.w-a.w);
	for (const p of points) {
		let best;
		const above = p.smoke ? 34 : p.flag ? 21 : p.plan ? 23 : 10;
		for (let dx=-96;dx<=96;dx+=2) for (let dy=-80;dy<=80;dy+=2) {
			const score = dx*dx+1.6*dy*dy;
			if (best && score>=best.score) continue;
			const x = p.x+dx, y=p.y+dy;
			const left=x-p.w/2, right=x+p.w/2, top=y-above, bottom=y+(p.plan ? 28 : 17);
			if (left<0 || top<0 || right>width || bottom>height || placed.some(b => left<b.right && right>b.left && top<b.bottom && bottom>b.top)) continue;
			best={ x,y,left,right,top,bottom,score };
		}
		if (!best) throw new Error('No label space for ' + p.item.id);
		placed.push(best);
		const profile=iconGeometryGet(p.item.icon);
		out.push(`<g data-id="${xmlEscape(p.item.id)}" transform="translate(${best.x} ${best.y})">`);
		if (profile) out.push(`<path fill="#607C83" transform="translate(-10 -10) scale(.20 .12)" d="${profile.path}"/>`);
		const x = (profile?.topX ?? 50)*.20-10;
		const y = (profile?.top ?? 0)*.12-10;
		if (p.smoke) {
			out.push(`<g data-smoke="${xmlEscape(p.item.id)}" transform="translate(${x} ${y})" fill="#827CA2">` +
				'<path d="M0 0Q-6 -4 -2 -10Q1 -13 -4 -16Q4 -14 1 -8Q-2 -4 0 0Z"/>' +
				'<path opacity=".78" d="M-3 -10C-10 -11 -9 -17 -5 -18C-4 -23 4 -23 5 -19C12 -19 12 -12 6 -12L0 -12Z"/></g>');
		}
		if (p.plan) {
			// A single pen stroke loops back past its starting point. Leave the label unfilled.
			const wide = p.w > 72;
			const loop = wide
				? 'M29 -9 C12 -20 -23 -16 -40 -6 C-53 2 -49 13 -32 19 C-16 25 13 23 31 17 S54 0 42 -10 Q31 -19 3 -18'
				: 'M-23 -9 C-41 -5 -55 7 -41 16 C-21 28 31 23 43 11 C59 -6 23 -19 3 -17 Q-18 -17 -35 -10';
			out.push(`<path data-plan="${xmlEscape(p.item.id)}" transform="rotate(${wide ? -5 : 5}) scale(${(p.w-6)/100} 1)" ` +
				`d="${loop}" fill="none" stroke="#5055A4" stroke-width="2.1" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`);
		}
		if (p.flag) {
			out.push(`<g data-mark="${xmlEscape(p.item.id)}" transform="translate(${x} ${y})"><path d="M0 1V-11" stroke="#393651" stroke-width="1.3"/><path fill="#DD3946" d="M0 -11H12L9 -7L12 -3H0Z"/></g>`);
		}
		out.push(`<text y="14" font-weight="${p.flag || p.plan ? 800 : 500}">${xmlEscape(p.item.label)}</text></g>`);
	}
	out.push('</g></svg>');
	return {text:out.join(''),width,height,legend,count:items.length};
}
