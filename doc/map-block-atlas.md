---
title: The maps of the package
description: The block maps the package holds, what each is a map of, how maps of the same thing are variants of one another, and the script that writes them
---

# The maps of the package

The package holds maps ready to be used: places at more than one unit, and a unit in more than one drawing. Each is a map asset of one of its two frontend objects ([Maps as a frontend object](map-block.md#maps-as-a-frontend-object)), in the partition `example`, which git tracks.

| key | object | a map of | drawn | holds |
| --- | --- | --- | --- | --- |
| `jp-prefecture` | Japanese areas | Japan by prefecture | `tile`: blocks one or two squares long following the outline of the country, on a grid of half squares so that Shikoku stands half a square west and half a square up | 47 blocks, 6 groups, 32 × 28 |
| `jp-prefecture-square` | Japanese areas | Japan by prefecture | `square`: squares of one size (兵庫 two, from sea to sea); the names of the groups a cell of sea away from any prefecture | 47 blocks, 6 groups, 13 × 12 |
| `jp-prefecture-wide` | Japanese areas | Japan by prefecture | `wide`: a wider grid, more sea between the islands | 47 blocks, 6 groups, 20 × 16 |
| `jp-region` | Japanese areas | Japan by region | `tile`: the eight regions, each a block in the color of its prefectures | 8 blocks, 12 × 8 |
| `jp-kanto` | Japanese areas | Kanto by prefecture | `outline`: polygons keeping something of each outline | 7 blocks, 1 group, 9 × 7 |
| `jp-tokyo-ward` | Japanese areas | Tokyo by ward | `square`: the 23 special wards, each with the code of its municipality | 23 blocks, 5 groups, 6 × 8 |
| `us-state` | Block map examples | the United States by state | `outline`: the states on a grid of meridians and parallels, most of them rectangles; the Northeast drawn wider, Alaska and Hawaii as insets | 50 blocks, 4 groups, 68 × 24 |
| `jp-travel` | Block map examples | Japan by prefecture | `travel record`: the square map, each prefecture in the style of how well a traveller knows it (lived, stayed, visited, set foot, passed through, not yet), a legend and two notes | 47 blocks, 13 × 12 |
| `cn-transit` | Block map examples | China: where 240-hour visa-free transit reaches | a thematic map: styles, notes, marks, a legend ([Styles and notes](map-block-style.md)) | 38 blocks, 64 × 55 |
| `shapes` | Block map examples | nothing: the kinds of shapes | rectangles, polygons along the grid lines and across them | 6 blocks, 2 groups, 14 × 10 |
| `seat-train` | Block map examples | a train car by seat | `2+3`: two cars of 13 rows, drawn from two seats by arrays; the fixtures greyed out ([two seat maps](map-block-tree.md#two-seat-maps)) | 15 components drawing 140 blocks, 47 × 32 |
| `tokyo-rail` | Block map examples | the railways of central Tokyo by station | `schematic`: every railway a line, every station a named key point; the 13 subway lines whole, JR and private lines cut at the edge. No look in the map: it is drawn by the drawings `rail-line-color`, `rail-operator`, `rail-subway` of the same object ([the railways of Tokyo](map-block-line.md#the-railways-of-tokyo)) | 37 lines, 332 stations, 4 groups, 94 × 70 |
| `seat-theatre` | Block map examples | a theatre by seat | `fan`: three tiers turned to the stage about one point, drawn from three seats by arrays and turns; six boxes, three of them mirrored | 21 components drawing 156 blocks, 55 × 54 |

The three maps of Japan by prefecture have the same blocks under the same ids and labels (`tokyo`, 東京) in the same six groups, so a selection means the same on each, and the selector of Japanese areas works on any of them (`param.map`). `cn-transit` is drawn after a slide made by hand, to show what a map may hold: it is an illustration of the format, not advice for a journey.

## The subject of a map

A map may say what it is a map of ([the format](map-block-data.md#the-subject-of-a-map)):

```json
"subject": { "area": "jp", "unit": "prefecture", "variant": "square" }
```

| key | what |
| --- | --- |
| `area` | the area mapped, by a code of the author's: `jp`, `jp/kanto`, `jp/tokyo`, `cn` |
| `unit` | what one block is: `prefecture`, `region`, `ward`, `area` |
| `variant` | which way of drawing it this map is: `tile`, `square`, `wide`, `outline` |

**Maps of the same area and unit are variants of one another**: ways of drawing the same thing. The relation is said by the maps themselves, never by where they lie or how they are named, so a map copied into another object or another partition is still the variant it was. The portal shows the variants of a map enlarged (*Drawn otherwise*), found by this alone.

**The tile map at twice its density.** `jp-prefecture` was drawn a square a cell; Shikoku was to stand half a square further west, so the map was doubled with the editor's own density (exact: every shape the same, [Density](map-block-data.md#density)) and the four prefectures of Shikoku moved by one of the finer cells; later (2026-12-02) one finer cell up as well, half a square nearer to Chūgoku. A square is now two cells, so the map says the size of its labels in cells (`view.labelSize` 0.58): they keep their size wherever the map is drawn, in the selector of Japanese areas as in the portal and in a downloaded component. The copy of it in *Block map examples* was changed the same way.

A block may carry what an application needs of it in `metadata`, which the map never reads: the wards of `jp-tokyo-ward` carry `municipalityId` (13101 for 千代田), the code the selector's list of municipalities knows them by.

## The United States

Most borders between the states are meridians and parallels, which makes the country a map of rectangles. The script writes each state as its vertices in degrees (where two borders meet), and puts them on a grid of a row a degree of latitude and a column a degree of longitude, half a degree east of 77°W: the Northeast is drawn twice as wide as it is, so that its small states get room for their postal codes (the stretch every tile map of the country makes in its own way). The other borders (rivers, the Pacific coast, the Gulf) are polygons across the grid. Alaska and Hawaii are insets under California and Arizona, drawn on the grid directly. The groups are the four census regions. No two states cover the same place (checked by sampling every cell).

## Writing them

A tile map is easiest to write as what it is, a table of cells: `script-data/map_block_seed.ts` holds each map as a small table (id, label, column, row) or a list of shapes, makes the map of it, and writes it through the api of a running doc page, so that items, versions and item lists stay in agreement.

```text
node <react-doc>/main/frontend/cli/doc-cli.js dev <this package> --port 45187     the page, open in a browser
npx tsx script-data/map_block_seed.ts --server http://localhost:45187             write
npx tsx script-data/map_block_seed.ts --server http://localhost:45187 --only seat-train,seat-theatre    these maps alone
npx tsx script-data/map_block_seed.ts --print jp-prefecture-square                one map's text, no page
npx tsx script-data/map_block_seed.ts                                             what it would write, nothing written
```

The railways of Tokyo are written in a file of their own, `script-data/tokyo_rail.ts` (where the stations that fix the shape lie, each line as its stations in order), with the drawings the demonstration gives the map; `npx tsx script-data/tokyo_rail.ts` checks it without writing. The seed script writes the map as an asset of kind `map` and the drawings as assets of kind `drawing`.

A map the object has not is made; one whose text differs gets its next state; one that is the same is left alone, so the script run again changes nothing. A component the format would leave out (a shape that is none) stops the script, naming the map: what is written is what the table says. The maps the package had before (`jp-prefecture`, `jp-prefecture-wide`) keep their shapes, and only gain their `description` and `subject`.

A map drawn in the editor is as much a map of the package as one written here: the script is for the maps that are tables by nature, and for a new place to start from.
