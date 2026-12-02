var e=`---
title: The portal Showcase
description: The home page of the package, three topics each with demonstrations passing by on a ring, one enlarged at a time, all of it data of the portal
---

# The portal Showcase

The package has a home page, as a product has one: the **portal Showcase** ([portals](@react-doc/main/doc_page_impl_portal.md)), which the address of the published site opens. It says what the package gives under three topics and shows it under each, live: nothing on the page is a picture.

| topic | what the package gives | its demonstrations |
| --- | --- | --- |
| **Maps** | ready-made maps, as data: areas at more than one unit, a unit in more than one drawing ([the maps](map-block-atlas.md)) | Japan by prefecture in three drawings, by region, Kanto as polygons, Tokyo by ward |
| **Components** | what works at once: any map as a React component in one file ([a map as one file](map-block-single.md)), and the selector of Japanese areas | a selector in React, the same over a MobX store, a styled map shown, the area selector |
| **Studio** | the environment maps are drawn in: shapes, styles, notes, the editor ([styles and notes](map-block-style.md), [the editor](map-block-edit.md)) | a thematic map, any shape on the grid, the editor on a copy |

## The page

<!--renderComp=DiagramText-->
\`\`\`text
┌──────────────────────────────────────────────────────────────────────────┐
│ ▦ map-styles                                        Documents   GitHub ↗ │  the bar
│              Maps drawn in styles of their own                           │  the head
│              [ Maps | Components | Studio ]                              │  the topics
│              what the topic gives, in a sentence                         │
│     ┌──────┐   ┌══════════════════┐   ┌──────┐                           │  the stage: a ring
│     │      │   ║   the one in     ║   │      │                           │  of demonstrations
│     └──────┘   ║   the middle     ║   └──────┘                           │
│                ╚══════════════════╝                                      │
│                    ‹  ●━━ ● ● ●  ›                                       │  where the ring is
└──────────────────────────────────────────────────────────────────────────┘
\`\`\`

- **One window high on a desktop.** Nothing is scrolled to: the stage takes the height the head leaves. A low window (a small laptop) has a shorter head; a narrow one (a phone) shows one card at a time and scrolls inside an enlarged demonstration.
- **The topics are the page's segmented control** (\`SegmentedControl\` of react-comp-misc), larger; under it one line says what the topic gives.
- **A look of its own**, the same in the light and the dark theme of the page: paper ruled in squares, ink, the colors of the tiles.

## The stage

The demonstrations of the topic stand side by side **on a ring**: one in the middle, its neighbours smaller and paler beside it, the rest out of sight. A card shows the thing itself (the map drawn, the component running), never an image of it.

| | |
| --- | --- |
| **The ring turns on its own** | every 6.5 seconds the next demonstration comes to the middle, around and around. The bar under the stage fills for as long as the one in the middle stays |
| **The reader turns it** | a press on a card beside the middle, the arrows, the dots, ← and →, a swipe (a drag sideways, the wheel sideways) |
| **The turning waits** | while the pointer rests on the card in the middle or on the controls, while the page is not looked at, and where the reader asked for less motion (then it never turns on its own) |
| **A demonstration is enlarged** | by a press on the card in the middle (Enter): the card grows to the whole stage, the others leave, the head of the page makes room. **The turning stops** for as long as it is enlarged |
| **It is closed** | by its Close button, Esc, or Back of the browser; the ring turns again |

- **A card is placed by how far it stands from the middle** (\`--offset\`, \`showcaseOffsetGet\`: the shorter way around the ring), and css transitions do the moving: nothing is measured in code. A card that goes around behind the others (from one end of the ring to the other) does not sweep across the stage: it is put at its new place unseen, and appears there.
- **A thing fits its place by the browser**: a map is as wide as its card, or as high, by a container query over the place (\`.map-showcase-fit\`), so it grows with the card while the card grows.
- **On a card, the card is pressed as a whole**: the map on it takes no press of its own until it is enlarged. Enlarged, it is what it is in a document: selected in, edited, downloaded.

## The demonstrations

| kind | on its card | enlarged |
| --- | --- | --- |
| \`map\` | the map, on the ground of its own background | selected in (unless \`interaction: display\`); beside it what it is: its name, what it is a map of, what it holds, its styles, its other drawings (*Drawn otherwise*: the maps of the same area and unit), what is selected, and the ways on: **Get it as a component**, **Open it in the editor** |
| \`component\` | the single-file component running | the component to try, what it reports (\`onChange\`, or the store), the choices (the map, made as, state in), the file with its name and size, **Download the file** and **Copy** |
| \`editor\` | the map | the editor on a copy kept in the page, in its edit mode; another map of \`mapList\`; **Start over**. Nothing is written |
| \`mode\` | the top of a mode of a frontend object | the mode as a document places it (\`ObjectFrontendMode\`) |

The two ways on from a map enlarge the first demonstration of that kind in any topic, with the map the reader was looking at.

## The plan

Everything the page shows is **data of the portal**: its parameter, in \`portal.yaml\` of the object providing it (*Block map examples*). A demonstration is added, moved or reworded there, without a line of code; \`showcase-plan.js\` reads it, keeps what is right, leaves out what is wrong and says so at the foot of the page.

\`\`\`yaml
# .doc-page/object-frontend/{id}--Block map examples/portal.yaml
portalList:
  - id: showcase
    comp: MapStylesShowcase
    param:
      title: Maps drawn in styles of their own      # the head
      text: Tile maps of places, kept as plain data. …
      linkList: [{ label: GitHub, url: "https://…" }]   # links of the bar leading elsewhere
      topicList:
        - id: map                    # its name in the address: letters, digits, "-"
          label: Maps                # on the control
          title: An atlas of ready-made maps.
          text: …
          demoList:
            - id: jp-square          # its name in the address, unique in the topic
              kind: map              # map | component | editor | mode
              object: frontend:w65il1ops1t    # the object holding what it shows; absent: the one providing the portal
              map: jp-prefecture-square       # kinds map, component, editor: an asset reference
              title: The same, as squares
              text: Every prefecture one square, so that none outweighs another.
              # kind map:        interaction: select (default) | display
              # kind component:  component: select (default) | view;  state: react (default) | mobx
              # kind editor:     mapList: [shapes, …]      other maps offered beside it
              # kind mode:       mode: selector;  param: { … }
\`\`\`

## The address

The place of the portal is the topic shown and the demonstration enlarged:

\`\`\`text
?portal=showcase                             the first topic, the ring turning
?portal=showcase&at=/component               a topic
?portal=showcase&at=/studio/editor           a demonstration enlarged
\`\`\`

So a topic and an enlarged demonstration are links, a reload keeps them, and Back leaves an enlarged demonstration. Which card stands in the middle of the ring is not in the address: it changes on its own.

**What the site opens with.** \`.doc-page/entry.yaml\` of the package names the portal in \`PortalDefault\`, so the page served alone or built (the one published on GitHub Pages) opens on it, and a link to a document still opens the document. The bar leads to the documents (**Documents**).

## The state

| what | its truth |
| --- | --- |
| what the page shows | the parameter of the portal |
| the topic shown, the demonstration enlarged | the address |
| the card in the middle of each topic; whether the pointer holds the ring; a map chosen in a demonstration | \`ShowcaseStore\`, while the page is open |
| what is selected, edited, chosen inside a demonstration | the demonstration (a store of its own; the editor's copy) |
| the maps | the frontend objects, read through the api of the object providing the portal (\`otherGet\` for another object) |

## Files

\`\`\`text
comp-mdx/portal/
├── comp.yaml, map-styles-portal-comp.js      the component of the portal, its icon
└── showcase/
    ├── MapStylesShowcase.jsx                 the page: bar, head, topics, the stage
    ├── ShowcaseStage.jsx                     the ring: turning, holding, enlarging, the controls
    ├── ShowcaseDemo.jsx                      a demonstration by its kind, on a card and enlarged
    ├── ShowcaseStore.js                      what is kept beside the address
    ├── showcase-plan.js, .test.js            the plan read; the address; the ring's arithmetic
    └── MapStylesShowcase.css                 every class starting map-showcase-
.doc-page/object-frontend/{id}--Block map examples/portal.yaml     the portal and its plan
.doc-page/entry.yaml                          PortalDefault
\`\`\`
`;export{e as default};