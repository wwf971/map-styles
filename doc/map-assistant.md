---
title: The assistant of the editor
description: A language model that works in the editor of block maps through the editor's apis; its panel beside the editor or floating; what it may do and what it asks first; its conversations kept, taken up again and deleted; the model asked from the page with a key of the reader's own, or through the service of the page for the account signed in
---

# The assistant of the editor

The editor of block maps ([the editor](map-block-edit.md), in the portal Showcase: [its topic Editor](map-styles-showcase.md#the-editor)) has an **assistant**: a conversation with a language model that works in the editor with the reader. It looks at their maps, shows them a part of one, and, when they ask for it, changes a map, makes one and deletes one. A reader gives it a picture and asks for a map of it; it draws the map, looks at what it drew, and corrects it.

<!--renderComp=DiagramText-->
```text
┌ the editor ──────────────────┐ ┌ Assistant  [Asks first: 2] [beside|float] x ┐
│ Your maps │ the map,         │ │ [Claude Opus 5.5 v] [Key: this browser ...] │
│           │ in its stage     │ │ [▢ the conversation open            v] [✎] │
│           │                  │ ├─────────────────────────────────────────────┤
│           │                  │ │ the conversation: what was said, the tools  │
│           │                  │ │ called, the pictures taken of the map       │
│           │                  │ │ ┌ Delete the map "Kanto"?                 ┐ │
│           │                  │ │ │               [ Keep it ] [ Delete it ] │ │
│           │                  │ │ └─────────────────────────────────────────┘ │
│           │                  │ │ [file] [camera] [/ menu]             [Send] │
└───────────┴──────────────────┘ └─────────────────────────────────────────────┘
```

**Assistant** in the bar of the page is a state of the editor, like a mode: shown or not (the button is marked while it is). The conversation stays as it is while the panel is hidden, and [is kept](#conversations) when the page is closed.

## What it is made of

Little of it is this package's own.

| | whose it is |
| --- | --- |
| the panel, its box (a picture pasted or dropped, files, the slash), the list of messages, the keys, the model chosen | react-doc's package `ai-utils` (`@react-doc/package/ai-utils/doc/README.md`): `AssistantPanel` |
| the conversations kept: their list, the one open, a conversation taken up again, one deleted | the same package: `ConversationListStore`, `ConversationControl`, and a keeper of the conversations ([Conversations](#conversations)) |
| the loop that asks the model and runs the tools it calls, in the page; a tool waiting for the reader's yes | the same package: `AgentSession`, `agentTurnRun` |
| the model asked **from the page**, with a key of the reader's own; or **through the conversation service** of the page, for the account signed in | the same package: `claudeDirectHarness`; `AgentServiceStore` on the harness of the service ([Where the model is asked](#where-the-model-is-asked)) |
| where the panel stands: beside the editor, or floating over it | the same package: `AssistantDock` |
| **the apis of the editor, as the tools of the model**; the instructions; what is said of the editor with each message | this package: `comp-mdx/assistant/` |
| a picture of a map with its grid and the numbers of its cells | this package: `comp-mdx/map-block/image/map-block-shot.js` |
| the viewport of a stage read and set by code | this package: `MapBlockStageControl` of `comp-mdx/map-block/MapBlockStageView.ts` |

## The apis of the editor

**The model works in the editor through the editor's apis, and through nothing else.** Each api is one operation of the editor: a name, what it does in words, its parameters as a JSON schema, and the function that does it (`map-assistant-tool.js`). The model is given the first three as its tools and asks for an operation by name; the page runs it and answers. What the model cannot ask for by an api, it cannot do.

The apis are sorted by what they do to the editor, which is also what decides whether the reader is asked first ([Asking first](#asking-first)):

| kind | api | what it does |
| --- | --- | --- |
| **look** (reads) | `editorStateGet` | where the reader is: Home or a map; of the open map its id, name, grid, what it holds, its mode and tool, what is selected, unsaved changes, undo, the viewport |
| | `mapList` | the reader's maps (id, name, open, unsaved, grid, counts) and the templates a new map can be a copy of |
| | `mapRead` | the data of a map (the open one, or one by id): whole, or a part by ids, by cells or by kind; a large map is cut, and says how to ask for the rest |
| | `mapScreenshot` | **a picture** of a map as it is drawn now: the whole map, a part of it (in grid lines), or what the reader sees (`isViewOnly`); with the grid and the numbers of its cells, or without |
| | `viewportGet` | the viewport of the open map: zoom, the point of the grid at the middle of the stage, the part seen, the size of the stage and of a cell |
| **show** (changes what is shown, nothing that is kept) | `viewportSet` | **the viewport**: `zoom`, `center` (a point of the grid), `range` (a part to fill the stage with), `isReset` (the whole map again) |
| | `mapOpen`, `homeOpen` | **goes to another map**, or to the Home of the editor |
| | `modeSet` | the mode of the map (display, select, edit) and the tool of the mode edit |
| | `selectionSet` | selects blocks (the mode select) or components (edit), to show which are meant |
| **edit** (changes the open map: one step, undone) | `mapEdit` | a list of operations applied as one step, all or none ([Changing a map](#changing-a-map)) |
| | `mapUndo`, `mapRedo` | a step of the editor back, or done again |
| **save** | `mapSave` | what the Save button does: the changes kept in the browser |
| **create** | `mapCreate` | **a new map**: blank, a copy of a template or of a map, or a whole map the model gives; opened |
| **delete** | `mapDelete` | **a map removed** |

- **Looking and showing are free**: the model reads, takes pictures, opens maps, zooms and selects as it needs, to see what it works on and to show the reader what it means. None of it changes anything that is kept.
- **An api answers what happened, or what is wrong**: an api that cannot do what it was asked (no map is open, an id that is none, a shape that is not valid) answers so in words, the model reads it and goes on. It never half does something.
- **The apis know no page.** They are built over a **host**: the editor as they need it ([The host](#the-host)). The editor of the portal is one host; another place block maps are edited gives the same apis by being another.

### Coordinates

The apis speak in what a map counts in ([Coordinates](map-block-data.md#coordinates)), never in pixels of the screen alone: **cells** by index (a rectangle, the range of the grid, the range of `mapRead`), and **grid lines** between them (a polygon's points, the key points of a line, a note's point, and every `range` and `center` of the viewport and of a picture). Line n is the top edge of cell n, so the cells 3 to 5 are the lines 3 to 6. The instructions say it once, and every parameter says which it is.

### Changing a map

`mapEdit` takes a list of operations and applies them as **one step**: every operation, or, when one is wrong, none, with the answer naming the operation and what is wrong with it. The reader sees the change at once and takes it back with Undo, as any change of the editor (`MapBlockStore.dataReplace`: one entry of the history).

| operation | |
| --- | --- |
| `mapSet` | the label, the description, the grid, the view: only the keys given |
| `componentPut` | a component added, or replaced whole; `groupId` puts it into a group, `before` under another component; one without an id gets one |
| `componentPatch` | some keys of a component changed; `null` takes a key away. Its kind and id never change |
| `componentRemove` | a component removed; a group with `isContentRemoved` takes what it holds along |
| `componentShift` | shapes and lines moved by whole cells; a group moves with what it holds |
| `stylePut`, `styleRemove`, `notePut`, `noteRemove` | the styles and the notes |
| `mapReplace` | the whole map replaced by another |

- **A shape is checked before it is written** (`map-assistant-change.js`): a rectangle is whole cells, its start not after its end; a polygon is valid as the editor's own are (`polygonProblemGet`: three points, its border not crossing itself). The format's reading drops a component that does not read; here such a component is refused with the reason, never lost.
- **What is applied but looks wrong is said** in the answer: a shape outside the grid (with how to mend it), a group naming a child the map has not, a block naming a style the map has not, a small rectangle whose corners were made round by extra points (many corners near the border of a box of two cells at most, nearly its area: round corners are the radius of a style, which rounds polygons too).
- The change is computed on the data alone (`mapAssistantChangeApply`, pure, tested without a page), then handed to the store.

### Pictures

`mapScreenshot` answers a **picture the model looks at**. It is drawn from the map's data, as [the image of a map](map-block-image.md) is, not from the screen: what the model sees is the map, without the handles and bars of the editor, and the same at any size of the window. Over the map lies its grid, and on a frame around it the **numbers of its rows and columns**: a number names a cell and stands at its middle, so the model reads off where a thing is in the words the apis take (`map-block-shot.js`: `mapBlockShotBuild`). A part of the map is the same picture cut by a view box; a picture is at most 1568 px on its longer side, the size a model reads without making it smaller.

The picture goes to the model as part of the answer of the tool, and stands in the conversation under the row of its tool, small; a click enlarges it.

### The viewport

The stage of the editor ([Zoom and pan](map-block-edit.md#zoom-and-pan)) gives a **control** while it is drawn (`MapBlockStageControl`): the viewport read (`viewportGet`: the zoom, the point of the grid at the middle of the stage, the part of the map seen in grid lines, sizes) and set (`viewportSet({ zoom, center })`, `rangeShow(range)`, `reset()`). It is the same view the wheel and a drag set, kept in the stage the same way (some of the map always stays in it), and never part of a map's data. `MapBlockEditor` hands the control to its host (`onStage`); the assistant reaches it through the host.

### The host

```text
placeGet()                        'home' | 'map'
mapListGet(), templateListGet()   the reader's maps; what a new map can be a copy of
mapShownIdGet()                   the map shown
mapDataGet(id)                    a map as it is now, unsaved changes included (to look at)
mapStoreGet(id)                   the store of the editor of a map (to change it)
drawingGet(id)                    how the page draws that map
mapOpen(id), homeOpen()
mapCreate({ name, from, data }), mapDelete(id), mapSave(id)
stageGet()                        the control of the stage of the map shown
```

`map-assistant-host-showcase.js` is the host of the editor of the portal: the maps are the reader's drafts (`ShowcaseEditorStore`), Home and the map shown are the state of the portal. The mode `editor` of a document ([maps as a frontend object](map-block.md#maps-as-a-frontend-object)) has no assistant yet: it would be a second host, over the assets of its object.

## Asking first

Some things the assistant does are **asked about first**: the turn stops, the panel shows what is about to happen in words of the map (*Delete the map “Kanto”?*, with what goes with it), and the reader answers with one of two buttons. Allowed, it happens; declined, it does not, and the model is told so and says what it does instead. Stopping the turn declines too.

**What is asked about is a policy of the page, in modes, never written into a tool**:

| kind | what | by default |
| --- | --- | --- |
| `delete` | a map removed | **enforced**: asked about always; the reader cannot switch it off |
| `create` | a map made | **asked**: asked about, unless the reader switches it off |
| `edit` | the open map changed | **free**: not asked about (a change is one step, and Undo takes it back), unless the reader switches it on |

- **The page decides the modes**: `assistant.confirm` of the topic of kind editor, in the plan of the portal ([The plan](map-styles-showcase.md#the-plan)); `assistant: false` gives an editor without an assistant.

  ```yaml
  - id: editor
    kind: editor
    assistant:
      confirm: { delete: enforced, create: asked, edit: free }   # the defaults
  ```

- **The reader decides within them**: **Asks first** in the head of the panel lists the kinds, each switched by a press; an enforced one is marked, greyed, and says that it cannot be switched off. The choices are kept in the browser.
- **The loop enforces it** (ai-utils: `agent-loop.js`): a tool says, for a call, what the reader is asked (`confirmGet`), and the loop asks **before** the tool runs and waits. Where nobody can be asked, such a call is not run. A tool that only looks or shows has nothing to ask.
- The model is told, with each message, what is asked about now, so it says beforehand that the reader will be asked rather than being surprised by a no.

## Pictures from the reader

The reader puts pictures into a message, in the box of the panel:

- **A picture of their own**: pasted into the text, dropped on the box, or chosen with the button for a file. It is what they want a map of (*draw this as a map*), or anything they want to talk about.
- **A picture of the map** (the camera of the box, while a map is open): **The whole map**, **What is in view now**, or **A part you drag out…**. The last lays a layer over the page: a drag over the map draws a frame, and letting go takes the cells under it (whole cells: one touched is taken whole); Esc, or a press beside the map, gives up. The picture is the one the model takes itself, with the numbers of its cells on its frame, so *this corner* in the message is a place the model can name; and it says to the model, in front of it, which map and which of its cells it shows (ai-utils: the note of a picture).

## Where the panel stands

Beside the editor, at its right, or floating over it: the switch in the head of the panel (`AssistantDock` of ai-utils). Beside, the editor gives it room and its left edge is dragged for its width; floating, it is a dialog of the page that leaves the editor in use under it, moved by its head and resized by its edges. The choice, the width and whether it is shown are kept in the browser. Where the window has no room for both (the list of maps and the editor need 764 px beside it), it floats, and the switch says why.

## Conversations

**A conversation is kept.** It is there again when the page is opened again, another is taken up from the list of those kept, and one is deleted when the reader says so (ai-utils: [Conversations kept](@react-doc/package/ai-utils/doc/README.md#conversations-kept)).

- **The row of the conversations** stands in the head of the panel, under the model and the key: a button naming the conversation that is open, and beside it **New conversation**. The button lists the conversations kept, the latest talked in first, each with when it was last talked in (with its zone) and how many messages it has. A press on one opens it. Its ⋯, and a right click on it, offer **Rename…** and **Delete…** (asked in its row: it is removed for good).
- **A conversation is kept from its first message on**, and named after the first words said in it. One nothing was said in is not kept.
- **The page opened again shows the conversation it showed**: its log is read back from where it is kept, with the tools called and the pictures taken.
- **`/new`** in the box starts a new conversation; the one before stays kept.

### A conversation taken up again

The model reads a conversation as one stretch of time. One opened again a day later reads the same to it as one that never paused, and it would go on from what it saw then: a map that was since changed by hand, renamed or deleted, a picture of a map as it was. So **the first message after the conversation was read back says so to the model**, in front of what the reader typed (ai-utils: [A conversation taken up again](@react-doc/package/ai-utils/doc/README.md#a-conversation-taken-up-again)): that the conversation paused, for how long, that the page was opened anew, and that nothing seen before is certain to hold. The editor adds what that means here (`MAP_ASSISTANT_RESUME_HINT`): look at the editor and the maps again before anything else (`editorStateGet`, `mapList`), take a new picture before describing or changing a map, and expect the viewport, the mode and the selection to be as the reader left them. The same is said after a long pause on the same page. The list of messages draws the pause as a line (*Taken up again · 2 days later*).

It is part of that message, never of the instructions: a conversation is only added to.

### Where they are kept

**A conversation is kept in one of two places, and its row says which**: in this browser, or for the account. Where it is kept and how its model is asked go together ([below](#where-the-model-is-asked)).

| the place | the conversation is kept | its model is asked | for |
| --- | --- | --- | --- |
| **This browser** | in the browser (its IndexedDB, `map-styles.assistant`) | from the page, with a key of the reader's own | whoever uses that browser; not on another device, and gone when the data of the site is cleared. Nothing of it reaches a backend of the page |
| **Your account** | at the conversation service, under the key `map-styles` of the account | through the service, with a key the account may use there | the account: there again on every device it signs in on |

Which places there are is said by the page and by who the reader is (`MapAssistantStore`: `isBrowserOffered`, `isAccountOffered`):

| the page, the reader | the places | a new conversation |
| --- | --- | --- |
| a page without the conversation service (the static site) | this browser | in this browser |
| [the product](map-styles-product.md), nobody signed in | this browser | in this browser |
| the product, a person signed in | this browser and the account | for the account |
| the product, an account used through a link somebody shared | the account (shown only, where the link only reads) | for the account, where the link also changes |

- **Every conversation of the list is marked with its place**: the mark of the place (a drive for this browser, a cloud for the account; `comp-mdx/keep/`, the same as for a map) and its name in the detail of the row. The button shows the mark of the conversation open, and under the list stands what each place means. The two places are one list (ai-utils: [Places of a keeper](@react-doc/package/ai-utils/doc/README.md#places-of-a-keeper)).
- **A person signed in moves a conversation from one place to the other**: the ⋯ of its row offers **Move to your account**, or **Move to this browser**. It is then kept in the place it went to alone. It is written there first and removed where it was only after everything arrived; what fails leaves it where it was, and the list says why. Its pictures go with it: in the browser they are inside the messages, at the service they are files, each sent once.
- **The conversation open is moved from what the page holds**, and goes on from it: its log is not read from where it was kept, and what was just written is not read back. Only how it is asked changes, so the head of the panel then shows the model and the key of the other place. While it moves, its row says so and nothing can be said in it; a turn that runs holds the move.
- **The head of the panel shows how the conversation open is asked** (`assistant.agent`): for one of this browser the key of the browser, for one of the account what the account may use. A person signed in who opens a conversation of this browser therefore needs a key of their own to go on in it, or moves it to their account.
- **A service that is not reached** leaves the conversations of this browser in use: the list says that those of the account are not listed, and why.
- A page whose reader acts as an account through a link that only reads ([the product](map-styles-product.md#links-of-an-account)) lists the conversations of that account and shows them; nothing can be said in them.

**Branches are not offered yet**: going on differently from an earlier message would be a new conversation with the log up to there. The keepers can make one (ai-utils: [Branches are reserved](@react-doc/package/ai-utils/doc/README.md#branches-are-reserved)); the panel offers no way to yet.

## Where the model is asked

**Where the page has no backend, the model is asked from the page, with a key of the reader's own.** The published site is static: it has no backend that could ask a model, and none that could hold a key. So the reader pastes a key of the Claude API into the panel (**Key** in its head), the browser keeps it (for the tab, or until forgotten, as they say there), and each request goes from the browser **straight to the API of the model**, with that key and to nobody else. What is asked is billed to the account of the key.

**Where the page has the conversation service** (the product: [map-styles as a product](map-styles-product.md)), **the model of a conversation kept for the account is asked through it**: with a key group opened to the account there, a key of its own kept there, or a key of the browser handed on with the call (the key choices of ai-utils). The page declares the service (`service.yaml`: the template `conversation`), and the assistant finds it by that (`MapAssistantStore`: `serviceStore.requireGet('conversation')`); nothing else of the assistant differs. A conversation kept in this browser is asked from the page there too, as on the static site: by whoever is not signed in, and by a person signed in for the conversations they keep in the browser ([Where they are kept](#where-they-are-kept)).

What goes to the model either way: what the reader types, the pictures they put in, what the apis answered (the data of the maps read, the pictures taken), and the instructions. Of a conversation kept in this browser nothing reaches the site the page was loaded from, nor a backend of it.

## Languages

The panel follows the language of the package (English, Japanese: [Languages](map-styles-language.md)). The words around it and every question it asks first are the package's (`t`); the panel's own words (its box, its bar, the model, the keys, **Asks first**, the conversations) are ai-utils', which has them in both languages itself and is told which one is shown (`aiLanguageSet`, where the assistant is made). What is said to the model is always English.

## The instructions

The model is told once, at its first message, what it is and how a block map is written (`MAP_ASSISTANT_SYSTEM_TEXT`): the format in short, the two ways of counting, a rectangle that is not whole cells (a polygon of its four corners, on fractions of lines) and round corners (the radius of a style, never extra points), how to work (look before changing, one `mapEdit` of many operations, compare a picture of the result with the picture given), and what a map has no place for ([a map is geometry](map-block.md#a-map-is-geometry-its-look-is-given)). **With every message** it is told where the reader is (`mapAssistantContextTextGet`: the map open, its mode, what is selected, unsaved changes, what is asked about first), in one line in front of what they typed. That line is never part of the instructions: a conversation is only added to, and its instructions stay what they were.

## When the format of a map changes

**The tools, their descriptions and the instructions are how a language model knows what a block map is.** They say the format and the editor a second time, in words (`MAP_ASSISTANT_SYSTEM_TEXT`: the format in short; the description of `mapEdit`: its operations). So a change of the format or of the editor is not done until this side is looked at too:

| what changed | look at |
| --- | --- |
| a new kind of component, a new key of a component, of a style, of a note, of the view ([the format](map-block-data.md)) | the format as the instructions say it (`MAP_ASSISTANT_SYSTEM_TEXT`: *A block map*); `map-assistant-change.js`: what an operation checks and writes, what `mapRead` answers of a part |
| a new shape, another rule of what a valid shape is | the checks of `mapAssistantChangeApply` (a shape is refused with its reason, never lost), and the two ways of counting in the instructions |
| what a picture of a map shows ([the image of a map](map-block-image.md): a new mark, another frame) | `map-block-shot.js`, and what the description of `mapScreenshot` says the picture carries |
| what the editor can do (a mode, a tool, a kind of map list) | a new api over the host in `map-assistant-tool.js`, its kind (look, show, edit, …), and whether it is asked about first (`map-assistant-confirm.js`) |
| where maps are kept, what Save and Undo reach | the instructions (*Working in the editor*) and the questions asked first, which say what can be brought back |

The apis are tested over an editor in memory with the real store and format (`map-assistant.test.js`), so a change of the format that the operations no longer follow fails there first. What no test sees is whether the words still say what the code does: read them when the format changes. The same holds for any app with an assistant over ai-utils (cv: `@cv-dev/cv/doc/cv-assistant.md#when-the-model-of-a-document-changes`).

## The state

| what | its truth |
| --- | --- |
| whether the panel is shown, where it stands, its width | the reader's choice, in the browser (`map-styles.assistant.place`) |
| the model chosen, the key, where the key is kept | the reader's, in the browser (`map-styles.assistant.*`: ai-utils `AgentServiceStore`), one set per way a model is asked: on a page with the conversation service, those of the conversations of this browser are under `map-styles.assistant.direct.*` |
| what is asked about first | the plan of the portal (the modes), and the reader's choices in the browser (`map-styles.assistant.confirm`) |
| the conversations | the place each is kept in: the browser, or the conversation service for the account ([Where they are kept](#where-they-are-kept)); which one was open, in the browser (`map-styles.assistant.conversation.open`, per set of places) |
| what is being typed | the page, while it is open (`MapAssistantStore`) |
| the viewport | the stage of the editor, while the map is drawn |
| the maps | the editor's (the reader's drafts) |

## Files

```text
comp-mdx/assistant/
├── map-assistant-tool.js            the apis of the editor as tools; the instructions; what is said with each message
├── map-assistant-change.js          a map changed by operations, a map read in part (pure)
├── map-assistant-confirm.js         what is asked about first: kinds, modes (pure)
├── map-assistant-host-showcase.js   the editor of the portal as the host of the apis
├── MapAssistantStore.js             the assistant of one editor: the places of its conversations and how each is asked, where the panel stands, policy
├── MapAssistant.jsx, .css           the panel in its dock; the button of the bar; the camera of the box
├── MapAssistantAreaPick.jsx         a part of the map dragged out
└── map-assistant.test.js            the operations, the apis over an editor in memory, the policy
comp-mdx/map-block/
├── image/map-block-shot.js, .test.js   a picture of a map with its grid and numbers, whole or a part
├── MapBlockStageView.ts                the control of a stage: its viewport read and set
└── MapBlockStore.ts                    dataReplace: a whole map as one step of the history
```

## Not here yet

- The mode `editor` of a document has no assistant: only the editor of the portal is a host.
- Asked from the page, one provider: the Claude API.
- A conversation is not branched: going on differently from an earlier message is reserved ([Conversations](#conversations)).
- The slash switch of the box (`/ menu`) is the page's own control and has one language.
