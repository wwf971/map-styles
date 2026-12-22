---
title: Icon maps: design
description: Items with icons of their own on a map of their own and in a gallery; the format, the looks, the views and their layout, the mode
---

# Icon maps: design

An **icon map** shows a set of items, each with an **icon** of its own (its outline seen from the side), two ways at once: on a **map** drawn for them, where the icons are as large as the map allows, and in a **gallery**, the icons in a grid in the order of the set. Everything in `comp-mdx/icon-map/` is a view or a layout: it knows nothing of what the items are to an application. The hundred famous mountains of Japan and a record of their climbs are one application of it ([The climbing log](climb-log.md)).

It serves the first and second values of the package ([What the package gives](README.md#what-the-package-gives)): a set as an asset (the items, their icons and their map are plain data), and something that works out of the box (the views an application takes as they are).

## Views know no meaning

The rule of the package, a map is geometry and its look is given ([Block maps: design](map-block.md#a-map-is-geometry-its-look-is-given)), and one more: **what an application keeps of the items never enters a view, a layout or a name of this folder.** A view is told classes to go by, words to put somewhere, and a part of a card to lay out; it is never told what they mean.

<!--renderComp=DiagramText-->
```text
 the icon set     what each item is (name, group, classes, facts), where it lies (a point of the
                  base map), what it looks like from the side (its outline)       data, the same for everyone
 the base map     the land under the items: a block map of the same object        data
 a look           colors by group, class or item; snow on the top; a mark on the top; paler; the
                  name bold or grey                                               given by whoever shows it
 an application   classes for the while (climbed), words by the groups (3 / 14), its head, its part
                  of a card                                                       the application's
```

- **The outline of an icon is geometry.** What a mountain or a castle looks like from the side is a fact of the item, like the shape of a block; its color, the snow on it, a flag on its top are the look's.
- **A plume** (smoke from a volcano, a chimney) is a mark the item has (`featureList`), drawn by the vocabulary of the icon; its color is the look's.
- **A state is a class.** An application gives an item classes for the while (`classListById`: `climbed`, `chosen`); a look of that application has rules about them, and the views draw what the rules say. The same views serve a log of visits, a list to choose from, or nothing.

## The format of an icon set

An asset of kind `icon-set` (`IconSetData.ts`), json:

```json
{ "formatVersion": 1, "label": "日本百名山", "baseMap": "jp-hyakumeizan-land",
  "groupList": [{ "id": "hokkaido", "label": "北海道" }],
  "factList": [{ "id": "height", "label": "標高", "unit": "m" }, { "id": "prefecture", "label": "所在地" }],
  "itemList": [
    { "id": "rishiri", "label": "利尻岳", "subLabel": "りしりだけ", "groupId": "hokkaido", "at": [9, 63],
      "classList": ["height-1500"], "fact": { "height": 1721, "prefecture": "北海道" },
      "icon": { "profile": "0,0 14,14~ 30,40 42,76 48,96 51,100 55,93 60,82 70,56 86,22~ 100,0" },
      "link": "https://…" } ] }
```

| key | what it is |
| --- | --- |
| `itemList` | the items, **in the order they are shown** (the gallery, a card's before and after). The order is the author's, said once by the list |
| `subLabel` | a second line under the label, in smaller words (how the label is read, a translation) |
| `at` | the point of the item on the base map, `[row, col]` on its grid lines, as a block map says a point; absent, the item is in the gallery only |
| `icon.profile` | the outline, `x,y` from left to right, both from 0 to 100, y up; a point written `x,y~` is rounded off. It starts and ends on the base line |
| `icon.featureList` | marks beside the outline: `{ kind: plume, x }` |
| `classList` | what the item is in the author's words (`height-3000`, `kind-active-volcano`): what a look goes by |
| `fact`, `factList` | facts by id, and what each is called and in what unit; the card lists them in the order of `factList`, the gallery shows the first |
| `baseMap` | the key of the block map the points are on, an asset of the same object |

The text is written one item a line (`iconSetTextBuild`), so that a change to one item is one line of a diff.

### The icon

`iconGeometryGet(icon)` makes the outline a path in a box of 100: the outline takes the lower 84 of it, the rest is room for a plume and a mark. A rounded point is cut off at 42% of the way to each neighbour and joined by a curve through it. `IconOutline.jsx` draws it: the fill, the cap (the top in another color, down to `capDepth` of the outline's height, with a ragged lower edge as snow lies in gullies), the stroke over both, the plume, and the mark the look puts on the top: a **flag**, a tall pole and a large cloth in the wind on the highest point (the middle of a flat top), edged in white so that it stands out at a glance, as large on a small icon as on a large one.

## A look

An asset of kind `look` (`IconLook.ts`), named by whoever shows the set:

| key | what it says |
| --- | --- |
| `sea`, `land` | the background, the fill and the coast of the base map; every block is filled alike and only the outside of the land keeps a line, so no border is drawn between its pieces |
| `note` | the notes of the base map (the names of the seas) |
| `iconSize`, `name` | the size of an icon on the map, and the size, color and weight of the name under it |
| `iconScale` | an icon sized by a fact of its item: `{ fact: height, domain: [900, 3800], range: [0.52, 1], power: 0.75 }`, from `range[0]` of `iconSize` at the bottom of the domain to `range[1]` at its top, along a curve; the icon keeps its base line. A size by height is a look, never the outline's |
| `icon` | `fill`, `stroke`, `strokeWidth`, `cap`, `capDepth`, `plume`, `tint` (white mixed into the fill: paler, its color still told), `mark` (`flag` or none) and `markColor`; a color may be `own`: the color the rules give the item |
| `ruleList` | rules naming a `group`, a `class` (the item's own, or one given for the while) or an `id` (any together), with a `color`, an `icon` and a `name`; the later rule goes over the earlier. A rule with a `label` and a `color` is in the **legend**, with how many items it colors |

An item nobody's rule is about is drawn in a plain grey: plain is the absence of a look. **Several looks, one set**: the colors are a choice of the reader (by area, by kind, by age are three looks of one set), and a new way of coloring is a new look, the set unchanged as long as it already says what the look goes by.

## The views

Each a component of its own, so an application takes what it needs:

| component | what it is |
| --- | --- |
| `IconMapView` | the map: the land of the base map, its notes, every item at its point as its icon and its name (a long name pressed together, never run into its neighbour); the wheel zooms, a drag moves ([Zoom and pan](#zoom-and-pan)); a press opens the item |
| `IconGalleryView` | the gallery: the items by group, in the order of the set; each group's head has a swatch where the look colors by group, and its count or the words the caller gives it (`groupNoteById`) |
| `IconLegend` | the looks to choose between (a segmented control: a state, the one marked is shown) and what the colors of the one chosen mean, each with its count; an entry no item falls in is pale |
| `IconItemCard` | the card of an item, a dialog over the page: its icon, name, second line, group, facts (the value at the right), its link, the item before and after (←, →; Escape closes it; its keys are heard before anything around it); the caller's part under the facts (children) |
| `IconViewStore` | what the views share while shown: the view chosen, the look chosen, the camera, the item under the pointer (marked in every view at once by one rule of css, so no item is drawn again) and the item open |

They take the set, the look, the store, and from the caller only `classListById` (item id to its classes for the while) and `groupNoteById`. None of them takes a record, a word of an application or a callback that means something.

### The layout

`IconMapGallery` lays the views out together: a head (the caller's, then the switch **Map**, **Both**, **Gallery**), the legend, the map and the gallery (one, or both side by side), and the card of the item open. It is given the caller's head, the classes, the group words and a function making the caller's part of a card (`cardContentGet`), and is nothing but layout:

- **In a document** it stands in the flow: the head and the legend above, the map as tall as its width makes it, up to `--icon-map-height`; beside the map (**Both**) the gallery is as tall as the map and scrolls inside.
- **Filling its place** (`config.isFilled`: a portal card, a panel): the head and the legend are a column beside the map (a map of Japan is taller than wide, so the column costs it nothing; in a narrow place they are a line above it), the map takes the whole height, and nothing scrolls but the gallery.

### Zoom and pan

What the frame shows is the svg's `viewBox`, a **camera** (`IconMapCamera.js`: a zoom, 1 the whole map, up to 12, and the point in the middle), so a zoom or a pan scrolls nothing and moves no element: the frame keeps its size, no scrollbar ever appears, and the wheel and a drag belong to the map. The wheel zooms about the pointer (the point under it stays under it, at every zoom; a trackpad's pinch is a wheel with Ctrl, and zooms faster); a drag moves the map, the middle of the frame always over the map; a press that moved opens nothing. A zoom changes one attribute: the items are memoized with their points, so none is drawn again.

The wheel is the map's at once where it fills its place (`wheel: zoom`), since nothing around it scrolls. In a document the wheel must still scroll the page past the map, so it zooms only with Ctrl or ⌘ held, or once the map was pressed (until the pointer leaves it); a wheel that scrolls past says so over the map for a moment.

## A frontend object

The type `icon-map.icon-set` (`type.yaml`) extends `map-block.map-set`: its base map is a block map of the object, so the block map editor reshapes the land in place, and the modes of block maps are the object's too. Its own kinds are `icon-set` and `look`; partitions are those of block maps. An application's type extends it with its own kinds and mode ([The climbing log](climb-log.md): `climb-log.log`).

### The mode icons

`IconMapObjectView.jsx`, the default mode: the set and every look of the object, nothing kept of the items.

```yaml
object: frontend:w7jh8ton1i7
mode: icons
param:
  set: hyakumeizan                 # the icon set; else the first of the object
  look: hyakumeizan-kind-color     # the look shown first; every look of the object is offered
  view: gallery                    # map | both | gallery: what is shown first
  layout: fill                     # fill: it fills its place; absent, in the flow of the document
```

`IconMapObject.js` reads what a view needs (`iconMapViewRead`: the set, its base map, the looks), and any asset of a kind by reference, with the parse of the caller's kind (`iconMapAssetRead`).

## Words

The words of the views (Map, Gallery, Zoom in) go through `iconMapWord` (`icon-map-word.ts`), English as written, set by the package to its `t` ([Languages](map-styles-language.md)). The words of an application are its own.

## The files

| file | what it is |
| --- | --- |
| `IconSetData.ts` | the format of a set, its text, the outline of an icon |
| `IconLook.ts` | the format of a look, how one icon is drawn, the legend |
| `IconOutline.jsx` | an icon, in a map's svg or as an svg of its own |
| `IconMapView.jsx`, `IconGalleryView.jsx`, `IconLegend.jsx`, `IconItemCard.jsx` | the views |
| `IconMapGallery.jsx`, `IconMap.css` | the layout of the views together |
| `IconViewStore.js`, `IconMapCamera.js`, `IconMapLand.js` | what the views share, the camera, the land of the base map |
| `IconMapObject.js`, `IconMapObjectView.jsx` | reading the assets of the object, the mode icons |
| `icon-map-word.ts` | the words of the views |
| `IconMap.test.ts` | tests (`npm test`) |

## Standalone SVG for slides

Use `iconMapSvgBuild(set, map, markedIds)` from `script-data/icon-map-svg.mjs` with Node and `--import tsx`. Pass the icon set and its block map. The optional ordered ids become numbered markers. Read the returned `text` as SVG and `legend` as the matching labels. The image uses the original icon profiles and projected locations with a compact print palette. Items without a point are omitted. An unknown marked point raises an error.

For the climbing log, pass the keys of `climbRecordByMountainGet(record)` in order. Save the SVG and use *Picture from a file…* in Slides. This captures the current record. Export again to reflect later climbs.

For a landscape slide of the hundred mountains, `iconMapNamedSvgBuild(set, map, markedIds)` outputs a 1220 × 666 schematic. It uses the same profiles with a name under each and a red flag above each marked summit. It expands the dense middle latitudes and may offset the icon and name together to avoid collisions. The optional fourth argument `{ smoke: [...ids], planned: [...ids] }` reserves room for plumes and draws loose ink circles around planned climbs and their labels. The caller supplies the activity snapshot and its date in the accompanying legend. The numbered export remains available separately.
