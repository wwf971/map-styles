---
title: map-styles as a product
description: The portal Showcase served to people who sign in, with what is theirs kept for their account (their maps, the conversations of the assistant); links of an account, by which anyone uses the app as that account, reading only or reading and changing
---

# map-styles as a product

The [public editor](https://map-styles.public.mesospharo.link/) has no accounts: everything is kept in the browser. The [product](https://map-styles.mesospharo.link/) opens without signing in too, and works the same way for a visitor; a person who signs in there also has an account to keep things for, and shared AI keys.

| | the static site | the product |
| --- | --- | --- |
| where | Public site (`script-build/public-build.sh`) and GitHub Pages (`script-build/pages-deploy.sh`) | a remote backend of react-doc (`product.yaml`, `launch-dev product map-styles …`) |
| who | anybody, nobody signs in | anybody (`audience: public` of `product.yaml`); people who sign in, in the page or at its way in; whoever holds a link of an account |
| the reader's maps | in the browser | in the browser for a visitor; **for the account** of a person signed in, at the souko backend service, beside those of the browser |
| the conversations of the assistant | in the browser | in the browser for a visitor; **for the account** of a person signed in, at the conversation service, beside those of the browser |
| the model of the assistant | asked from the page, with a key of the reader's own | for a conversation kept in the browser, the same; for one kept for the account, asked through the conversation service, with a key the account may use there (a shared key group, a key of its own) |

Every map and every conversation says where it is kept, and a person signed in moves one from the browser to the account and back ([Where the reader's things are kept](map-styles-keep.md)).

The code is the same. **The page says which it is by what it declares, and each part asks the page**: the editor asks how the partition of the reader's maps is kept ([where the maps are kept](map-styles-showcase.md#where-the-maps-of-the-reader-are-kept)), the assistant whether the page has the conversation service ([where the model is asked](map-assistant.md#where-the-model-is-asked)). Nothing in the package names a backend.

<!--renderComp=DiagramText-->
```text
the page of the product (script-page/product-page.mjs writes it)
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ .doc-page/asset-storage.yaml   a storage point `cloud` (the souko backend service),       │
│                                room `map-styles`, its account: the auth provider of the   │
│                                page                                                       │
│ item/real/partition.yaml       the partition `real` (My maps) of Block map examples,      │──► the editor: place `account`
│                                kept at that point                                         │
│ .doc-page/service.yaml         the service subsystem, relying on the templates            │──► the assistant: asked through it
│                                conversation and souko                                     │
│ the object Account             the auth provider (the user pool of the backend)           │──► the bar: who is signed in, Share
│ doc/, comp-mdx/*/comp-*.md     the documents of the package, and its side panel           │──► Documents, in the bar
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

## The key of the app

One key names the package at every service: **`map-styles`** (`comp-mdx/map-styles-app.js`). It is what the conversations of the assistant are filed under (`docPage`), the app a model is asked from (a key group limited to apps answers by it), the room of souko the maps are kept in (`app` of the storage point, and of the manifest `souko.yaml`), and the app a link of an account opens. They are one key on purpose: a link of an account opens what the account has under that key, at every service, and nothing else of the account.

## The account in the bar

On a page that has accounts the bar of the portal shows the account of the reader (`ShowcaseAccount.jsx`, the control of react-doc: `AuthSessionLine`), and, for a person signed in, **Share**.

| the reader | the bar | what they may do (`account.access`) |
| --- | --- | --- |
| signed in | **Share**, their name (its menu: Account…, Sign out) | `full` |
| holding a link that reads and changes | the name of the account, **Shared link** (its menu: Leave) | `edit` |
| holding a link that only reads | the name of the account, **Shared link · read only** | `read` |
| nobody (a visitor) | **Sign in**: the sign-in of the page, in place, under the sign-up policy of the product | `none`: what is made is kept in this browser |

`showcase-account.js` reads it from the auth layer of the page (`sessionAccessGet`), for the auth provider of the storage point of the reader's maps (else of the backend of the conversation service). The static site has no such provider, shows nothing here, and reads as `full`.

**An account signed in takes what the sign-up policy of the product gives, once in a browser** (`MAP_STYLES_POLICY` of `map-styles-app.js`, `authStore.policyTake`): the role of the product and a space for its maps. A person who signs in at the way in (`/signin`, `/join`) has them already; one who signs in in the page with an account made elsewhere at the same backend gets them here.

## Links of an account

**Share** is the links of the reader's account for this app: an address anyone opens **without signing in, to use map-styles as that account**. Its owner says what a link gives and how long it is valid, and revokes it at any time.

| a link gives | whoever holds it |
| --- | --- |
| **Read only** | sees the maps of the account and its conversations with the assistant. Changes nothing, and asks the assistant nothing |
| **Read and change** | uses map-styles as the account does: changes its maps, makes and deletes them, and talks to the assistant with the keys the account may use here |

- **The links are the backend's**, not the package's: an *account link* of react-doc's remote backend (`@react-doc/backend_remote/account-link/doc/README.md`), kept by the accounts and checked by every service a request reaches. The panel is the package `public-link`; the page gets the link api and the address of a link from its auth layer (`authStore.linkApiGet(providerRef, 'map-styles')`, `linkUrlBuild`).
- **The address of a link** is the page's own address with the link (`…/?auth=cognito.link&token=…`). The product leads whoever opens it through its way in, where the link is what lets them in.
- **A link opens this app alone**: the maps in the room `map-styles`, the conversations filed under `map-styles`. Nothing else the account has at the backend, and nothing of the account itself (its name, its password, its keys, its links).
- **What a link only reads is refused by the services**, whatever the page shows. The page follows it so that nothing is offered that would be refused:

  | | signed in, or a link that reads and changes | a link that only reads |
  | --- | --- | --- |
  | the maps | *Your maps* (*Maps of {name}* through a link): made, saved, duplicated, deleted | *Maps of {name}*: listed and opened; no template, no file opened, no Duplicate, no Delete |
  | a map in the editor | Display, Select, Edit; Save, Revert | Display and Select; **Read only** in place of Save |
  | taking a map home (data, component, image) | yes | yes |
  | the assistant | conversations listed, taken up again, begun, renamed, deleted | conversations listed and read; the box is out of use and says why |

- **A link that ends while a tab uses it** (revoked, or past its time) is refused at the next request: the bar reads *Sign in · The link works no more*, what was being kept says that it was not, and the maps stay as they are in the page.
- A person signed in holds an instance of the conversation service from their first visit (`ShowcaseAccount.jsx` asks for it): a link makes none, and works with the one its account holds.

## Public editor

Open **Editor → Assistant → Key → Paste a key** to use your own Claude API key. The assistant sends the prompt, attachments and map data directly to Anthropic. Maps and conversations are stored in this browser. Export maps before clearing site data or changing devices. Drawing and exporting work without a key.

The public build uses `script-page/product-page.mjs --public` to copy the example maps and the documents of the package to a fresh page. It declares no account, service or remote storage point. The static editor therefore uses the direct Claude harness. Its CloudFront policy restricts network connections to the site and the Claude API.

The separate CloudFormation stack `map-styles-public` owns the private origin, distribution, exact-host certificate and DNS aliases. The account product keeps its own deployment and certificate. Use the aws_oa Python environment and run from the package root. Provision once and again when the stack template changes.

```sh
python3 script-build/public-deploy.py --provision
```

For a release, build from the current checkout into a fresh folder. Publishing runs the browser test first and uploads the entry point after its assets. The last command repeats the test on the live hostname. The test uses an isolated browser and intercepts the dummy key request before it reaches the provider.

```sh
out=$(mktemp -d)
sh script-build/public-build.sh "$out"
python3 script-build/public-deploy.py --publish "$out"
node script-build/public-check.mjs
```

## The documents of the pages

**Documents** in the bar of the portal opens the documents of the package: the same ones, arranged the same, on GitHub Pages, on the public site and in the product. A document is written once, in the package, where it is (`doc/`, and each demonstration beside its components).

| the page | where its documents come from |
| --- | --- |
| GitHub Pages | the package built alone: its own doc page (`.doc-page/entry.yaml`, `side-panel.yaml`) |
| the public site, the product | a page the script makes (`script-page/product-page.mjs`): the documents copied to the places they have in the package, and its side panel written from the side panel of the package |

The script copies what git would commit of `doc/` and of the demonstrations (`comp-mdx/*/comp-*.md`), as it copies the objects, so every path of the side panel (`~map-styles/doc/…`) and every link between two documents holds as it is written. An item whose document is not among them is left out with what is under it (the playground, which git ignores), and the script says which. After the documents of the package stands what is of the site alone: *About this site* (`site.md`: where things are kept, how the assistant is asked), and in the product *Account* (who is signed in). The documents open on the overview (`doc/README.md`).

**The product keeps its documents beside its portal** by `portal.isDocShown: true` of `product.yaml`. A product shows one portal and hides the rest of its page, its documents included, unless its spec says so (`@aws_oa/_doc_page_deploy/doc_page_deploy_impl.md`); with the key, the address still opens the portal, no switcher is drawn, and the documents have the way back to the app in the place of their title. The static pages hide nothing.

Adding a document to a published page is therefore adding it to the package: the file in `doc/`, its item in `.doc-page/side-panel.yaml`, its line in [the overview](README.md#the-documents).

## Making and upgrading it

```text
launch-dev product map-styles push [--note …]     the page made (script-page/product-page.mjs) and pushed as a version
launch-dev product map-styles make                the first time: workspace, template, deployment, product, target
launch-dev product map-styles upgrade             a later version placed
```

What the deployment must hold first, each by its own script of the backend: the role `product-map-styles` (a group of the user pool), the sign-up policy `map-styles` (who may register, and that they get the role and `doc-storage`, the role souko is open to), the manifest of the app registered at souko (`launch-dev souko map-styles register`, from `souko.yaml`), and, for a model without a key of one's own, a key group opened to that role for the app `map-styles`.

`product.yaml` is the product as the package says it; `product.0.yaml` (which git ignores) holds what is of one deployment; `page-id.yaml` keeps the id of the account object of the page across runs.

## Files

```text
product.yaml, product.0.yaml, page-id.yaml     the product; what is of one deployment; ids kept across runs
script-page/product-page.mjs                   the page of the product: the objects of the package with their ids,
                                               the storage point, the partition real bound to it, the service, the account,
                                               the documents of the package and their side panel
.doc-page/side-panel.yaml                      how the documents are arranged, in every page that shows them
comp-mdx/map-styles-app.js                     the key of the app
comp-mdx/portal/showcase/
├── showcase-account.js                        the account the reader acts as, and what they may do
├── ShowcaseAccount.jsx                        the bar: who is signed in, Share (the links of the account)
└── ShowcaseEditorStore.js                     the maps of the reader, kept in the browser or for the account
comp-mdx/assistant/MapAssistantStore.js        the assistant: asked from the page, or through the conversation service
```

## Not here yet

- The account control and the pages of the way in (signing in, registering) are react-doc's and have one language.
- A link is of the whole app. A link of one map is not here.
- A person signed in moves things one at a time. Moving everything a browser keeps to the account at once is not here.
- A confirmation link of a registration leads back to a way in of the deployment's own address only (`return_url_pattern_list` of the accounts): one made at the product's own domain leads to the management center, where the address is confirmed all the same.
