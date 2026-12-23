---
title: Block maps: design
description: The store, the render, the editor of block maps, and the frontend object keeping them
---

# Block maps: design

A block map is one piece of data ([the format](map-block-data.md)), drawn by one render and changed through one store. Around them sit the editor, which adds the controls of the edit mode, and the modes of a frontend object, which read a map from its asset and write it back. Everything in `comp-mdx/map-block/` is general: a map of Japanese prefectures is one map among others, and nothing in this folder knows it.

## A map is geometry, its look is given

**The first rule of the package.** A map holds the plainest description of its objects: what each is (its kind, its id, its name, the classes its user gives it) and where it lies (cells, corners and key points on the grid). **How an object is drawn is not in the map.** It is given by whoever shows the map, the application layer: a document placing it, a portal, a demonstration, a program using the components.

<!--renderComp=DiagramText-->
```text
 the map                          what an object is, where it lies            kept as data, the same for everyone
 the drawing                      how the objects of a class look             given by whoever shows the map
 the render, the image, the file  draw what the two say together              know a vocabulary, no look of their own
```

- **One map, many pictures.** The railways of Tokyo are one map of lines and stations; in the colors of the lines, by operator, as a subway map, or plain, they are four drawings of it ([Lines and drawings](map-block-line.md)). A map need not be changed to be drawn otherwise, and a drawing serves any map whose objects have its classes.
- **The link is a name, never a look**: an object says what it is by `classList` (`jr`, `metro-ginza`) and by its id, and a drawing has rules about classes and ids. A map says nothing a drawing must agree with but those words.
- **The code that draws has a vocabulary, not a style**: strokes laid one over the other, a mark, words, a fill, a border, each a length in cells. It knows no railway, no border, no seat: what a JR line looks like is written in the drawing of a demonstration (`script-data/tokyo_rail.ts`), not in `MapBlockRender`. A new kind of object is added as geometry and a vocabulary to draw it with; its looks come from outside.
- **A map alone is still seen**: where no drawing is given, or none of its rules is about an object, the object is drawn plainly. Plain is the absence of a look, not a default one to rely on.
- **Where the map still says a look.** The styles of blocks (`styleList`, a block's `styleId`) and the color of a group were made before this rule and are kept: the maps holding them draw as they did. A drawing's rule about a class of blocks goes over them, and nothing new is added to a map that says how it looks. A new need for a look is met by a drawing.

Whoever adds to the package checks a change against this: does it put a look into the map, or a meaning of one application into the code that draws? Then it belongs in a drawing, or in the application.

## The layers

<!--renderComp=DiagramText-->
```text
 frontend object  (react-doc: config.objectFrontend, the api of a mode)
   │  assets of kind map, each the json of one map, in a partition
   │  assets of kind drawing: how the objects of a map are drawn, named by whoever shows it
   ▼
 the modes       MapBlockObjectEditor  "editor"   the maps of a partition, one loaded
                 MapBlockObjectView    "view"     one map, selected in, never written
   │
   ▼
 MapBlockEditor   header (map mode), toolbar of the edit mode, map config,
   │              menus, dialogs, keys                 (or MapBlockSelect)
   ▼
 MapBlockStore    the map, and the state of every interaction    ◄── events
   │                                                                  │
   ▼                                                                  │
 MapBlockRender   the grid, the shapes, the overlays; the pointer ────┘
```

**What is drawn is the map resolved.** The components of a map are a tree with hidden items and transforms; the render, the selection and every export read it resolved, as a flat list of blocks and groups (`MapBlockResolve.ts`, [The tree and transforms](map-block-tree.md#what-a-map-draws)). A map without any of that resolves to itself.

**The store is the truth.** The render draws what the store holds and reports what the pointer did as events; it keeps no state of its own beyond a gesture in progress (the press that is not yet a drag). The editor holds only what belongs to its own dialogs (an open menu, the draft of a rename). The mode holds which map is loaded and its text as last read; the asset store holds the map itself.

## The store

`MapBlockStore` (`MapBlockStore.ts`, with its parts in `MapBlockStore*.ts`) holds one map in `data` and, in `config`, the state of every interaction, one branch per map mode:

```text
config
├── mode                         display | select | edit
├── modeState.select             the selection (map-block-select.md): selectedBlockIds,
│                                selectedGroupIds, the box being dragged (rectDrag)
├── modeState.edit               tool (select | rect | polygon | note), the tree (the groups folded,
│                                the transform waiting to be bound), the selection of the edit mode
│                                (one component, or several), the drag in progress (move,
│                                resize, the point of a polygon), the rectangle or polygon
│                                being made, the notes (the one selected, typed, dragged), the
│                                property popup of a block or a note, the question of halving,
│                                the last message
├── mapConfigEditor              the tab and the folded groups of the map config panel
└── mapObjData, mapObjDataFormat the text shown by the JSON dialog
history                          the map before each change (undo) and after each undone one
dataTextSaved                    the map as last loaded or saved: isDirty compares with it
```

Its derived values are getters (MobX computed): the map resolved (`resolved`, `dataDrawn`, `tree`), the blocks drawn, the groups, the group of each block, `selectedBlockIdsFinal`, the data of the property editors, `isDirty`, whether halving the density is exact.

**Every change of the map goes through `dataChange`** (or, for a change of one value, `historyCheckpoint` before it): the map before the change is kept for undo, the text of the JSON dialog and the spatial index are rebuilt. A change that changes nothing (a drag that ended where it began) leaves no step to undo. `setData` loads a map: the selections end, the history starts again, and the map counts as saved.

The files of the store, by subject:

| file | what |
| --- | --- |
| `MapBlockStore.ts` | the state, the derived values, changes of the data, undo, density, the selection of the mode select, the property editors |
| `MapBlockStoreEvent.ts` | the events: each checked and handed to the store, answered `{ code, message? }` |
| `MapBlockStoreSelection.ts` | range selection in the modes select and edit: touching or holding whole, rectangles by their cells, polygons by their outline |
| `MapBlockStoreSpatialIndex.ts` | the blocks a box may touch, by their bounding boxes in an R-tree (`rbush`) |
| `MapBlockStoreMove.ts` | moving one component, several, or the selected blocks; the drag of the property popup |
| `MapBlockStoreResize.ts` | dragging an edge of a rectangle to another grid line |
| `MapBlockStorePolygon.ts` | the tools rect and polygon, and the corners and segments of a polygon |
| `map-block-word.ts` | the words of block maps, through a function set from outside ([Languages](map-styles-language.md)) |
| `MapBlockStoreLook.ts` | the styles and the notes of the map, the style and the label of a block ([Styles and notes](map-block-style.md)) |
| `MapBlockStoreLine.ts` | lines: the tool Line, the key points of a line, its move, its classes ([Lines and drawings](map-block-line.md)) |
| `MapBlockStoreTree.ts` | the tree: an item hidden, groups made and let go, an item moved, transforms made, bound and given their values ([The tree and transforms](map-block-tree.md)) |
| `MapBlockResolve.ts` | no part of the store, used by it: the tree of a map and the map as drawn |

## Events

The render and the editor speak to the store in events, `store.handleEvent(eventType, eventData)`, never by calling its methods for what the pointer did. An event names what happened, by the life of a gesture:

```text
a click            toggleBlockSelection, toggleGroupSelection, selectEditComponent { componentId, operation }
a drag             begin…Drag { pointerGridRow, pointerGridCol, … } -> update…Drag -> commit…Drag | cancel…Drag
                   (SelectRect, SelectMove, EditMultiSelectRect, EditMultiMove, Move, RectEdge,
                   RectCreate, PolygonVertex / PolygonSegment -> updatePolygonPointDrag)
the polygon tool   addPolygonDrawPoint, movePolygonDrawPointer, removePolygonDrawPointLast,
                   commitPolygonDraw, cancelPolygonDraw
the editor         setMode, setEditTool, undo, redo, increaseGridDensity, decreaseGridDensity { isForced },
                   updateGridDisplayRange, createBlockAt, createGroupAt, deletePolygonVertex, …
a transform        setTransformValue { transformId, key, value } (its line or point dragged),
                   bindPickTake { componentId }
a note             createNoteAt, selectNote, begin / update / commit / cancel NoteDrag,
                   begin / commit / cancel NoteTextEdit
```

A pointer position is given in grid coordinates (`pointerGridRow`, `pointerGridCol`, continuous: 3.5 is the middle of row 3), so the store never deals with pixels. `operation` is what the modifier keys say: `replace`, `add` (Shift), `toggle` (Ctrl or Cmd, which wins over Shift).

## The render

`MapBlockRender` is given the map as drawn (`store.dataDrawn`) and draws it in a box whose aspect ratio is that of the grid (columns times the cell width, rows times the cell height), up to `mapWidthMax`. Each component is a button positioned in percent of the map:

- a **rectangle** covers its cells, its border and its selection marks drawn by CSS;
- a **polygon** is the button of its bounding box, cut to the polygon by `clip-path`, which also keeps the pointer inside the polygon: a click in the empty corner of an L reaches what lies below. Its border is an SVG ring over the fill, its label at a point inside it ([MapBlockGeom.ts](map-block-data.md#shapes)).

Each component is drawn by `MapBlockItem`, an observer of its own: it reads its shape, its label and its style itself, and gets its state (selected, greyed, edited) from the render as plain values, with handlers that keep their identity. So a click draws again the components whose state it changed, never the whole map; the point of a polygon's label is worked out once per list of points.

The colors come from the group of a block: its `color`, else a color of a palette by the order of the groups; a block in no group is a neutral grey. A block naming a style is drawn in it, over that color, and the notes of the map lie over the components ([Styles and notes](map-block-style.md)). Over the components lie the overlays of the mode: the selection box, the ghost of a moved shape, the edges of a selected rectangle, the corners and segments of a selected polygon, the shape being made.

The gestures and their timings (a press becomes a drag after 4px; the click ending a drag is swallowed for 350ms) were tuned by hand in the reference implementation and are kept as they were ([map-block-select.md](map-block-select.md), [map-block-edit.md](map-block-edit.md)).

## The editor

`MapBlockEditor` is the render with what the edit mode needs: the map mode (a segmented control), the toolbar (tools, undo, redo, density, the JSON of the map), the hint of the tool, the map config panel beside the map (map width, the shape of a cell, the background, the groups greyed out), the property popup of a block (double-click), the menus (right-click) and the rename dialog. It is given a store, and who gives it decides what it may do: `isEditAllowed` offers the map mode edit or not, `toolbarTrailing` adds controls of the owner (Save and Revert, from the mode editor). Its texts can be given in another language (`textById`). Details: [map-block-edit.md](map-block-edit.md).

**The parts of the editor are observers of what each shows** (the mode, the toolbar, the map, the selection under it, the map config): a click on a block draws the map again, never the toolbar or the map config, whose controls measure themselves when they are drawn. A press and a release in place, which is how a block is selected in the edit mode, starts a move that moves nothing: it is ended without writing the map ([Performance](#performance)).

`MapBlockSelect` is the other way to use a map: as a selector whose selection belongs to a parent ([the selection a parent approves](map-block-select.md#the-selection-a-parent-approves)). The prefecture map of the Japanese area selector is one.

## Maps as a frontend object

Maps are kept as assets of a react-doc frontend object (react-doc: `main/doc_page_impl_obj_frontend.md`), whose type `map-block.map-set` is declared in `type.yaml` at the top of the package:

```yaml
- id: map-block.map-set
  kindList:                 # the kind map-block.map-set.map: a data item, json, its shape (MapBlockData) a schema
    - { id: map, label: Map, content: { form: data, langList: [json], schema: … }, groupPath: map }   # react-doc: main/doc_page_impl_type.md#kinds-of-data-items
  partitionList:
    - { id: example, label: Example, isDefault: true }
    - { id: real, label: My maps, isGitIgnored: true }
    - { id: playground, label: Playground, isGitIgnored: true }
  modeList:
    - { id: editor, comp: MapBlockEditor, isDefault: true }
    - { id: view, comp: MapBlockView, pathParam: map }
```

- **A drawing is an asset too**, of kind `drawing`, beside the maps and never inside one: a mode is told which drawing to show a map with (`param.drawing`), and the editor's bar offers the drawings of the object (**Drawn with**).
- **The schema of the kind** asks of a component its `id` and its `kind` (block, group, transform), and knows what each kind may have: a shape, a `childIdList`, a `type` and `bind`. It is checked on every write.
- **One map, one asset**, of kind `map`, language `json`, its text the map in the tight form ([The text](map-block-data.md#the-text)). Its key and its path come from its name (`/playground/map/map-1`), its path starting with its partition.
- **The asset's name** is how the map is listed (the chips of the editor); **the map's label** is what the map says of itself (its title, the label of its box for a screen reader). Each is changed on its own.
- **Saving writes the head of the asset** by its save mode: the maps of the package are made with `saveMode: newVersion`, so each Save is a version, as each save of the former backend was; a map made from the page saves in place, with a backup of the bytes it replaced (react-doc's `assetCreate` of a mode takes no save mode; the asset panel of the item changes it).
- **A map changed elsewhere** (another block saved it) is loaded again when it has no unsaved changes here; with unsaved changes, the editor keeps them and says so, and Save writes them over it.

### Partitions

The items of an object are split by where they come from, not by what they are (react-doc: `#partitions` of the frontend object design):

```text
.doc-page/object-frontend/{id}--Block map examples/
├── object.yaml
└── item/
    ├── {entryId}/            the entry: name, type, metadata                    tracked
    ├── example/              the maps of the package and its demonstrations     tracked
    │   ├── item-list.yaml
    │   └── map/{itemId}/     item.yaml, {versionId}.json
    ├── real/                 a person's own maps ("My maps")                    ignored by git
    ├── browser/              maps kept in the browser ("This browser")          tracked: the bind alone
    │   └── partition.yaml      storagePoint: browser; its maps are in the browser of whoever uses the page
    └── playground/           what is tried out                                  ignored by git
        ├── item-list.yaml
        └── map/{itemId}/
```

The `.gitignore` of the repository keeps `**/.doc-page/object-frontend/*/item/real/` and `**/.doc-page/object-frontend/*/item/playground/` out whole, the items and the list naming them, so nothing of either reaches a commit and a clone has an object without them. A new map goes to the partition shown, and the editor says where before it is made ("goes to item/playground/map/, kept out of git").

**`real` is the partition a page binds to a storage point**, to keep the maps of whoever is signed in. The page of the product Map styles does (`product.yaml`, made by `script-page/product-page.mjs`): the object Block map examples is copied with its partition `example` as files, and its `item/real/` holds only the bind (`partition.yaml`: the storage point `cloud` of the deployment), so each account's maps are kept at the souko backend service and start empty. In this package's own page the partition is declared and holds nothing.

**`browser` is kept in the browser of whoever uses the page**: the type binds it to the built-in storage point of react-doc of that name (`partitionList: [{ id: browser, storagePoint: browser }]`, `@react-doc/main/doc_page_impl_asset_storage.md#browser`), so its maps are in the IndexedDB of each reader's browser and nothing of it is in the folder but the bind, or is sent anywhere. The editor of the portal keeps the maps of a visitor there ([Where the reader's things are kept](map-styles-keep.md)). A built page cannot write a bind, so an object whose page is built to be used elsewhere has the file before the build: the object Block map examples of this package has it, and `script-page/product-page.mjs` writes it into the pages it makes.

### The modes

| mode | component | what it shows | parameters |
| --- | --- | --- | --- |
| `editor` | `MapBlockObjectEditor.jsx` | the partitions, the maps of the one shown (chips), the map chosen in the editor | `partition`: shown first; `map`: an asset reference shown first; `drawing`: the drawing the maps are shown with first |
| `view` | `MapBlockObjectView.jsx` | one map in the flow of the document, select or display only, the reader's selection below | `map`: the map (else the first); `interaction`: `select` (default) or `display`; `drawing`: the drawing it is shown with |

Both follow react-doc's reading and editing rule: in reading mode a mode shows its object without the controls that change it. The editor offers the map mode **edit**, **+ New map**, **Delete** and **Save** while the document is edited, enabled when the object can be written (`service.isEditable`); switching the map shown or the map mode is not a change of the object and works in both. The editor is a block-like box (`BlockPopupSurface`): it opens in react-doc's block popup without losing the map, its unsaved changes or its selection.

A switch of map asks first when the map shown has unsaved changes: save it and go on, discard them, or stay. Delete asks in place, and takes the asset out of the object (deleted softly: its files and versions stay in the asset store).

## Performance

A map is drawn by the browser from a few hundred elements, and what costs is drawing them again and laying them out again, far more than the store. What keeps a click and a gesture fast:

- **A change draws again what it changed**: the components are items of their own, the parts of the editor too ([The render](#the-render), [The editor](#the-editor)).
- **Nothing is written that did not change**: a move by nothing (a click) ends without a change of the data, so nothing is drawn again for it and the spatial index is not rebuilt.
- **Nothing measures itself on every draw**: a control reading its own layout while it is drawn forces the browser to lay out the page at once (react-comp-misc's `SegmentedControl` measures its segments again only when they change).

Measured on a production build of the portal, a click on a block in the editor went from about 170 ms of script and 47 recalculations of style to 6 ms and 6. The words of the map go through `mapBlockWord`, in the language the package sets ([Languages](map-styles-language.md)).

## Files

| file | what |
| --- | --- |
| `MapBlockData.ts` | the format: types, reading (`mapBlockDataNormalize`), the text, shapes, density, the first version |
| `MapBlockGeom.ts` | polygons: area, normalizing, validity, overlap with a box, a point inside for the label |
| `MapBlockStore*.ts` | the store ([above](#the-store)) |
| `MapBlockResolve.ts` | the tree of a map, and the map as drawn: hidden items left out, transforms drawn out |
| `MapBlockDrawing.ts` | a drawing: how the objects of a map look, by class; the lines of a map ready to draw ([above](#a-map-is-geometry-its-look-is-given)) |
| `MapBlockRender.tsx` | the render, and the legend of the styles (`MapBlockLegend`) |
| `MapBlockEditor.tsx`, `MapBlockTreePanel.jsx`, `MapBlockPropEditorPopup.jsx` | the editor, the tree of the components, the property popup of a component |
| `MapBlockSelect.jsx` | a map as a selector of a parent |
| `single/` | a map as a React component in one file: the parts, the compile, the file ([a map as one file](map-block-single.md)) |
| `MapBlockObject.js` | what the modes share: the maps of a partition, reading one, the key, path and text of a new one |
| `MapBlockObjectEditor.jsx`, `MapBlockMapBar.jsx` | the mode editor and its bar of maps |
| `MapBlockObjectView.jsx` | the mode view |
| `map-block-comp.js`, `comp.yaml` | the components of the modes, for react-doc |
| `popupPlacement.ts` | where a popup goes beside what it is about (used by shikuchoson too) |
| `MapBlock.css` | the styles, every class starting `map-block-` |
