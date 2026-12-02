---
title: The maps of the package
description: The block maps the package holds, what each is a map of, how maps of the same thing are variants of one another, and the script that writes them
---

# The maps of the package

The package holds maps ready to be used: places at more than one unit, and a unit in more than one drawing. Each is a map asset of one of its two frontend objects ([Maps as a frontend object](map-block.md#maps-as-a-frontend-object)), in the partition `example`, which git tracks.

| key | object | a map of | drawn | holds |
| --- | --- | --- | --- | --- |
| `jp-prefecture` | Japanese areas | Japan by prefecture | `tile`: blocks of one or two cells following the outline of the country | 47 blocks, 6 groups, 16 × 14 |
| `jp-prefecture-square` | Japanese areas | Japan by prefecture | `square`: every prefecture one square | 47 blocks, 6 groups, 13 × 12 |
| `jp-prefecture-wide` | Japanese areas | Japan by prefecture | `wide`: a wider grid, more sea between the islands | 47 blocks, 6 groups, 20 × 16 |
| `jp-region` | Japanese areas | Japan by region | `tile`: the eight regions, each a block in the color of its prefectures | 8 blocks, 12 × 8 |
| `jp-kanto` | Japanese areas | Kanto by prefecture | `outline`: polygons keeping something of each outline | 7 blocks, 1 group, 9 × 7 |
| `jp-tokyo-ward` | Japanese areas | Tokyo by ward | `square`: the 23 special wards, each with the code of its municipality | 23 blocks, 5 groups, 6 × 8 |
| `cn-transit` | Block map examples | the provinces of China | a thematic map: styles, notes, marks, a legend ([Styles and notes](map-block-style.md)) | 38 blocks, 64 × 55 |
| `shapes` | Block map examples | nothing: the kinds of shapes | rectangles, polygons along the grid lines and across them | 6 blocks, 2 groups, 14 × 10 |

The three maps of Japan by prefecture have the same blocks under the same ids and labels (`tokyo`, 東京) in the same six groups, so a selection means the same on each, and the selector of Japanese areas works on any of them (`param.map`). `cn-transit` is drawn after a slide made by hand, to show what a map may hold: it is an illustration of the format, not advice for a journey.

## The subject of a map

A map may say what it is a map of ([the format](map-block-data.md#the-subject-of-a-map)):

```json
"subject": { "area": "jp", "unit": "prefecture", "variant": "square" }
```

| key | what |
| --- | --- |
| `area` | the area mapped, by a code of the author's: `jp`, `jp/kanto`, `jp/tokyo`, `cn` |
| `unit` | what one block is: `prefecture`, `region`, `ward`, `province` |
| `variant` | which way of drawing it this map is: `tile`, `square`, `wide`, `outline` |

**Maps of the same area and unit are variants of one another**: ways of drawing the same thing. The relation is said by the maps themselves, never by where they lie or how they are named, so a map copied into another object or another partition is still the variant it was. The portal shows the variants of a map enlarged (*Drawn otherwise*), found by this alone.

A block may carry what an application needs of it in `metadata`, which the map never reads: the wards of `jp-tokyo-ward` carry `municipalityId` (13101 for 千代田), the code the selector's list of municipalities knows them by.

## Writing them

A tile map is easiest to write as what it is, a table of cells: `script-data/map_block_seed.ts` holds each map as a small table (id, label, column, row) or a list of shapes, makes the map of it, and writes it through the api of a running doc page, so that items, versions and item lists stay in agreement.

```text
node <react-doc>/main/frontend/cli/doc-cli.js dev <this package> --port 45187     the page, open in a browser
npx tsx script-data/map_block_seed.ts --server http://localhost:45187             write
npx tsx script-data/map_block_seed.ts --print jp-prefecture-square                one map's text, no page
npx tsx script-data/map_block_seed.ts                                             what it would write, nothing written
```

A map the object has not is made; one whose text differs gets its next state; one that is the same is left alone, so the script run again changes nothing. A component the format would leave out (a shape that is none) stops the script, naming the map: what is written is what the table says. The maps the package had before (`jp-prefecture`, `jp-prefecture-wide`) keep their shapes, and only gain their `description` and `subject`.

A map drawn in the editor is as much a map of the package as one written here: the script is for the maps that are tables by nature, and for a new place to start from.
