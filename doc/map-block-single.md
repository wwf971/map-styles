---
title: Block maps: a map as one file
description: Any block map downloaded as a React component in a single file, a map or a selector, with state in React or in a MobX store, and how the file is put together in the page
---

# Block maps: a map as one file

Any map can be taken out of the page as **one `.jsx` file** that holds everything: the map, its look and the component. Dropped into a React project it works at once, with nothing to install beside React (and MobX, for the flavor that uses it). The file is made in the browser, so it is there on a built page as on the development server.

| | |
| --- | --- |
| **Made as** | a **selector** (press a block, press a group to take all of it, drag a box) or the **map** shown, with blocks marked on request |
| **State in** | **React** (the component keeps it, or its parent does) or **React + MobX** (a store, the component an observer) |

It is offered in the portal ([Showcase](map-styles-showcase.md), topic Components, and from any map enlarged there) and in the editor of a frontend object's maps (**Component…** in the bar of maps, which takes the map as it is in the editor, unsaved changes included).

## Using the file

```jsx
import TileMapSelect from './jp-prefecture-square.select.jsx';

<TileMapSelect onChange={(idList) => …} />                        // keeps its selection itself
<TileMapSelect value={idList} onChange={idListSet} />             // the selection kept by its parent
<TileMapSelect disabledIdList={['okinawa']} className="my-map" />
```

```jsx
import TileMapSelect, { TileMapSelectStore } from './jp-prefecture.select.mobx.jsx';

const store = new TileMapSelectStore(['tokyo']);
<TileMapSelect store={store} />
store.selectedIdList      // the ids selected, in the order of the map; selectedLabelList: their labels
store.selectionSet([…])   // changed from outside: the map follows
```

```jsx
import TileMap from './cn-transit.map.jsx';

<TileMap />
<TileMap highlightedIdList={['beijing']} />
```

The ids are those of the map's components (`tokyo`, `group-kanto`); the file exports its map as `TILE_MAP` for whoever needs their labels. A box dragged downward takes the blocks it touches, upward those it holds whole; Shift adds to the selection, Ctrl or Cmd turns each block over. The component is as wide as its place, up to the width the map names, and its labels, borders and notes follow its size ([lengths in cells](map-block-style.md#lengths-are-in-cells)).

## How a file is put together

<!--renderComp=DiagramText-->
```text
 a map (MapBlockData)
   │  mapSingleCompile: boxes in percent, polygons as clip paths and rings,
   │  label points, the look of each block from its style or its group
   ▼
 the map made ready to draw ──────────────┐
                                          ▼
 the parts, modules of the package     the file
 ┌────────────────────────────┐        ┌────────────────────────────┐
 │ map-single-css.js          │        │ a head: what the file is   │
 │ MapSingleDraw.jsx          │ their  │ the imports, merged        │
 │ map-single-select.js       │ text,  │ const TILE_MAP = { … }     │
 │ MapSingleSelect.jsx        │ in     │ the parts, one after       │
 │ MapSingleSelectMobx.jsx    │ order  │   another, without their   │
 │ MapSingleView.jsx          │ ─────► │   imports of one another   │
 │ MapSingleViewMobx.jsx      │        │   and the word export      │
 └────────────────────────────┘        │ export default …           │
        │ imported, they run           └────────────────────────────┘
        ▼
 the preview in the page
```

- **The map is compiled first.** The component of a file knows nothing of the format: `mapSingleCompile` works out everything a drawing needs (the box of each shape in percent of the map, the outline of a polygon as a `clip-path` and as the points of its border, the point of a label, the fill a block takes from its style or its group), so the file carries plain values and a drawing that only places them, no geometry and no rules of the format. What is compiled is the map as drawn ([What a map draws](map-block-tree.md#what-a-map-draws)): a transform is in the file as the blocks it draws, each a shape of its own to select, and nothing hidden is in it. The blocks of the groups the map greys out are named (`offIdList`): the component draws them faded and never selects them. The lines of the map are compiled with the drawing the map is shown with (`mapSingleCompile(map, { drawing })`): the file carries their strokes, marks and names as plain values, and no rule of a drawing ([Lines and drawings](map-block-line.md)).
- **The parts are real modules.** Each is a file of the package that the page imports and runs for the preview. The file to download is their text (read with `?raw`), in the order of the plan for the kind and the flavor, with the lines that only join modules taken away: an `import` (those of packages are merged into one line a package, those of one another dropped) and the word `export` before a declaration. What is downloaded is therefore what was seen running, not a second implementation kept in step by hand.
- **A part follows three rules** so that this stays a matter of lines: its imports are single lines at its top; it declares with `export function`, `export const` or `export class`; and it takes its map as `map = TILE_MAP`, the constant the file gives it and the property the page gives it.
- **The look is in the file**: its css is a text the component writes into the page once, in a `<style id="tile-map-style">` added to the head however many maps the page holds (a style element added with every map would make the browser work out the style of the whole page each time), every class starting `tile-map-`.

## The parts

| part | in a file of | what |
| --- | --- | --- |
| `map-single-data.js` | (replaced by the map) | the place of `TILE_MAP` |
| `map-single-css.js` | every | the look |
| `MapSingleDraw.jsx` | every | the drawing: shapes, notes, legend; no state |
| `map-single-select.js` | a selector | what a press and a box select, the gesture of the box (`useTileMapBox`) |
| `MapSingleSelect.jsx` | a selector, React | `TileMapSelect { value, defaultValue, onChange, disabledIdList }` |
| `MapSingleSelectMobx.jsx` | a selector, MobX | `TileMapSelectStore`, `TileMapSelect { store }` |
| `MapSingleView.jsx` | a map, React | `TileMap { highlightedIdList }` |
| `MapSingleViewMobx.jsx` | a map, MobX | `TileMapStore`, `TileMap { store }` |

Around them: `map-single-compile.js` (the map made ready), `map-single-build.js` (`mapSingleFileBuild`: the plan by kind and flavor, the file), `map-single-source.js` (the text of the parts, for the page), `MapSinglePanel.jsx` (`MapSinglePanel`: the preview, the choices, the file and its download; `MapSinglePreview`: the component alone).

## What is checked

`map-single-build.test.js` (in `npm test`) puts a file together for every kind and flavor from a map holding everything a map may hold, compiles it as a consumer's build would, loads it with nothing but the packages it says it imports, and draws it: the markup must be exactly what the parts draw as modules. It also selects through the store of a file as the file gives it. The test needs one consistent set of `react`, `react-dom`, `mobx` and `mobx-react-lite`: the package's own install, else the react-doc checkout (`REACT_DOC_DIR`, or beside the repository); without one, the drawing tests are skipped and say so.
