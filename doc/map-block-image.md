---
title: A map as an image
description: A block map downloaded as a vector image (SVG) or a pixel image (PNG), built from its data
---

# A map as an image

Any block map can be taken home as a **picture**: a **vector image** (SVG), which stays sharp at any size and opens in a drawing program as shapes and texts, or a **pixel image** (PNG). Both are built from the **data of the map**, not copied from the page: the page shows the map with buttons, containers and css; the image is the same map drawn again, in elements a picture is made of.

- [comp-mdx/map-block/image/map-block-image.js](../comp-mdx/map-block/image/map-block-image.js): the SVG, built from the data. It runs anywhere (in node too): it measures nothing and needs no page.
- [comp-mdx/map-block/image/map-block-image-browser.js](../comp-mdx/map-block/image/map-block-image-browser.js): in the browser only, the PNG (the SVG drawn on a canvas) and the download.

```js
import { mapBlockSvgBuild } from './map-block/image/map-block-image.js';
import { mapBlockImageDownload } from './map-block/image/map-block-image-browser.js';

const svg = mapBlockSvgBuild(mapData, { selectedIdList: ['tokyo'] });  // { text, width, height }
await mapBlockImageDownload(mapData, { format: 'png', fileName: 'jp-prefecture', scale: 2 });  // { code, message?, data? }
```

## What the image looks like

