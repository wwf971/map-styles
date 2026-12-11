var e=`---
title: Japanese areas: design
description: The selectors of regions, prefectures and municipalities of Japan, their stores and wiring, the prefecture map, the filters and the data
---

# Municipality Selector

## glossary

region: 地域 (北海道・東北, 関東, …, six of them)

prefecture: 都道府県

municipality: 市区町村

## core concepts

this project provides two selectors, one allowing user to search and select one or many prefectures in japan, the other allowing user to search and select one or many municipalities in japan.

the two selectors can work independently, but can also work together. specifically speaking, municipality selector allows limiting search results within given prefectures, and prefecture selector can be used to provide this prefectures as filter.

A third, the region selector, limits the prefectures in the same way: when its checkbox is on, the prefecture selector offers only the prefectures of the selected regions.

<!--renderComp=DiagramText-->
\`\`\`text
 地域  regions        [北海道・東北][関東][中部]…      selected regions
   │  地域の選択で都道府県候補を絞り込む (checkbox)
   ▼
 都道府県 prefectures  search, tags, dropdown:       selected prefectures
   │                  地図 (the block map) | 地域 | 一覧
   │  都道府県の選択で市区町村候補を絞り込む (checkbox)
   ▼
 市区町村 municipalities  search, tags, filter row:  selected municipalities
                     prefecture tags, 市 区 町 村, 政令指定都市, 県庁所在地
 ─────────────────────────────────────────────────────────────────
 現在の選択  the summary of the three selections
\`\`\`

In a document the three are one block: the mode **selector** of a frontend object of the type \`shikuchoson.jp\` ([the demonstration](../comp-mdx/shikuchoson/comp-shikuchoson.md)). The object holds the **tile map of the prefectures** as one of its block maps ([Block maps](map-block.md)): the type extends \`map-block.map-set\`, so the same object is also shown and edited by the modes of block maps.

## The mode and its parameters

\`\`\`yaml
object: frontend:w65il1ops1t
mode: selector
param:
  map: jp-prefecture        # the map of the prefectures: an asset reference
\`\`\`

The map is \`param.map\`, else \`metadata.mapPrefecture\` of the object, else its first map. The selections are the reader's while the page is open; nothing is written, in reading mode as in edit mode.

## Parts and plugins

What the selector knows about the municipalities is data of its object, not of the code: items of the object, in its **partitions** (those of block maps: \`example\`, tracked by git, and \`real\` and \`playground\`, kept out of git: one's own data, and what is tried out), each one **instance** of a **part kind**:

| part kind | an instance holds | how the enabled instances combine | the example's |
| --- | --- | --- | --- |
| \`basis\` | the list of municipalities: id (the local government code), name with its prefecture, kind (city, ward, town, village), search text with readings | the top-most is the basis; the ones below are overridden | \`/example/basis/chiiki\`: the 1917 of chiiki.xlsx |
| \`name-alias\`, a plugin | other names a municipality is found by | each adds its names, the lower ones first, each name once | \`/example/name-alias/kana-kanji\`: the kanji of the 15 names written in kana (むつ市: 陸奥市) |
| \`group\`, a plugin | a special filter of the municipality selector: groups of municipalities | each is a filter, its button in stack order | \`/example/group/designated-city\` (政令指定都市), \`/example/group/prefectural-capital\` (県庁所在地) |

A **plugin** changes or adds to what the selector does with the basis; the basis is not one. Every instance says the same envelope, then the data of its kind (its schema is in \`type.yaml\`, checked on every write):

\`\`\`yaml
label: かな書きの名前の漢字表記     # for people; a group's label is the words of its filter button
description: …
order: 0                         # within its partition: a lower order is lower in the stack
isDisabled: false                # a disabled instance gives nothing
entryList:                       # name-alias: [{ municipalityId, nameList, note? }]
  - { municipalityId: "02208", nameList: [陸奥市] }   # 青森県むつ市
\`\`\`

A basis holds \`municipalityList\` (and \`source\`, \`generatedAt\`), kept as json with a municipality a line; a group holds \`groupList: [{ id, label, regionLabel, prefectureLabel, municipalityIdList }]\`.

**The stack** of a part kind, the lowest first (\`ShikuchosonStack.js\`, its rules tested in \`ShikuchosonStack.test.js\`), stacked as the config layers of the package app-config are (react-doc: \`package/app-config/doc/README.md#the-stack\`):

1. An instance is named by the last segment of its path: \`/example/name-alias/kana-kanji\` is \`kana-kanji\`. Its key is \`{kind}.{partition}.{name}\`, its path \`/{partition}/{kind}/{name}\`.
2. **Shadowing.** In a partition ranked higher, an instance of the same name shadows the one below: only the highest stands. The tracked data is so changed, disabled or moved for a while without being touched: copy it into playground (**Copy to playground** in the mode Contents), change the copy, and delete the copy to come back.
3. The standing instances are ranked by partition (\`metadata.partitionOrder\` of the object, else the order the type declares them: example, then real, then playground), then \`order\`, then name.
4. Those enabled and read take effect, combined as their kind says. One that cannot be read, or whose data is not a mapping, gives nothing and says why.

\`\`\`text
the stack of name aliases, the lowest first      state
  example     kana-kanji    15 municipalities      shadowed by the one in playground
  playground  kana-kanji    a copy, changed        in effect
  playground  old-name      the names before …     in effect
-> the names of the two in effect, each municipality's names once
\`\`\`

**The selector** reads what is in effect (\`StoreMunicipality.partDataSet\`: the municipalities of the basis, the other names added to their search text, one filter per group), again only when what is in effect changes (\`shikuchosonEffectiveSignature\`). While the basis is read it says so; with none in effect it says that the mode Contents shows the stack.

**A new part kind** is a kind in \`type.yaml\`, an entry of \`shikuchosonPartKindList\` with its rule in \`shikuchosonEffectiveBuild\` (\`ShikuchosonStack.js\`), what the selector takes of it, and its places in the mode Contents. The prefectures and the regions are still constants of the code (\`storePrefecture.js\`, \`prefectureRegionConfig.js\`).

## The mode Contents

\`\`\`yaml
object: frontend:w65il1ops1t
mode: contents
param:
  path: /name-alias       # the place shown first (/ by default)
  height: 560             # the height of the panel under its path bar, in px
\`\`\`

What the object holds, walked by paths: the path-based view of the switch layer of the package cloud-dev-vis (\`PathNav.js\`, \`PathNavBar.jsx\`; react-doc: \`package/cloud-dev-vis/doc/card-diagram-flexible-switch.md#a-path-based-view-anywhere\`), as the mode Documents of the package cv walks its documents. Back, forward and up, a segment a click away, the chevron before it listing what lies beside it; the top is a house. The panel keeps one height wherever it is, and each place how far it was scrolled.

A place is what it says on top (its stack, its facts, its tools) and its table below, taking the rest of the panel. **Every table is the list of react-comp-misc, \`FolderView\`**, drawn as the mode Documents of cv draws its own (\`ContentsTable\` of \`ShikuchosonContents.jsx\`: \`bodyHeight\` measured before the page is painted, so its head stays on top while its rows scroll; a cell component asking its row; the look restyled under \`.shikuchoson-contents-table\`): its columns are resized and moved by dragging their heads, kept with the block while the page is open. The mode builds no table, path bar or dialog of its own (react-doc \`AGENTS.md\`, Reuse before building).

| place | shows |
| --- | --- |
| \`/\` | the parts at a glance, and the partitions |
| \`/municipality\` | the municipalities in effect, by prefecture, with their counts by kind |
| \`/municipality/{code}\` | those of one prefecture (\`/municipality/13\`: 東京都), with their other names and their groups |
| \`/name-alias\` | the stack of name aliases, and the municipalities found by other names, each name with the instance giving it |
| \`/group\` | the stack of groups, and the filters in effect in the order of their buttons |
| \`/basis\` | the stack of bases, and the one in effect |
| \`/{kind}/{name}\` | one instance: its state, partition, order, path and what it holds; the copies it shadows; what of its data does not fit its kind |
| \`/map\`, \`/map/{key}\` | the block maps of the object; one map |

In reading mode it only shows. While the document is edited, and enabled when the object (and the partition written) can be written:

- **in a stack**: an instance enabled or disabled, moved up or down within its partition (the orders of the partition numbered again by tens, only the ones changing written), and **New** (name aliases, groups) in the partition chosen beside it, playground by default, saying where it goes and whether git keeps it; a new instance holds one example entry and its place is opened;
- **at an instance**: **Enabled**, **Edit…** (its yaml in a dialog, saved as its next version; not offered for a basis), **Replace from a file…** (a basis made by the script, [Data](#data)), **Copy to playground** (the shadowing copy), **Delete…** (asked first, with whether git keeps it).

A key of the envelope is set in the text in place: the comments and the layout of a hand-written instance are kept (\`yaml\` \`parseDocument\`), and a json basis is written again in its layout.

## Stores and their wiring

Each block has its own stores, made together by \`ShikuchosonStore\` (\`ShikuchosonStore.js\`), so two blocks on a page select independently:

| store | holds |
| --- | --- |
| \`StoreRegion\` | the regions, their order, the ones selected |
| \`StorePrefecture\` | the 47 prefectures (their names and readings), the state of the prefecture selector: search text, selected ids in order, the prefectures offered (\`availableItemIdList\`, null for all), the dropdown and its display mode, the drag of a tag |
| \`StoreMunicipality\` | the municipalities of the basis in effect, with the names the name aliases add to their search text, and the special filters of the groups in effect, given by \`partDataSet\` ([Parts and plugins](#parts-and-plugins)); the state of the municipality selector, and its filters (\`filterConfig\`) |
| \`StoreConfig\` | the colors of the regions (a session's own, from \`prefectureRegionConfig.js\`), and the map of the prefectures with those colors (\`prefectureMapData\`) |

Each selector is the truth of its own selection; what one needs of another goes through the wiring of \`ShikuchosonStore\`, never by a store reaching into another one:

\`\`\`text
a region toggled, or "all", or "clear"
  -> the prefectures offered = those of the selected regions (if the region checkbox is on)
  -> the prefecture filter of the municipalities follows the prefectures (if its checkbox is on)
a prefecture selected, removed, reordered
  -> the prefecture filter of the municipalities follows
a prefecture filter tag deactivated in the municipality selector
  -> parentItemRemoveRequest: the prefecture is removed from the prefecture selector
a prefecture filter tag activated, or the tags reordered
  -> parentItemSelectedEnsureRequest: the prefecture selector selects those prefectures, in that order
\`\`\`

The municipality store reads the prefectures of the prefecture store it is given (their names prefix the names of municipalities, and they are its filter tags).

## The map of the prefectures

The dropdown of the prefecture selector has three display modes: 地図 (the map), 地域 (a table of the regions and their prefectures), 一覧 (a list). The map is a block map used as a selector (\`MapBlockSelect\`, [The selection a parent approves](map-block-select.md#the-selection-a-parent-approves)), wrapped by \`PrefectureMapSelectJp.jsx\`, which is what knows prefectures:

- **a block is a prefecture by its label**: the block labelled 北海道 is the prefecture whose short name is 北海道 (the name without 都, 道, 府 or 県). A block whose label names no prefecture is drawn but never published;
- **a group is a region by its id**: \`group-{regionId}\` (\`group-kanto\`) takes the color the region has in the settings (the gear of the region selector), over the color the map gives it;
- the prefectures the selector does not offer are greyed out on the map, and the map never publishes them;
- what the search text matches is marked in the labels of the map, as in the list (a search for 東京都 marks 東京);
- the map is drawn with cells of 1 : 0.7, wider than high, as the dropdown has room for.

Selecting on the map follows [the selection model](map-block-select.md): click, Shift and Ctrl, a click on a region selecting all its prefectures, a range dragged over the map (downward: touched, upward: held whole). The guide above the map says so in short: 下ドラッグ: 接触 / 上ドラッグ: 全含有 / Shift追加 / Ctrl切替.

**The map is data of the object**, not of the code: it is edited with the block map editor (the mode editor of the same object) and saved as its next version; the selector reads the version saved. The maps of the object came from the reference implementation ([The first version](map-block-data.md#the-first-version)): \`jp-prefecture\`, the map the selector used, and \`jp-prefecture-wide\`, the larger one its backend had saved.

## Prefecture Filter Design

The municipality selector can use the selected prefectures as a filter.

There are two related selectors:

- prefecture selector: owns the selected prefecture IDs
- municipality selector: owns the municipality result list and selected municipality IDs

The prefecture selector is the source of truth for which prefectures are selected. The municipality selector keeps a filter row that mirrors those prefectures when prefecture filtering is enabled.

The filter row has its own small state because it supports one extra idea: an inactive prefecture filter tag.

## Active And Inactive Prefecture Tags

A prefecture filter tag can be active or inactive.

An active tag means municipalities in that prefecture are allowed by the prefecture filter.

An inactive tag means the tag is still shown in the filter row, but it does not allow municipalities. It is a recoverable state.

For example:

- Tokyo is selected in the prefecture selector
- Tokyo appears as an active prefecture filter tag
- clicking the cross button once makes Tokyo inactive
- Tokyo is removed from the prefecture selector
- selected municipalities in Tokyo are removed
- the Tokyo filter tag stays visible with inactive style
- clicking the inactive tag body makes Tokyo active again
- clicking the cross button again removes the tag from the filter row

This is why the filter row stores two lists:

- \`prefectureFilterIdList\`: prefectures shown in the filter row
- \`prefectureFilterInactiveIdList\`: prefectures shown but inactive

This state is in \`storeMunicipality.js\` under \`filterConfig\`.

## How Municipality Availability Is Decided

When prefecture filtering is enabled, only active prefecture tags allow municipalities.

The store builds the allowed municipality list from active prefectures. Inactive prefectures are ignored.

The key idea is simple:

\`\`\`text
active prefecture tags -> available municipality IDs
\`\`\`

After the available list changes, selected municipalities are synced to it. If one selected municipality no longer passes the active filters, it is removed from selected municipalities.

The important code path is:

- \`getMunicipalityIdListByPrefectureFilter()\` builds municipality availability from active prefectures
- \`prefectureFilterAvailableListApply()\` applies availability and syncs selected municipalities
- \`selectedSyncToFilterRange()\` removes selected municipalities that no longer pass filters

## Sync With The Prefecture Selector

When the prefecture selector selection changes, the municipality selector updates the prefecture filter row.

Selected prefectures are added as active filter tags.

Inactive tags are preserved if they already exist in the filter row. This matters because an inactive tag is intentionally recoverable. It should not disappear only because it was removed from the prefecture selector.

The sync logic lives in \`prefectureFilterSyncFromPrefectureSelection()\`.

## Cross Button And Recover Behavior

The cross button has two meanings.

When the tag is active, clicking the cross button deactivates the tag:

- the tag becomes inactive
- the prefecture is removed from the prefecture selector
- municipalities from that prefecture become unavailable
- selected municipalities from that prefecture are removed

When the tag is inactive, clicking the cross button removes the tag from the filter row.

Clicking the body of an inactive tag recovers it:

- the tag becomes active
- the municipality filter allows that prefecture again
- the parent prefecture selector is asked to select that prefecture again
- the prefecture selector receives the active tag order, so the restored prefecture keeps the filter-row order

The UI emits these events from \`MunicipalityFilter.tsx\`:

- \`prefectureFilterDeactivate\`
- \`prefectureFilterRemove\`
- \`prefectureFilterActivate\`

The store handles them in \`storeMunicipality.js\`.

The parent-prefecture communication is done by store events:

- \`parentItemRemoveRequest\`
- \`parentItemSelectedEnsureRequest\`

The wiring of the block (\`ShikuchosonStore.js\`, [above](#stores-and-their-wiring)) receives those requests and updates the prefecture selector.

## Reordering Filter Tags

Prefecture filter tags can be reordered by dragging.

The reorder does not change which prefectures are active. It only changes the display order of the filter row.

The drag preview uses shared geometry helpers from \`dragReorderGeometry.js\`. This avoids separate reorder math for each draggable list.

## Special Municipality Filters

The municipality selector has two special filters:

- 政令指定都市
- 県庁所在地

Both filters use the same data-driven design. A filter is not implemented as custom UI logic. It is an instance of the part kind \`group\` of the object, a plugin ([Parts and plugins](#parts-and-plugins)), given to the municipality store with the other filters in effect. The render component only receives a list of filter buttons and sends toggle events upward.

### Core Design

A special filter is a named set of groups of municipality IDs: one group instance, its name the id of the filter and its label the words of its button.

\`\`\`yaml
label: 県庁所在地
order: 20
isDisabled: false
groupList:
  - { id: saitama-saitama, label: さいたま市, regionLabel: 関東, prefectureLabel: 埼玉県, municipalityIdList: ["11100", "11101", …] }
\`\`\`

Each item represents one logical city or place. \`municipalityIdList\` can contain one ID or many IDs.

This matters because some cities are represented by multiple municipality records. For example, a designated city has a root city ID and ward IDs. \`さいたま市\` is the prefectural capital of 埼玉県, and it is stored as \`さいたま市\`, not \`サイタマ市\` or \`埼玉市\`.

### Where they are

The two filters are items of the object: \`/example/group/designated-city\` and \`/example/group/prefectural-capital\`. Which filters there are, and the order of their buttons, is their stack: an instance disabled gives no button, and one made in playground adds one, without anything of the code changing (the switches \`isDesignatedCityFilterEnabled\` and \`isPrefecturalCapitalFilterEnabled\` of \`configShikuchoson.js\` are gone with the files they switched).

The store flattens all \`municipalityIdList\` values of a filter into a set. A municipality passes the filter when its ID is in this set.

### Store Logic

\`StoreMunicipality.partDataSet\` gives \`loadSpecialFilterData\` the filters in effect (\`{ id, label, groupList }\`, in stack order), and it converts each into a filter predicate. The UI does not need to know how the filter is calculated.

\`\`\`js
predicate: (item) => municipalityIdSet.has(item.id)
\`\`\`

This keeps the implementation symmetric. Adding another special filter means adding a group instance (**New** at \`/group\` of the mode Contents), nothing in the code.

### UI Logic

\`MunicipalityFilter\` renders \`specialFilterList\` as buttons. It does not know about 政令指定都市 or 県庁所在地 specifically.

When a user clicks a special filter button, the component emits:

\`\`\`js
onEvent('specialFilterToggle', { filterId: item.id })
\`\`\`

The store receives the event and updates \`activeSpecialFilterIdList\`. Selected municipalities that no longer pass active filters are removed by \`selectedSyncToFilterRange\`.

### Filter Combination

Special filters are OR filters with each other.

If both 政令指定都市 and 県庁所在地 are active, a municipality is shown when it belongs to either set.

Prefecture filters still combine with special filters. In practice:

\`\`\`text
active prefectures AND active special filters
\`\`\`

So selecting 埼玉県 and enabling 県庁所在地 shows the municipality records belonging to 埼玉県's capital, \`さいたま市\`.

### Data Validation

The important part of a special filter is data correctness.

Useful checks:

- every municipality ID in a special filter exists in the basis (the mode Contents shows the names of the IDs of a group instance; an ID not in the basis shows as itself)
- \`県庁所在地\` has one item for each of the 47 prefectures
- designated-city capitals include the root city ID and ward IDs
- 東京都 uses \`新宿区\`
- 埼玉県 uses \`さいたま市\` in hiragana

## Lane labels

**Keep this feature.** It was asked for (2026-11-24) and is meant to stay: when changing the dropdown, turn it off with its switch rather than removing it.

In the view 地域 of the municipality dropdown, every region and every prefecture is a lane: a band of rows of municipalities with its name beside it, in a column of its own, written top to bottom. The name used to stand at the middle of its band, so a band taller than the dropdown (北海道, 近畿) showed its name only when that middle was scrolled into view. Now the names of both columns follow the scroll:

| the lane | its name |
| --- | --- |
| at least as tall as the dropdown | at the middle of the dropdown, standing still while the list scrolls under it; when an end of the band comes into view, the end pushes it along |
| shorter, the name at the middle of the band seen at least 75% | at the middle of the band, as before; at the edge of the dropdown it is held there rather than passing it |
| shorter, the name seen less than 25%, or not at all | a small grey name with an arrow toward where the name is (↑ above it, ↓ below it), at the edge of the lane's visible part, where the name was held |
| any band whose visible part has no room left for the name | the small grey name: **a name is never drawn past an edge** |
| leaving the view | the small name stays inside the lane and leaves with it |

Between 25% and 75% seen, the name keeps the look it had, so it does not flicker while a band passes the edge of the dropdown. (2026-12-03, the reader's asks: a tall band whose end came into view used to turn grey at once, the name of its middle far out of view; and a name at its own place went over the top edge before it turned grey.) The idea is that of the group labels of a timeline (vis-timeline).

<!--renderComp=Image-->
\`\`\`yaml
src: ./image/shikuchoson-lane-labels.png
alt: "The view 地域 scrolled into 北海道・東北: the region's name at the middle of the dropdown, ↑ 北海道 at the top, 青森 at the middle of its band, 岩手 ↓ at the bottom"
width: 430
\`\`\`

Above: 北海道・東北 spans the dropdown, so its name stands at the middle of it; the band of 北海道 ends near the top, its name above, out of view (↑); 青森 is seen at the middle of its band; the name of 岩手 is below the dropdown (↓).

What does it is general, in \`@wwf971/react-comp-misc\` (\`mobx/layout/lane-label/\`), for any scrolled list of bands: \`LaneLabel\`, the label placed in a lane; \`useLaneLabelFollow\`, the ref of the scroll container, which decides on every scroll how each label is shown (middle, its own place, small name and arrow) without a render of React; and \`getLaneLabelPlacement\`, the rules as a pure function with their tests (the ratios are parameters).

**A name at the middle or at the edge stays exactly there, frame by frame** (2026-12-03, the reader's ask: 大阪 drifted away from the top edge while scrolling, then came back). It is the browser that holds it, by \`position: sticky\`, in the same frame as the scroll; the script only switches how a name is shown. A position written by the script on a scroll event came a frame or more after the scroll, so a name was carried along with the rows and then jumped back. The visible part is counted as a sticky offset is, inside the table's padding. Here \`CompactLaneLabel\` of \`MunicipalityDropdown.jsx\` puts one in the region cell and in the prefecture cell, and the table is the scroll container.

The switch is \`isLaneLabelFollowEnabled\` of \`configShikuchoson.js\`, a switch of the code, not shown to readers: \`false\` gives the plain centered names back, the table as it was.

## Data

| where | what | made by |
| --- | --- | --- |
| \`/example/basis/chiiki\`, an item of the object | the 1917 municipalities: id (the local government code), name with the prefecture, kind (city, ward, town, village), the search text with readings | \`script-data/shikuchoson_extract_chiiki.py\` from the workbook chiiki.xlsx |
| \`/example/name-alias/kana-kanji\` | other names a municipality is found by: the kanji of the 15 names written in kana (陸奥市, 埼玉市) | by hand |
| \`/example/group/designated-city\`, \`/example/group/prefectural-capital\` | the special filters ([above](#special-municipality-filters)) | by hand |
| \`storePrefecture.js\` | the 47 prefectures, their readings and icons | in the code |
| \`prefectureRegionConfig.js\` | the six regions, their prefectures and default colors | in the code |
| the map of the prefectures | an asset of the object ([above](#the-map-of-the-prefectures)) | the block map editor |

These were files of the code (\`comp-mdx/shikuchoson/data/*.json\`) until 2026-11-24; they are the items above now, made from those files unchanged, and the code holds none.

The workbook is not kept in the repository. To make the municipalities again:

\`\`\`text
python3 script-data/shikuchoson_extract_chiiki.py --input /path/to/chiiki.xlsx --output /path/to/basis.json [--label 市区町村 (chiiki.xlsx)]
python3 script-data/shikuchoson_extract_chiiki.py --input /path/to/chiiki.xlsx --stats      # the counts only
\`\`\`

It writes a basis, the envelope of an instance and its municipalities, a municipality a line. To put it into the object: in the mode Contents, with the document edited, at \`/basis/chiiki\`, **Replace from a file…**; or first in a copy of it in playground (**Copy to playground**, then **Replace from a file…** there), which shadows the tracked one until it is deleted.

## Files

| file | what |
| --- | --- |
| \`ShikuchosonSelector.jsx\` | the mode selector: the map and the parts read from the object, the panel of the three selectors and the summary |
| \`ShikuchosonStore.js\` | the stores of a block and their wiring |
| \`ShikuchosonStack.js\`, \`ShikuchosonStack.test.js\` | the part kinds, their stacks and how their instances combine; pure ([Parts and plugins](#parts-and-plugins)) |
| \`ShikuchosonObject.js\` | the parts as items of the object: reading them, the stack of an object, what the selector takes, the writes of the mode Contents |
| \`ShikuchosonContents.jsx\`, \`ShikuchosonContentsTree.js\`, \`ShikuchosonContents.css\` | the mode Contents and its places ([The mode Contents](#the-mode-contents)); its tables are \`FolderView\` of react-comp-misc |
| \`storeRegion.js\`, \`storePrefecture.js\`, \`storeMunicipality.js\`, \`storeConfig.js\`, \`configShikuchoson.js\` | the stores, the switch of the [lane labels](#lane-labels) |
| \`RegionSelector.jsx\` | the region selector |
| \`MunicipalitySelector.jsx\`, \`MunicipalityDropdown.jsx\`, \`MunicipalityFilter.tsx\`, \`MunicipalitySelectedTags.jsx\`, \`MunicipalityTextHighlight.jsx\` | the selector used for prefectures and municipalities alike, its dropdown (with the [lane labels](#lane-labels) of its view 地域), its filter row, its tags, the marks of a match |
| \`PrefectureDropdown.jsx\`, \`PrefectureMapSelectJp.jsx\` | the dropdown of the prefectures: map, regions, list |
| \`ShikuchosonConfigPopup.jsx\`, \`SettingsIcon.jsx\` | the colors of the regions |
| \`dragReorderGeometry.js\` | where a dragged tag goes |
| \`MunicipalitySelector.css\` | the styles |
`;export{e as default};