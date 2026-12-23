---
title: map-styles
description: Maps drawn in styles of their own, kept as frontend objects
---

# map-styles

<!--renderComp=ObjectFrontend-->
```yaml
object: frontend:w65il1ops1t
mode: view
param:
  map: jp-prefecture
```

The tile map of the Japanese prefectures above is a block map (`jp-prefecture` of the object *Japanese areas*): click a prefecture, click a region to take all of it, or drag a box (downward it takes what it touches, upward what it holds whole; Shift adds, Ctrl toggles). Its editor is on the page [Block maps](../comp-mdx/map-block/comp-map-block.md), the selector that uses it on [Japanese areas](../comp-mdx/shikuchoson/comp-shikuchoson.md).

A react-doc package of **maps drawn in styles of their own**, not maps of the world at scale. The first style is the **block map**: a grid of cells, and on it blocks (rectangles, or polygons along the grid lines) gathered in groups, like the tile maps that show every prefecture of Japan as a square of the same size. A block map is drawn, selected in and edited in place, and kept as data of a frontend object.

The first application is the selection of **Japanese areas** (`shikuchoson`, 市区町村): regions, prefectures and municipalities chosen together, the prefectures also on a block map of them.

## What the package gives

The package exists to give three things. Every piece of it serves one of them, and a new piece is judged by which of them it serves; the home page of the published site is built on the same three ([The portal Showcase](map-styles-showcase.md)).

| | the value | what it is, in the package |
| --- | --- | --- |
| 1 | **Maps, as assets** | ready-made maps that hold what is known of a place, as plain data: areas at more than one scale and unit (a country by region and by prefecture, a region, a city by ward, its railways by station), and a unit in more than one drawing (the variants of a map). Taken as they are, by anyone ([The maps of the package](map-block-atlas.md)) |
| 2 | **Something that works out of the box** | a utility used without setting anything up: any map as a React component in one file, everything written inline, a plain map or a selector, with or without a MobX store; a map as an image; the selector of Japanese areas ([A map as one file](map-block-single.md), [A map as an image](map-block-image.md)) |
| 3 | **An environment for maps drawn in a style of one's own** | where a map of some complexity is drawn rather than received: shapes and lines on a grid, drawings that give one map many looks, styles that carry a meaning, notes, a legend, a tree of components with transforms, and the editor that draws them in the page ([the editor](map-block-edit.md), [Lines and drawings](map-block-line.md), [Styles and notes](map-block-style.md), [The tree and transforms](map-block-tree.md)) |

## The first rule: a map is geometry, its look is given

