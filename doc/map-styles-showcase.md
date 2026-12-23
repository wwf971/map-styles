---
title: The portal Showcase
description: The home page of the package, three topics each with demonstrations passing by on a ring or all at once in a grid, one enlarged at a time, and an editor for maps of the reader's own, each kept with its versions, all of it data of the portal
---

# The portal Showcase

The package has a home page, as a product has one: the **portal Showcase** ([portals](@react-doc/main/doc_page_impl_portal.md)), which the address of the published site opens. It says what the package gives under three topics, one for each of [its three values](README.md#what-the-package-gives), and shows it under each, live: nothing on the page is a picture. A fourth topic is the **editor**, where the reader makes maps of their own.

| topic | what the package gives | its demonstrations |
| --- | --- | --- |
| **Maps** | ready-made maps, as data: areas at more than one unit, a unit in more than one drawing ([the maps](map-block-atlas.md)) | Japan by prefecture (one demonstration, three variants: outline, squares, more sea), by region, Kanto as polygons, Tokyo by ward |
| **Components** | what works at once: any map as a React component in one file ([a map as one file](map-block-single.md)), the selector of Japanese areas, and a climbing log on an icon map ([the climbing log](climb-log.md)) | a selector in React, the same over a MobX store, a styled map shown, the area selector, the hundred famous mountains with the reader's own record |
| **Studio** | the environment maps are drawn in: shapes, styles, notes, transforms, the editor ([styles and notes](map-block-style.md), [the tree and transforms](map-block-tree.md), [the editor](map-block-edit.md)) | Japan styled by a travel record, China: where 240-hour visa-free transit reaches (a thematic map), any shape on the grid, a train and a theatre drawn from a few seats by transforms (each seat selected), the railways of Tokyo as one map of lines under four drawings, the way into the editor (the United States) |
| **Editor** | maps of the reader's own, started blank or from a copy of any map here, kept in the browser or for an account ([the editor](#the-editor)) | none: the topic is the editor itself |

Whatever shows a map can give it as an image too, a PNG or an SVG ([A map as an image](map-block-image.md)): a map enlarged, a component enlarged (its map, with what is selected in it), and the editor. The demonstrations of a mode (the selector of Japanese areas, the hundred famous mountains) have none: what they show is controls, or a map with a record of its own.

## The page

<!--renderComp=DiagramText-->
```text
┌──────────────────────────────────────────────────────────────────────────┐
│ ▦ map-styles                          EN|日本語   Documents   GitHub ↗ │  the bar
│              Maps drawn in styles of their own                           │  the head
│              [ Maps | Components | Studio | Editor ]    [ Ring | Grid ]  │  the topics, the view
│              what the topic gives, in a sentence                         │
│     ┌──────┐   ┌══════════════════┐   ┌──────┐                           │  the stage: a ring
│     │      │   ║   the one in     ║   │      │                           │  of demonstrations
│     └──────┘   ║   the middle     ║   └──────┘                           │
│                ╚══════════════════╝                                      │
│                    ‹  ●━━ ● ● ●  ›                                       │  where the ring is
└──────────────────────────────────────────────────────────────────────────┘
```

- **One window high on a desktop.** Nothing is scrolled to: the stage takes the height the head leaves. A low window (a small laptop) has a shorter head; a narrow one (a phone) shows one card at a time and scrolls inside an enlarged demonstration.
- **The topics are the page's segmented control** (`SegmentedControl` of react-comp-misc), larger; under it one line says what the topic gives. At the right end of their row, **the view**: Ring or Grid ([below](#the-view-grid)); where the row has no room beside the topics, it comes after them.
- **A look of its own**, the same in the light and the dark theme of the page: paper ruled in squares, ink, the colors of the tiles.
- **English and Japanese**: the switch in the bar; the words of the plan come from its `byLanguage` ([Languages](map-styles-language.md)).

## The stage

The demonstrations of the topic stand side by side **on a ring**: one in the middle, its neighbours smaller and paler beside it, the rest out of sight. A card shows the thing itself (the map drawn, the component running), never an image of it.

| | |
| --- | --- |
| **The ring turns on its own** | every 6.5 seconds the next demonstration comes to the middle, around and around. The bar under the stage fills for as long as the one in the middle stays |
| **The reader turns it** | a press on a card beside the middle, the arrows, the dots, ← and →, a swipe (a drag sideways, the wheel sideways) |
| **The turning waits** | while the pointer rests on the card in the middle or on the controls, while the page is not looked at, and where the reader asked for less motion (then it never turns on its own) |
| **A demonstration is enlarged** | by a press on the card in the middle (Enter): the card grows to the whole stage, the others leave, the head of the page makes room. **The turning stops** for as long as it is enlarged |
| **It is closed** | by its Close button, Esc, or Back of the browser; the ring turns again |

- **A card is placed by how far it stands from the middle** (`--offset`, `showcaseOffsetGet`: the shorter way around the ring), and css transitions do the moving: nothing is measured in code. A card that goes around behind the others (from one end of the ring to the other) does not sweep across the stage: it is put at its new place unseen, and appears there.
- **A turn moves layers and nothing else.** Measured in a production build: a turn costs no layout of the page (4 ms in all, against 375 ms before) and every frame of it keeps 60 per second. What makes it so, and must stay so:
  - **Every card of a topic is drawn once and stays drawn**: those beside the middle at once, the others one at a time when the browser is idle. A card is never drawn while the ring turns.
  - **A card's face is a box of its own** (`contain: strict`: its size is the card's, never its content's): nothing inside it is laid out again because something outside changed, nor the other way.
  - **The dots and the pill under the ring move by transforms only.** A dot that grew in width made the browser lay out the page on every frame of the turn, and every block of every map with it, since their sizes follow the size of their card.
  - **Where a card stands is not inherited** (`@property --offset`, `inherits: false`): a turn changes the style of the cards, not of what they hold.
  - **The lift of the card in the middle is a shadow on a layer of its own**, which fades; a shadow animated on the card would draw the card again on every frame.
  - **What a card shows is not drawn again when it comes to the middle or leaves it**: a demonstration is told only whether it is enlarged.
- **A thing fits its place by the browser**: a map is as wide as its card, or as high, by a container query over the place (`.map-showcase-fit`), so it grows with the card while the card grows.
- **On a card, the card is pressed as a whole**: the map on it takes no press of its own until it is enlarged, but for the switch of variants of the card in the middle. Enlarged, it is what it is in a document: selected in, edited, downloaded.

### The view Grid

The reader may see the demonstrations of a topic **all at once, in a grid**, instead of on the ring: the switch **Ring | Grid** beside the topics (a state, so a segmented control: the view shown is the one marked). The choice holds for every topic and is remembered in this browser (`localStorage`, `map-styles.showcase.view`); the ring is the first view.

| | |
| --- | --- |
| **The grid fits the stage** | as many columns as make the cards largest while every card is in the stage at once, a card neither much taller nor much wider than a card of the ring (`showcaseGridGet`: 4 cards on a desktop as 2 × 2 or 4 × 1, 7 as two rows of 4). Measured from the size of the stage, again when the window is resized, never while anything moves |
| **Too small to read** | a card narrower than 240 px or lower than 200 px (a phone): a column or two of cards 300 px wide, and the stage scrolls inside itself; the page stays one window high |
| **Nothing turns** | no arrows, no dots, no turning on its own |
| **A press on any card enlarges it** | as on the ring (Enter on a card focused by Tab too); closed, the grid is where it was scrolled to. The card enlarged becomes the one in the middle of the ring, should the reader go back to it |
| **On a card** | the same card as on the ring, standing still: its **Open** shows while the pointer is on it, the chips of its variants are pressed on every card (smaller, on one line), its words under it say less (one line) |

The cards are the ring's, drawn once and kept: switching the view moves them, it draws nothing again.

## The demonstrations

| kind | on its card | enlarged |
| --- | --- | --- |
| `map` | the map, on the ground of its own background; the switch of its variants at the top left | selected in (unless `interaction: display`); beside it what it is: its name, its variants (*Drawn as*), what it is a map of, what it holds, its styles, what is selected, and the ways on: **Get it as a component**, **Open it in the editor**, **Image PNG SVG** |
| `component` | the single-file component running | the component to try, what it reports (`onChange`, or the store), the choices (the map: of the page or one of the reader's, made as, state in), the file with its name and size, **Download the file** and **Copy**, **Image PNG SVG** |
| `editor` | the map | not enlarged: a press opens the topic of kind editor with a copy of the map ([the editor](#the-editor)) |
| `mode` | the top of a mode of a frontend object | the mode as a document places it (`ObjectFrontendMode`); with `isFilled: true` the mode is given the whole card instead of a body that scrolls (the climbing log: its wheel zooms its map) |

**Get it as a component** enlarges the first demonstration of kind component in any topic, with the map the reader was looking at; **Open it in the editor** opens the editor with a copy of it.

### Variants

A demonstration of a map may show **one thing drawn more than one way** (`variantList`): Japan by prefecture as an outline, as squares, with more sea. It is one demonstration, one card, with a chip a variant: on the card in the middle and enlarged, a press on a chip shows that variant in place (the card stays where it is, the ring keeps turning). Each variant has its own words (`label` on the chip, `text` under the title).

- **What is selected stays selected** where the variants share their blocks (the three drawings of Japan have the same 47 ids): the selection is the demonstration's, not the map's.
- **The variant shown is kept** for each demonstration while the page is open (`ShowcaseStore`), and is in the address while the demonstration is enlarged: `/map/jp-prefecture/square`.
- **A variant may be the same map under another drawing** (`drawing`): the railways of Tokyo in the colors of the lines, by operator, as a subway map, or with no drawing at all. The map is not changed: how it is drawn is the page's to say ([Who gives the drawing](map-block-line.md#who-gives-the-drawing)).
- The maps of one subject (`subject.area` and `unit`, [the subject of a map](map-block-data.md#the-subject-of-a-map)) are what a demonstration is likely to gather, but the plan says which, and in which order.

## The editor

A topic of kind `editor` is no ring: it is the editor of block maps ([the editor](map-block-edit.md)), where the reader **makes maps rather than looks at them**. The head of the page folds away as it does for an enlarged demonstration.

<!--renderComp=DiagramText-->
```text
┌ beside ─────────────┐ ┌ Home ──────────────────────────────────────────────────────┐
│ Make a map …        │ │ Templates                                                   │
│ ⌂ Home              │ │   [ + Blank map ] [ United States ] [ 旅の記録 ] [ … ]       │
│ Your maps           │ │ ─────────────────────────────────────────────────────────── │
│   旅の記録    18:05 ⋯│ │ Your maps                                  Open a file…     │
│   New map    17:40  │ │   [ 旅の記録 ⋯ ] [ New map ⋯ ]                               │
│ where they are kept │ │                                                             │
└─────────────────────┘ └─────────────────────────────────────────────────────────────┘
            a map pressed (beside or on Home): in its place, the map in the editor, under
            its name, when it was saved and its versions, Revert  Save │ Component…  Download
```

- **Home is where the editor opens**, and **Home** beside leads back to it. It has two parts: the **templates** a map is started from, and **your maps**, the maps already made. Both are tiles with the map drawn small; a press on a template makes a new map at once, a press on one of yours opens it in the editor.
- **Your maps are drafts, each kept in this browser or for the account** (`ShowcaseEditorStore.js`, [where the maps are kept](#where-the-maps-of-the-reader-are-kept)), and each says which by a mark beside it: a drive for this browser, a cloud for the account. A change is the editor's until it is **saved** (**Save** in the head of the map, or Ctrl/⌘+S): the draft keeps the map as last saved, and only that is kept. **Every save is a version** of the map ([Versions](#versions)). A map with changes not saved says **Unsaved changes** in its head and has a dot after its name beside and on its tile on Home; **Revert** takes the editor back to the map as saved; leaving or reloading the page while one has such changes is asked about first (the browser's question). Changes not saved stay in the editor for the visit while another map is looked at. A reload keeps what was saved. Where the browser keeps nothing (a private window that refuses it), the side says so and the maps last for the visit. They are listed beside too, to go from one to another without Home.
- **The templates**: **Blank map** (a grid of 12 × 8 cells with a group and two blocks, `mapBlockDataNewBuild`), and a **copy of a map of the page** (`templateList` of the topic, else every map a demonstration shows). The map copied from stays as it is. A template pressed again while its draft was not changed shows that draft rather than making another.
- **Open a file…** (in the head of Your maps) reads a map downloaded as data back, as a new map of yours.
- **Taken home** as **Data** (its json, which **Open a file…** reads back), as a **Component…** (the component demonstration enlarged with this map: the map chosen there may be one of the reader's), or as an **Image** (PNG, SVG; in the mode Select, what is selected is drawn selected).
- **A map's name** is renamed where it stands, in the head of the editor: the pencil beside it (or a double click on it, or **Rename** of its menu) makes it a field; Enter, ✓ or leaving the field names the map, Escape or ✕ keeps the name. A rename is a change of the map like any other: one step of undo, and kept by **Save** (for an account, the map is then listed under its new name). An empty name is refused.
- **A map's menu** (⋯, or a right click on its tile or its row): Rename, Duplicate, **Versions…**, Download as data, Delete, and, for a person signed in, **Move to your account** or **Move to this browser**. A deleted draft can be brought back (Undo) until another is deleted or the page is left: the map as last saved, as a map of its own (its earlier versions are not brought back).
- **The editor fills the card under its head** (`MapBlockEditor isFilled`, [the layout of the editor](map-block-edit.md#the-layout-of-the-editor)): the map is as large as lets the whole of it be seen in the stage, never by changing `view.mapWidthMax`, which is the map's own and goes home with it.
- **The way into the editor** (a demonstration of kind `editor` in a ring, **Open it in the editor** on a map) opens this topic with a copy of its map.
- **The assistant** ([The assistant of the editor](map-assistant.md)): **Assistant** in the bar of the page, while the editor is shown, shows and hides a panel beside the editor (or floating over it) with a language model that works in the editor through its apis: it reads the maps, takes pictures of them, moves the viewport, goes from map to map, and changes, makes and deletes maps, asking first where the plan says so. Its conversations are kept, taken up again and deleted there. On the static site the model is asked from the page with a key of the reader's own, and the site keeps and sees nothing of it; on a page with the conversation service it is asked through the service, for the account signed in.

### Versions

**Every Save keeps the map as a version**, in this browser and for an account alike. A version is the map as it was at one save; the one the editor is on is the **current** one. The versions are those of the asset of the map (react-doc: [Versions of an asset](@react-doc/main/doc_page_impl_obj_frontend.md#versions-of-an-asset)), so nothing of them is the portal's own but how they are shown.

<!--renderComp=DiagramText-->
```text
 made        Save        Save        Save              switch to 2      Save
  │           │           │           │                    │              │
  ▼           ▼           ▼           ▼                    ▼              ▼
  1 ────────► 2 ────────► 3 ────────► 4                    2 ───────────► 5
 as it                                current        current again:     from version 2
 was made                                            1, 3, 4 stay
```

| | |
| --- | --- |
| **How many there are** | after the time of the last save, under the name of the map (*4 versions*), pressed to list them; **Versions…** of the menu of a map does the same. While the editor is on a version that is not the latest, it says which (*2 / 4*), in the color an earlier version is marked with |
| **The list** | a dialog of the page: the versions at the left, the latest first, each with its number, when it was saved (with its zone), its label, and **current** on the one the editor is on. Without a label a version says what the store knows of it: *as it was made*, *from version 2* (a save made after switching to an earlier one) |
| **Looking at one** | a press on a row draws the map of that version at the right, as it was saved, marked **Earlier version** or **Current version**, with **Back to the current version**. Nothing is changed by looking, and nothing moves: both parts keep their size |
| **Switching to one** | **Switch to this version** makes it the current one (the head of the asset moves, `assetVersionCheckout`): the editor shows it, as saved. **Nothing is lost**: every version stays listed, and the next Save makes a new one from the version switched to |
| **Changes not saved when switching** | asked about where the press was: **Save them, then switch** (they become a version first), **Switch without saving** (they are given up), or Cancel |
| **A label** | a few words of the reader's own for the version the editor is on (**Label…**), typed where the buttons stand; it stays with the version when the map goes on. An earlier version takes none: it is switched to first |
| **Deleting one** | **Delete…** removes a version that is not the current one for good, asked first; the others stay |

- **A map made is version 1**, the map as it was made (blank, a copy of a map of the page, a file opened); the first Save makes version 2.
- **A label is the note of its version**, written into the version the map is on, which both places keep. The name a version may have beside its note (its alias) is kept by neither place yet (react-doc: `main/doc_page_impl_TODO.md#asset-version-alias-remote`), so it is not used.
- **A map moved to the other place keeps its versions** ([Moving a thing to the other place](map-styles-keep.md#moving-a-thing-to-the-other-place)).
- **Who only reads** looks at the versions, and changes none. A map its place did not take (said beside the list) has none yet.
- `ShowcaseEditorStore.js`: `versionListOf`, `versionRead`, `versionSwitch`, `versionLabelSet`, `versionDelete`, each with why it is not done now; `ShowcaseVersion.jsx` draws them, the list with the table of the page (`DocTable`), the dialog with its dialog (`PanelPopup`).

### Where the maps of the reader are kept

**Each map is kept in one of two places, and says which** (`draft.place`; the whole of it, with the conversations of the assistant, is in [Where the reader's things are kept](map-styles-keep.md)). **Both places are partitions of the object providing the portal**, a map being one asset of kind `map` in the partition of its place.

| place | the maps are the assets of |
| --- | --- |
| `browser` | the partition `browser` (*This browser*), kept by react-doc's storage point of that name in the IndexedDB of the browser the page is open in: for whoever uses that browser, nowhere else |
| `account` | the partition `real` (*My maps*), where the page keeps that partition at a storage point it reaches itself ([the product](map-styles-product.md): the souko backend service, the room of the app of the account): kept for the account, there again on every device it signs in on |

**Which places there are is the page's and the session's, never typed by the reader.** The store asks the object providing the portal how each of the two partitions is kept, and the auth layer who is acted as.

| the page, and who uses it | the maps listed | a new map |
| --- | --- | --- |
| the static site, and any page where the partition `real` is a folder of the doc page | those of this browser | `browser` |
| a page that keeps that partition at a storage point, nobody signed in | those of this browser | `browser` |
| the same page, a person signed in | those of this browser and those of the account | `account` |
| the same page, used through a link of an account | those of that account | `account` |

- **A person signed in moves a map to the other place** by the switch in its head (**This browser** \| **Your account**) or by its menu (`draftMove`). Its asset goes into the other partition with its versions, written where it goes first and let go where it was after; the draft, its editor and its steps of undo are the same before and after, and nothing is read back.
- **A draft is an asset**, in either place: made when the map is made (`assetCreate`, its key the id of the draft), written by **Save** as a new version (`assetWrite`; its name follows the label of the map), removed by **Delete** (Undo makes it again, as an asset of its own). What is asked for one map is done in its order; what its place did not keep is said beside the list (*Not kept: …*), the map stays as it is in the page, and **Save** asks again.
- **What a copy was copied from comes back with it**: an asset is found by its paths, and a copy of a map of the page has a second one, `/{partition}/from/{object}/{map}/{id}`. So on another device, and after a reload, a copy is still drawn as the page draws the map it came from (the lines of the railway map in their colors).
- **A map written elsewhere is taken in** as the object says so (another tab of the browser, another page of the account), unless it has changes not saved here.
- **Who only reads** (the account acted as through [a link that only reads](map-styles-product.md#links-of-an-account), or a partition that cannot be written now) is shown the maps of the account, each in the editor without its ways to change it (the modes Display and Select; no Save, no template, no file opened, no Duplicate, no Delete, no change of a version), and takes one home as before. Every function of the store that would keep something does nothing then, whatever calls it.

## The plan

Everything the page shows is **data of the portal**: its parameter, in `portal.yaml` of the object providing it (*Block map examples*). A demonstration is added, moved or reworded there, without a line of code; `showcase-plan.js` reads it, keeps what is right, leaves out what is wrong and says so at the foot of the page.

```yaml
# .doc-page/object-frontend/{id}--Block map examples/portal.yaml
portalList:
  - id: showcase
    comp: MapStylesShowcase
    param:
      title: Maps drawn in styles of their own      # the head
      text: Tile maps of places, kept as plain data. …
      byLanguage: { ja: { title: …, text: … } }       # the words in another language, on the page,
                                                     # a topic (label, title, text) and a demonstration
      linkList: [{ label: GitHub, url: "https://…" }]   # links of the bar leading elsewhere
      drawingByMap:                  # how a map is drawn on this page, by the key of the map: a drawing
        tokyo-rail: rail-line-color  # (an asset of kind drawing) of the object providing the portal
      topicList:
        - id: map                    # its name in the address: letters, digits, "-"
          label: Maps                # on the control
          title: An atlas of ready-made maps.
          text: …
          kind: ring                 # ring (default) | editor
          demoList:
            - id: jp-prefecture      # its name in the address, unique in the topic
              kind: map              # map | component | editor | mode
              object: frontend:w65il1ops1t    # the object holding what it shows; absent: the one providing the portal
              map: jp-prefecture     # kinds map, component, editor: an asset reference (kind map: or its variants)
              title: Japan by prefecture
              text: The 47 prefectures drawn three ways. …
              variantList:           # kind map: the same thing drawn more than one way, the first shown first
                - id: square         # its name in the address, unique in the demonstration
                  map: jp-prefecture-square   # its map (object: as the demonstration's when absent)
                  label: Squares     # on its chip
                  text: Squares of one size in place of the outline, …
                  byLanguage: { ja: { label: 正方形, text: … } }
              # kinds map, component, editor, and a variant:  drawing: rail-operator  (another drawing than the page's for the map; "-": none)
              # kind map:        interaction: select (default) | display
              # kind component:  component: select (default) | view;  state: react (default) | mobx
              # kind mode:       mode: selector;  param: { … }
        - id: editor
          kind: editor               # the editor, no ring: no demoList
          label: Editor
          templateList:              # the maps offered to start from, in this order; absent: every map shown
            - { map: us-state }
            - { object: "frontend:w65il1ops1t", map: jp-prefecture }
          assistant:                 # the assistant of the editor (map-assistant.md); false: none
            confirm:                 # what it asks the reader about first: enforced | asked | free
              delete: enforced       # (these are the defaults)
              create: asked
              edit: free
```

## The address

The place of the portal is the topic shown, the demonstration enlarged and the variant it shows:

```text
?portal=showcase                             the first topic, the ring turning
?portal=showcase&at=/component               a topic
?portal=showcase&at=/component/select        a demonstration enlarged
?portal=showcase&at=/map/jp-prefecture/wide  a demonstration enlarged, in a variant
?portal=showcase&at=/editor                  the editor
```

So a topic, an enlarged demonstration and its variant are links, a reload keeps them, and Back leaves an enlarged demonstration (another variant replaces the place, it adds no step). Which card stands in the middle of the ring is not in the address: it changes on its own. A link to the way into the editor enlarged (`/studio/editor`, from before the editor was a topic) opens the editor.

**What the site opens with.** `.doc-page/entry.yaml` of the package names the portal in `PortalDefault`, so the page served alone or built (the one published on GitHub Pages) opens on it, and a link to a document still opens the document. The bar leads to the documents (**Documents**).

## The state

| what | its truth |
| --- | --- |
| what the page shows | the parameter of the portal |
| the topic shown, the demonstration enlarged | the address |
| the variant shown while enlarged | the address |
| the card in the middle of each topic; whether the pointer holds the ring; a map chosen in a demonstration; the variant each shows; whether the editor shows its Home | `ShowcaseStore`, while the page is open |
| the view (Ring or Grid) | the reader's choice, in the browser (`ShowcaseStore.view`) |
| the reader's maps (drafts), each with its versions | each in the browser or for the account the reader acts as ([where they are kept](#where-the-maps-of-the-reader-are-kept)); the one shown, in the browser; the editor's store of each, with its undo, while the page is open |
| the assistant: whether its panel is shown and where, the model and the key, what it asks first | the reader's choices, in the browser ([its state](map-assistant.md#the-state)); its conversations, where they are kept ([Conversations](map-assistant.md#conversations)) |
| the language | the reader's choice, in the browser ([Languages](map-styles-language.md)) |
| what is selected, edited, chosen inside a demonstration | the demonstration (a store of its own; the editor's copy) |
| the maps | the frontend objects, read through the api of the object providing the portal (`otherGet` for another object) |

## Files

```text
comp-mdx/portal/
├── comp.yaml, map-styles-portal-comp.js      the component of the portal, its icon
└── showcase/
    ├── MapStylesShowcase.jsx                 the page: bar, head, topics, the stage
    ├── ShowcaseStage.jsx                     the ring: turning, holding, enlarging, the controls; the grid
    ├── ShowcaseDemo.jsx                      a demonstration by its kind, on a card and enlarged
    ├── ShowcaseEditor.jsx                    the topic of kind editor: Home (templates, your maps), the editor
    ├── ShowcaseVersion.jsx                   the versions of a map: how many in its head, and their dialog
    ├── ShowcaseEditorStore.js, .test.js      the reader's maps, each kept in the browser or for the account with its versions, and moved between the two
    ├── showcase-account.js                   the account the reader acts as, and what they may do (map-styles-product.md)
    ├── ShowcaseAccount.jsx                   the bar: who is signed in, the links of the account
    ├── ShowcaseStore.js                      what is kept beside the address
    ├── showcase-map.js                       the maps as the parts read them: of an object, or a draft
    ├── showcase-plan.js, .test.js            the plan read; the address; the ring's and the grid's arithmetic
    └── MapStylesShowcase.css                 every class starting map-showcase-
comp-mdx/keep/                                the two places a thing is kept in: their words, their mark, the switch (map-styles-keep.md)
comp-mdx/assistant/                           the assistant of the editor (map-assistant.md)
.doc-page/object-frontend/{id}--Block map examples/portal.yaml     the portal and its plan
.doc-page/entry.yaml                          PortalDefault
comp-mdx/map-block/image/MapBlockDownloadButton.jsx   Download (PNG, SVG, JSON), here and in the map bar of a document
```
