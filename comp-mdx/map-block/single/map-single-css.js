// The look of the component, kept in the file that uses it: the component writes it into the
// page once, in a style element of its own, so nothing has to be imported beside the file.
// Lengths said in cells follow the map as drawn: --tile-map-cell is the width of one cell.
export const TILE_MAP_CSS = `
.tile-map { width: 100%; margin-inline: auto; }
.tile-map-board { position: relative; box-sizing: border-box; width: 100%; border: 1px solid #d5dde6; border-radius: 6px; overflow: hidden; container-type: inline-size; -webkit-user-select: none; user-select: none; touch-action: pan-y; }
.tile-map-board > * { --tile-map-cell: calc(100cqw / var(--tile-map-cols)); }
.tile-map-shape { position: absolute; box-sizing: border-box; display: flex; align-items: center; justify-content: center; margin: 0; padding: 0; border: 1px solid #ffffff; border-radius: 3px; background-color: #dfe6ee; color: #172033; font: inherit; font-size: calc(var(--tile-map-cell) * var(--tile-map-label)); font-weight: 700; line-height: 1.15; text-align: center; cursor: default; }
.tile-map-shape.is-group { border-style: dashed; border-color: #9aa8b7; font-size: calc(var(--tile-map-cell) * var(--tile-map-label) * 0.88); font-weight: 800; }
.tile-map-shape.is-polygon { border-width: 0; border-color: transparent; border-radius: 0; }
.tile-map-label { position: relative; z-index: 2; max-width: 100%; overflow-wrap: anywhere; pointer-events: none; }
.tile-map-label.is-at { position: absolute; max-width: none; transform: translate(-50%, -50%); white-space: nowrap; }
.tile-map-label.is-vertical { max-width: none; writing-mode: vertical-rl; text-orientation: upright; white-space: nowrap; letter-spacing: 0.04em; }
.tile-map-ring { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.tile-map-ring polygon { fill: none; stroke: #ffffff; stroke-width: 2px; vector-effect: non-scaling-stroke; }
.tile-map-shape.is-group .tile-map-ring polygon { stroke: #9aa8b7; stroke-dasharray: 4 3; }
.tile-map-board.is-selectable .tile-map-shape { cursor: pointer; transition: filter 120ms ease, box-shadow 120ms ease; }
.tile-map-board.is-selectable .tile-map-shape:hover { z-index: 3; filter: brightness(0.96); box-shadow: 0 1px 5px rgb(31 41 55 / 22%); }
.tile-map-board.is-selectable .tile-map-shape:focus-visible { z-index: 4; outline: 2px solid #2563eb; outline-offset: 1px; }
.tile-map-shape.is-selected { z-index: 2; }
.tile-map-shape.is-selected::before { position: absolute; inset: 1px; z-index: 0; border: 2px solid #475569; border-radius: 2px; outline: 1px solid rgb(255 255 255 / 94%); outline-offset: -4px; content: ''; pointer-events: none; }
.tile-map-shape.is-polygon.is-selected::before { display: none; }
.tile-map-shape.is-polygon.is-selected .tile-map-ring polygon { stroke: #475569; stroke-width: 7px; }
.tile-map-shape.is-off { opacity: 0.42; filter: saturate(0.25); cursor: default; }
.tile-map-box { position: absolute; z-index: 9; box-sizing: border-box; border: 1px solid #2563eb; background: rgb(37 99 235 / 14%); pointer-events: none; }
.tile-map-box.is-whole { border-color: #0f766e; background: rgb(15 118 110 / 14%); }
.tile-map-note { position: absolute; z-index: 5; width: 0; height: 0; color: #d92d20; font-size: calc(var(--tile-map-cell) * var(--tile-map-note)); font-weight: 500; line-height: 1.2; pointer-events: none; --tile-map-gap: calc(var(--tile-map-cell) * var(--tile-map-mark) * 0.5 + var(--tile-map-cell) * 0.08); }
.tile-map-note:not(.has-mark) { --tile-map-gap: 0px; }
.tile-map-mark { position: absolute; top: 0; left: 0; width: calc(var(--tile-map-cell) * var(--tile-map-mark)); height: calc(var(--tile-map-cell) * var(--tile-map-mark)); transform: translate(-50%, -50%); overflow: visible; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
.tile-map-note-text { position: absolute; white-space: pre; }
.tile-map-note.is-right > .tile-map-note-text { top: 0; left: var(--tile-map-gap); transform: translateY(-50%); }
.tile-map-note.is-left > .tile-map-note-text { top: 0; right: var(--tile-map-gap); transform: translateY(-50%); }
.tile-map-note.is-above > .tile-map-note-text { bottom: var(--tile-map-gap); left: 0; transform: translateX(-50%); }
.tile-map-note.is-below > .tile-map-note-text { top: var(--tile-map-gap); left: 0; transform: translateX(-50%); }
.tile-map-note.is-center > .tile-map-note-text { top: 0; left: 0; transform: translate(-50%, -50%); }
.tile-map-note.is-lower-right > .tile-map-note-text { top: calc(var(--tile-map-cell) * 0.06); left: var(--tile-map-gap); }
.tile-map-note.is-upper-right > .tile-map-note-text { bottom: calc(var(--tile-map-cell) * 0.06); left: var(--tile-map-gap); }
.tile-map-note.is-lower-left > .tile-map-note-text { top: calc(var(--tile-map-cell) * 0.06); right: var(--tile-map-gap); }
.tile-map-note.is-upper-left > .tile-map-note-text { bottom: calc(var(--tile-map-cell) * 0.06); right: var(--tile-map-gap); }
.tile-map-line-layer { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.tile-map-line-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.tile-map-line-mark { position: absolute; box-sizing: border-box; border-style: solid; transform: translate(-50%, -50%); }
.tile-map-line-mark.is-circle { border-radius: 999px; }
.tile-map-note.is-name { line-height: 1.12; }
.tile-map-note.is-above > .tile-map-note-text, .tile-map-note.is-below > .tile-map-note-text, .tile-map-note.is-center > .tile-map-note-text { text-align: center; }
.tile-map-note.is-down > .tile-map-note-text { writing-mode: vertical-rl; text-orientation: mixed; line-height: 1; }
.tile-map-note.is-name > .tile-map-note-text { paint-order: stroke fill; -webkit-text-stroke: calc(var(--tile-map-cell) * var(--tile-map-note) * 0.24) var(--tile-map-halo, transparent); }
.tile-map-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 10px 0 0; padding: 0; list-style: none; color: #364152; font-size: 12.5px; line-height: 1.3; }
.tile-map-legend li { display: inline-flex; align-items: center; gap: 6px; }
.tile-map-swatch { flex: 0 0 auto; box-sizing: border-box; width: 18px; height: 14px; border: 1.5px solid #9aa8b7; border-radius: 2px; background-color: #dfe6ee; }
`;
