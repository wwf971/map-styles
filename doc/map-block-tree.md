---
title: Block maps: the tree and transforms
description: The components of a map as a tree, groups holding groups, items hidden, and transforms (array, mirror, rotate) that draw an item again; what a map draws of it, and the tree in the editor
---

# Block maps: the tree and transforms

A map of forty-seven prefectures is drawn block by block. A map of a train is not: it is **one seat, and what is done to it**. So the components of a map are a **tree** (groups hold blocks, groups and transforms; anything may be hidden), and a **transform** is an item of that tree that draws another item again, moved: an array, a mirror, a turn. A hundred seats are then a few lines of the map's data, and a change of the one seat changes them all ([two seat maps](#two-seat-maps)).

<!--renderComp=DiagramText-->
```text
 the map's data (compList)                         what the map draws (resolved)

 ▾ Car               group                         blocks:  5-1A 5-1B 5-1C 5-1D 5-1E
   ▾ Seats           group                                  5-2A …            (130 seats)
     ▾ Row           group                                  Car 5, Door, WC … (fixtures)
         Seat A      block  "{car}-{row}{seat}"    groups:  Car, Seats, Row, Fixtures,
         Bench A B C array ×3   of Seat A                   each naming the blocks drawn
         Seat D      block                                  under it
         Bench D E   array ×2   of Seat D
       Rows 1 to 13  array ×13  of Row             a map without transforms, hidden items
   ▸ Fixtures        group                         or groups in groups draws itself:
 Cars 5 and 6        array ×2   of Car             nothing is resolved
```

## The tree

- **A group holds** blocks, groups and transforms (`childIdList`, in the order of its rows). A component is held by one group at most, and no group holds itself through others. What no group holds is at the top level, in the order of the map's list.
- **A group is drawn or only holds.** With a `shape` it is drawn as before, a block carrying its name, clicked to select its blocks. Without one it is not drawn itself: a folder of the tree. A group made in the tree only holds; **Name on the map** in its properties gives it its block.
- **The group of a block** (its color, what is selected and greyed out with it) is the nearest group holding it. A group names every block drawn under it, at any depth: a click on the name of a region still selects all of it, whatever groups lie between.
- **The order drawn** is the order of the map's list (`compList`), as it always was: a later component lies over an earlier one. An item moved in the tree is moved in the list as well, to its new neighbours.

## Visibility

Any component may be hidden (`isHidden`, the eye of its row). A hidden item draws nothing, **wherever it is read**: not itself, not what it holds, not its copies through a transform. Nothing of it is selected, exported as an image or put into a single-file component. Hidden things stay in the tree, paler, and are shown again by the eye.

## Transforms

A transform is a component of the kind `transform`: an item of the tree like any other, with a name, a row, an eye.

```json
{ "id": "rows", "kind": "transform", "label": "Rows 1 to 13", "type": "array",
  "bind": { "source": "row" }, "count": 13, "step": [0, 3], "counter": { "name": "row", "start": 1 } }
```

| type | draws | its values |
| --- | --- | --- |
| `array` | its source `count` times in all: where it is, then each further copy moved by `step` (`[rows, columns]`), and turned by `turn` degrees about `center` where a turn is given | `count` (1 to 200), `step`, `turn` + `center` (optional, together) |
| `mirror` | its source again on the other side of a grid line: `axis: vertical` (a column line, left and right swapped) or `horizontal`, the line `at` | `axis`, `at`, `isSourceKept` (default true) |
| `rotate` | its source turned by `angle` degrees, clockwise, about `center` | `angle`, `center`, `isSourceKept` (default false: the source is turned, not doubled) |

- **A transform is bound, not a parent.** What it draws again is named in `bind`, by id, under the name of the parameter it fills (`source` for every type of now). The tree says who holds whom and nothing else: a transform may lie beside its source, in another group, anywhere; its row says in words what it is of (`×13 · Row`). A type of several parameters (an array along a path) names several, and the tree needs no change for it.
- **Bound to a block, a group, or a transform.** A group as a source is everything it draws; a transform as a source is its whole result (an array of an array is a grid; a mirror of an array mirrors every copy).
- **What is bound to a transform is drawn by the transform**, not by itself. An array draws its source where it is as its first copy; a mirror keeps it; a turn replaces it unless told to keep it. So nothing is drawn twice, and a seat used as a part needs no hiding.
- **A copy is a block**: it is selected in the mode Select, exported, listed, like any block. Its id is the id of its block and of the transforms that moved it, `seat-a@bench-abc.1@rows.4` (the second seat of the bench, in the fifth row); the copy that was not moved is the block itself, under its own id.
- **A copy is in the groups of its block and of its transform**: it has the color of its block's group, and is selected and greyed out with it.
- **Turns are of what is seen**, in degrees clockwise. On square cells a quarter turn and a mirror keep a rectangle a rectangle on whole lines; any other turn makes the polygon of its corners, which is drawn, clicked and selected in a box as any polygon is.
- **A transform that cannot draw says why**, in the tree, and the rest of the map is drawn: bound to nothing yet, bound to something deleted, bound to something that is drawn from it, or more than 4000 blocks.

### Counters and labels

A transform may count its copies under a name, and the label of a block may use that name:

```json
"counter": { "name": "row", "start": 1 }          1, 2, 3 …          ("step": 2: 1, 3, 5 …)
"counter": { "name": "seat", "start": "A" }       A, B, … Z, AA …
"counter": { "name": "row", "list": ["J", "K", "L"] }
```

