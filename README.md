# map-styles

A [react-doc](https://github.com/wwf971/react-doc) package of maps drawn in styles of their own: **block maps**, grids of cells with blocks on them (rectangles and polygons, in groups), shown, selected in and edited in place, and kept as frontend objects; on them the **selection of Japanese areas** (regions, prefectures and municipalities); and **icon maps**, items with icons of their own on a map laid out to show them large and in a gallery, with a climbing log of the hundred famous mountains of Japan (日本百名山) built on them.

[![The tile map of the Japanese prefectures, with prefectures of Kanto, Chubu and Kinki selected](doc/image/map-jp-prefecture.png)](https://wwf971.github.io/map-styles/)

The package gives three things: **maps as assets** (ready-made maps of places, as plain data), **something that works out of the box** (any map as a React component in one file, or as an image) and **an environment for maps drawn in a style of one's own** (the editor in the page). They are said in full in [doc/README.md](doc/README.md#what-the-package-gives).

Its first rule: **a map is geometry, its look is given**. A map says what its objects are and where they lie; how they are drawn is given by whoever shows it ([doc/map-block.md](doc/map-block.md#a-map-is-geometry-its-look-is-given)).

**Try it:** [wwf971.github.io/map-styles](https://wwf971.github.io/map-styles/) opens on the home page of the package: its maps, its components and its editor, as demonstrations passing by under three topics. Press one to enlarge it: select in a map, download it as a React component in one file (a map or a selector, with state in React or in a MobX store), or try the editor on a copy. **Documents** in its bar leads to the doc page of the package, read-only.

The repository is the package: `doc-package.yaml` is its config, `doc/README.md` its root document. Launched as a doc page, it shows its documents and demonstrations, and its maps can be edited:

```sh
node <react-doc checkout>/main/frontend/cli/doc-cli.js dev <this folder> --port 45185
```

`npm test` runs the tests of the package (node with tsx).

`sh script-build/pages-deploy.sh` builds the page from what is committed and publishes it on the branch `gh-pages`.
