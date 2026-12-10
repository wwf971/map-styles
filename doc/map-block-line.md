---
title: Block maps: lines and drawings
description: A line is not a shape, it runs through key points of the grid, some of them named; a drawing, given by whoever shows the map, says how lines and blocks are drawn; the railways of Tokyo as a map of lines
---

# Block maps: lines and drawings

A block covers cells. A **line** covers none: it runs from point to point of the grid, and some of its points have names. A railway is a line, its stations its named points. And a line is where the rule of the whole package shows most plainly: **the map says where the line runs and what its points are called, and nothing of how it looks**. A color, a width, a dashed middle, a mark on a station are given by a **drawing**, which belongs to whoever shows the map ([the principle](map-block.md#a-map-is-geometry-its-look-is-given)).

<!--renderComp=DiagramText-->
```text
 the map (an asset of kind map)                 a drawing (an asset of kind drawing)
 { "id": "metro-ginza", "kind": "line",          { "bundle": "beside", "ruleList": [
   "label": "銀座線",                               { "class": "rail",  "strokeList": [{ "color": "own", "width": 0.3 }], … },
   "pointList": [[46,38,"渋谷"], [46,41],           { "class": "jr",    "strokeList": [ a band, a dashed middle ] },
                 [44,43,"表参道"], … ],             { "class": "metro-ginza", "color": "#FF9500" } ] }
   "classList": ["rail","metro","metro-ginza"] }
        │  what it is, where it runs                     │  how a class looks
        └──────────────┬─────────────────────────────────┘
                       ▼    whoever shows the map names the drawing (a document, the portal)
        mapBlockLineDrawBuild(map, drawing)   strokes, marks, names, in grid coordinates
                       ▼
        the page (MapBlockRender) · an image (SVG, PNG) · a component in one file      the same picture
```

## A line

```json
{ "id": "metro-ginza", "kind": "line", "label": "銀座線",
  "pointList": [[46, 38, "渋谷"], [46, 41], [44, 43, "表参道", "above"], [42, 48, "青山一丁目"]],
  "classList": ["rail", "metro", "metro-ginza"] }
```

| key | what |
| --- | --- |
| `pointList` | its key points in order, two at least. A key point is `[row, col]`, a **point of the grid** (a crossing of grid lines, whole numbers: [Coordinates](map-block-data.md#coordinates)); with a name, `[row, col, name]`; with the place its name stands at, `[row, col, name, place]` (the places of a note: `right` when absent, `left`, `above`, `below`, `upper-right`, …) |
| `isClosed` | optional, `true`: its last point joined back to its first (a loop) |
| `classList` | optional: what the line is, in words of whoever uses the map (`rail`, `jr`, `metro-ginza`). A drawing goes by them; the map reads nothing into them. A block may have classes too |
| `id`, `label`, `isHidden`, `metadata` | as of every component |

- **A line is a component**: it has a row in the tree, lies in a group, is hidden by its eye, is deleted and renamed like any other. It is no block: it is not selected in the mode Select, and takes no pointer there (a press on it reaches what lies under it).
- **A key point is where the line turns, or a point of it that has a name.** A station in the middle of a straight run is a key point because it is named; a bend between two stations is one because the line turns there.
- **Every key point is on the grid.** A pointer is rounded to the nearest point; a map read with a point between the lines has it moved onto one. A change of density moves a point as a corner of a polygon moves, exactly when the density is doubled ([Density](map-block-data.md#density)).
- **A transform does not draw a line again**: an array, a mirror or a turn draws blocks. A line lies where it is, whatever is done to the group holding it.
- **The same point named on two lines is one place**: one mark, one name (the first line's). Two operators may write it differently (市ケ谷, 市ヶ谷); each line keeps its own writing.

## Drawings

A drawing is an asset of its own, of kind `drawing`, a list of rules:

```json
{ "label": "Each line in its own color", "bundle": "beside",
  "ruleList": [
    { "class": "rail", "strokeList": [{ "color": "own", "width": 0.3 }],
      "point": { "shape": "circle", "size": 0.5, "fill": "#FFFFFF", "stroke": "own", "strokeWidth": 0.09, "strokeShared": "#1F2937" },
      "text": { "size": 0.62, "color": "#1F2937", "isBoldShared": true, "isDownAboveBelow": true, "halo": "#FBFAF6" } },
    { "class": "jr", "strokeList": [{ "color": "own", "width": 0.34, "cap": "butt" }, { "color": "#FFFFFF", "width": 0.1, "dash": [0.5, 0.5], "cap": "butt" }] },
    { "class": "metro-ginza", "color": "#FF9500" } ] }
```

| key of a rule | what |
| --- | --- |
| `class`, or `id` | what the rule is about: the objects having that class, or the one of that id; neither: every object |
| `color` | the object's own color, which a stroke, a mark and the words take by saying `own` |
| `strokeList` | a line: strokes laid one over the other, the first lowest, each `{ color, width, dash?, cap? }`. A band with a dashed middle is two strokes |
| `point` | the mark on a named point: `shape` (`circle`, `square`, `none`), `size`, `fill`, `stroke`, `strokeWidth`, and `strokeShared`, its stroke where several lines name the point |
| `text` | the name of a named point: `size`, `color`, `isBold`, `isBoldShared`, `isHidden`, `isDownAboveBelow` (a name above or below its point written downward, a letter under a letter), `halo` (a color around the letters, so that they read over a line) |
| `block` | a block: the values of a style (`fill`, `border`, `borderWidth`, `radius`, `textColor`, `pattern`, …), over the style the block names in the map |

- **The rules about an object apply in their order**, a later one over an earlier one: the class every line has first, the class of its operator, then its own. A list of strokes is replaced whole; the values of a mark, of the words and of a block one by one.
- **Every length is in cells**, as the lengths of a style are: a drawing looks the same at any size of the map.
- **The vocabulary knows no railway.** Strokes laid one over the other, a mark, words, a fill and a border: what a JR line looks like is said by the drawing of the demonstration, never by the render.
- **Without a drawing, or without a rule about it, a line is drawn plainly**: a thin dark stroke, a small ring on a named point, its name. So a map alone is always seen.
- **`bundle: beside`**: lines running through the same step of the grid are drawn side by side instead of one over the other, in the order of the map's list, and keep their order around a bend. A mark then lies on the lines that stop at the point, as wide as they are together; a line that only passes is beside it.

### Who gives the drawing

| where a map is shown | how its drawing is named |
| --- | --- |
| a document, mode `view` | `param.drawing`: a drawing of the object, by an asset reference |
| a document, mode `editor` | `param.drawing` first; the bar offers **Drawn with** (Plain, and every drawing of the object) |
| the portal Showcase | `drawingByMap` of the page (by the key of a map), or `drawing` of a demonstration or of a variant; `-`: none. A variant may be the same map under another drawing ([the plan](map-styles-showcase.md#the-plan)) |
| code | `MapBlockRender` and `MapBlockSelect`: `config.drawing` · `MapBlockEditor`: `drawing` · `mapBlockSvgBuild(map, { drawing })` · `mapSingleCompile(map, { drawing })` |

An image and a single-file component are made with the drawing the map is shown with where they are asked for: the look is compiled into the file, as plain values.

## In the editor

| | |
| --- | --- |
| the tool **Line** | click points of the grid, one after another: the key points. Double-click or Enter ends the line, Backspace takes the last point back, Esc stops. The line is selected, and the tool Select is back |
| a line | click: selected, its key points shown (a named one filled) · drag: moved as a whole, by whole cells · double-click: its properties · right-click: its menu |
| a key point of the selected line | click: selected · **Shift + click**: the key points from the one clicked last to this one, along the line (round a loop the shorter way), selected · **Ctrl + click** (⌘): one more or less · drag: to another point of the grid · double-click: removed · right-click: **Name the point…**, **Its name stands** (a place), **Take its name away**, **Remove the point**, **Remove the n selected points** |
| several selected key points | drag one of them: all move together, by whole cells, every one kept on the grid · Delete or Backspace: removed (a line keeps two) · Esc, a click on the line or elsewhere: let go |
| the small handle between two key points | drag: a new key point there |
| the properties of a line | Label, **Classes** (words parted by spaces), **A loop**, Shown. No color, no width: those are the drawing's |
| the properties of a block | **Classes**, beside its style |

Every change is a step of undo. While a line or a key point is dragged, only its outline follows the pointer; the map is written once, when it is let go.

A selected key point is drawn larger than the others, filled with the blue of the edit, ringed and haloed; between two selected points that follow one another, the stretch of the line is drawn too, so that a run selected reads as a part of the line. The selection is kept as indexes of `pointList`: a key point put in or taken out shifts them, so they keep naming the same points; a move that makes two points one lets them go.

## The railways of Tokyo

`tokyo-rail` (object *Block map examples*) is the demonstration: 37 lines and 332 stations, every railway a line, every station a named key point of it, and nothing of a look in the map. Three drawings of the same object draw it: **each line in its own color** (`rail-line-color`), **by operator** (`rail-operator`), and **the subway, the rest faint** (`rail-subway`); the portal shows them as variants of one demonstration, with a fourth, **no drawing**.

| | |
| --- | --- |
| whole | the 9 lines of Tokyo Metro (the Honancho branch of the Marunouchi line a line of its own) and the 4 of Toei, every station |
| inside the area they cover, cut at its edge | JR East: 山手線, 京浜東北線, 中央線（快速）, 中央・総武線（各駅停車）, 埼京線, 常磐線, 京葉線 · 東急 東横線, 田園都市線, 目黒線 · 小田急小田原線 · 京王井の頭線 · 西武 池袋線, 新宿線 · 東武 東上線, スカイツリーライン · 京成 本線, 押上線 · 京急本線 · つくばエクスプレス · ゆりかもめ · りんかい線 · 東京モノレール |
| left out | lines that only touch the area (the Tokaido, Yokosuka, Sobu rapid and Ueno-Tokyo lines, the Keio and Keio New lines, the Tokyu Oimachi and Ikegami lines, the Toden Arakawa line, the Nippori-Toneri Liner) |

- **It is a schematic map**: stations lie where a line can be read, not where they are. What is kept true is the order of the stations of every line, where lines meet, and the names.
- **Names are the operator's**: 市ケ谷 on Tokyo Metro and JR, 市ヶ谷 on Toei; 明治神宮前〈原宿〉, 押上〈スカイツリー前〉, 二重橋前〈丸の内〉 on Tokyo Metro; モノレール浜松町 on the monorail. Where two lines name one point, the name shown is the first line's.
- **A line that passes a station without stopping** (the Saikyo line along the Yamanote line, the Chuo rapid line along the local one) has an unnamed key point there, so it runs with the others and has no mark.
- **Written as lists, not coordinates** (`script-data/tokyo_rail.ts`): where the stations that fix the shape lie (where lines meet, end or turn), and each line as its stations in order. The script puts every other station evenly between its neighbours, on points of the grid, runs every line along the grid or across it at 45 degrees, chooses where each name stands (where it covers least), and checks that every station lies on one point and every point holds one station. `npx tsx script-data/tokyo_rail.ts` says what it found; `map_block_seed.ts` writes the map and the drawings ([Writing them](map-block-atlas.md#writing-them)).
- **The test counts the stations** of every subway line and of the Yamanote line as their operators count them (19 on the Ginza line, 38 on the Oedo line, 30 on the Yamanote line), and that the map holds no look.

## Files

| file | what |
| --- | --- |
| `MapBlockData.ts` | the format: the kind `line`, its key points, `classList` |
| `MapBlockDrawing.ts` | a drawing: reading it, the look of an object, the lines of a map ready to draw (`mapBlockLineDrawBuild`) |
| `MapBlockStoreLine.ts` | the tool Line, the key points of a line, its move, classes, density |
| `MapBlockRender.tsx` | the lines drawn, and edited in place |
| `MapBlockObject.js` | drawings as assets of an object (`mapBlockDrawingRead`) |
| `image/map-block-image.js`, `single/map-single-compile.js` | the lines in an image and in a single-file component |
| `MapBlockDrawing.test.ts` | the format, the look, the strokes and marks, the store, the railway map |
| `script-data/tokyo_rail.ts` | the railways of Tokyo and their drawings |
