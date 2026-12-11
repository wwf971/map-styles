var e=`---
title: map-styles as a product
description: The portal Showcase served to people who sign in, with what is theirs kept for their account (their maps, the conversations of the assistant); links of an account, by which anyone uses the app as that account, reading only or reading and changing
---

# map-styles as a product

The package is published twice, and the two differ in one thing: **whether there is an account**.

| | the static site | the product |
| --- | --- | --- |
| where | GitHub Pages (\`script-build/pages-deploy.sh\`) | a remote backend of react-doc (\`product.yaml\`, \`launch-dev product map-styles …\`) |
| who | anybody, nobody signs in | people who sign in at its way in, and whoever holds a link of an account |
| the reader's maps | in the browser | **for the account**, at the storage service |
| the conversations of the assistant | in the browser | **for the account**, at the conversation service |
| the model of the assistant | asked from the page, with a key of the reader's own | asked through the conversation service, with a key the account may use there (a shared key group, a key of its own) |

The code is the same. **The page says which it is by what it declares, and each part asks the page**: the editor asks how the partition of the reader's maps is kept ([where the maps are kept](map-styles-showcase.md#where-the-maps-of-the-reader-are-kept)), the assistant whether the page has the conversation service ([where the model is asked](map-assistant.md#where-the-model-is-asked)). Nothing in the package names a backend.

<!--renderComp=DiagramText-->
\`\`\`text
the page of the product (script-page/product-page.mjs writes it)
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ .doc-page/asset-storage.yaml   a storage point \`cloud\` (the storage service), space       │
│                                \`map-styles\`, its account: the auth provider of the page   │
│ item/real/partition.yaml       the partition \`real\` (My maps) of Block map examples,      │──► the editor: place \`account\`
│                                kept at that point                                         │
│ .doc-page/service.yaml         the service subsystem, requiring the template conversation │──► the assistant: asked through it
│ the object Account             the auth provider (the user pool of the backend)           │──► the bar: who is signed in, Share
└──────────────────────────────────────────────────────────────────────────────────────────┘
\`\`\`

## The key of the app

One key names the package at every service: **\`map-styles\`** (\`comp-mdx/map-styles-app.js\`). It is what the conversations of the assistant are filed under (\`docPage\`), the app a model is asked from (a key group limited to apps answers by it), the space of the storage service the maps are kept in (\`space\` of the storage point), and the app a link of an account opens. They are one key on purpose: a link of an account opens what the account has under that key, at every service, and nothing else of the account.

## The account in the bar

On a page that has accounts the bar of the portal shows the account of the reader (\`ShowcaseAccount.jsx\`, the control of react-doc: \`AuthSessionLine\`), and, for a person signed in, **Share**.

| the reader | the bar | what they may do (\`account.access\`) |
| --- | --- | --- |
| signed in | **Share**, their name (its menu: Account…, Sign out) | \`full\` |
| holding a link that reads and changes | the name of the account, **Shared link** (its menu: Leave) | \`edit\` |
| holding a link that only reads | the name of the account, **Shared link · read only** | \`read\` |
| nobody | **Sign in** | \`none\` |

\`showcase-account.js\` reads it from the auth layer of the page (\`sessionAccessGet\`), for the auth provider of the storage point of the reader's maps (else of the backend of the conversation service). The static site has no such provider, shows nothing here, and reads as \`full\`.

## Links of an account

**Share** is the links of the reader's account for this app: an address anyone opens **without signing in, to use map-styles as that account**. Its owner says what a link gives and how long it is valid, and revokes it at any time.

| a link gives | whoever holds it |
| --- | --- |
| **Read only** | sees the maps of the account and its conversations with the assistant. Changes nothing, and asks the assistant nothing |
| **Read and change** | uses map-styles as the account does: changes its maps, makes and deletes them, and talks to the assistant with the keys the account may use here |

- **The links are the backend's**, not the package's: an *account link* of react-doc's remote backend (\`@react-doc/backend_remote/account-link/doc/README.md\`), kept by the accounts and checked by every service a request reaches. The panel is the package \`public-link\`; the page gets the link api and the address of a link from its auth layer (\`authStore.linkApiGet(providerRef, 'map-styles')\`, \`linkUrlBuild\`).
- **The address of a link** is the page's own address with the link (\`…/?auth=cognito.link&token=…\`). The product leads whoever opens it through its way in, where the link is what lets them in.
- **A link opens this app alone**: the maps in the space \`map-styles\`, the conversations filed under \`map-styles\`. Nothing else the account has at the backend, and nothing of the account itself (its name, its password, its keys, its links).
- **What a link only reads is refused by the services**, whatever the page shows. The page follows it so that nothing is offered that would be refused:

  | | signed in, or a link that reads and changes | a link that only reads |
  | --- | --- | --- |
  | the maps | *Your maps* (*Maps of {name}* through a link): made, saved, duplicated, deleted | *Maps of {name}*: listed and opened; no template, no file opened, no Duplicate, no Delete |
  | a map in the editor | Display, Select, Edit; Save, Revert | Display and Select; **Read only** in place of Save |
  | taking a map home (data, component, image) | yes | yes |
  | the assistant | conversations listed, taken up again, begun, renamed, deleted | conversations listed and read; the box is out of use and says why |

- **A link that ends while a tab uses it** (revoked, or past its time) is refused at the next request: the bar reads *Sign in · The link works no more*, what was being kept says that it was not, and the maps stay as they are in the page.
- A person signed in holds an instance of the conversation service from their first visit (\`ShowcaseAccount.jsx\` asks for it): a link makes none, and works with the one its account holds.

## Making and upgrading it

\`\`\`text
launch-dev product map-styles push [--note …]     the page made (script-page/product-page.mjs) and pushed as a version
launch-dev product map-styles make                the first time: workspace, template, deployment, product, target
launch-dev product map-styles upgrade             a later version placed
\`\`\`

What the deployment must hold first, each by its own script of the backend: the role \`product-map-styles\` (a group of the user pool), the sign-up policy \`map-styles\` (who may register, and that they get the role and \`doc-storage\`), and, for a model without a key of one's own, a key group opened to that role for the app \`map-styles\`.

\`product.yaml\` is the product as the package says it; \`product.0.yaml\` (which git ignores) holds what is of one deployment; \`page-id.yaml\` keeps the id of the account object of the page across runs.

## Files

\`\`\`text
product.yaml, product.0.yaml, page-id.yaml     the product; what is of one deployment; ids kept across runs
script-page/product-page.mjs                   the page of the product: the objects of the package with their ids,
                                               the storage point, the partition real bound to it, the service, the account
comp-mdx/map-styles-app.js                     the key of the app
comp-mdx/portal/showcase/
├── showcase-account.js                        the account the reader acts as, and what they may do
├── ShowcaseAccount.jsx                        the bar: who is signed in, Share (the links of the account)
└── ShowcaseEditorStore.js                     the maps of the reader, kept in the browser or for the account
comp-mdx/assistant/MapAssistantStore.js        the assistant: asked from the page, or through the conversation service
\`\`\`

## Not here yet

- The account control and the pages of the way in (signing in, registering) are react-doc's and have one language.
- A link is of the whole app. A link of one map is not here.
- The maps kept in a browser are not taken over when the same person signs in at the product: the two are apart.
`;export{e as default};