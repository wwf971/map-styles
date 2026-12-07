import React, { useInsertionEffect } from 'react';
import { TILE_MAP_CSS } from './map-single-css.js';

// The drawing of the map: its shapes as buttons placed in percent of the board, a polygon cut to
// its outline, the notes over them, the legend under them. It keeps no state: what is selected
// and what a press does come from whoever uses it.
//
//   map             the map made ready to draw
//   selectedIdSet   the blocks drawn selected (a group is drawn selected when all of its are)
//   offIdSet        the blocks drawn faded, which take no press
//   onPress         (shape, event): a block or a group was pressed; none: the map is only shown
//   boardRef, boardProps, children   for what is drawn over the board (the box of a drag)
// the look of the maps, written into the page once, whatever the number of maps on it: a style
// element added later makes the browser work out the style of the whole page again
const TILE_MAP_STYLE_ID = 'tile-map-style';

function useTileMapStyle() {
	useInsertionEffect(() => {
		if (document.getElementById(TILE_MAP_STYLE_ID)) return;
		const element = document.createElement('style');
		element.id = TILE_MAP_STYLE_ID;
		element.textContent = TILE_MAP_CSS;
		document.head.appendChild(element);
	}, []);
}

export function TileMapDraw({ map, selectedIdSet, offIdSet, onPress, boardRef, boardProps, children, className = '', style }) {
	useTileMapStyle();
	const isSelected = (shape) => {
		if (!selectedIdSet) return false;
		if (shape.kind === 'block') return selectedIdSet.has(shape.id);
		return shape.blockIdList.length > 0 && shape.blockIdList.every((blockId) => selectedIdSet.has(blockId));
	};
	return (
		<div className={`tile-map ${className}`} style={{ maxWidth: map.widthMax, ...style }}>
			<div
				ref={boardRef}
				className={`tile-map-board ${onPress ? 'is-selectable' : ''}`}
				style={{ aspectRatio: map.aspect, backgroundColor: map.background, '--tile-map-cols': map.cols, '--tile-map-label': map.labelSize }}
				role="group"
				aria-label={map.label}
				{...boardProps}
			>
				{map.shapeList.map((shape) => {
					// off: by whoever uses the component, or by the map itself (a group it greys out)
					const isOff = shape.kind === 'block' && (offIdSet?.has(shape.id) === true || map.offIdList?.includes(shape.id) === true);
					const isOn = isSelected(shape);
					const [left, top, width, height] = shape.at;
					return (
						<button
							key={shape.id}
							type="button"
							className={`tile-map-shape is-${shape.kind} ${shape.clip ? 'is-polygon' : ''} ${isOn ? 'is-selected' : ''} ${isOff ? 'is-off' : ''}`}
							style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`, clipPath: shape.clip, ...shape.style }}
							data-shape-id={shape.id}
							aria-pressed={onPress ? isOn : undefined}
							tabIndex={onPress && !isOff ? 0 : -1}
							disabled={isOff}
							onClick={onPress && !isOff ? (event) => onPress(shape, event) : undefined}
						>
							{shape.ring ? (
								<svg className="tile-map-ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
									<polygon points={shape.ring} style={shape.ringStyle} />
								</svg>
							) : null}
							<span
								className={`tile-map-label ${shape.labelAt ? 'is-at' : ''} ${shape.isVertical ? 'is-vertical' : ''}`}
								style={shape.labelAt ? { left: `${shape.labelAt[0]}%`, top: `${shape.labelAt[1]}%` } : undefined}
							>
								{shape.label}
							</span>
						</button>
					);
				})}
				{map.lineList ? (
					<div className="tile-map-line-layer" aria-hidden="true">
						<svg className="tile-map-line-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
							{map.lineList.map((line, index) => (
								<path
									key={index}
									d={line.d}
									fill="none"
									stroke={line.color}
									strokeLinecap={line.cap}
									strokeLinejoin="round"
									vectorEffect="non-scaling-stroke"
									style={{ strokeWidth: `max(1px, calc(var(--tile-map-cell) * ${line.width}))`, strokeDasharray: line.dash ? line.dash.map((one) => `calc(var(--tile-map-cell) * ${one})`).join(' ') : undefined }}
								/>
							))}
						</svg>
						{map.markList.map((mark, index) => (
							<span
								key={index}
								className={`tile-map-line-mark is-${mark.shape}`}
								style={{ left: `${mark.at[0]}%`, top: `${mark.at[1]}%`, width: `calc(var(--tile-map-cell) * ${mark.size})`, height: `calc(var(--tile-map-cell) * ${mark.size})`, backgroundColor: mark.fill, borderColor: mark.stroke, borderWidth: `max(1px, calc(var(--tile-map-cell) * ${mark.strokeWidth}))` }}
							/>
						))}
						{map.nameList.map((name, index) => (
							<div key={index} className={`tile-map-note has-mark is-name is-${name.place} ${name.isDown ? 'is-down' : ''}`} style={{ left: `${name.at[0]}%`, top: `${name.at[1]}%`, ...name.style }}>
								<span className="tile-map-note-text">{name.text}</span>
							</div>
						))}
					</div>
				) : null}
				{map.noteList.map((note) => (
					<div key={note.id} className={`tile-map-note is-${note.place} ${note.symbol ? 'has-mark' : ''}`} style={{ left: `${note.at[0]}%`, top: `${note.at[1]}%`, ...note.style }}>
						{note.symbol ? (
							<svg className="tile-map-mark" viewBox="0 0 24 24" aria-hidden="true">
								{note.symbol === 'cross' ? <path d="M4 4 20 20M20 4 4 20" /> : null}
								{note.symbol === 'circle' ? <circle cx="12" cy="12" r="8.5" /> : null}
								{note.symbol === 'dot' ? <circle cx="12" cy="12" r="6" fill="currentColor" stroke="none" /> : null}
								{note.symbol === 'check' ? <path d="M4 13 10 19 20 5" /> : null}
							</svg>
						) : null}
						{note.text ? <span className="tile-map-note-text">{note.text}</span> : null}
					</div>
				))}
				{children}
			</div>
			{map.legendList.length > 0 ? (
				<ul className="tile-map-legend">
					{map.legendList.map((entry) => (
						<li key={entry.id}><span className="tile-map-swatch" style={entry.style} aria-hidden="true" />{entry.label}</li>
					))}
				</ul>
			) : null}
		</div>
	);
}
