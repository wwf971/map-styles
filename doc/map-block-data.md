---
title: Block maps: the format
description: The data of one block map, its coordinates and shapes, its text, and the format of the first version
---

# Block maps: the format

One map is one json object (`MapBlockData.ts`). It is what a map asset holds, what the store edits and what the JSON dialog of the editor shows.

**The format is also told to a language model, in words**: the assistant of the editor is given it in its instructions and changes a map by operations on these keys ([The assistant of the editor](map-assistant.md#changing-a-map)). A key added here, a new kind of component or of shape, is looked at there too, or the model neither knows it nor can write it ([When the format of a map changes](map-assistant.md#when-the-format-of-a-map-changes)).

```json
{
  "formatVersion": 2,
  "label": "日本都道府県タイルマップ",
  "grid": { "rowStart": 1, "rowEnd": 14, "colStart": 1, "colEnd": 16, "cellAspectRatio": { "width": 1, "height": 1 } },
  "view": { "mapWidthMax": 620, "backgroundColor": "#eaf5ff", "groupGreyedIdList": [] },
  "compList": [
    { "id": "group-kanto", "kind": "group", "label": "関東", "shape": { "type": "rect", "rowStart": 3, "rowEnd": 3, "colStart": 10, "colEnd": 11 }, "childIdList": ["ibaraki", "tochigi"], "color": "#F3E889FF" },
    { "id": "tokyo", "kind": "block", "label": "東京", "shape": { "type": "rect", "rowStart": 8, "rowEnd": 8, "colStart": 13, "colEnd": 13 } },
    { "id": "l-shape", "kind": "block", "label": "L shape", "shape": { "type": "polygon", "pointList": [[3, 7], [3, 9], [5, 9], [5, 11], [7, 11], [7, 7]] } }
  ]
}
```

| key | what |
| --- | --- |
| `formatVersion` | 2. A map without it, in the shape of the first version, is converted when read ([below](#the-first-version)) |
| `label` | what the map says of itself: the title of the editor, the label of its box for a screen reader |
| `description` | optional: a sentence on what the map is and what it is for |
| `subject` | optional: what it is a map of ([below](#the-subject-of-a-map)) |
| `grid` | the cells shown: rows `rowStart`..`rowEnd`, columns `colStart`..`colEnd` (both ends included), and the shape of one cell (`cellAspectRatio`, its width and height relative to each other) |
| `view` | how the map is shown: the largest width of its box in px (`mapWidthMax`, 360 to 980), its background, the groups greyed out (`groupGreyedIdList`: drawn faded and not clickable, with their blocks); optional, the size of its labels in cells (`labelSize`) and its legend (`isLegendShown`) ([Styles and notes](map-block-style.md)) |
| `styleList` | optional: the styles of the map, looks with a name that blocks refer to ([Styles](map-block-style.md#styles)) |
| `compList` | the components, in the order they are drawn (a later one lies over an earlier one): blocks, groups, and transforms, which draw other components again ([The tree and transforms](map-block-tree.md)) |
| `noteList` | optional: the notes of the map, words and marks at points of it ([Notes](map-block-style.md#notes)) |

**What is optional is not written when it is absent.** A map without styles, notes, a subject, a label size, hidden items or transforms has none of these keys, in its data as in its text, so the maps made before they existed read and write to the same bytes.

A component:

| key | what |
| --- | --- |
| `id` | unique in the map; what a selection names. A component made in the editor gets random letters and digits; the maps of the package keep the ids they had (`tokyo`, `group-kanto`) |
| `kind` | `block` (what is selected), `group` (holds components), `transform` (draws a component again: [its own keys](#a-transform)) or `line` (runs through key points: [its own keys](#a-line)) |
| `label` | the text drawn in the shape; of a block, it may name the counters of the transforms that draw it (`{row}{seat}`) |
| `shape` | a rectangle or a polygon ([Shapes](#shapes)). A block has one; a group may have one, the block carrying its name (without it the group is not drawn itself: it only holds); a transform has none |
| `childIdList` | of a group: what it holds, blocks, groups and transforms, in the order of its rows in the tree. A component is held by one group at most, and no group holds itself through others |
| `isHidden` | optional, `true`: not drawn, and nothing it holds or is copied from it |
| `classList` | of a block and a line, optional: what it is, in words of whoever uses the map (`jr`, `park`). A drawing goes by them ([Drawings](map-block-line.md#drawings)); the map reads nothing into them |
| `color` | of a group: the color of its blocks (`#rrggbb` or `#rrggbbaa`); absent, a color of the palette by the order of the groups |
| `styleId` | of a block, optional: the style it is drawn in, over the color of its group. A block naming a style the map has not is read without it |
| `labelDirection` | of a block, optional: `vertical`, its label written downward |
| `labelAt` | of a block, optional: the point its label is centered on, `[row, col]`; absent, the middle of a rectangle, a point inside a polygon |
| `metadata` | optional, free: what an application keeps on a component, which the map never reads |

### A transform

```json
{ "id": "rows", "kind": "transform", "label": "Rows 1 to 13", "type": "array", "bind": { "source": "row" }, "count": 13, "step": [0, 3], "counter": { "name": "row", "start": 1 } }
{ "id": "other", "kind": "transform", "label": "The other side", "type": "mirror", "bind": { "source": "boxes" }, "axis": "vertical", "at": 28, "isSourceKept": true }
{ "id": "edge", "kind": "transform", "label": "To the left edge", "type": "rotate", "bind": { "source": "rows" }, "angle": 26, "center": [-5, 28], "isSourceKept": false }
```

| key | what |
| --- | --- |
| `type` | `array`, `mirror` or `rotate` |
| `bind` | what it draws again, by id, under the name of the parameter: `source` for every type of now. Empty, or naming something that is gone, it draws nothing and says so |
| `count`, `step` | of an array: how many times in all (1 to 200), and the move of each further copy, `[rows, columns]` |
| `turn`, `center` | of an array, optional, together: each further copy turned by so many degrees about a point |
| `axis`, `at` | of a mirror: `vertical` (a column line) or `horizontal`, and the line |
| `angle`, `center` | of a turn: degrees clockwise, about a point `[row, col]` on the grid lines or between them |
| `isSourceKept` | of a mirror and a turn: whether the source is drawn where it is as well |
| `counter` | optional: `{ name, start, step }` or `{ name, list }`, a value in each copy that labels may use |

Reading keeps a transform whole: every value its type has, with a default where one is missing, and none of another type. The design is in [The tree and transforms](map-block-tree.md).

### A line

```json
{ "id": "metro-ginza", "kind": "line", "label": "銀座線", "pointList": [[46, 38, "渋谷"], [46, 41], [44, 43, "表参道", "above"]], "classList": ["rail", "metro", "metro-ginza"] }
```

| key | what |
| --- | --- |
| `pointList` | its key points in order, two at least, each a point of the grid: `[row, col]`, `[row, col, name]`, or `[row, col, name, place]` (where the name stands, as a note's `place`; `right` is not written) |
| `isClosed` | optional, `true`: a loop |

A line has no shape and says nothing of how it is drawn. Reading puts every key point on a point of the grid (whole lines) and makes of the same point twice in a row one. The design is in [Lines and drawings](map-block-line.md).

**No component says how it looks, but for what was there before the rule** ([A map is geometry, its look is given](map-block.md#a-map-is-geometry-its-look-is-given)): a block's `styleId` and a group's `color` are kept; nothing is added to them.

## The subject of a map

```json
"subject": { "area": "jp", "unit": "prefecture", "variant": "square" }
```

What the map is a map of: the `area` mapped (a code of the author's: `jp`, `jp/kanto`), the `unit` one block is (`prefecture`, `ward`), and which way of drawing it this map is (`variant`: `tile`, `square`). Maps of the same area and unit are **variants** of one another, ways of drawing the same thing. The map says it itself, so the relation holds wherever the map lies and whatever it is named ([The maps of the package](map-block-atlas.md#the-subject-of-a-map)). A subject without an area or a unit is none.

## Coordinates

A map counts two things, and keeping them apart is what makes every computation exact:

- **cells**, by index: row `r` is the r-th row of cells. A rectangle names its first and last cell, both included (`rowStart: 3, rowEnd: 4` is two rows). The grid's range is in cells too.
- **grid lines**, between the cells: line `r` is the top edge of row `r`, so row `r` lies between lines `r` and `r + 1`. A polygon's points, the edge of a rectangle being dragged, and a selection box are on grid lines (a box is continuous: a pointer is at line 3.5 in the middle of row 3).

<!--renderComp=DiagramText-->
```text
 lines   1     2     3     4            a rectangle  rowStart 1, rowEnd 2,
       1 ┌─────┬─────┬─────┐                         colStart 1, colEnd 2
         │ 1,1 │ 1,2 │ 1,3 │ row 1      has the corners [1,1] [1,3] [3,3] [3,1]
       2 ├─────┼─────┼─────┤            on the lines
         │ 2,1 │ 2,2 │ 2,3 │ row 2
       3 └─────┴─────┴─────┘            a pointer in the middle of cell 2,3 is
          col 1 col 2 col 3             at row 2.5, col 3.5
```

Indices may be zero or negative: the grid's range can grow on every side.

## Shapes

```json
{ "type": "rect", "rowStart": 3, "rowEnd": 4, "colStart": 1, "colEnd": 3 }
{ "type": "polygon", "pointList": [[3, 7], [3, 9], [5, 9], [5, 11], [7, 11], [7, 7]] }
```

A **rectangle** covers whole cells. A **polygon** is a closed ring of points on the grid lines, `[row, col]`, each two consecutive points one border segment and the last joined back to the first. Its segments may run along the lines or across them (a diamond), and the polygon may be non-convex (an L, a U). A point may lie between the lines (`[10.83, 14.62]`): the tools of the editor put corners on crossings of lines, a map written by a script or by the assistant may put them anywhere, and a polygon of four corners between the lines is how a rectangle smaller than a cell, or across the lines, is written (round corners are a style's: [Styles](map-block-style.md#styles)). Rules, checked by the editor before a polygon is written (`polygonProblemGet` of `MapBlockGeom.ts`):

- three points at least, and an area;
- no segment touches another than its two neighbours: the border never crosses or touches itself, and two segments never run back over each other;
- kept normalized: no point twice in a row, no point in the middle of a straight run, the first point not repeated at the end (`polygonNormalize`). A polygon has one ring: no holes, no separate pieces.

What the rest of the map needs of a shape is the same for both kinds:

| question | a rectangle | a polygon |
| --- | --- | --- |
| where it is drawn, moved, kept inside the grid | its cells | the cells of its bounding box (`shapeCellRectGet`); moved by whole cells, its points keep their fractions |
| what a click reaches | its box | its outline (`clip-path`) |
| whether a selection box touches it | the box overlaps a cell | the box overlaps its area (the polygon clipped by the box has an area) |
| whether a selection box holds it whole | its cells are inside | its points are inside |
| where its label is | the middle | its centroid when inside, else the middle of the nearest cell inside |

A polygon that is an axis-aligned rectangle can become a rectangle again (the menu's **Make rectangle**), and a rectangle a polygon of its four corners (**Make polygon**).

## The text

A map asset holds the map as **tight** json: the map's own keys one per line, then one line per style, per component and per note. It reads well in a diff, where a moved block is one changed line:

```text
{
  "formatVersion": 2,
  "label": "Shapes",
  "grid": {"rowStart":1,"rowEnd":10,"colStart":1,"colEnd":14,"cellAspectRatio":{"width":1,"height":1}},
  "view": {"mapWidthMax":620,"backgroundColor":"#eaf5ff","groupGreyedIdList":[]},
  "compList": [
    {"id":"west","kind":"block","label":"West","shape":{"type":"rect","rowStart":3,"rowEnd":4,"colStart":1,"colEnd":3}},
    ...
  ]
}
```

The keys of a component are written in the order `id`, `kind`, `label`, `shape`, then those of a group. The JSON dialog of the editor also shows the **pretty** form, indented. `mapBlockDataTextBuild` writes both, `mapBlockDataTextParse` reads either.

**Reading is forgiving** (`mapBlockDataNormalize`): missing values get their defaults (a cell of 1 x 1, a width of 620, the background `#eaf5ff`), a width outside 360..980 is clamped, a component without an id or a valid shape is left out. A map is always normalized when read, so a store never holds a map that breaks these rules.

## Density

The density of a grid is changed by whole factors of two, and the change is computed on grid lines, where it is exact:

```text
doubling   every cell becomes 2 x 2 cells     line l   -> 2l - 1      cell r -> cells 2r-1, 2r
halving    every 2 x 2 cells become one       line l   -> (l + 1) / 2
```

Doubling is always exact, and halving after doubling gives the map back as it was. What a transform says in grid lines goes with the shapes (a step is doubled or halved, the line of a mirror and the point of a turn move as a corner does). What is kept in cells goes with it: the point of a note and of a label moves as a corner of a polygon does, and a length (a label size, a border, a note) is doubled or halved, so what is drawn keeps its size ([Lengths are in cells](map-block-style.md#lengths-are-in-cells)). Halving is exact only for odd lines: a shape lying on even lines (a block moved by one fine cell) cannot keep its shape on the coarser grid. Such a halving is not done silently: the editor names the shapes it would change and halves only when asked to; a rectangle then grows outward to the coarser lines (it never shrinks to nothing), a polygon's points go to the nearest coarser lines, and a polygon left without area keeps the cells of its bounding box as a rectangle. Undo takes it back ([Density](map-block-edit.md#density)).

## The first version

The reference implementation (the first commit of the repository) kept maps in another shape. It is read by the same functions (`mapBlockDataIsV1`, `mapBlockDataFromV1`), so a map of the first version can be pasted or loaded anywhere a map is read:

| first version | now |
| --- | --- |
| `id` of the map | the key of its asset |
| `metadata.rowStart` … `colEnd`, `metadata.cellAspectRatio` | `grid` |
| `metadata.indexDirection` (always top to bottom, left to right) | dropped: it is the one convention ([Coordinates](#coordinates)) |
| `metadata.view` | `view` |
| `view.regionGreyedIds` | `view.groupGreyedIdList` |
| `components` | `compList` |
| `compType: block / group` | `kind` |
| `renderCompName: prefectureBlock / groupBlock` | dropped: it only repeated the kind |
| `type: rect` and `range: { rowStart, … }` | `shape: { type: rect, rowStart, … }` |
| `type: cells` and `range: [{ row, col }]` | `shape`: a rectangle when the cells fill one, else the polygon of their outline |
| `children` | `childIdList` |
| `metadata.color` of a group | `color` |

The data of the reference implementation was converted this way by `script-data/map_block_v1_convert.ts`, which prints a map of the first version in the format of now (from a json file, a TypeScript constant, or the sqlite file of the former backend):

```text
npx tsx script-data/map_block_v1_convert.ts <input.json | input.ts | input.sqlite> [--label <label>]
```

| was | is now an asset of the object *Japanese areas*, partition example |
| --- | --- |
| `map-block/config/prefectureTileGridMapJp.ts`, the map the prefecture selector imported (14 x 16) | `jp-prefecture`, its name 日本都道府県タイルマップ (since doubled to 28 x 32: [The maps of the package](map-block-atlas.md)) |
| version 1 of `japan-prefecture-tile-grid-map` in the sqlite backend (16 x 20), equal to `prefectureTileGridMapBakJp.ts` | `jp-prefecture-wide`, its name 日本都道府県タイルマップ (16×20, 2026-06-22) |

The note of each first version says where it came from.
