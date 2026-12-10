var e=`---
title: The climbing log
description: Mountains on their map and in a gallery with the climbs of one person; 日本百名山, its data, the order, the icons, the map seen through a lens, the looks
---

# The climbing log

An application of [icon maps](icon-map.md): the mountains of a set on their map and in their gallery, with the record of the climbs one person made of them. The icon map lays them out and draws them; the climbing log keeps the record and says, for every mountain, whether it is **climbed**, by giving it a class the looks of the log go by.

<!--renderComp=DiagramText-->
\`\`\`text
 the climbing log (comp-mdx/climb-log/)             the icon map (comp-mdx/icon-map/)
   a record: the climbs, a day and words each          the set: mountains, points, outlines, groups
   climbed or not, per mountain   ── classes ──►       the looks: rules by group, class, item
   the count, in all and by group ── head, notes ──►   the map, the gallery, the legend
   the climbs and the form        ── card part ──►     the card: icon, facts, before and after
\`\`\`

The first set is the hundred famous mountains of Japan ([below](#the-hundred-famous-mountains)).

## A record

An asset of kind \`climb-record\` (\`ClimbRecord.ts\`), or the reader's own record in the browser: a list of **climbs**, each a mountain (by the id of its item in the set), a **day** (\`YYYY-MM-DD\`, as the climber counts it where they were; absent when it is not known, shown as such) and, if they like, a few words, and when it was written down (with its zone). A mountain is **climbed** when it has a climb: that is never stored. A second climb is a second entry; a wrong entry is **taken out**; nothing is changed in place. Climbs of a mountain the set no longer has are kept and counted nowhere.

\`climbProgressGet(set, record)\` counts the climbed mountains in all and by group; \`climbRecordMerge\` makes two records one (a climb of the same mountain on the same day once).

## What the log gives the icon map

- **Classes**: every mountain is \`climbed\` or \`not-climbed\` while a record is shown (without a record, neither: every mountain is drawn in its color). The looks of the log end with two rules about them: \`climbed\` puts a red **flag** on the top (the mark of the icon) and writes the name in bold; \`not-climbed\` makes the color paler (a tint, so its group is still told), takes the snow away and greys the name. The icon map draws what the rules say and knows neither word.
- **The head**: the label of the set and the count (\`31 / 100 Climbed\`, a bar).
- **The groups**: how many of each are climbed (\`3 / 14\`), at the end of their heads in the gallery.
- **The card**: under the facts, climbed or not, the climbs with their days and words (each taken out by its cross), and a form to add one (the day, words; written by its button, never per letter); or why the record cannot be changed here.

## The mode log

\`ClimbLogView.jsx\`, the default mode of the type \`climb-log.log\` (which extends \`icon-map.icon-set\`: the mode \`icons\` is the object's too, the mountains alone):

\`\`\`yaml
object: frontend:w7jh8ton1i7
mode: log
param:
  set: hyakumeizan                 # the icon set of the mountains; else the first of the object
  record: record-climber           # a record of the object; browser: the reader's own; session: to try out; absent: none
  recordFrom: record-tryout        # with session: the record it starts from
  look: hyakumeizan-area-color     # the look shown first; every look of the object is offered
  view: both                       # map | both | gallery: what is shown first
  layout: fill                     # fill: it fills its place (a portal card, a panel); absent, in the flow of the document
\`\`\`

### Where a record lives

- **A record of the object** is read in any mode of the page and changed only in its **edit mode**: a climb added or taken out makes a **draft**; a bar over the map says *The record has unsaved changes* with **Revert** and **Save**, and Save writes the record as the next state of its asset. Out of the edit mode the card says how to change it.
- **\`record: browser\`** is a record that belongs to whoever reads the page, kept in their browser (\`localStorage\`, \`map-styles.climb-log.record.{object}.{set}\`); it is changed at once, in any mode, and nothing reaches the object.
- **\`record: session\`** is a record to try out: it starts from the record \`recordFrom\` names with what the browser kept added (\`climbRecordMerge\`), is changed freely, and is never written anywhere, so it is as it was when the page is opened again. The portal Showcase offers this one (the user's wish: clicks on a demonstration are not kept).

The words of the log (Climbed, Add a climb) are the package's (\`t\`, [Languages](map-styles-language.md)); the names of the mountains are data.

## The hundred famous mountains

The hundred mountains 深田久弥 chose (日本百名山), each with an icon drawn from how it is seen, on a map of Japan seen through a lens that makes room for the crowd in the middle, and in a gallery from the north to the south. The object *Hyakumeizan 日本百名山* (\`frontend:w7jh8ton1i7\`, type \`climb-log.log\`) holds these assets in the partition \`example\`:

| key | kind | what it is |
| --- | --- | --- |
| \`hyakumeizan\` | icon-set | the hundred mountains, in their order, with their icons, points, groups and facts |
| \`jp-hyakumeizan-land\` | map | the land under them, a block map with no border between prefectures |
| \`hyakumeizan-area-color\` | look | 山域: each area in a color of its own |
| \`hyakumeizan-kind-color\` | look | 山の種類: an active volcano, else what the rock of its summit is ([Kinds and ages](#kinds-and-ages)) |
| \`hyakumeizan-age-color\` | look | 岩石の年代: the age of the rock at its summit, young warm, old dark |
| \`record-climber\` | climb-record | ある登山者の記録: a climber who began ten years ago near Tokyo, 31 mountains climbed (Fuji twice), so that a document shows progress |
| \`record-tryout\` | climb-record | お試しの記録: what a reader trying it out begins with, 富士山, 谷川岳, 筑波山 and 燧ヶ岳 climbed (days not known), as the user asked |

All of them are written by \`script-data/hyakumeizan.ts\` from the table of \`script-data/hyakumeizan_data.ts\` (nothing is random: the same table gives the same assets):

\`\`\`sh
node <react-doc>/main/frontend/cli/doc-cli.js dev <this package> --port 45187     # the page, open in a browser
npx tsx script-data/hyakumeizan.ts --server http://localhost:45187                # write what changed
npx tsx script-data/hyakumeizan.ts --preview <file.svg>                           # the map as an image, no page
npx tsx script-data/hyakumeizan.ts                                                # sizes, and any icons whose rooms overlap
\`\`\`

### The data

- **The mountains**: the number, the name, its reading, the height and the area from the list of [momonayama.net](https://www.momonayama.net/hundred_mt_list_data/list.html); the prefectures and the point of each summit from its page there (山頂の所在地, 山頂の経緯度). The point of 甲武信ヶ岳 is given there as 36.9091°N, a slip for 35.9091°N, and is corrected in the table. Each mountain links to its page.
- **The groups** are the ten areas of the map the user gave (北海道, 東北, 北関東・尾瀬・日光, 上信越, 秩父・多摩・南関東, 北アルプス, 美ヶ原・八ヶ岳・中央アルプス, 南アルプス, 北陸・近畿・中国・四国, 九州), and their colors are close to that map's.
- **The facts**: 標高, 所在地, 百名山の番号 (the number of the list, which is not the order shown), 山の種類, 山頂の岩石, 岩石の年代.
- **The rock at each summit** from the [Seamless Digital Geological Map of Japan 1:200,000 V2](https://gbank.gsj.jp/seamless/) of the Geological Survey of Japan, AIST (CC BY 4.0), read at each summit point through its legend api (\`SUMMIT_ROCK_BY_NO\`, 2026-12-10): its symbol, age, group and lithology, never corrected by hand.
- **The active volcanoes** from the [list of the 111 active volcanoes](https://www.data.jma.go.jp/vois/data/filing/souran/souran_jma_hp.html) of the Japan Meteorological Agency (\`ACTIVE_VOLCANO_BY_NO\`).
- **Classes**: \`height-3000\` to \`height-low\`, \`kind-…\`, \`age-…\`, and \`smoking\` for the mountains drawn with a plume. Every look puts snow on \`height-3000\` and \`height-2500\`, and ends with the rules of \`climbed\` and \`not-climbed\`.

### Kinds and ages

Two looks color the mountains by what they are, both from the sources above, both by rules the script applies (\`mountainKindGet\`, \`rockAgeGet\`):

| kind | how it is told | count |
| --- | --- | --- |
| 活火山 | the mountain is, or holds, an active volcano of the agency (八ヶ岳 holds 横岳, 阿寒岳 雌阿寒岳 and 雄阿寒岳; 立山 is left out: the agency's volcano there is 弥陀ヶ原, the plateau beside it, and its summit is granodiorite) | 33 |
| 第四紀の火山・火山岩 | its summit is volcanic rock of the Quaternary (2.58 million years and younger), lava or an intrusion: 月山, 苗場山, 蓼科山, 大山 and others | 14 |
| 古い火山岩・カルデラ | volcanic rock older than that, or the deposit of a large pyroclastic flow, what is left of a caldera: 槍ヶ岳, 穂高岳, 石鎚山, 祖母山 and others | 11 |
| 花崗岩などの深成岩 | plutonic rock: granite, granodiorite, gabbro (甲斐駒ヶ岳, 瑞牆山, 宮之浦岳, 筑波山 and others) | 18 |
| 蛇紋岩・かんらん岩 | ultramafic rock, the serpentine mountains: 早池峰山, 至仏山, 谷川岳 | 3 |
| 付加体・堆積岩 | accretionary complexes and sedimentary rock: most of the Southern Alps, the limestone of 伊吹山, the chert of 両神山 | 19 |
| 変成岩 | metamorphic rock: 幌尻岳, 越後駒ヶ岳 | 2 |

The **age** is the age of the rock at the summit, taken at the older end of what the map gives it (a chert of the Carboniferous to Jurassic is Paleozoic), in eight bands from the Holocene to the Paleozoic. It is the age of the rock, not of the mountain's shape: most of Japan's ranges were raised within the last million years or so, whatever their rock; for a volcano the two are close. A map of 1:200,000 can give the rock of a slope beside a summit; the table keeps what the map says.

### The size of an icon

Every look sizes an icon by the height of its mountain, not in proportion: from half the full size at 900 m to the full size at 3800 m, along a curve of power 0.75, so 開聞岳 (924 m) is half of 富士山 (3776 m) and the low mountains are told apart better than the high ones. The outline keeps its own shape (a plateau stays low in its box), and the icon stands on its base line, so a row of icons reads as a row of mountains.

### The order

From the north to the south, from the east to the west: along the arc of the islands, which runs from its northeast end to its southwest end, by latitude plus longitude, a summit further north or further east coming first. The groups are ordered by the same measure taken over their summits (北海道 first, 九州 last), and the summits within each group by their own. So the gallery reads as the islands do, and the card's → walks down the country: 羅臼岳, 斜里岳, 阿寒岳, 大雪山 … 開聞岳, 宮之浦岳.

### The icons

Every outline is drawn by hand from what the mountain is known for, written beside it in the table: 槍ヶ岳 a spear point on a broad base, 鹿島槍ヶ岳 two peaks and the ridge hung between them, 剱岳 all spires, 富士山 a cone steepening to the broad notched rim of its crater, 谷川岳 its two ears over a cliff, 平ヶ岳 and 苗場山 a table, 月山 an ox lying down, 安達太良山 the nipple on its broad back, 金峰山 the rock 五丈岩 on its top, 鳳凰山 the obelisk of 地蔵岳, 塩見岳 a steel helmet, 伊吹山 its quarried steps, 大台ヶ原山 a plateau ending in a cliff. The mountains that smoke (十勝岳, 雌阿寒岳, 大雪山, 吾妻山, 那須岳, 草津白根山, 浅間山, 焼岳, 御嶽山, 九重山, 阿蘇山, 霧島山) carry a plume. A height is not drawn as a size: every icon is as large as the others, and a low mountain shows itself by a low outline in its box (八幡平, 霧ヶ峰, 美ヶ原).

### The layout

The map is not to scale, but it is **geography seen through a lens**: every summit keeps its bearing and its neighbours, and only the crowd in the middle of Honshu (63 of the hundred within about three degrees) is magnified, so that its icons can be told apart. (A first layout spread the crowd into rows and columns and gave the land whatever shape followed; the user found it too far from the ground, so the lens came in its place.)

1. **Every summit where it lies**: x the longitude shortened by the cosine of 36°, y the latitude, 1.3 units a degree. A unit is the room of one icon and its name (1 wide, 1.2 high); a cell of the base map is a quarter of a unit.
2. **The lens** over 138°E 36.2°N: a point at distance r from the middle is put at r + (M − 1) · R · tanh(r / R), with M = 6 and R = 1.1°. The middle is magnified six times, less and less further out; the distance never grows slower than it was, so nothing is squeezed and the order of the summits along any line through the middle is kept. Far away (Hokkaido, Kyushu) the land is only moved outward, its shape as it was.
3. **What is still too close is pushed apart** while a firm spring holds each icon to where the lens put it: the rooms grow over the first half of 3000 steps, and two rooms push along the line between them (an ellipse), so a crowd opens out the way it lies. The icons move 0.34 units on average and less than one unit each (the script prints it, and which near summits the push turned round: eleven pairs, among them 鹿島槍ヶ岳 and 立山, 0.05° apart in latitude).
4. **The coast goes through the same lens** (a coarse outline of each island drawn by hand, \`COAST_LIST\`), and then the small moves of the icons near it.
5. **The land is sampled every half unit**, island by island: a sample is an island's when it is inside its coast or under one of its icons; a sample beside another island's is left to the sea, so that the straits stay open (Tsugaru, Kanmon, the Seto Inland Sea). No lake is kept; an island is its largest piece and any piece an icon stands on, so a sliver cut off a cape is dropped.
6. **The outline is traced through the middles** of the steps between land and sea (marching squares), which fall on grid points, so every edge of the land runs straight or at 45°. Each piece is one polygon block; the sea's names are notes at points through the lens.

What comes out is 126 × 136 cells. The lens has one knob that matters: a stronger lens gives the crowd more room and the map more size (the icons smaller beside it), a weaker one keeps the map small and pushes the icons further from their places. The numbers can be tried without changing the file: \`HYAKUMEIZAN_LENS_MAGNIFY=5 npx tsx script-data/hyakumeizan.ts --preview x.svg\`.

The land is a block map, so it can be reshaped by hand in the editor of the object; the script writes it again only when run (a hand-made change would be replaced: keep the script's table in step, or stop writing the land).

## Where it is shown

- **The page Climbing log** (\`comp-mdx/climb-log/comp-climb-log.md\`): the climber's record (changed in the edit mode, written by Save), a record to try out, the mountains alone (the mode icons), and the editor of the land.
- **The portal Showcase**, topic Components: the mode log with \`record: session\` from \`record-tryout\`, filling its card ([The portal Showcase](map-styles-showcase.md)).
`;export{e as default};