A map holds the plainest description of its objects, what each is and where it lies on the grid, and **nothing of how it is drawn**. The look is given by whoever shows the map, the application layer: a document, a portal, a demonstration. One map of the railways of Tokyo is four pictures under four drawings, and none of them is in the map. The rule, what follows from it and where the package does not yet keep it are in [Block maps: design](map-block.md#a-map-is-geometry-its-look-is-given); every change to the package is checked against it.

## The concepts

- A **block map** (`map`) is one piece of data: a **grid** (a range of rows and columns of cells, and the shape of a cell), what it shows of itself (a **view**: width, background, groups greyed out), and a list of **components**.
- A **component** is a **block** or a **group**. A block is what is selected, a prefecture for instance. A group holds blocks (a region holds its prefectures), and is drawn too, as a block of its own carrying its name; its color is the color of its blocks.
- Every component has a **shape**: a **rectangle** of cells, or a **polygon**, a closed ring of border segments running between crossings of grid lines, which may be non-convex (an L, a U) and may have slanted segments.
- The components are a **tree**: a group may hold groups, any of them may be **hidden**, and a **transform** (an array, a mirror, a turn) draws the item it is bound to again, moved. A seat map is one seat and what is done to it ([The tree and transforms](map-block-tree.md)).
- A **line** is no shape: it runs through **key points**, each a point of the grid, some of them named (a railway and its stations). A **drawing**, an asset of its own, says how lines and blocks are drawn by class, and is named by whoever shows the map ([Lines and drawings](map-block-line.md)).
- A block may be drawn in a **style**, a look with a name and a meaning that the map keeps once; a **note** is words or a mark standing at a point of the map; the styles that say what they mean make the **legend** ([Styles and notes](map-block-style.md)).
- A map may say its **subject**: the area it maps, the unit one block is, and which **variant** (way of drawing that) it is. Maps of the same area and unit are variants of one another ([The maps of the package](map-block-atlas.md)).
- A map is shown in one of three **map modes**: **display** (looked at), **select** (blocks and groups selected, by click or by dragging a box), **edit** (shapes drawn, moved, reshaped, named, grouped).
- A map is kept as an **asset** (a data item) of a **frontend object** of the type `map-block.map-set`, one asset per map. The items of the object lie in **partitions**: `example` (tracked by git), `real` (one's own maps, kept out of git; bound to a storage point by the page of the product Map styles, [Partitions](map-block.md#partitions)) and `playground` (kept out of git, to try things in).
- A **mode** of the object (react-doc's word, not to be mixed with the map modes) is a way to place it in a document: **editor** (the maps of a partition and one of them in the editor) or **view** (one map in the flow of the text).
- The **Japanese area selector** is an object of the type `shikuchoson.jp`, which extends `map-block.map-set`: its map of the prefectures is one of its maps, edited by the same editor, and its own mode **selector** draws the three selectors. What the selector knows is data of the object too, in **parts**: the list of municipalities (the **basis**) and **plugins** over it (other names, special filters), each with instances stacked by partition and order; its mode **contents** walks them by paths ([Parts and plugins](shikuchoson.md#parts-and-plugins)).
- An **icon map** shows a set of items, each with an **icon** of its own (its outline seen from the side), large on a map of their own (a **base map**, a block map of the land) and in a **gallery**, in the order of the set, colored by looks the reader chooses between. Its views know no meaning: an application gives its items classes for the while, and its looks draw them. It is an object of the type `icon-map.icon-set`, which extends `map-block.map-set` ([Icon maps: design](icon-map.md)). The **climbing log** is one application: mountains and the climbs one person made of them (type `climb-log.log`, [The climbing log](climb-log.md)), the hundred famous mountains of Japan its first set.

<!--renderComp=DiagramText-->
```text
 a document            ObjectFrontend { object, mode, param }
     │                   │
     ▼                   ▼
 frontend object  ── type map-block.map-set ──────── type shikuchoson.jp
 (folder in            │  modes: editor, view          │  extends map-block.map-set
  .doc-page/)          │                               │  mode: selector
     │                 ▼                               ▼
     │            MapBlockEditor / MapBlockView     ShikuchosonSelector
     │                 │                               │  regions, prefectures,
     ▼                 ▼                               │  municipalities
 item/example/    MapBlockStore (one map, by mode) ◄───┘  (the prefecture map
 item/playground/      │                                   is a block map)
   map assets ─────────┤ read, saved as the next version
   (json, v2)          ▼
                  MapBlockRender (the grid, the shapes, the pointer)
```

## How it is used

- **Looking around**: the published site opens on the **portal Showcase**, the home page of the package: its maps, its components and its editor as demonstrations passing by under three topics ([The portal Showcase](map-styles-showcase.md)).
- **Taking a map home**: any map is downloaded as a React component in one file, a map or a selector, with state in React or in a MobX store ([A map as one file](map-block-single.md)).
- **Reading**: a document shows a map (`view`), or the selector of Japanese areas (`selector`); selecting changes nothing on disk.
- **Editing**: with the document in edit mode, the `editor` offers the map mode **edit**, **+ New map** and **Save**. A map is edited in memory (with undo), and **Save** writes it as the next version of its asset.
- **Asking for it**: the editor of the portal has an assistant, a language model that works in the editor through its apis: it looks at a map, shows a part of it, changes it, and draws a map after a picture; its conversations are kept, and taken up again later ([The assistant of the editor](map-assistant.md)).
- **With an account**: served as a product of a remote backend, the same portal opens without signing in and keeps what a visitor makes in their browser; a person who signs in keeps maps and conversations for their account as well, moves one from the browser to the account and back, and hands the app to somebody else by a link, to look or to work ([map-styles as a product](map-styles-product.md), [where things are kept](map-styles-keep.md)).
- **Trying out**: the playground document (`doc/map-block.playground.md`, made from a tracked template, ignored by git) works on the partition `playground`, ignored by git as well, so nothing tried there reaches a commit.

## The documents

The documents are arranged, and named, as the side panel has them (`.doc-page/side-panel.yaml`): what the package is made of, each part with its demonstration first and its design under it, then what is taken of a map, then the published site. They stay where they are, the design documents in `doc/` and each demonstration beside its components, and the published pages show them from there ([The documents of the pages](map-styles-product.md#the-documents-of-the-pages)).

### Block maps

| document | about |
| --- | --- |
| [Block maps](../comp-mdx/map-block/comp-map-block.md) | the demonstration, and how a document places a map |
| [Design](map-block.md) | the design of block maps: store, render, editor, the frontend object and its modes |
| [The format](map-block-data.md) | the format of a map: grid, coordinates, shapes, groups, text; the first version and its conversion |
| [Selection](map-block-select.md) | the selection model: direct and group selection, clicks, modifier keys, range selection, the selection a parent approves |
| [The editor](map-block-edit.md) | the editor: tools, gestures, polygons, density, undo, saving |
| [Styles and notes](map-block-style.md) | styles and notes: looks with a meaning, words and marks at points, the legend, labels sized and placed, lengths in cells |
| [Lines and drawings](map-block-line.md) | lines and drawings: a line through key points of the grid, a drawing given by whoever shows the map, lines drawn side by side, the railways of Tokyo |
| [The tree and transforms](map-block-tree.md) | the tree and transforms: groups in groups, hidden items, array, mirror and rotate, counters in labels, what a map draws of them, the tree in the editor |

### Taking a map home

| document | about |
| --- | --- |
| [The maps of the package](map-block-atlas.md) | the maps the package holds, what each is a map of, variants, the script that writes them |
| [A map as one file](map-block-single.md) | a map as one file: a React component downloaded, how the file is put together in the page |
| [A map as an image](map-block-image.md) | a map as an image: a vector image (SVG) or a pixel image (PNG) built from its data, downloaded |

### Japanese areas

| document | about |
| --- | --- |
| [Japanese areas](../comp-mdx/shikuchoson/comp-shikuchoson.md) | the demonstration of the selector |
| [Design](shikuchoson.md) | the design of the selector: its stores and their wiring, the prefecture map, the filters, the data |

### Icon maps and the climbing log

| document | about |
| --- | --- |
| [Climbing log](../comp-mdx/climb-log/comp-climb-log.md) | the demonstration: the hundred famous mountains of Japan, with a record of climbs |
| [Icon maps](icon-map.md) | the design of icon maps: the set, its icons, the looks, the views and their layout, the mode |
| [The log](climb-log.md) | the climbing log: the record, what it gives the icon map, the mode; the hundred famous mountains, their data, order, icons and map |

### The site

| document | about |
| --- | --- |
| [The portal Showcase](map-styles-showcase.md) | the portal Showcase: the home page, its topics, the ring of demonstrations, its plan as data |
| [The assistant of the editor](map-assistant.md) | the assistant of the editor: a language model working in the editor through the editor's apis, what it asks first, its panel, its conversations kept and taken up again, where the model is asked |
| [Browser or account](map-styles-keep.md) | where a map and a conversation are kept: this browser or the account, the mark of each, and moving one to the other |
| [As a product](map-styles-product.md) | the package as a product of a remote backend: people sign in, their maps and conversations are kept for their account, and a link of an account lets anyone use the app as it, reading only or reading and changing; the documents the published pages show |
| [Languages](map-styles-language.md) | English and Japanese: what is translated, how, and why block maps know no language |

## The package

<!--renderComp=DiagramText-->
```text
main/                               the repository is the package
├── doc-package.yaml                name: map-styles
├── type.yaml                       map-block.map-set, shikuchoson.jp
├── doc/                            this document and the design documents
├── comp-mdx/
│   ├── map-block/                  block maps, general: nothing of Japan in it
│   │   ├── MapBlockData.ts         the format          MapBlockGeom.ts   polygons
│   │   ├── MapBlockStore*.ts       the store           MapBlockRender    the render
│   │   ├── MapBlockEditor.tsx      the editor          MapBlockSelect    a map as a selector
│   │   ├── MapBlockObject*.jsx     the modes           comp-map-block.md demonstration
│   │   ├── MapBlockStoreLook.ts    styles and notes    single/           a map as one file
│   │   ├── MapBlockResolve.ts      what a map draws    MapBlockTreePanel the tree in the editor
│   │   ├── MapBlockDrawing.ts      how it is drawn: a drawing, given from outside the map
│   │   └── *.test.ts               tests (npm test)
│   ├── shikuchoson/                the Japanese area selector, built on map-block
│   │   ├── ShikuchosonSelector.jsx the mode            ShikuchosonStore  the stores of a block
│   │   └── comp-shikuchoson.md     demonstration
│   ├── icon-map/                   icon maps, general: items with icons on a map and in a gallery, looks
│   ├── climb-log/                  the climbing log, built on icon-map: a record of climbs
│   ├── portal/showcase/            the portal Showcase: the home page of the package
│   ├── assistant/                  the assistant of the editor: the editor's apis as the tools of a model
│   └── i18n/                       English and Japanese
├── script-data/                    conversion of the first format; extraction of municipalities; the maps written as tables
└── .doc-page/                      the doc page of the package, its objects and playground
```

`map-block/` knows nothing of the application: the prefecture map is data of the shikuchoson object, and what links a block to a prefecture (its label) is in `shikuchoson/`. The assistant of the editor is react-doc's package `ai-utils` (`doc-package.yaml` names it), and `assistant/` holds only what is the editor's own: the apis of the editor as tools, and the format of a map said in words to a model. **That is a second place the format and the editor are said in: a change of either is looked at there too**, since no test sees whether its words still hold ([When the format of a map changes](map-assistant.md#when-the-format-of-a-map-changes)). Components import react-doc by `@wwf971/react-doc`, and the controls of the editor (property editor, segmented controls, menus, number fields) from `@wwf971/react-comp-misc`; `package.json` names these and `rbush`, the spatial index of range selection.

## Tests

`npm test` runs the tests of `map-block` (`node --import tsx --test`): polygon geometry, the format and its conversion, the store, whose selection tests follow [the selection model](map-block-select.md) case by case, styles and notes, the tree and the transforms, lines, drawings and the railway map, the single-file component (every file put together, compiled alone and drawn), the plan of the portal, and the assistant of the editor (the operations that change a map, its apis run over an editor in memory, what it asks first, the picture of a map).

## Where it comes from

The package was rebuilt from a reference implementation (the first commit of the repository, `map-block/` and `shikuchoson/`), a React app with a Flask and sqlite backend keeping versions of one map. What changed:

- **The data lives in frontend objects**: the backend and its database are gone; the map it kept and the map the selector imported from a TypeScript constant became map assets of the object *Japanese areas*, converted to the format of now ([The first version](map-block-data.md#the-first-version)). Versions are the asset store's.
- **map-block is general**: the prefecture map, the item list of prefectures and the Japanese texts moved to `shikuchoson/`; a general selector (`MapBlockSelect`) took the part of the old prefecture map that was not about prefectures.
- **Polygons**: a block may have any shape made of border segments on the grid lines, drawn and reshaped in the editor.
- **Density**: halving the density no longer changes shapes silently, and undo takes back any change ([Density](map-block-edit.md#density)).
- **The selection behaves as before**: the store's selection, moves and resizes were checked against the reference implementation on random sequences of operations, step by step.
