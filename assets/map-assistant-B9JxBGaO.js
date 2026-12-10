var e=`---
title: The assistant of the editor
description: A language model that works in the editor of block maps through the editor's apis; its panel beside the editor or floating; what it may do and what it asks first; the model asked from the page with a key of the reader's own
---

# The assistant of the editor

The editor of block maps ([the editor](map-block-edit.md), in the portal Showcase: [its topic Editor](map-styles-showcase.md#the-editor)) has an **assistant**: a conversation with a language model that works in the editor with the reader. It looks at their maps, shows them a part of one, and, when they ask for it, changes a map, makes one and deletes one. A reader gives it a picture and asks for a map of it; it draws the map, looks at what it drew, and corrects it.

<!--renderComp=DiagramText-->
\`\`\`text
┌ the editor ──────────────────┐ ┌ Assistant  [Asks first: 2] [beside|float] x ┐
│ Your maps │ the map,         │ │ [Claude Opus 5.5 v] [Key: this browser ...] │
│           │ in its stage     │ ├─────────────────────────────────────────────┤
│           │                  │ │ the conversation: what was said, the tools  │
│           │                  │ │ called, the pictures taken of the map       │
│           │                  │ │ ┌ Delete the map "Kanto"?                 ┐ │
│           │                  │ │ │               [ Keep it ] [ Delete it ] │ │
│           │                  │ │ └─────────────────────────────────────────┘ │
│           │                  │ │ [file] [camera] [/ menu]             [Send] │
└───────────┴──────────────────┘ └─────────────────────────────────────────────┘
\`\`\`

**Assistant** in the bar of the page is a state of the editor, like a mode: shown or not (the button is marked while it is). The conversation stays as it is while the panel is hidden.

## What it is made of

Little of it is this package's own.

| | whose it is |
| --- | --- |
| the panel, its box (a picture pasted or dropped, files, the slash), the list of messages, the keys, the model chosen | react-doc's package \`ai-utils\` (\`@react-doc/package/ai-utils/doc/README.md\`): \`AssistantPanel\` |
| the loop that asks the model and runs the tools it calls, in the page; a tool waiting for the reader's yes | the same package: \`AgentSession\`, \`agentTurnRun\` |
| the model asked **from the page**, with a key of the reader's own | the same package: \`claudeDirectHarness\` ([What leaves the page](#what-leaves-the-page)) |
| where the panel stands: beside the editor, or floating over it | the same package: \`AssistantDock\` |
| **the apis of the editor, as the tools of the model**; the instructions; what is said of the editor with each message | this package: \`comp-mdx/assistant/\` |
| a picture of a map with its grid and the numbers of its cells | this package: \`comp-mdx/map-block/image/map-block-shot.js\` |
| the viewport of a stage read and set by code | this package: \`MapBlockStageControl\` of \`comp-mdx/map-block/MapBlockStageView.ts\` |

## The apis of the editor

**The model works in the editor through the editor's apis, and through nothing else.** Each api is one operation of the editor: a name, what it does in words, its parameters as a JSON schema, and the function that does it (\`map-assistant-tool.js\`). The model is given the first three as its tools and asks for an operation by name; the page runs it and answers. What the model cannot ask for by an api, it cannot do.

The apis are sorted by what they do to the editor, which is also what decides whether the reader is asked first ([Asking first](#asking-first)):

| kind | api | what it does |
| --- | --- | --- |
| **look** (reads) | \`editorStateGet\` | where the reader is: Home or a map; of the open map its id, name, grid, what it holds, its mode and tool, what is selected, unsaved changes, undo, the viewport |
| | \`mapList\` | the reader's maps (id, name, open, unsaved, grid, counts) and the templates a new map can be a copy of |
| | \`mapRead\` | the data of a map (the open one, or one by id): whole, or a part by ids, by cells or by kind; a large map is cut, and says how to ask for the rest |
| | \`mapScreenshot\` | **a picture** of a map as it is drawn now: the whole map, a part of it (in grid lines), or what the reader sees (\`isViewOnly\`); with the grid and the numbers of its cells, or without |
| | \`viewportGet\` | the viewport of the open map: zoom, the point of the grid at the middle of the stage, the part seen, the size of the stage and of a cell |
| **show** (changes what is shown, nothing that is kept) | \`viewportSet\` | **the viewport**: \`zoom\`, \`center\` (a point of the grid), \`range\` (a part to fill the stage with), \`isReset\` (the whole map again) |
| | \`mapOpen\`, \`homeOpen\` | **goes to another map**, or to the Home of the editor |
| | \`modeSet\` | the mode of the map (display, select, edit) and the tool of the mode edit |
| | \`selectionSet\` | selects blocks (the mode select) or components (edit), to show which are meant |
| **edit** (changes the open map: one step, undone) | \`mapEdit\` | a list of operations applied as one step, all or none ([Changing a map](#changing-a-map)) |
| | \`mapUndo\`, \`mapRedo\` | a step of the editor back, or done again |
| **save** | \`mapSave\` | what the Save button does: the changes kept in the browser |
| **create** | \`mapCreate\` | **a new map**: blank, a copy of a template or of a map, or a whole map the model gives; opened |
| **delete** | \`mapDelete\` | **a map removed** |

- **Looking and showing are free**: the model reads, takes pictures, opens maps, zooms and selects as it needs, to see what it works on and to show the reader what it means. None of it changes anything that is kept.
- **An api answers what happened, or what is wrong**: an api that cannot do what it was asked (no map is open, an id that is none, a shape that is not valid) answers so in words, the model reads it and goes on. It never half does something.
- **The apis know no page.** They are built over a **host**: the editor as they need it ([The host](#the-host)). The editor of the portal is one host; another place block maps are edited gives the same apis by being another.

### Coordinates

The apis speak in what a map counts in ([Coordinates](map-block-data.md#coordinates)), never in pixels of the screen alone: **cells** by index (a rectangle, the range of the grid, the range of \`mapRead\`), and **grid lines** between them (a polygon's points, the key points of a line, a note's point, and every \`range\` and \`center\` of the viewport and of a picture). Line n is the top edge of cell n, so the cells 3 to 5 are the lines 3 to 6. The instructions say it once, and every parameter says which it is.

### Changing a map

\`mapEdit\` takes a list of operations and applies them as **one step**: every operation, or, when one is wrong, none, with the answer naming the operation and what is wrong with it. The reader sees the change at once and takes it back with Undo, as any change of the editor (\`MapBlockStore.dataReplace\`: one entry of the history).

| operation | |
| --- | --- |
| \`mapSet\` | the label, the description, the grid, the view: only the keys given |
| \`componentPut\` | a component added, or replaced whole; \`groupId\` puts it into a group, \`before\` under another component; one without an id gets one |
| \`componentPatch\` | some keys of a component changed; \`null\` takes a key away. Its kind and id never change |
| \`componentRemove\` | a component removed; a group with \`isContentRemoved\` takes what it holds along |
| \`componentShift\` | shapes and lines moved by whole cells; a group moves with what it holds |
| \`stylePut\`, \`styleRemove\`, \`notePut\`, \`noteRemove\` | the styles and the notes |
| \`mapReplace\` | the whole map replaced by another |

- **A shape is checked before it is written** (\`map-assistant-change.js\`): a rectangle is whole cells, its start not after its end; a polygon is valid as the editor's own are (\`polygonProblemGet\`: three points, its border not crossing itself). The format's reading drops a component that does not read; here such a component is refused with the reason, never lost.
- **What is applied but looks wrong is said** in the answer: a shape outside the grid (with how to mend it), a group naming a child the map has not, a block naming a style the map has not.
- The change is computed on the data alone (\`mapAssistantChangeApply\`, pure, tested without a page), then handed to the store.

### Pictures

\`mapScreenshot\` answers a **picture the model looks at**. It is drawn from the map's data, as [the image of a map](map-block-image.md) is, not from the screen: what the model sees is the map, without the handles and bars of the editor, and the same at any size of the window. Over the map lies its grid, and on a frame around it the **numbers of its rows and columns**: a number names a cell and stands at its middle, so the model reads off where a thing is in the words the apis take (\`map-block-shot.js\`: \`mapBlockShotBuild\`). A part of the map is the same picture cut by a view box; a picture is at most 1568 px on its longer side, the size a model reads without making it smaller.

The picture goes to the model as part of the answer of the tool, and stands in the conversation under the row of its tool, small; a click enlarges it.

### The viewport

The stage of the editor ([Zoom and pan](map-block-edit.md#zoom-and-pan)) gives a **control** while it is drawn (\`MapBlockStageControl\`): the viewport read (\`viewportGet\`: the zoom, the point of the grid at the middle of the stage, the part of the map seen in grid lines, sizes) and set (\`viewportSet({ zoom, center })\`, \`rangeShow(range)\`, \`reset()\`). It is the same view the wheel and a drag set, kept in the stage the same way (some of the map always stays in it), and never part of a map's data. \`MapBlockEditor\` hands the control to its host (\`onStage\`); the assistant reaches it through the host.

### The host

\`\`\`text
placeGet()                        'home' | 'map'
mapListGet(), templateListGet()   the reader's maps; what a new map can be a copy of
mapShownIdGet()                   the map shown
mapDataGet(id)                    a map as it is now, unsaved changes included (to look at)
mapStoreGet(id)                   the store of the editor of a map (to change it)
drawingGet(id)                    how the page draws that map
mapOpen(id), homeOpen()
mapCreate({ name, from, data }), mapDelete(id), mapSave(id)
stageGet()                        the control of the stage of the map shown
\`\`\`

\`map-assistant-host-showcase.js\` is the host of the editor of the portal: the maps are the reader's drafts (\`ShowcaseEditorStore\`), Home and the map shown are the state of the portal. The mode \`editor\` of a document ([maps as a frontend object](map-block.md#maps-as-a-frontend-object)) has no assistant yet: it would be a second host, over the assets of its object.

## Asking first

Some things the assistant does are **asked about first**: the turn stops, the panel shows what is about to happen in words of the map (*Delete the map “Kanto”?*, with what goes with it), and the reader answers with one of two buttons. Allowed, it happens; declined, it does not, and the model is told so and says what it does instead. Stopping the turn declines too.

**What is asked about is a policy of the page, in modes, never written into a tool**:

| kind | what | by default |
| --- | --- | --- |
| \`delete\` | a map removed | **enforced**: asked about always; the reader cannot switch it off |
| \`create\` | a map made | **asked**: asked about, unless the reader switches it off |
| \`edit\` | the open map changed | **free**: not asked about (a change is one step, and Undo takes it back), unless the reader switches it on |

- **The page decides the modes**: \`assistant.confirm\` of the topic of kind editor, in the plan of the portal ([The plan](map-styles-showcase.md#the-plan)); \`assistant: false\` gives an editor without an assistant.

  \`\`\`yaml
  - id: editor
    kind: editor
    assistant:
      confirm: { delete: enforced, create: asked, edit: free }   # the defaults
  \`\`\`

- **The reader decides within them**: **Asks first** in the head of the panel lists the kinds, each switched by a press; an enforced one is marked, greyed, and says that it cannot be switched off. The choices are kept in the browser.
- **The loop enforces it** (ai-utils: \`agent-loop.js\`): a tool says, for a call, what the reader is asked (\`confirmGet\`), and the loop asks **before** the tool runs and waits. Where nobody can be asked, such a call is not run. A tool that only looks or shows has nothing to ask.
- The model is told, with each message, what is asked about now, so it says beforehand that the reader will be asked rather than being surprised by a no.

## Pictures from the reader

The reader puts pictures into a message, in the box of the panel:

- **A picture of their own**: pasted into the text, dropped on the box, or chosen with the button for a file. It is what they want a map of (*draw this as a map*), or anything they want to talk about.
- **A picture of the map** (the camera of the box, while a map is open): **The whole map**, **What is in view now**, or **A part you drag out…**. The last lays a layer over the page: a drag over the map draws a frame, and letting go takes the cells under it (whole cells: one touched is taken whole); Esc, or a press beside the map, gives up. The picture is the one the model takes itself, with the numbers of its cells on its frame, so *this corner* in the message is a place the model can name.

## Where the panel stands

Beside the editor, at its right, or floating over it: the switch in the head of the panel (\`AssistantDock\` of ai-utils). Beside, the editor gives it room and its left edge is dragged for its width; floating, it is a dialog of the page that leaves the editor in use under it, moved by its head and resized by its edges. The choice, the width and whether it is shown are kept in the browser. Where the window has no room for both (the list of maps and the editor need 764 px beside it), it floats, and the switch says why.

## What leaves the page

**The model is asked from the page, with a key of the reader's own.** The published site is static: it has no backend that could ask a model, and none that could hold a key. So the reader pastes a key of the Claude API into the panel (**Key** in its head), the browser keeps it (for the tab, or until forgotten, as they say there), and each request goes from the browser **straight to the API of the model**, with that key and to nobody else.

What goes there: what the reader types, the pictures they put in, what the apis answered (the data of the maps read, the pictures taken), and the instructions. Nothing of it reaches the site the page was loaded from. What is asked is billed to the account of the key.

The conversation lasts as long as the page is open: a reload starts another, and \`/new\` in the box does too. The maps are where they always were, in the browser.

## The instructions

The model is told once, at its first message, what it is and how a block map is written (\`MAP_ASSISTANT_SYSTEM_TEXT\`): the format in short, the two ways of counting, how to work (look before changing, one \`mapEdit\` of many operations, compare a picture of the result with the picture given), and what a map has no place for ([a map is geometry](map-block.md#a-map-is-geometry-its-look-is-given)). **With every message** it is told where the reader is (\`mapAssistantContextTextGet\`: the map open, its mode, what is selected, unsaved changes, what is asked about first), in one line in front of what they typed. That line is never part of the instructions: a conversation is only added to, and its instructions stay what they were.

## The state

| what | its truth |
| --- | --- |
| whether the panel is shown, where it stands, its width | the reader's choice, in the browser (\`map-styles.assistant.place\`) |
| the model chosen, the key, where the key is kept | the reader's, in the browser (\`map-styles.assistant.*\`: ai-utils \`AgentServiceStore\`) |
| what is asked about first | the plan of the portal (the modes), and the reader's choices in the browser (\`map-styles.assistant.confirm\`) |
| the conversation, what is being typed | the page, while it is open (\`MapAssistantStore\`) |
| the viewport | the stage of the editor, while the map is drawn |
| the maps | the editor's (the reader's drafts) |

## Files

\`\`\`text
comp-mdx/assistant/
├── map-assistant-tool.js            the apis of the editor as tools; the instructions; what is said with each message
├── map-assistant-change.js          a map changed by operations, a map read in part (pure)
├── map-assistant-confirm.js         what is asked about first: kinds, modes (pure)
├── map-assistant-host-showcase.js   the editor of the portal as the host of the apis
├── MapAssistantStore.js             the assistant of one editor: model, place, policy, conversation
├── MapAssistant.jsx, .css           the panel in its dock; the button of the bar; the camera of the box
├── MapAssistantAreaPick.jsx         a part of the map dragged out
└── map-assistant.test.js            the operations, the apis over an editor in memory, the policy
comp-mdx/map-block/
├── image/map-block-shot.js, .test.js   a picture of a map with its grid and numbers, whole or a part
├── MapBlockStageView.ts                the control of a stage: its viewport read and set
└── MapBlockStore.ts                    dataReplace: a whole map as one step of the history
\`\`\`

## Not here yet

- The words of the panel itself (its box, its bar, the keys) are English: \`ai-utils\` has one language. The words around it, and every question it asks first, follow the language chosen.
- The mode \`editor\` of a document has no assistant: only the editor of the portal is a host.
- One provider: the Claude API. A page with a backend could ask through a service instead, with the same panel (ai-utils: a harness of a service).
- A conversation is not kept past the page.
`;export{e as default};