A block labelled `{row}{seat}` drawn through the arrays `seat` and `row` is `1A`, `1B`, … `13E`. The first copy (where the source is) has the first value; a mirror and a turn count two (the source, the copy: `"list": ["L", "R"]` names the two sides). A name no transform counts stays as written.

## What a map draws

Whoever draws a map, selects in it or exports it reads the map **resolved** (`MapBlockResolve.ts`), never the tree: a flat list of blocks and of groups naming their blocks, in the shape every map had before the tree. That is why the render, the selection, the image and the single-file component work on a seat map without knowing a transform.

| | |
| --- | --- |
| `mapBlockResolve(data)` | the map as drawn, the tree (`mapBlockTreeGet`), why a transform draws nothing (`problemById`), the blocks each item draws (`blockIdListById`) |
| `mapBlockResolve(data, { isSourceShown: true })` | the edit mode's: a block drawn only through a transform (the source of a turn) is there too, faint, to be moved and reshaped |
| `mapBlockDataDrawnGet(data)` | the map as drawn, for whoever only draws it (an image, a component in one file, a card of the portal) |
| `mapBlockItemBoxGet(data, id)` | the box of everything an item draws: where a new transform of it starts from |

- **A map that uses none of this resolves to itself**, the very object: no transform, nothing hidden, every group drawn and holding blocks only. Every map made before the tree is such a map, read and written to the same bytes (`MapBlockResolve.test.ts` checks every map of the package).
- **In the store**, `data` is the tree (what is edited, saved, undone) and `dataDrawn` what the mode draws; `blockComponents`, `drawnGroupComponents`, `drawnById` and `groupByBlockId` are of the drawn map (the selection), `componentById` and `groupComponents` of the data (the editor).
- **A change of density** scales what a transform says in grid lines with the shapes: a step is doubled or halved, a line and a point move as a corner of a polygon does ([Density](map-block-data.md#density)).

## The tree in the editor

The edit mode shows the tree on the left of the map (`MapBlockTreePanel.jsx`, the tree view of react-comp-misc), the map config on the right ([the layout](map-block-edit.md#the-layout-of-the-editor)).

| on | the pointer | does |
| --- | --- | --- |
| a row | click | selects the item, on the map too (Shift adds, Ctrl or ⌘ toggles); the blocks that belong to it are outlined: the copies of a transform, what a group holds |
| a row | double-click | its properties, in the popup of the properties |
| a row | right-click | its menu, the same as on the map |
| a row | drag | to another place: between two rows, or onto a group. A group is never put into itself (the row says so) |
| the eye of a row | click | hides or shows the item |
| the empty part | right-click | **New group** |
| the head | **New group** | a group holding what is selected (Ctrl+G), where the first of it lies; with nothing selected, an empty one |
| the head | **Array**, **Mirror**, **Rotate** | a transform of the one item selected, lying after it in the tree, with values that show at once what it does (three side by side; across the right edge; a quarter turn about the middle). The grid grows to hold what it draws |

- **On the map**, a copy is the transform's: a click selects the transform, a double-click opens its properties, a right-click its menu, and it is not moved (its source is). The line of a selected mirror and the point of a turn are drawn on the map and dragged, by halves of a cell.
- **The properties of a transform**: **Of** (what it is bound to, with **Pick…**: the next item clicked, in the tree or on the map, is bound; an item that would make it draw itself is greyed and says why), the values of its type as number fields, **Shown**, and under **Counter** the name, what it counts in, where it starts.
- **The menu of a component** (map and tree alike): Rename, Properties…, Make polygon / Make rectangle, Bind to another item… (a transform), Hide / Show, Put into a new group, Ungroup (a group), Draw it again ▸ Array, Mirror, Rotate, Delete, Delete with what it holds (a group).
- **Deleting a group lets go of what it holds**: its items take its place. A transform bound to something deleted stays, says so, and is bound again with Pick….
- **Blocks outside the grid** (a copy put beyond its range) are said under the map, with **Grow the grid**.
- Every change is a step of undo.

## Two seat maps

Both are maps of the object *Block map examples*, written by `script-data/map_block_seed.ts` as the few components they are ([the maps of the package](map-block-atlas.md)), and both are selectors as they are: every seat is a block.

| map | from | by |
| --- | --- | --- |
| `seat-train`, two cars of 65 seats | two seats (A and D) | array of a seat: a bench (counter `seat`: A B C, D E) · array of the row: 13 rows (counter `row`) · array of the car: the second car (counter `car`: 5, 6). The fixtures (doors, a sign `Car {car}`) are in a group the map greys out: drawn, never selected |
| `seat-theatre`, 149 seats in three tiers, six boxes | three seats and a box | per tier: array of the seat away from the stage (the rows of one column, counter `row`: a list of letters) · a turn of that column to the left edge of the tier · array turning it step by step about one point behind the stage (counter `no`). The boxes: an array of three, mirrored to the other side (counter `side`: L, R) |

## Files

| file | what |
| --- | --- |
| `MapBlockData.ts` | the format: `isHidden`, a group without a shape, the kind `transform`, counters; reading keeps the tree one |
| `MapBlockResolve.ts` | the tree, the counters, the moves of a shape, the map resolved |
| `MapBlockStoreTree.ts` | the changes of the tree: hidden, groups, moves, transforms and their values, the grid grown |
| `MapBlockTreePanel.jsx` | the tree in the editor |
| `MapBlockRender.tsx` | copies and related blocks in the edit mode, the line of a mirror and the point of a turn |
| `MapBlockResolve.test.ts` | the format, the resolved map, the store's changes, density |
