---
title: Block maps: styles and notes
description: What a block map holds beyond its shapes, styles that blocks refer to, notes and marks at points of the map, a legend, labels sized and placed
---

# Block maps: styles and notes

A map of shapes says where things are. A map that says something about them (which areas a rule covers, where the exceptions are) needs two more things, and a block map has both as data: **styles**, looks with a name that blocks refer to, and **notes**, words and marks standing at points of the map. With them a slide drawn by hand in a drawing program is redrawn as a map that can be selected in, edited and downloaded as a component ([the demonstration](../comp-mdx/map-block/comp-map-block.md#styles-and-notes)).

<!--renderComp=DiagramText-->
```text
 the map
 ├── styleList    a look with a name and a meaning          ◄── a block names one (styleId)
 │                fill, border, corner, text, pattern            the legend lists those with a label
 ├── compList     blocks and groups, as before
 │                a block: styleId, labelDirection, labelAt
 ├── noteList     words and a mark at a point               never selected, in no group,
 │                text, at, place, symbol, color, size      drawn over the blocks
 └── view         labelSize: the labels in cells
                  isLegendShown: the legend under the map
```

**Styles are in the map, and were so before the package's first rule** ([A map is geometry, its look is given](map-block.md#a-map-is-geometry-its-look-is-given)): they are kept, and the maps holding them draw as they did. What looks a map is given from outside are **drawings**, by class ([Drawings](map-block-line.md#drawings)): a rule of a drawing about a class of blocks (`block: { fill, border, … }`, the values of a style) goes over the style a block names. A new look is a rule of a drawing, not a new key of a map.

## Lengths are in cells

Every length of a style, of a note and of the labels is a number of **cells**: the width of one cell of the map is 1. A border of `0.1` is a tenth of a cell, a text of `0.5` half a cell high. So a map looks the same at any size it is drawn at, on a card 300px wide as in a window 1200px wide, and an author thinks in the unit the map is made of.

- **Drawn** with the width of the map as the measure: the map is a container (`container-type: inline-size`), and one cell is `--map-block-cell` (`100cqw / columns`) for everything inside it. Only a map that has such lengths is made a container, so a map without styles, notes or a label size is drawn exactly as it always was.
- **A border is drawn in whole pixels**, at least one: a browser draws the border of a box in whole pixels and the ring of a polygon in fractions, and a map of both would have borders of two widths.
- **A change of density keeps what is seen**: doubling the density makes every cell half as wide, so every length in cells is doubled with it, and a note's point is moved as a corner of a polygon is ([Density](map-block-data.md#density)). Halving divides them again, and gives the map back.

## Styles

```json
"styleList": [
  { "id": "no", "label": "訪問不可", "fill": "#FF8A84", "border": "#111111", "borderWidth": 0.13, "radius": 0.06 },
  { "id": "apart", "label": "台湾：独自の入境制度", "fill": "#F4F4EF", "border": "#77776E", "borderWidth": 0.1,
    "borderLine": "dashed", "radius": 0.7, "textColor": "#55554E", "pattern": "hatch", "patternColor": "#D2D2C8" }
]
```

| key | what |
| --- | --- |
| `id` | unique in the map; what a block names |
| `label` | what the style means: its line in the legend. Empty, the legend leaves it out (a look that carries no meaning) |
| `fill`, `border`, `textColor`, `patternColor` | colors, `#rrggbb` or `#rrggbbaa` |
| `borderWidth`, `radius`, `textSize` | lengths in cells; `radius` rounds the corners of a rectangle and of a polygon |
| `borderLine` | `dashed` or `dotted`; absent, a solid line |
| `pattern` | `hatch`, `cross` or `dots`, drawn over the fill in `patternColor` |

- **A style says only what it changes.** A value it does not give is drawn as without a style: a block with a style that has no `fill` keeps the color of its group. The values are optional, and an empty one is not written.
- **A block names one style** (`styleId`), over the color of its group. A group is what a block belongs to and is selected with; a style is how it is drawn and what that means. The two are apart, so a map may color by region and mark three prefectures in a look of their own.
- **A style is weaker than a state.** Each value is applied by a class of its own (`.map-block-style-fill`, …), over the plain look of a block and under the rules of a state: a styled block under the pointer, selected, or selected in the edit mode still shows it.
- **A polygon takes the same styles**: its fill is the block cut to the polygon, its border the ring drawn over it, which reads the border of the style.
- **A radius rounds the corners of a rectangle and of a polygon alike**: every corner of a polygon is cut by an arc of a circle touching its two segments, of the radius of the style, or smaller where a segment is too short for it (two arcs never take more than the segment between them). The arc is a circle on the screen also where a cell is not square. The polygon of the map keeps its corners: only what is drawn of it is round (`polygonRoundedPointListGet` of `MapBlockGeom.ts`, the one outline the page, the image of a map and the component of one file draw), so its corners are still what is dragged in the editor.
- **A rectangle that is not whole cells** (a station mark smaller than a cell, a box across the lines of the grid) is a polygon of its four corners, on fractions of lines: `[[10.83, 14.62], [10.83, 15.17], [11.17, 15.17], [11.17, 14.62]]`. With a style that has a radius it is a rounded box, drawn with the border all round of the same width. A round corner is never made of extra points: a shape of many corners is many handles to drag, and its look cannot be changed by changing a style.
- **A look that is unlike the others says a thing is unlike them.** Where one block of a map is not of the kind the others are, it gets a style nothing else has (another fill, a dashed border, round corners, a pattern), and the legend says what it is.

## Notes

```json
"noteList": [
  { "id": "border-mn", "text": "モンゴル国境", "at": [11, 33], "place": "above", "symbol": "cross", "color": "#C81E1E", "size": 0.9, "symbolSize": 1.7 },
  { "id": "except-shanxi", "text": "×平遥古城", "at": [25, 38.3], "color": "#C81E1E", "size": 0.62 }
]
```

| key | what |
| --- | --- |
| `id` | unique among the notes |
| `text` | its words; may be empty when it has a mark |
| `at` | the point it stands at, `[row, col]` on the grid lines and between them ([Coordinates](map-block-data.md#coordinates)) |
| `symbol` | the mark drawn on the point: `cross`, `circle`, `dot`, `check`; absent, words only |
| `place` | where the words are from the point: `right` (default), `left`, `above`, `below`, `center`, or at a corner: `lower-right` (right of the mark and below the point: words under a border the mark sits on), `upper-right`, `lower-left`, `upper-left` |
| `color`, `isBold` | of the words and the mark |
| `size`, `symbolSize` | the size of the words and of the mark, in cells (0.3 and 0.5 where absent) |

- **A note is no block.** It is not selected, belongs to no group and is not in `compList`, so nothing of the selection model, the moves or the spatial index knows it: the gestures of the maps that have no notes are untouched. It lies over the blocks.
- **Read or selected in, a note takes no pointer**: a press on its words reaches the block under them. In the edit mode it is a thing of its own.
- **A mark is centered on the point, the words stand beside it.** A crossing on a border is a note whose point is on the border line; an exception inside an area is a note of words alone, standing in the area.
- **A note keeps its words or its mark**: one without either would be nothing to see, so the last of the two is not taken away.

## The legend

`view.isLegendShown` draws, under the map, the styles that have a `label`, each with a swatch in its own look. It is made of the styles, never written a second time: a meaning renamed is renamed in the legend. `MapBlockLegend` is the same list as a component, for a place that draws the map without it and has room for the legend elsewhere (the side of an enlarged map in the portal).

## Labels

| | key | what |
| --- | --- | --- |
| the map | `view.labelSize` | the size of every label in cells; absent, the size the labels always had, which follows the window. A map shown at many sizes sets it |
| a style | `textSize` | over it, for the blocks of the style |
| a block | `labelDirection: vertical` | its label written downward, a letter under a letter: a tall narrow block |
| a block | `labelAt` | the point its label is centered on, `[row, col]`: where the middle is taken by something lying over it (a city drawn on the block around it). It moves with the block |

A label sized in cells stays on one line: its author gave it its room. The labels of a map without `labelSize` break as they did.

## In the editor

| where | what |
| --- | --- |
| the map config, tab **Styles** | every style a group of its values, a cross before its name deleting it; **+ New style** under the panel |
| the properties of a block (double-click) | **Style** (one of the map's, or none), **Written** (across or down) |
| the map config, tab **View** | **Label Size** (0: by the window), **Legend** |
| the tool **Note** | a click on the map makes a note there, its words open to be typed at once; the tool Select is back afterwards |
| a note | click: selected · drag: moved by quarters of a cell · double-click: its words typed in place · right-click: **Edit words**, **Mark and look…**, **Delete** · Delete or Backspace: deleted |
| the empty grid, right-click | **New note here** |

Every change is a step of undo, like a move of a block ([Undo](map-block-edit.md#undo)). A note and a block are never selected together.

## Files

| file | what |
| --- | --- |
| `MapBlockData.ts` | the types, reading (`styleNormalize`, `noteNormalize`), the text |
| `MapBlockStoreLook.ts` | the changes: a style made, changed, deleted; a block's style and label; a note made, selected, dragged, typed, changed, deleted; the lengths at a change of density |
| `MapBlockRender.tsx` | drawing: `styleLookGet` (the classes and properties of a style), the notes, `MapBlockLegend` |
| `MapBlock.css` | `.map-block-style-…`, `.map-block-note…`, `.map-block-legend…` |
| `MapBlockStoreLook.test.ts` | the format, the changes, undo, density |
