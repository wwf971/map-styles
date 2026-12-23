---
title: Where the reader's things are kept
description: A map of the editor and a conversation with the assistant are each kept in this browser or for the account, say which, and move from one to the other for a person signed in, a map with its versions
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

- **A page without accounts keeps nothing anywhere else, and cannot.** It declares no account, no service and no storage point of a backend, so the code that keeps things for an account has nothing to reach. The public editor is also served with a rule of the browser that lets the page connect to its own address and to the Claude API alone (`script-build/public-site.yaml`), and `script-build/public-check.mjs` checks both: what is made is in the browser after a reload, and no other address was asked.
- **A visitor of the product is treated the same way.** The product opens without signing in (`audience: public` of `product.yaml`). Until somebody signs in, maps go to the browser and the assistant is asked from the page with a key of the visitor's own, as on the public editor. **Sign in** in the bar opens the sign-in of the page, in place: nothing the page holds is lost by it.
- **A person signed in sees both.** The things of this browser stay listed beside those of the account, each with its mark.

## Moving a thing to the other place

A person signed in moves a map or a conversation from one place to the other. It is then kept in the place it went to alone. **A map moves with its versions** ([Versions](map-styles-showcase.md#versions)): every save it had is there in the place it went to, the current one the same.

| | where |
| --- | --- |
| a map | the switch in its head (**This browser** \| **Your account**), or **Move to your account** / **Move to this browser** in its menu (⋯, or a right click) |
| a conversation | **Move to your account** / **Move to this browser** in the menu of its row, in the list of conversations |

- **The place it goes to is written first**, and the place it was in lets it go only after that. A move the destination refuses leaves the thing where it was, and says why beside the list.
- **What the page holds goes on being used.** The map in the editor stays the same map: its editor, its steps of undo and its changes not saved yet are there after the move, and nothing is read back from the place it went to. A version the page has read is not read again to be sent, and what was sent is not downloaded afterwards (react-doc: `assetPartitionMove`).
- **It is the map as kept that moves**: its versions, and the one it is on. Changes not saved stay in the editor, and **Save** keeps them where the map is then, as one more version. Save waits while the map is on its way.
- **While it moves**, the switch waits and says *Moving to your account…*, and the mark beside the map turns, until the answer is in the page.
- **A visitor who presses *Your account*** is asked to sign in. Signed in, they press again.
- **A move cut short** (the page was closed in the middle) may leave a map written where it went and not yet let go where it was. Nothing is lost, and the map is listed once all the same. The browser remembers a move from when it is asked until it is answered (`map-styles.showcase.moving`); a move found there when the maps are read next, by the person signed in, is asked again, which finishes it: what arrived whole is not written again, the place it was in lets it go.

## Maps

**Both places are partitions of one object**, the object providing the portal (*Block map examples*), and a map is one asset of kind `map` in the partition of its place. So `ShowcaseEditorStore.js` reads and writes both through the same api of the object (`config.objectFrontend`), versions included, and the place of a map is the partition of its asset (`draft.place`).

<!--renderComp=DiagramText-->
```text
          draft.place = browser                               draft.place = account
┌──────────────────────────────────────┐        ┌──────────────────────────────────────┐
│ partition  browser  ("This browser")  │        │ partition  real  ("My maps")          │
│ assets of kind map, one per map       │        │ assets of kind map, one per map       │
│ key = the id of the draft             │        │ key = the id of the draft             │
│ kept by the storage point  browser:   │        │ kept by the storage point of the      │
│ the IndexedDB of this browser         │        │ page: the souko backend service, the  │
│                                       │        │ room map-styles of the account        │
└──────────────────────────────────────┘        └──────────────────────────────────────┘
        ▲  assetCreate when a map is made, assetWrite (a new version) at every Save  ▲
        │                                                                            │
        └──────────────  draftMove(id, place): assetPartitionMove  ──────────────────┘
               the asset with its versions, written where it goes, then let go
```

| partition | place | its storage point | bound by |
| --- | --- | --- | --- |
| `browser` | This browser | `browser`, the built-in point of react-doc that keeps a partition in the browser the page is open in | the type (`type.yaml`: `storagePoint: browser`), and the bind file of the object (`item/browser/partition.yaml`), which a built page needs ([Partitions](map-block.md#partitions)) |
| `real` | Your account | the souko backend service of the deployment, reached as the person signed in (a point of the storage type `souko.remote`; what lies there is said by `souko.yaml`: a map an entry of the type `map-styles.map`, each Save a version of it) | the page of the product (`script-page/product-page.mjs`) |

- **The store names no storage.** It asks the object how each of the two partitions is kept (`partition.storage`): kept in the browser is *this browser*; kept at a storage point the page reaches itself, for somebody, is *the account*, open while an account is acted as. A page that keeps `real` in its folders (this package served alone) has no account; a page with no partition kept in a browser keeps the maps of the browser for the visit, and says so.
- **The maps of a place follow the object.** While a place is open, its drafts are the assets of its partition as the object reads them (`placeTake`): a map written in another tab of the browser (the storage of the browser tells the other tabs) or by another page of the account is taken in, unless it has changes not saved here; one removed elsewhere leaves the list.
- `placeNew` is where a new map goes. A copy of a map (**Duplicate**) stays in the place of the map it copies.
- `moveRefusalGet(id, place)` says why a map does not move now: nobody is signed in, it is already moving, the account takes no changes now, the browser keeps nothing, or what the storage of the page says of moving its asset.
- **What a place does not take is said beside the list** (*Not kept: …*), and the map stays in the page; **Save** asks the place again.
- **The maps of a browser from before** were one list in its local storage (`map-styles.showcase.draftList`). Found there, they are made assets of the partition once, each under its id, the oldest first, and the list is removed (`legacyTake`); a map that was not taken leaves the list for the next time. Where the browser gives the page no database, they are taken for the visit and the list stays.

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
comp-mdx/portal/showcase/ShowcaseEditorStore.js   the maps of both places, their versions, and the move of one
type.yaml, .doc-page/object-frontend/{id}--Block map examples/item/browser/partition.yaml   the partition kept in the browser, and its bind
comp-mdx/portal/showcase/showcase-account.js      who is acted as; the sign-in of the page
comp-mdx/assistant/MapAssistantStore.js           the conversations of both places
script-build/public-check.mjs                     the public editor keeps in the browser, with versions, and asks nothing else
```
