var e=`---
title: Climbing log
description: The hundred famous mountains of Japan on their map and in a gallery, with the climbs of one person
---

# Climbing log

The mountains of a set on a map of their own and in a gallery, with the record of the climbs one person made of them: which are climbed (a red flag on the top), how many in all and in each area, and a card per mountain to read its facts and its climbs and to add one. The mountains are drawn by the icon map ([Icon maps](../../doc/icon-map.md)); the log keeps the record ([The climbing log](../../doc/climb-log.md)).

The demonstration is the **hundred famous mountains of Japan** (日本百名山): the object *Hyakumeizan 日本百名山* holds the mountains, the land under them (a block map), the looks they are drawn in and two records ([The hundred famous mountains](../../doc/climb-log.md#the-hundred-famous-mountains)).

## A record of climbs

The mode \`log\` with a climber's record. Click a mountain, on the map or in the gallery, to read its card: its height, where it is, the days it was climbed. Switch the page to **Edit** to add a climb or take one out; **Save** writes the record as its next version.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w7jh8ton1i7
mode: log
param:
  record: record-climber
  view: map
\`\`\`

\`\`\`\`markdown
<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w7jh8ton1i7       # an object of the type climb-log.log
mode: log
param:
  set: hyakumeizan                 # optional: the mountains (else the first icon set of the object)
  record: record-climber           # optional: a record of the object; browser (the reader's own, kept in the browser); session (to try out, never saved)
  look: hyakumeizan-area-color     # optional: the look shown first (every look of the object is offered)
  view: both                       # optional: map, both or gallery, what is shown first
  layout: fill                     # optional: fill its place (a portal card, a panel)
\`\`\`
\`\`\`\`

Things to try:

- **Map**, **Both**, **Gallery**: the map alone, the two side by side (the gallery scrolls beside the map), or the gallery alone. The pointer on a mountain marks it in both.
- Drag to move the map. Here in a document the wheel scrolls the page: hold Ctrl or ⌘ (or press the map once) and the wheel zooms about the pointer; the buttons at the corner of the map (**+**, **−**, the whole map) do it too. Where the map fills its place (the portal Showcase), the wheel zooms at once.
- In a card, **←** and **→** (or the arrow keys) go to the mountain before and after, in the order of the set: from the north to the south, from the east to the west.
- The mountains not yet climbed are pale; each area says how many of its mountains are climbed.
- **Colors**: 山域 (the areas), 山の種類 (active volcano, other volcanic rock, granite, serpentine, accretionary rock, metamorphic) or 岩石の年代 (the age of the rock at the summit); the legend says how many mountains each color has. An icon is as large as its mountain is high, not in proportion.

## A record to try out

\`record: session\`: a record of the reader's own to try things with, no edit mode needed; it starts from the record \`recordFrom\` names (\`record-tryout\`: 富士山, 谷川岳, 筑波山 and 燧ヶ岳 climbed, days not known) and what this browser kept, and is never saved, so the page is as it was when it is opened again. (\`record: browser\` would keep it in the browser instead; nothing reaches the object either way.)

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w7jh8ton1i7
mode: log
param:
  record: session
  recordFrom: record-tryout
  view: gallery
\`\`\`

## The mountains alone

The mode \`icons\` of the icon map, which the object has too: the mountains in their colors, the cards with their facts only, nothing kept.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w7jh8ton1i7
mode: icons
param:
  look: hyakumeizan-kind-color
  view: map
\`\`\`

## The land under the mountains

The base map is a block map of the object (\`jp-hyakumeizan-land\`), so the editor of block maps opens it: switch the page to **Edit** to reshape the land. Its outlines run straight or at 45°, and no border is drawn between its pieces.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w7jh8ton1i7
mode: editor
param:
  map: jp-hyakumeizan-land
\`\`\`
`;export{e as default};