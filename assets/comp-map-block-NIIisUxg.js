var e=`---
title: Block maps
description: Maps of blocks on a grid, shown, selected in and edited in place
---

# Block maps

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: editor
param:
  map: shapes
\`\`\`

A block map is a grid of cells with blocks on it, rectangles or polygons, gathered in groups. A document places one with the entry block of frontend objects, \`ObjectFrontend\`, naming an object of the type \`map-block.map-set\` (or a type extending it) and one of its modes. The design is in [map-block.md](../../doc/map-block.md); the format of a map in [map-block-data.md](../../doc/map-block-data.md).

## The editor

The editor above is the mode \`editor\`: it shows the maps of a partition of the object, and the one chosen in the editor. Read, it shows and selects (the map modes **Display** and **Select**). Switch the page to **Edit**: the map mode **Edit** then draws and reshapes the blocks ([the editor](../../doc/map-block-edit.md)), and **Save** writes the map. The maps here are the package's own (partition Example, tracked by git): to try things without changing them, use the **Playground** of the side panel (a document git ignores, made from a template on its first visit).

\`\`\`\`markdown
<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79      # an object of the type map-block.map-set
mode: editor
param:
  partition: playground           # optional: the partition shown first (else the default, example)
  map: shapes                     # optional: the map shown first, an asset reference (key, path, name:…)
\`\`\`
\`\`\`\`

The map *Shapes* (shown first) has the kinds of shapes a map can hold: rectangles (*West*, *East*, *Tower*), polygons along the grid lines (*L shape*, *U shape*) and across them (*Slanted*), and two groups, *North* and *South*, whose blocks take their color. In the map mode Select, a click on *North* selects its three blocks; a box dragged downward selects what it touches, upward what it holds whole. A box over the empty corner of the *L shape* does not touch it.

The map *日本都道府県タイルマップ* (\`jp-prefecture\`, its chip above) is a larger example: the 47 prefectures in six region groups. It is a copy of the map of the object *Japanese areas*, which the [Japanese area selector](../shikuchoson/comp-shikuchoson.md) reads; editing this copy does not change the selector.

## One map in the text

The mode \`view\` shows one map without the editor around it, for a reader to look at or to select in. Nothing is written: the selection is the reader's while the page is open.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: view
param:
  map: shapes
\`\`\`

\`\`\`\`markdown
<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: view
param:
  map: shapes                     # the map: an asset reference; absent, the first map
  interaction: display            # optional: display (the map only) or select (default)
\`\`\`
\`\`\`\`

Any object whose type extends \`map-block.map-set\` has these modes. The tile map of the Japanese prefectures, a map of the object *Japanese areas*, shown only:

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65il1ops1t
mode: view
param:
  map: jp-prefecture
  interaction: display
\`\`\`

## Styles and notes

A map may say more than its shapes: a **style** is a look with a name (a fill, a border, a text, a pattern), which blocks refer to, and a **note** is words or a mark standing at a point of the map. The map below is drawn after a slide made by hand, with nothing but the two: a style for what each area is under the rule, notes for the exceptions inside an area, marks on the border crossings, and the legend made of the styles that say what they mean. One block is drawn in a look of its own, to say it is not the same kind of thing as the others. The design is in [map-block-style.md](../../doc/map-block-style.md).

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: view
param:
  map: cn-transit
  interaction: display
\`\`\`

In the editor, the tab **Styles** of the map config lists the styles of the map and makes new ones, a block takes one in its properties (double-click), and the tool **Note** puts a note where the map is clicked.

## Seats: one block, and what is done to it

The components of a map are a tree, and a **transform** is an item of it that draws another item again: an **array** (step by step, each copy turned further where a turn is given), a **mirror** (across a grid line), a **turn** (about a point). A seat map is then one seat and what is done to it, and every seat drawn is a block: the two maps below are selectors as they are. The design is in [map-block-tree.md](../../doc/map-block-tree.md).

Two cars of an express train, 130 seats, from two seats: an array of a seat is a bench, an array of the row the car, an array of the car the train. Each seat is named by the counters of the arrays that drew it (\`{car}-{row}{seat}\`). The doors and the signs are in a group the map greys out: drawn, never selected.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: view
param:
  map: seat-train
\`\`\`

A theatre whose rows face the stage, 149 seats in three tiers, each tier from one seat: arrayed away from the stage into a column of rows, the column turned to the left edge, then arrayed about a point behind the stage, a few degrees a step. The boxes of one side are mirrored to the other.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: view
param:
  map: seat-theatre
\`\`\`

In the editor above (the page in **Edit**, the map mode **Edit**), choose one of the two maps: the tree on the left shows the few components it is made of. Select a transform to see its copies outlined, change its count or its step in its properties (double-click), drag the line of a mirror or the point of a turn on the map, hide a group with its eye. **Array**, **Mirror** and **Rotate** in the head of the tree make a transform of what is selected.

## Lines, and the look given from outside

A **line** is no shape: it runs through key points of the grid, and some of them have names. The map below is the railways of central Tokyo, 37 lines and 332 stations, every railway a line and every station a named key point of it. **The map holds no color and no width.** It says what each line is (\`classList\`: \`rail\`, \`metro\`, \`metro-ginza\`) and where it runs; how it is drawn is said here, by this document, which names a **drawing** of the object ([map-block-line.md](../../doc/map-block-line.md), and the rule behind it: [a map is geometry, its look is given](../../doc/map-block.md#a-map-is-geometry-its-look-is-given)).

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: view
param:
  map: tokyo-rail
  drawing: rail-line-color
  interaction: display
\`\`\`

The same map, with another drawing: the lines of Tokyo Metro and Toei in their colors, everything else faint. Nothing of the map was changed.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: view
param:
  map: tokyo-rail
  drawing: rail-subway
  interaction: display
\`\`\`

\`\`\`\`markdown
<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65ikqwco79
mode: view
param:
  map: tokyo-rail
  drawing: rail-subway            # optional: a drawing of the object (kind drawing); absent, lines are drawn plainly
  interaction: display
\`\`\`
\`\`\`\`

In the editor above, choose *東京の鉄道路線図* and a drawing under **Drawn with**. The tool **Line** draws a line point after point; a key point of a selected line is dragged to another point of the grid, and named by its right-click.

## A new object

**Frontend Object…** of the insert menu (in edit mode) makes a new object of the type *Block maps* in the doc page, or the **Frontend objects** tab of the settings. Its maps go to its partitions: \`example\` (tracked by git) and \`playground\` (kept out of git; the \`.gitignore\` of the repository needs \`**/.doc-page/object-frontend/*/item/playground/\`). The editor's **+ New map** makes a map at once, with a group and two blocks on it, in the partition shown.

Outside a document, the components are plain React: \`MapBlockEditor\` edits a \`MapBlockStore\`, \`MapBlockSelect\` makes a map a selector whose selection a parent keeps ([map-block-select.md](../../doc/map-block-select.md#the-selection-a-parent-approves)).
`;export{e as default};