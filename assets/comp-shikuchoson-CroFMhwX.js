var e=`---
title: Japanese areas
description: Regions, prefectures and municipalities of Japan selected together, and the data of the selector walked by paths
---

# Japanese areas

The regions, prefectures and municipalities of Japan, kept as one frontend object of the type \`shikuchoson.jp\`: what a selector of Japanese areas knows, as data in **parts**. The **basis** is the list of the 1917 municipalities, and two **plugins** go over it: the **name aliases** (other names a municipality is found by: the kanji of a name written in kana, むつ市 found by 陸奥市) and the **groups** (the special filters 政令指定都市 and 県庁所在地). Each part may have several **instances**, stacked: which take effect and in which order is said by each instance and its partition ([Parts and plugins](../../doc/shikuchoson.md#parts-and-plugins)). The design is in [shikuchoson.md](../../doc/shikuchoson.md).

## The selector (市区町村検索)

The mode \`selector\` of the object: a region selector, a prefecture selector and a municipality selector, each limiting the next when its checkbox says so, and the summary of the three. It knows what the parts of the object give ([below](#its-contents)): its municipalities, the names they are found by, its filter buttons.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65il1ops1t
mode: selector
\`\`\`

\`\`\`\`markdown
<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65il1ops1t      # an object of the type shikuchoson.jp
mode: selector
param:
  map: jp-prefecture              # optional: the map of the prefectures (else metadata.mapPrefecture, else the first map)
\`\`\`
\`\`\`\`

Things to try:

- Click into **都道府県**: the dropdown shows the map of the prefectures (地図), the regions (地域) or a list (一覧). On the map, click prefectures, click a region to take all of it, or drag a box: downward it takes what it touches, upward what it holds whole; Shift adds, Ctrl toggles.
- Deselect a region above with the checkbox on: its prefectures are greyed out on the map and offered nowhere.
- Select prefectures, then search **市区町村**: the results are limited to them, and the prefectures appear as tags of the filter row. The cross of a tag makes it inactive (the prefecture is deselected above), a click on it brings it back, a second cross removes it.
- Search 陸奥 or 磐城: むつ市 and いわき市 are found by the name aliases.
- 政令指定都市 and 県庁所在地 limit the municipalities to the designated cities or the prefectural capitals: the groups in effect, in the order of their stack.
- The gear beside 地域 changes the colors of the regions, on the tags and on the map.

## Its contents

The mode **Contents** walks what the object holds by paths:

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65il1ops1t
mode: contents
\`\`\`

\`\`\`\`markdown
<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65il1ops1t      # an object of the type shikuchoson.jp
mode: contents
param:
  path: /name-alias               # optional: the place shown first (/ by default): /municipality/13, /group, …
  height: 560                     # optional: the height of the panel under its path bar, in px
\`\`\`
\`\`\`\`

Things to try: **Name aliases** lists the municipalities found by other names (\`/name-alias\`), each name with the instance it comes from; **Municipalities** lists them by prefecture, each with its other names and its groups; the house goes back to the top. With the page in **Edit**, a part's stack can be changed: an instance disabled or moved, **Copy to playground** on an instance makes a copy in the partition \`playground\` (kept out of git) that shadows it, to be changed there without touching the tracked one, and **New** makes an instance with one example entry. The selector above takes every change at once.

## Its map

The map of the prefectures is a block map of the same object, so the modes of block maps show it and edit it. With the page in **Edit**, the map mode **Edit** of the editor below changes it, and **Save** writes the version the selector reads. The second map, \`jp-prefecture-wide\`, is the larger one the reference implementation had saved.

<!--renderComp=ObjectFrontend-->
\`\`\`yaml
object: frontend:w65il1ops1t
mode: editor
param:
  map: jp-prefecture
\`\`\`
`;export{e as default};