---
title: Block maps: the editor
description: The edit mode of a block map, its tools and gestures, polygons, density, undo and saving
---

# Block maps: the editor

The map mode **edit** changes the map: shapes are made, moved, resized and reshaped, components named, grouped, hidden, colored and deleted, drawn again by transforms, the grid grown, split or merged. In a document it is offered while the document is edited ([the modes](map-block.md#the-modes)); everything is done in memory, undo takes back any step, and **Save** writes the map.

## The screen

<!--renderComp=DiagramText-->
```text
 Maps  Partition [Example|Playground]  (Shapes)(Map 1)  + New map  Delete
 ┌───────────────────────────────────────────────────────────────────────────────┐
 │ Shapes │ [Display|Select|Edit] │ Tool [Select|Rectangle|Polygon|Note] │ Undo Redo │
 │ Density /2  Density x2  JSON                              │ Save Revert  Saved │
 ├────────────────┬─────────────────────────────────┬────────────────────────────┤
 │ Components  ⊞▦⇆↻│ [-] 1 [+] ├──────────┤ [-] 14 [+]│ Map Config                 │
 │ ▾ Car          │ ┌──────────────────────────┐    │ View | Styles | Grey Out   │
 │   ▾ Seats      │ │                          │    │ Map Width, Cell Width,     │
 │     ▸ Row      │ │    the map, its grid     │    │ Cell Height, Background,   │
 │     Rows ×13   │ │    drawn in edit mode    │    │ Label Size, Legend         │
 │   ▸ Fixtures   │ └──────────────────────────┘    │                            │
 │ Cars ×2        │           (the stage)           │                            │
 │                ├─────────────────────────────────┤                            │
 │                │ what the tool does · messages   │                            │
 └────────────────┴─────────────────────────────────┴────────────────────────────┘
```

- **Drawn with** (from the mode editor, where the object has drawings): how the map is drawn here, **Plain** or a drawing of the object. It changes nothing of the map: a map holds no look ([Drawings](map-block-line.md#drawings)).
- **The bar of maps** (from the mode editor): the partition, the maps of it, **Component…** (the map shown as a React component in one file, [a map as one file](map-block-single.md)), a new map, the deletion of the one shown. A map with unsaved changes has a dot on its chip.
- **The axes** ([below](#the-axes)): the columns over the map and the rows left of it, each a ruler of the cells shown, with the range of the grid beyond the ruler, at its middle. Growing the range adds cells around the map, shrinking it hides cells (the components stay where they are).

### The layout of the editor

The editor is one tool in one frame (`MapBlockEditor.tsx`, `MapBlock.css`), its areas parted by lines that run their whole length:

- **Three areas under the bar, by what they are about**: on the left what the map is made of (the tree of its components, in the mode Edit), in the middle the map, on the right what the map as a whole is set to. The properties of one thing are a popup beside it, wherever they were asked for.
- **The tree** (`MapBlockTreePanel.jsx`, the mode Edit only: everything it does changes the map): the components as rows, a group with what it holds, each with an eye that hides it; its head makes a group of what is selected and a transform (array, mirror, rotate) of the one item selected. A click selects on the map too; a row is dragged to another place; a right-click opens the menu of the item ([The tree in the editor](map-block-tree.md#the-tree-in-the-editor)). The stage decides how tall the editor is, never the tree: the tree scrolls inside.
- **The bar**: the label of the map, its mode, and in the mode Edit the tool, undo and redo, the density, the JSON of the map; Save, Revert and the state of the map come from the mode editor, at the end. Each is a group that wraps as a whole, a thin line before it; a group first on its line shows no line (the bar clips it).
- **The stage**: the map in its middle on a ground of its own; the empty room around a map is the stage's, not a gap in the page.
- **The status under the stage**, by the mode: in **Select** what is selected (groups, blocks) and **Clear** (greyed while nothing is); in **Edit** what the tool does with the pointer and the last message (why a change was refused); in **Display** nothing. The question of halving the density is a band under the bar.
- **Narrower than the three areas** (1156px = 236 + 620 + 300, as in the column of a document): the stage keeps the whole width, the tree and the map config stand under it side by side; narrower than 600px, one under the other.
- **The map config**, a sidebar beside the stage as tall as it (below it where the editor is narrower than 928px): the largest width of the map, the shape of a cell, the background, the size of the labels in cells and the legend; under **Styles**, the styles of the map ([Styles and notes](map-block-style.md#in-the-editor)); under **Grey Out**, the groups drawn faded and not clickable. The mode is chosen in the bar only.
- **Framed or filled** (`isFilled`): in a document the editor has a border of its own and is as tall as its map; a host that frames it already (the portal's editor) gives it its height, and the map is then fitted into the stage (`--map-block-map-aspect`, container units), the sidebar scrolling on its own.

### The axes

`MapBlockRangeAxis.tsx`, in the edit mode. Along the edge of each axis next to the map, **a ruler of the cells shown**: a tick at the middle of every cell (or of every 2nd, 5th… where cells are small), longer ticks with **numbers** at a round step (1, 2, 5, 10, 20 …, the smallest that keeps the numbers apart on the screen), and **always a tick and the number of the first and of the last cell**, longest and in bold. The index of a cell is read off the axis, as a column of a spreadsheet is. How many numbers fit is measured as the axis is drawn and again when it is resized (the window, zoom); a number too near an end is left out, the ends keep theirs (`MapBlockAxis.ts`, tested).

**At the middle of each axis, beyond its ruler, the range shown**: the first and the last cell, each a number field (drag its value, type it, or − and +). It stands over the ruler of the columns and left of the ruler of the rows, **never on the ruler**: every tick and every number is seen, whatever the range reads. The room of both is the padding of the frame of the map (`--map-block-axis-top`, `--map-block-axis-left` in `MapBlock.css`).

```
                  [ − 12 + ] – [ − 105 + ]
12  20   25   30   35   40  …          …   95  100  105
┴┬┬┬┴┬┬┬┬┴┬┬┬┬┴┬┬┬┬┴┬┬┬┬┴               ┴┬┬┬┬┴┬┬┬┬┴┬┬┬┴
the map
```

### Zoom and pan

The reader's look at the map in the stage (`MapBlockStageView.ts`), in every mode; never part of the map's data (Map Width is the map's own and is not changed), gone with the page.

- **Wheel**: zoom about the pointer (40% to 800%; near 100% it snaps to the whole map). In a document a plain wheel scrolls the page, so the zoom takes **Ctrl or ⌘ + wheel**; a pinch of a trackpad zooms everywhere.
- **Drag outside the map** (the stage around it, the room of the range fields): moves the map.
- **Drag an empty place of the map**: moves it too, where nothing else takes that drag: in **Edit** with the tool Select (the box of selection is then **Shift + drag**, [below](#gestures)), and in **Display** anywhere on the map. In **Select** a drag on the map stays the range selected, and with the other tools a press draws. A press let go where it began is still a click (it lets the selection go).
- **Middle button drag, or Space held + drag**: moves the map from anywhere, the map too — zoomed in, the map may fill the stage and leave no outside.
- **Back**: the corner of the stage shows the zoom and **Fit** once the map was zoomed or moved; a double-click outside the map does the same.
- **Zoom is real size**: the map is laid out wider, not scaled, so a cell under the pointer is found as without a zoom and the labels stay sharp; the move is a translate. In a framed editor the stage keeps its height while zoomed, so the page around does not jump.

**The view is set by code too.** While the stage is drawn it gives a control (`MapBlockStageControl` of `MapBlockStageView.ts`, handed to the host of the editor by `onStage`): the viewport read (`viewportGet()`: the zoom, the point of the grid at the middle of the stage, the part of the map seen in grid lines, the sizes of the stage and of a cell) and set (`viewportSet({ zoom, center })`, `rangeShow(range)` to fill the stage with a part of the map, `reset()`). It speaks in grid lines, not in pixels alone, and what it sets is kept in the stage as what the reader sets is. The assistant of the editor shows the reader a part of a map with it ([The viewport](map-assistant.md#the-viewport)).

## Tools

| tool | the pointer on the grid |
| --- | --- |
| **Select** | the ordinary edit mode: select, move, resize, reshape ([below](#gestures)) |
| **Rectangle** | drag over cells: a new block covering them, selected |
| **Line** | click grid points one after another: the key points of a new line. Double-click or Enter ends it, Backspace takes the last point back, Esc stops; the line is selected and the tool Select is back ([Lines](map-block-line.md#in-the-editor)) |
| **Polygon** | click grid points one after another: the corners of a new block. Hold Shift for a segment that is horizontal or vertical. Click the first point again, double-click, or press Enter to close it; Backspace takes the last point back; Esc stops |
| **Note** | click the map: a note there, its words open to be typed at once. One click makes one note, and the tool Select is back ([Notes](map-block-style.md#notes)) |

The tools Rectangle and Polygon start on a block as well as on the empty grid, since a new shape may lie over others. A new block is named after its kind (`Block 7`) and gets a random id; it is put in no group (drawn grey) until it is given one. Esc returns to the tool Select.

A polygon is closed only when it is one ([the rules](map-block-data.md#shapes)): a polygon crossing itself is not made, and the toolbar says why ("Not closed: the border crosses itself"); the points stay to be corrected.

## Gestures

With the tool Select:

| on | the pointer | does |
| --- | --- | --- |
| a component | click | selects it (Shift adds a block, Ctrl toggles one) |
| a component | drag | moves it by whole cells from where it is, kept inside the grid; a ghost shows where it goes. A shape between the lines (a polygon with corners at fractions of lines) keeps its fractions; a press and a release in place, or a pointer trembling by less than half a cell, moves nothing and changes nothing. A shape lying partly outside the grid is never pulled in by a click |
| a selected block among several | drag | moves them together; a dashed box shows where they go |
| the empty grid | drag | moves the view ([Zoom and pan](#zoom-and-pan)) |
| the empty grid | Shift + drag | selects the blocks in the box, added to what is selected (with Ctrl as well: each one more or less): downward those it touches, upward those it holds whole ([range selection](map-block-select.md#range-selection)) |
| the empty grid | click | lets the selection go |
| an edge of a selected rectangle | drag | moves that edge to another grid line; a line shows where, red where it cannot go (onto the other edge) |
| a corner of a selected polygon | drag | moves the corner to the nearest crossing of lines |
| a corner | double-click | removes it |
| a segment of a selected polygon | drag | moves its two ends: a horizontal segment up and down, a vertical one left and right, a slanted one both ways |
| the small circle in the middle of a segment | drag | adds a corner there and moves it |
| a block | double-click | opens its properties (a group's name: the group's) |
| a component | right-click | its menu |
| a copy drawn by a transform | click · double-click · right-click | selects the transform · its properties · its menu. A copy is not moved: its source is, and every copy follows |
| the line of a selected mirror, the point of a selected turn | drag | to another grid line or point, by halves of a cell |
| a line | click · drag · double-click · right-click | selects it and shows its key points · moves it as a whole · its properties · its menu |
| a key point of the selected line | click · Shift + click · Ctrl + click | selects it · selects the key points from the one clicked last to it, along the line · one more or less ([Lines](map-block-line.md#in-the-editor)) |
| a key point of the selected line | drag · double-click · right-click | moves it, or, one of several selected, all of them together · removes it · names it, places its name, removes it (or the selected ones) |
| the empty grid | right-click | **New block here**, **New group here**, **New note here** |
| a note | click | selects it (a note and a block are never selected together) |
| a note | drag | moves it, by quarters of a cell |
| a note | double-click | its words typed where they stand: Enter keeps them, Esc gives up |
| a note | right-click | **Edit words**, **Mark and look…** (its properties), **Delete** |

While a polygon's corner or segment is dragged, its outline follows the pointer, blue, or red when the polygon would cross itself; a red drop is refused and the polygon stays as it was.

## Menus and properties

The menu of a component, the same on the map and on its row of the tree: **Rename**, **Properties…**, **Make polygon** (a rectangle becomes the polygon of its four corners, whose corners then move one by one), **Make rectangle** (a polygon of four right angles), **Hide** or **Show**, **Put into a new group**, **Ungroup** (a group), **Draw it again** (Array, Mirror, Rotate: [transforms](map-block-tree.md#transforms)), **Bind to another item…** (a transform), **Delete** (a group lets go of what it holds), **Delete with what it holds** (a group). The menu of a corner: **Remove corner**.

The properties of a block (double-click), in a popup beside it that can be dragged by its title:

| tab | property | |
| --- | --- | --- |
| Basic | Label | its text |
| | Written | its label across, or downward (a tall narrow block) |
| | Color | the color of its group (the color belongs to the group, so it changes every block of the group) |
| | Group | the group it belongs to, or none |
| | Style | where the map has styles: the one it is drawn in, or none |
| Layout | Row Start … Col End | of a rectangle: its cells |
| | Corners | of a polygon: how many it has |

A new group is made where the grid is right-clicked (**New group here**: two cells for its label); blocks join it by their property Group, or by a drag in the tree. A group made in the tree only holds, without a label on the map; its properties: Label, Color, **Name on the map**, **Shown**. The properties of a transform: [The tree in the editor](map-block-tree.md#the-tree-in-the-editor).

## Density

**Density x2** splits every cell into 2 x 2 cells: the map looks the same, and shapes can now be moved and drawn by half a cell. **Density /2** merges every 2 x 2 cells into one, which is the inverse:

```text
Density x2 then Density /2       the map as it was, exactly
Density /2 on shapes lying on the coarser lines      exact as well
Density /2 on shapes lying between them              asked first:
    "Halving moves 3 shapes to the coarser lines: West, East, L shape. Undo brings them back."
    [Halve anyway]  [Cancel]
```

So nothing is lost by halving unless the user agrees, and undo takes it back even then. The computation is on grid lines ([Density](map-block-data.md#density)).

## Undo

Every change of the map is a step: a move, an edge or a corner dragged, a shape made or deleted, a name, a group, an item hidden or moved in the tree, a transform made, bound or given a value, a color, a style and each of its values, a note made, moved, reworded or deleted, a value of the map config, the range of the grid, the density. **Undo** (Ctrl+Z, Cmd+Z) and **Redo** (Ctrl+Shift+Z, Ctrl+Y) walk the steps; a new change drops what could be redone. A drag that ended where it began is no step. Loading another map, or the same map again, starts the history anew.

A map written from outside the gestures of the editor (the assistant, a script) is one step too: `MapBlockStore.dataReplace(data)` replaces the whole map as one entry of the history, lets go of what was selected and no longer exists, and leaves no step when the map given is the map there.

## Keys

The keys work while the editor has the focus (a click on the map gives it): a key typed into a field is the field's.

| key | |
| --- | --- |
| Ctrl+Z / Cmd+Z | undo |
| Ctrl+Shift+Z, Ctrl+Y | redo |
| Delete | delete the selected components, or the selected note (Backspace too), or the selected key points of a line (Backspace too) |
| Ctrl+G / Cmd+G | what is selected into a new group; with Shift, the selected group let go |
| Enter | close the polygon being drawn |
| Backspace | take its last point back |
| Esc | stop drawing; once more, back to the tool Select; stop picking what a transform is bound to; let the selected key points go |

## Saving

The map in the editor is a copy of its asset. **Save** writes it as the next state of the asset (a new version for the maps of the package), **Revert** puts back the map as last saved; the state beside them says **Saved**, **Unsaved changes**, or what went wrong. Opening another map with unsaved changes asks first: save and open, discard, or stay. Details: [Maps as a frontend object](map-block.md#maps-as-a-frontend-object).

The **JSON** dialog shows the map as it is now, tight or pretty ([The text](map-block-data.md#the-text)), to copy.
