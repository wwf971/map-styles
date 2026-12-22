---
title: Where the reader's things are kept
description: A map of the editor and a conversation with the assistant are each kept in this browser or for the account, say which, and move from one to the other for a person signed in
---

# Where the reader's things are kept

What a reader makes in the portal is kept in one of **two places**, and every such thing says which: a map of [the editor](map-styles-showcase.md#the-editor), a conversation with [the assistant](map-assistant.md).

| place | mark | what it means |
| --- | --- | --- |
| **This browser** | a drive | Kept in the storage of this browser, on this device. Nothing of it is sent anywhere to be kept. It is not on another device, and it is gone when the data of the site is cleared. |
| **Your account** | a cloud | Kept for the account signed in, at the services of the page. It is there again on every device the account signs in on. |

## Which places there are

The page and the session decide. The reader never types a place.

| the page, and who uses it | places | a new thing is kept |
| --- | --- | --- |
| a page without accounts: the [public editor](map-styles-product.md#public-editor), GitHub Pages | this browser | in this browser |
| the product, nobody signed in (a visitor) | this browser | in this browser |
| the product, a person signed in | both, side by side | for the account |
| the product, used through [a link of an account](map-styles-product.md#links-of-an-account) | that account | for that account, where the link lets it |

- **A page without accounts keeps nothing anywhere else, and cannot.** It declares no account, no service and no storage point, so the code that keeps things for an account has nothing to reach. The public editor is also served with a rule of the browser that lets the page connect to its own address and to the Claude API alone (`script-build/public-site.yaml`), and `script-build/public-check.mjs` checks both: what is made is in the browser after a reload, and no other address was asked.
- **A visitor of the product is treated the same way.** The product opens without signing in (`audience: public` of `product.yaml`). Until somebody signs in, maps go to the browser and the assistant is asked from the page with a key of the visitor's own, as on the public editor. **Sign in** in the bar opens the sign-in of the page, in place: nothing the page holds is lost by it.
- **A person signed in sees both.** The things of this browser stay listed beside those of the account, each with its mark.

## Moving a thing to the other place

A person signed in moves a map or a conversation from one place to the other. It is then kept in the place it went to alone.

| | where |
| --- | --- |
| a map | the switch in its head (**This browser** \| **Your account**), or **Move to your account** / **Move to this browser** in its menu (⋯, or a right click) |
| a conversation | **Move to your account** / **Move to this browser** in the menu of its row, in the list of conversations |

- **The place it goes to is written first**, and the place it was in lets it go only after that. A move the destination refuses leaves the thing where it was, and says why beside the list.
- **What the page holds goes on being used.** The map in the editor stays the same map: its editor, its steps of undo and its changes not saved yet are there after the move, and nothing is read back from the place it went to. A map moved to the browser is written from the text the page holds, not fetched again. The storage layer below keeps the text of what it just wrote (`aws-storage-driver.js`: what was sent is put back into the answer), so a map moved to the account is not downloaded after it was uploaded.
- **It is the map as last saved that moves.** Changes not saved stay in the editor, and **Save** keeps them where the map is then. Save waits while the map is on its way.
- **While it moves**, the switch waits and says *Moving to your account…*, and the mark beside the map turns, until the answer is in the page.
- **A visitor who presses *Your account*** is asked to sign in. Signed in, they press again.
- **A move cut short** (the page was closed in the middle) leaves the thing in both places. When the maps are read again, the copy of the browser gives way if the two are the same, and is listed as a map of its own if they differ, so nothing is lost and nothing is listed twice under one id.

## Maps

`ShowcaseEditorStore.js` holds the maps of both places as one list (`draftList`), each draft with its `place`.

<!--renderComp=DiagramText-->
```text
                      draft.place = browser                         draft.place = account
the browser  ┌──────────────────────────────────┐   the account  ┌──────────────────────────────────┐
local storage│ map-styles.showcase.draftList     │   partition    │ assets of kind map, one per map   │
             │ every map of this browser, whole  │   real         │ key = the id of the draft         │
             └──────────────────────────────────┘                └──────────────────────────────────┘
                     ▲  written at every Save                          ▲  assetWrite at every Save
                     │                                                  │
                     └───────────────  draftMove(id, place)  ───────────┘
                        to the account:  assetCreate, then the browser lets go
                        to the browser:  written here, then assetRemove
```

- `browserDraftList` is read once from the local storage, and again when another tab of the browser writes it (the `storage` event). `accountDraftList` follows the assets of the partition `real` while an account is acted as, and is emptied when nobody is.
- `placeNew` is where a new map goes. A copy of a map (**Duplicate**) stays in the place of the map it copies.
- `moveRefusalGet(id, place)` says why a map does not move now: nobody is signed in, it is already moving, the account takes no changes now, the browser keeps nothing, or the map is too large for a browser.

## Conversations

The assistant keeps its conversations the same way, by the places of react-doc's package ai-utils ([Conversations](map-assistant.md#conversations)).

- **A conversation kept in this browser is asked from the page**, with a key of the reader's own, straight to the Claude API. Nothing of it reaches the services of the page.
- **A conversation kept for the account is asked through the conversation service**, with a key the account may use there.
- **A move takes its pictures along.** The browser keeps a picture inside the message; the service keeps it as a file the message names. A move turns one into the other, each picture once.

## Files

```text
comp-mdx/keep/
├── map-styles-keep.js        the two places: their ids, their words, the words of a move
├── KeepPlaceMark.jsx         the mark beside a thing (a drive, a cloud)
├── KeepPlaceSwitch.jsx       the place as a switch, in the head of a map
└── MapStylesKeep.css
comp-mdx/portal/showcase/ShowcaseEditorStore.js   the maps of both places, and the move of one
comp-mdx/portal/showcase/showcase-account.js      who is acted as; the sign-in of the page
comp-mdx/assistant/MapAssistantStore.js           the conversations of both places
script-build/public-check.mjs                     the public editor keeps in the browser, and asks nothing else
```
