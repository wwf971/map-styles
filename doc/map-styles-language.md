---
title: Languages
description: English and Japanese in the portal and in every component it shows, the reader's choice remembered, the data of maps not translated
---

# Languages

The package speaks **English and Japanese**: the portal Showcase and every component it shows (the single-file panel, the editor of block maps with its properties and its map config, the selector of Japanese areas). The reader chooses with the switch in the portal's bar (EN · 日本語); the choice is remembered in the browser and holds for every part of the package. Until one is chosen, the language the browser asks for first: Japanese for `ja`, English for anything else. The design documents are English.

## What is translated, and what is not

| | |
| --- | --- |
| **translated** | the words of the code: buttons, titles, hints, labels of properties, menus, refusals, the numbers a card tells ("47 blocks") |
| **translated as data** | the plan of the portal: its head, its topics and its demonstrations carry their other language in `byLanguage` ([The plan](map-styles-showcase.md#the-plan)) |
| **not translated** | the data of a map: its labels, the names of its groups and styles, its notes. A map is written in one language: the maps of Japan in Japanese, the map of the United States in postal codes. Nor the names of prefectures and municipalities, nor the labels of the selector's groups (政令指定都市), which are data items of the object |

## How a text is translated

```js
import { t, tData } from '../i18n/map-styles-i18n.js';

t('Download the file')               // a text, by its wording
t('{count} blocks', { count })       // a text with what it names: the places keep their braces in every language
tData(topic, 'title')                // a word of the plan: byLanguage.{code}.title when it has it, else as written
```

- **A language is a dictionary from the wording a text is written in.** Most of the package is written in English, so Japanese is a dictionary from English (`comp-mdx/i18n/map-styles-i18n-ja.js`); the selector of Japanese areas is written in Japanese, so English is a dictionary from those words (`map-styles-i18n-en.js`). `t` looks the text up in the language shown and gives it back as written when the language holds none: a new text never breaks a language.
- **What is missing is said.** In a page, `window.mapStylesTextMissing()` lists the texts drawn without a translation; `npm test` checks that every text the code gives to the functions has its other language (`map-styles-i18n.test.js`), the texts it hands on indirectly too (option lists, hints, the refusals of the geometry), and that a translation keeps the places of its text.
- **What is drawn follows the language.** The language is observable (MobX): a component reading `t` while it draws is drawn again when the language changes.

## Block maps know no language

`comp-mdx/map-block/` is general and holds no Japanese. Its words go through `mapBlockWord` (`map-block-word.ts`), which writes them as they are, in English. The package's language module sets it to `t` when it is read (`mapBlockWordSet`), so the editor, the render, the properties of the store and the single-file panel speak the language shown. Another application using block maps sets its own function, or none.

`comp-mdx/icon-map/` is the same: its words go through `iconMapWord` (`icon-map-word.ts`, written `w` in its files), set to `t` when this module is read. The climbing log (`comp-mdx/climb-log/`) is an application of the package and uses `t` itself. The names of the items (the mountains) are data and stay in their language.

## Files

```text
comp-mdx/i18n/
├── map-styles-i18n.js             the language (chosen, the browser's), t, tData; sets mapBlockWord and iconMapWord
├── map-styles-i18n-ja.js          Japanese, from English
├── map-styles-i18n-en.js          English, from the Japanese of the selector
├── MapStylesLanguageSwitch.jsx    the switch (the page's segmented control)
└── map-styles-i18n.test.js        every text has its other language
comp-mdx/map-block/map-block-word.ts   the words of block maps, through a function set from outside
```