As the map looks once taken home as one file ([A map as one file](map-block-single.md)), and of the map as drawn (the copies of its transforms drawn out, nothing hidden: [What a map draws](map-block-tree.md#what-a-map-draws)), with the drawing it is shown with where the image is asked for (`mapBlockSvgBuild(map, { drawing })`: its lines as strokes, the marks and the names of their named points: [Lines and drawings](map-block-line.md)): the fills of the groups (their color, else the palette by their order), the styles of the blocks (fill, border, its width, dashes or dots, round corners, the color and size of the label, a pattern over the fill), polygons with their border inside them, labels in the middle of a block or on their point (`labelAt`, the inside point of a polygon), written downward a letter a line, notes with their marks, and the legend under the map when the map shows it ([Styles and notes](map-block-style.md)).

| what | as what in the SVG |
| --- | --- |
| the board | a rounded rect of the map's background, a 1px border; everything is cut to it, as the page cuts it |
| a block, a group | a `g` holding a `rect` (the fill), a `rect` over it with the pattern, a `rect` for the border, drawn half its width inside the box as a css border lies |
| a polygon | a `path`; its border is the path stroked twice as wide and cut by a `clipPath` of itself, so that only the half inside is seen, as the page draws it |
| a pattern | an SVG `pattern`: lines a fifth of a cell apart (hatch: one way, cross: both), dots a quarter apart |
| a label | a `text` of one `tspan` a line (a `tspan` a letter, written downward); a label in the middle of its block is made smaller when it is wider than the block |
| a note | its mark (cross, circle, dot, check) as a path in a box of 24 units, its words as a `text` placed from the point as the component places them |
| selected | a dark line 2px wide inside the box and a thin white one inside it (a polygon: its border dark and wider) |
| faded | the group at 42% and desaturated (an SVG filter): the blocks given as faded, and the groups the view greys out with their blocks |

Nothing else is used: no `foreignObject`, no css, no fonts embedded. The texts name the font of the page first (`system-ui`, which is what the page draws the map in), then the Japanese fonts of the common systems, so that a program that does not know `system-ui` finds one of them.

**Sizes.** The board is as wide as the map is drawn at (`view.mapWidthMax`, the author's width), unless the caller says otherwise (`cellPx`: the width of a cell; `width`: the width of the board). Every length of a style or a note is in cells, so it follows. The legend is in the px of the component at the width the map is drawn at, scaled with the board. The PNG is the SVG at `scale` (2 by default: sharp on a screen of double density), never more than 8192 px on its longest side.

**Texts are not measured.** In node there is no page to measure in, so the width of a text is estimated: a CJK letter is one em, a latin letter about 0.6. A label is made smaller only when the estimate says it does not fit; a label on its own point is left as it is (it may stand out of its box, as in the page).

## Options

| option | default | what |
| --- | --- | --- |
| `selectedIdList` | none | the blocks drawn selected; a group is drawn selected when all its blocks are |
| `offIdList` | none | the blocks drawn faded (with the groups the view greys out) |
| `cellPx` | `view.mapWidthMax / columns` | the width of a cell in px |
| `width` | | the width of the board in px (when `cellPx` is not given) |
| `isLegendShown` | `view.isLegendShown` | the legend under the board |
| `background` | `view.backgroundColor` | the ground of the board; `transparent`: no ground and no border |
| `title` | the label of the map | the `title` of the SVG |
| `idPrefix` | `mb` | the prefix of the ids of the SVG (patterns, clip paths), for two SVGs put in one page |

`mapBlockImageDownload` takes these and `format` (`svg` or `png`), `fileName` (without its extension; else the label of the map) and `scale`. It answers `{ code: 0, data: { fileName, … } }`, or `{ code: -1, message }` when it could not (a format it does not know, a browser that would not draw the SVG). `mapBlockImageFileName(keyOrLabel, ext)` makes a file name of a key or a label (letters, CJK included, and digits kept, the rest a `-`). `fileDownload(blobOrText, fileName, type)` hands any file to the reader.

## Where it is offered

`MapBlockDownloadButton` ([image/MapBlockDownloadButton.jsx](../comp-mdx/map-block/image/MapBlockDownloadButton.jsx)) is the control: **one** button, **Download**, with the download sign, and a menu under it of the files the map can be: **Image (PNG)**, **Image (SVG)** and **Data (JSON)** (the map's own text, which an editor opens again). A place shows one such button, never a button a format. It reads the map when a file is chosen (`mapDataGet`), so an image is of the map as it is then, unsaved changes included, with what is selected (`selectedIdListGet`) drawn selected; the data is of the same map, or of the one `dataGet` names (the portal's editor: the map as last saved); the file is named after the map (`fileKey`). The menu goes at a press anywhere outside it (the press still does what it does there), at Escape, or at a second press of the button.

**A button that downloads carries the download sign.** Every control of the package that hands the reader a file shows it (lucide `Download`): this button, **Download the file** of a map as one file, the entry *Download as data (.json)* of the menu of a map of the portal's editor; a button that opens something first (**Component…**) does not.

| where | the map |
| --- | --- |
| the map bar of a document's map editor, after **Component…** (`MapBlockMapBar` `config.actionTrailing`) | the map in the editor; what is selected in its mode Select |
| the portal Showcase: a map enlarged | the variant shown, with what is selected |
| the portal Showcase: a component enlarged | the map chosen, with what the selector has selected |
| the portal Showcase: the editor | the reader's map shown ([the editor](map-styles-showcase.md#the-editor)) |

### A picture to look at while working

`map-block-shot.js` draws the same image **with the grid over it and the numbers of its rows and columns on a frame around it**, whole or a part of the map cut by a view box (`mapBlockShotBuild(mapData, { range, width, isGridShown, drawing, selectedIdList })`, a part named in grid lines). A number names a cell and stands at its middle, so whoever looks at the picture says where a thing is in the words of the map. It is what the assistant of the editor looks at, and what a reader cuts out of a map for it ([Pictures](map-assistant.md#pictures)). `mapBlockSvgBuild` answers where the cells lie in its image (`board`) for it.

## Tests

`map-block-image.test.js` (in `npm test`) builds the SVG of every map of the package (the head version of each map of the example partitions): it is well-formed XML with the elements of a plain SVG only, it draws one `g` per component and says every label, note and entry of the legend; a selected block and a faded one change the drawing, a group is drawn selected when all its blocks are, a greyed group fades its blocks; texts are escaped; the size follows the options.

The look was compared by eye against the component of one file, map by map (the component, the SVG in an `img`, the PNG), with Taiwan of the thematic map of China (hatch, dashed border, round corners), the selected look and the travel map's dashed blocks looked at closely.
