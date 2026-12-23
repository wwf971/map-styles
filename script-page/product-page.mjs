// Makes the doc page the PRODUCT Map styles is made of (product_make.py of the deployment service,
// @aws_oa/_doc_page_deploy/product_make.py, runs this as ../product.yaml says (page.script), pushes
// the page to a vault as a version, and makes a template and a product of it). The page is the
// portal Showcase of this package, opened by anybody: a visitor keeps what they make in their
// browser, a person who signs in also keeps it for their account (doc/map-styles-keep.md). It is made where it is pushed from, then removed: a folder OUTSIDE any git work
// tree (react-doc remote push sends what git would track), named by --out.
//
//   entry                 the packages map-styles and remote-service (by their names), aws-utils, souko,
//                         and the packages map-styles itself needs (packageDependList of its
//                         doc-package.yaml, read when the page is made); the portal Showcase opens
//                         the page (PortalDefault)
//   .doc-page/service.yaml   ONE address of a backend: the backend service subsystem of this deployment
//                         (@aws_oa/_doc_page_service), asked as the person signed in, and that the page
//                         relies on two service templates there: "conversation", through which the
//                         assistant of the editor asks a model and keeps its conversations, for the
//                         account; and "souko", the souko backend service, where the maps of an account are
//                         kept (../souko.yaml says what: doc/map-styles-keep.md). neither is required: the
//                         page opens, and the maps of the browser work, while a service is down
//   object Account        the auth provider of this deployment (the user pool)
//   storage point cloud   the souko backend service (@aws_oa/_doc_page_souko), reached through the backend service subsystem
//                         as the person signed in: a point of the storage type souko.remote, keeping its
//                         partitions in the room of the app "map-styles" of that account, and asked
//                         again whenever the page gets the focus back
//   the objects           the frontend objects of the package (Block map examples, Japanese areas,
//                         Hyakumeizan), copied with their ids: the object file, what the object provides
//                         (portal.yaml), the entry asset and the partition example ONLY, and of those
//                         only what git would commit of the checkout as it is (the files it tracks, and
//                         the new ones it does not ignore: the rule of script-build/pages-deploy.sh
//                         --worktree). the partition playground, and anything git ignores, is never read
//   partition real        of the object Block map examples ("My maps"): bound to the storage point, so
//                         it holds nothing here; each account's own maps are kept at souko
//   partition browser     of the same object ("This browser"): bound to the built-in storage point of
//                         react-doc that keeps a partition in the browser the page is open in, so it holds
//                         nothing here either; the maps of a visitor, and of whoever keeps one there, are in
//                         their own browser. the bind is written here because a built page cannot write it
//                         (react-doc: main/doc_page_impl_asset_storage.md#browser); the page of --public has
//                         this partition alone
//   documents             the documents of the package, where they are in it (doc/, and the demonstrations
//                         beside the components, comp-mdx/*/comp-*.md), of what git would commit as the
//                         objects are, and arranged by the side panel of the package
//                         (.doc-page/side-panel.yaml, minus the items whose document git ignores); the
//                         root document of the package opens them. After them, what is of this site:
//                         site.md (what this is), account.md
//
// The addresses come from the config_gen.yaml the ensure scripts of the backends wrote
// (_doc_page_service: where the subsystem is; _0_auth_cognito: the auth provider). The page is the
// same every time: the object Account is made with the id the first run recorded in ../page-id.yaml
// (productPage), and the objects of the package keep the ids they have in the package, since every
// account's maps are filed at souko under the id of the object Block map examples.
//
//   cd {react-doc}/main/frontend
//   node --import tsx --import ./src/lib/node-test-register.js {this folder}/product-page.mjs --out DIR --package-dir DIR --aws-oa DIR [--react-doc DIR]
//
//   --out DIR           the folder of the page: empty or not there yet
//   --package-dir DIR   a folder where the packages map-styles and remote-service are found by their
//                       names (links to them), as the builder finds them
//   --public            static BYOK build, with only the package and example data
//   --aws-oa DIR        the repository of the backends (product_make.py hands it)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DIR_PACKAGE, argMapRead, pageApiOpen, pageIdRead, pageIdWrite, reactDocDirGet, reactDocLoad } from './page-script-util.mjs';

const ALIAS = 'map-styles';
// the key of the app: what the conversations of the page are filed under at the conversation service
// (comp-mdx/assistant/MapAssistantStore.js: MAP_ASSISTANT_APP), and the room the storage point keeps
// its partitions in at souko (../souko.yaml: the manifest of the app there)
const APP_KEY = 'map-styles';
const PACKAGE_NAME = 'map-styles';
const TYPE_ACCOUNT = 'aws-utils.auth-cognito';
// the object Block map examples of the package: it provides the portal Showcase, and holds the maps
const OBJECT_MAPS_ID = 'w65ikqwco79';
export const PORTAL_NAME = 'showcase';
const TEMPLATE_NAME = 'conversation';
// the souko backend service of the deployment (@aws_oa/_doc_page_souko): what the storage point below keeps
// its partitions at
const TEMPLATE_SOUKO = 'souko';
const BACKEND_ID = 'cloud';
const BACKEND_TYPE = 'remote-service.subsystem';
const POINT_ID = 'cloud';
// the storage type of the package souko of react-doc: a partition is a composite of the room, a map an
// entry, a version of a map a version of that entry
const STORAGE_TYPE = 'souko.remote';
// the partition that is each account's own (type.yaml: "My maps")
const PARTITION_OWN = 'real';
// the partition whose items are files of the page: what everybody sees alike
const PARTITION_SHARED = 'example';
// the partition kept in the browser of whoever uses the page (type.yaml: "This browser"), and the
// built-in storage point and type of react-doc that keep it there
const PARTITION_BROWSER = 'browser';
const POINT_BROWSER = 'browser';
const OBJECT_DIR = '.doc-page/object-frontend';
// the documents of the package: its root document and its design documents, with the pictures they
// show (the whole folder), and the demonstrations beside the components (the documents alone)
const DOC_DIR = 'doc';
const COMP_DIR = 'comp-mdx';
const COMP_DOC_PATTERN = /\/comp-[^/]+\.mdx?$/;
const DOC_ROOT = `${DOC_DIR}/README.md`;
// the side panel of the package's own doc page, which arranges them, and the one of the page made
const SIDE_PANEL_FILE = '.doc-page/side-panel.yaml';
const SIDE_PANEL_ID = 'main';
// what is of the site, not of the package: its documents, at the root of the page
const SITE_DOC = 'site.md';
const SITE_DOC_ACCOUNT = 'account.md';
// the ids of the objects of the page, in ../page-id.yaml
const PAGE_ID_KEY = 'productPage';
// the packages the page needs that react-doc's package/ folder does not hold, by the name of their
// folder among the packages given (the links of the product)
const PACKAGE_BY_FOLDER = { [PACKAGE_NAME]: PACKAGE_NAME, 'remote-service': 'remote-service' };

const block = (object, mode) => ['<!--renderComp=ObjectFrontend-->', '```yaml', `object: frontend:${object}`, `mode: ${mode}`, '```'].join('\n');

function genRead(yaml, dirAwsOa, subName, key) {
	const file = path.join(dirAwsOa, subName, 'config_gen.yaml');
	if (!fs.existsSync(file)) throw new Error(`${file} is not there: run the ensure scripts of ${subName} first`);
	const value = (yaml.parse(fs.readFileSync(file, 'utf-8')) ?? {})[key];
	if (!value) throw new Error(`${file} has no ${key}: run the ensure scripts of ${subName} first`);
	return value;
}

// what the page is made with: { subsystemUrl, auth } of this deployment
function backendOfDeploymentRead(yaml, dirAwsOa) {
	const provider = genRead(yaml, dirAwsOa, '_0_auth_cognito', 'auth_provider');
	const auth = { region: provider.region, userPoolId: provider.userPoolId, clientId: provider.clientId, accountApiUrl: provider.accountApiUrl };
	const missing = Object.entries(auth).filter(([, one]) => !one).map(([key]) => `auth_provider.${key}`);
	if (provider.federated) auth.federated = provider.federated;
	const subsystemUrl = genRead(yaml, dirAwsOa, '_doc_page_service', 'doc_page_service').api_endpoint;
	if (!subsystemUrl) missing.push('doc_page_service.api_endpoint');
	if (missing.length) throw new Error(`missing in the config_gen.yaml of the backends: ${missing.join(', ')}`);
	return { subsystemUrl, auth };
}

// what the page takes of the package as the package says it now: the title of its own doc page, and
// the packages it needs by their names
function packageSayRead(yaml) {
	const entry = yaml.parse(fs.readFileSync(path.join(DIR_PACKAGE, '.doc-page/entry.yaml'), 'utf-8'))?.docEntry ?? {};
	const config = yaml.parse(fs.readFileSync(path.join(DIR_PACKAGE, 'doc-package.yaml'), 'utf-8')) ?? {};
	const dependNameList = (Array.isArray(config.packageDependList) ? config.packageDependList : [])
		.map((one) => (typeof one === 'string' ? one : one?.name))
		.filter((name) => typeof name === 'string' && name);
	return { title: String(entry.title || PACKAGE_NAME), titleShort: String(entry.titleShort || ''), dependNameList };
}

// the files of the package below a folder that git would commit of the checkout as it is now: the
// ones it tracks and still has, and the new ones it does not ignore (script-build/pages-deploy.sh
// --worktree builds the static page of the same). paths from the folder of the package, with "/"
function packageFileListRead(dirRel) {
	const done = spawnSync('git', ['-C', DIR_PACKAGE, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', dirRel], { encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 });
	if (done.status !== 0) throw new Error(`${DIR_PACKAGE}: git did not list its files (${String(done.stderr || done.error?.message || '').trim()}): the page is made from a checkout of the package, of what git would commit of it`);
	return [...new Set(done.stdout.split('\0').filter(Boolean))].filter((file) => fs.existsSync(path.join(DIR_PACKAGE, file)));
}

// an object folder of the package copied: object.yaml, portal.yaml, its entry asset and the one
// partition of files, each file only when it is in fileList. nothing else of the folder is opened
function objectCopy(yaml, fileList, folder, dirOut) {
	const dirRel = `${OBJECT_DIR}/${folder}`;
	const meta = yaml.parse(fs.readFileSync(path.join(DIR_PACKAGE, dirRel, 'object.yaml'), 'utf-8')) ?? {};
	// a file of the folder as its parts below it: [object.yaml], [item, {entry}, item.yaml], …
	const partListOf = (file) => (file.startsWith(`${dirRel}/`) ? file.slice(dirRel.length + 1).split('/') : []);
	const isOfEntry = (partList) => partList[0] === 'item' && partList.length > 2 && partList[1].split('--')[0] === String(meta.entry);
	const isCopied = (partList) => {
		if (partList.length === 1) return partList[0] === 'object.yaml' || partList[0] === 'portal.yaml';
		return isOfEntry(partList) || (partList[0] === 'item' && partList.length > 2 && partList[1] === PARTITION_SHARED);
	};
	const copiedList = fileList.filter((file) => isCopied(partListOf(file)));
	for (const file of copiedList) {
		fs.mkdirSync(path.dirname(path.join(dirOut, file)), { recursive: true });
		fs.copyFileSync(path.join(DIR_PACKAGE, file), path.join(dirOut, file));
	}
	// the type and the name of the object, from the head of its entry asset
	const entryItemFile = copiedList.find((file) => {
		const partList = partListOf(file);
		return isOfEntry(partList) && partList.length === 3 && partList[2] === 'item.yaml';
	});
	if (!entryItemFile) throw new Error(`${path.join(DIR_PACKAGE, dirRel)}: its entry asset ${meta.entry} is not among the files git would commit`);
	const item = yaml.parse(fs.readFileSync(path.join(DIR_PACKAGE, entryItemFile), 'utf-8'));
	const head = yaml.parse(fs.readFileSync(path.join(DIR_PACKAGE, path.dirname(entryItemFile), `${item.versionIdHead}.${item.fileExt || 'yaml'}`), 'utf-8'));
	return { id: String(meta.id), typeId: String(head.type), name: String(head.name), folder, fileCount: copiedList.length };
}

// the documents of the package copied to the same places in the page, so that every path of the side
// panel of the package (~map-styles/doc/…) and every link between them holds as it is: the files of
// doc/ and the demonstrations of comp-mdx/, each only when git would commit it
function documentCopy(dirOut) {
	const fileList = [...packageFileListRead(DOC_DIR), ...packageFileListRead(COMP_DIR).filter((file) => COMP_DOC_PATTERN.test(file))];
	for (const file of fileList) {
		fs.mkdirSync(path.dirname(path.join(dirOut, file)), { recursive: true });
		fs.copyFileSync(path.join(DIR_PACKAGE, file), path.join(dirOut, file));
	}
	return fileList;
}

// the side panel of the page: the one of the package, with the items whose document was not copied
// left out (a document git ignores: the playground), and what is of the site after them. the items
// of the site join the items under the root of the package's side panel, so the root stays alone
// and its items are shown at the top
function sidePanelWrite(yaml, dirOut, docFileList, siteItemList) {
	const file = path.join(DIR_PACKAGE, SIDE_PANEL_FILE);
	const tree = yaml.parse(fs.readFileSync(file, 'utf-8'))?.sidePanelById?.[SIDE_PANEL_ID]?.tree;
	if (!Array.isArray(tree)) throw new Error(`${file}: no side panel ${SIDE_PANEL_ID} with a tree, to arrange the documents of the package by`);
	const docFileSet = new Set(docFileList);
	const leftOutList = [];
	let docCount = 0;
	// an item, or null when it is left out: its document is not in the page, or it is a folder of
	// its own (no document) that kept none of its items
	const itemKeep = (item) => {
		if (!item || typeof item !== 'object') return item;
		if (typeof item.doc === 'string') {
			if (!item.doc.startsWith(`~${ALIAS}/`) || !docFileSet.has(item.doc.slice(ALIAS.length + 2))) {
				leftOutList.push(item.doc);
				return null;
			}
			docCount += 1;
		}
		if (!Array.isArray(item.children)) return item;
		const children = item.children.map(itemKeep).filter(Boolean);
		if (children.length === 0 && typeof item.doc !== 'string') return null;
		return { ...item, children };
	};
	const treeKept = tree.map(itemKeep).filter(Boolean);
	if (docCount === 0) throw new Error(`${file}: none of its documents is among the files git would commit of ${DOC_DIR}/ and ${COMP_DIR}/ (they are named ~${ALIAS}/…)`);
	const isOneRoot = treeKept.length === 1 && Array.isArray(treeKept[0].children);
	const treeWhole = isOneRoot ? [{ ...treeKept[0], children: [...treeKept[0].children, ...siteItemList] }] : [...treeKept, ...siteItemList];
	fs.writeFileSync(path.join(dirOut, SIDE_PANEL_FILE), [
		`# The side panel of the page: the side panel of the package ${PACKAGE_NAME} (its ${SIDE_PANEL_FILE}), which arranges`,
		'# its documents, then what is of this site. Written by script-page/product-page.mjs of the package.',
		yaml.stringify({ sidePanelById: { [SIDE_PANEL_ID]: { tree: treeWhole } } }),
	].join('\n'));
	return { docCount, leftOutList };
}

// the items of the site, after a line of their own
const siteItemListGet = (isAccount) => [
	{ separator: 'This site' },
	{ id: 'site', doc: `~${ALIAS}/${SITE_DOC}`, text: 'About this site' },
	...(isAccount ? [{ id: 'site-account', doc: `~${ALIAS}/${SITE_DOC_ACCOUNT}`, text: 'Account' }] : []),
];

// the partitions a type of the package declares itself (type.yaml: partitionList), by their ids
function typePartitionIdListRead(yaml, typeId) {
	const typeList = yaml.parse(fs.readFileSync(path.join(DIR_PACKAGE, 'type.yaml'), 'utf-8'))?.typeList ?? [];
	return (typeList.find((one) => one?.id === typeId)?.partitionList ?? []).map((one) => String(one?.id ?? ''));
}

// a partition of an object of the page bound to a storage point: all its folder holds is the bind
function partitionBindWrite(dirOut, object, partition, pointId, typeId) {
	const dir = path.join(dirOut, OBJECT_DIR, object.folder, 'item', partition);
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, 'partition.yaml'), [
		`storagePoint: ${pointId}`, `storageType: ${typeId}`, `owner: { ref: frontend:${object.id}, typeId: ${object.typeId} }`, `partition: ${partition}`, '',
	].join('\n'));
}

// the partition of the maps kept in the browser, of the object providing the portal: bound to the
// built-in storage point of react-doc, so that the built page reads and writes it in the browser
// of whoever opens it
function browserBindWrite(yaml, dirOut, maps) {
	if (!typePartitionIdListRead(yaml, maps.typeId).includes(PARTITION_BROWSER)) throw new Error(`${path.join(DIR_PACKAGE, 'type.yaml')}: the type ${maps.typeId} declares no partition ${PARTITION_BROWSER} (partitionList), where the maps of a browser are kept`);
	partitionBindWrite(dirOut, maps, PARTITION_BROWSER, POINT_BROWSER, POINT_BROWSER);
}

async function main() {
	const argMap = argMapRead(process.argv.slice(2));
	if (typeof argMap.out !== 'string' || typeof argMap['package-dir'] !== 'string') throw new Error(`give --out DIR (the folder of the page) and --package-dir DIR (where ${Object.keys(PACKAGE_BY_FOLDER).join(' and ')} are found by their names)`);
	const dirReactDoc = reactDocDirGet(argMap);
	const reactDoc = await reactDocLoad(dirReactDoc);
	const { yaml } = reactDoc;
	const dirOut = path.resolve(argMap.out);
	if (dirOut === DIR_PACKAGE || dirOut.startsWith(DIR_PACKAGE + path.sep)) throw new Error(`${dirOut}: the page is made outside the package, never in it`);
	const dirMeta = path.join(dirOut, '.doc-page');
	if (fs.existsSync(dirMeta)) throw new Error(`${dirOut} holds a doc page already: name another folder, or remove it first`);
	const dirPackageSearch = path.resolve(argMap['package-dir']);
	const isPublic = argMap.public === true;
	const packages = isPublic ? { [PACKAGE_NAME]: PACKAGE_NAME } : PACKAGE_BY_FOLDER;
	for (const [folder, name] of Object.entries(packages)) {
		const file = path.join(dirPackageSearch, folder, 'doc-package.yaml');
		if (!fs.existsSync(file) || yaml.parse(fs.readFileSync(file, 'utf-8'))?.name !== name) throw new Error(`${dirPackageSearch}: no package ${name} in it (as the folder ${folder})`);
	}
	const packageSay = packageSayRead(yaml);
	// the objects of the package, each by its object.yaml, among the files git would commit
	const fileList = packageFileListRead(OBJECT_DIR);
	const folderList = fileList.filter((file) => file.split('/').length === 4 && file.endsWith('/object.yaml')).map((file) => file.split('/')[2]);
	// Start with a fresh page. Without service and account declarations MapAssistantStore
	// uses claudeDirectHarness and the editor saves maps in the browser.
	if (isPublic) {
		if (fs.existsSync(dirOut) && fs.readdirSync(dirOut).length) throw new Error('The public page needs an empty output directory');
		const objects = folderList.map(folder => objectCopy(yaml, fileList, folder, dirOut));
		if (!objects.some(o => o.id === OBJECT_MAPS_ID) || objects.some(o => o.typeId === TYPE_ACCOUNT)) {
			throw new Error('Expected the public example maps without an account');
		}
		// the one place the public page keeps a map in: the browser of whoever opens it
		browserBindWrite(yaml, dirOut, objects.find(o => o.id === OBJECT_MAPS_ID));
		fs.writeFileSync(path.join(dirMeta, 'entry.yaml'), yaml.stringify({
			docEntry: { title: packageSay.title, homeDoc: `~${ALIAS}/${DOC_ROOT}` },
			packageList: [PACKAGE_NAME, ...packageSay.dependNameList].map(name => ({ name })),
			source: [{ action: 'addFolder', alias: ALIAS, path: '..', collect: 'recursive' }],
			sidePanelById: { [SIDE_PANEL_ID]: { file: './side-panel.yaml' } },
			config: { PortalDefault: 'frontend:' + OBJECT_MAPS_ID + '/' + PORTAL_NAME },
		}));
		const documentSay = sidePanelWrite(yaml, dirOut, documentCopy(dirOut), siteItemListGet(false));
		fs.writeFileSync(path.join(dirOut, SITE_DOC), [
			'# About this site',
			'',
			'Create and export maps without signing in. Your maps and chats stay in this browser.',
			'The optional assistant sends your prompts, attachments and map data directly to Anthropic using your own Claude API key. Usage is billed to that key.',
			'',
		].join('\n'));
		process.stdout.write(`made ${dirOut}: ${objects.map((one) => `${one.name} frontend:${one.id}`).join(', ')}; ${documentSay.docCount} documents of the package in the side panel${documentSay.leftOutList.length ? ` (left out: ${documentSay.leftOutList.join(', ')})` : ''}\n`);
		return;
	}
	if (typeof argMap['aws-oa'] !== 'string') throw new Error('give --aws-oa DIR: the repository of the backends whose addresses the page names');
	const backend = backendOfDeploymentRead(yaml, path.resolve(argMap['aws-oa']));
	const idKept = pageIdRead(yaml, PAGE_ID_KEY);

	fs.mkdirSync(dirMeta, { recursive: true });
	// the entry names the package map-styles (and what it needs) once its objects are copied: the
	// object Account is made first, by a page of the packages of the backends alone
	const packageNameList = (isWhole) => [...new Set([...(isWhole ? [PACKAGE_NAME] : []), 'remote-service', 'aws-utils', 'souko', ...(isWhole ? packageSay.dependNameList : [])])];
	const entryWrite = (isWhole) => fs.writeFileSync(path.join(dirMeta, 'entry.yaml'), [
		'# The doc page Map styles (map-styles: product.yaml): the portal Showcase of the package, for whoever',
		'# signs in, with their own maps and the conversations of the assistant kept for their account. Made by',
		'# script-page/product-page.mjs of map-styles.',
		'docEntry:',
		`  title: ${JSON.stringify(packageSay.title)}`,
		...(packageSay.titleShort ? [`  titleShort: ${JSON.stringify(packageSay.titleShort)}`] : []),
		// the documents open on the root document of the package, once the page holds it
		`  homeDoc: ~${ALIAS}/${isWhole ? DOC_ROOT : SITE_DOC}`,
		'# map-styles: the objects of the maps and the portal Showcase; remote-service: the type of the service',
		'# backend the page names (service.yaml); aws-utils: the auth kind cognito; souko: the storage type of the',
		'# point cloud (asset-storage.yaml); the others: what map-styles itself needs (packageDependList of its',
		'# doc-package.yaml)',
		'packageList:',
		...packageNameList(isWhole).map((name) => `  - name: ${name}`),
		'source:',
		'  - action: addFolder',
		`    alias: ${ALIAS}`,
		'    path: ..',
		'    collect: recursive',
		'# the documents of the package as its own side panel arranges them, then what is of this site',
		'sidePanelById:',
		`  ${SIDE_PANEL_ID}:`,
		...(isWhole ? ['    file: ./side-panel.yaml'] : [
			'    tree:',
			`      - doc: ~${ALIAS}/${SITE_DOC}`,
			'        text: About this site',
			`      - doc: ~${ALIAS}/${SITE_DOC_ACCOUNT}`,
			'        text: Account',
		]),
		...(isWhole ? [
			'# the address of the site opens the portal Showcase of the object Block map examples; a link to a',
			'# document still opens the document',
			'config:',
			`  PortalDefault: frontend:${OBJECT_MAPS_ID}/${PORTAL_NAME}`,
		] : []),
		'',
	].join('\n'));
	entryWrite(false);
	const serviceWrite = (providerRef) => fs.writeFileSync(path.join(dirMeta, 'service.yaml'), [
		'# The service backends of this doc page, and the services it relies on',
		'# (@react-doc/main/doc_page_impl_service_dashboard.md#service-backends-of-a-page).',
		'#',
		`# ${BACKEND_ID}: the backend service subsystem of this deployment, asked as the person signed in. it is the one`,
		'# address of a backend this page knows: the conversation service and souko are asked there, each by',
		'# the name of its template, and the subsystem carries the call to whoever provides it.',
		'backendList:',
		`  - id: ${BACKEND_ID}`,
		`    type: ${BACKEND_TYPE}`,
		'    label: Cloud',
		`    config: { url: ${JSON.stringify(backend.subsystemUrl)} }`,
		`    auth: { provider: ${JSON.stringify(providerRef)} }`,
		'# not required: the maps and the editor work without it, so the page opens while the service is down',
		'requireList:',
		`  - template: ${TEMPLATE_NAME}`,
		`    backend: ${BACKEND_ID}`,
		'    isRequired: false',
		`    note: the model the assistant of the editor asks, and its conversations, kept for the account signed in (filed under the app ${APP_KEY})`,
		`  - template: ${TEMPLATE_SOUKO}`,
		`    backend: ${BACKEND_ID}`,
		'    isRequired: false',
		`    note: where the maps of the account signed in are kept (the storage point ${POINT_ID} asks it, in the room of the app ${APP_KEY})`,
		'',
	].join('\n'));
	const storageFileWrite = (providerRef) => fs.writeFileSync(path.join(dirMeta, 'asset-storage.yaml'), [
		'# The storage points of this doc page (@react-doc/main/doc_page_impl_asset_storage.md#declaring-storage-points).',
		`# The partition "${PARTITION_OWN}" (My maps) of the object Block map examples is bound to the point below: what a`,
		'# person draws there is kept at the souko backend service of this deployment, for their account.',
		'storagePointList:',
		'  # souko, asked by the page through the backend service subsystem (url) as the person signed in, in the',
		`  # room of the app (${APP_KEY}) of their account. the page asks it again whenever it gets the focus back,`,
		'  # so a map saved in another tab or on another device shows when the person returns',
		`  - id: ${POINT_ID}`,
		`    type: ${STORAGE_TYPE}`,
		'    label: Cloud',
		`    config: { url: ${JSON.stringify(backend.subsystemUrl)}, app: ${APP_KEY}, isRefreshedOnFocus: true }`,
		`    auth: { provider: ${JSON.stringify(providerRef)} }`,
		'',
	].join('\n'));
	storageFileWrite('frontend:0');
	serviceWrite('frontend:0');
	let idAccount = '';
	const api = pageApiOpen(reactDoc, dirOut, dirReactDoc, { packageSearchDirList: [dirPackageSearch] });
	try {
		const created = await api.request('object-frontend/create', {
			docPageAlias: api.docPageAlias, typeId: TYPE_ACCOUNT, name: 'Account', description: 'signs people in with the Cognito user pool of this deployment', ...(idKept.accountObjectId ? { id: idKept.accountObjectId } : {}),
		});
		idAccount = created.id;
		await api.request('object-frontend/meta/set', { id: idAccount, metadata: { auth: backend.auth } });
	} finally {
		api.close();
	}
	storageFileWrite(`frontend:${idAccount}`);
	serviceWrite(`frontend:${idAccount}`);

	const objectList = folderList.map((folder) => objectCopy(yaml, fileList, folder, dirOut));
	const maps = objectList.find((one) => one.id === OBJECT_MAPS_ID);
	if (!maps) throw new Error(`${path.join(DIR_PACKAGE, OBJECT_DIR)}: the object ${OBJECT_MAPS_ID} (Block map examples, which provides the portal ${PORTAL_NAME}) is not among the files git would commit`);
	if (!typePartitionIdListRead(yaml, maps.typeId).includes(PARTITION_OWN)) throw new Error(`${path.join(DIR_PACKAGE, 'type.yaml')}: the type ${maps.typeId} declares no partition ${PARTITION_OWN} (partitionList), where each account's own maps are kept`);
	// its own partition, bound to the storage point: all its folder holds is the bind
	partitionBindWrite(dirOut, maps, PARTITION_OWN, POINT_ID, STORAGE_TYPE);
	// and the partition of the maps kept in the browser, for a visitor and beside the account's
	browserBindWrite(yaml, dirOut, maps);
	const documentSay = sidePanelWrite(yaml, dirOut, documentCopy(dirOut), siteItemListGet(true));
	entryWrite(true);
	if (pageIdWrite(yaml, PAGE_ID_KEY, { accountObjectId: idAccount })) process.stdout.write(`the id of the object Account recorded in page-id.yaml (${PAGE_ID_KEY})\n`);

	fs.writeFileSync(path.join(dirOut, SITE_DOC), [
		'# About this site',
		'',
		'Maps drawn in styles of their own: look at the maps of the demonstration, select in them, take one home as a single file, and draw your own in the editor.',
		'',
		'- **The maps of the demonstration** are files of this page, the same for everybody.',
		'- **Without signing in**, the maps you draw and your conversations with the assistant are kept in your browser, and the assistant is asked with a key of your own.',
		`- **Signed in, your own maps** also have a partition of their own, **My maps** of the object Block map examples, kept at the souko backend service of this site for your account: the same on every device you sign in on, each Save a version you can go back to. A map moves from your browser to your account and back.`,
		'- **The assistant** of the editor asks a language model through the conversation service of this site for a conversation kept for your account, and its conversations are kept there.',
		'',
		block(idAccount, 'session'),
		'',
	].join('\n'));
	fs.writeFileSync(path.join(dirOut, SITE_DOC_ACCOUNT), [
		'# Account',
		'',
		'Who is signed in, the password, the authenticator app. Your maps and the conversations of the assistant are kept for the account signed in, and for nobody else.',
		'',
		block(idAccount, 'session'),
		'',
	].join('\n'));

	// the page read once more, whole, as the development server reads it: nothing of its objects
	// said to be wrong, every object found, and the partition of the account's maps bound to the point
	const apiWhole = pageApiOpen(reactDoc, dirOut, dirReactDoc, { packageSearchDirList: [dirPackageSearch] });
	try {
		const docPageReadList = (await apiWhole.objectConfigGet()).docPageList;
		const problemList = docPageReadList.flatMap((docPage) => docPage.problemList ?? []);
		if (problemList.length) throw new Error(`the page made has objects that do not read: ${problemList.join('; ')}`);
		const objectReadList = docPageReadList.flatMap((docPage) => docPage.objectList ?? []);
		for (const object of [{ id: idAccount, name: 'Account' }, ...objectList]) {
			if (!objectReadList.some((one) => one.id === object.id)) throw new Error(`the page made does not read its object ${object.name} (frontend:${object.id})`);
		}
		const bindOf = (partition) => objectReadList.find((one) => one.id === maps.id).partitionStorageList?.find((one) => one.partition === partition);
		for (const [partition, pointId] of [[PARTITION_OWN, POINT_ID], [PARTITION_BROWSER, POINT_BROWSER]]) {
			const bind = bindOf(partition);
			if (bind?.pointId !== pointId || bind.unavailableReason) throw new Error(`the partition ${partition} of ${maps.name} is not bound to the storage point ${pointId}${bind?.unavailableReason ? `: ${bind.unavailableReason}` : ''}`);
		}
	} finally {
		apiWhole.close();
	}
	process.stdout.write(`made ${dirOut}: the account frontend:${idAccount}, ${objectList.map((one) => `${one.name} frontend:${one.id} (${one.typeId}, ${one.fileCount} files)`).join(', ')}; the partition ${PARTITION_OWN} of ${maps.name} bound to the storage point ${POINT_ID} (${STORAGE_TYPE}, the room of the app ${APP_KEY}), its partition ${PARTITION_BROWSER} kept in the browser; opened by frontend:${OBJECT_MAPS_ID}/${PORTAL_NAME}; ${documentSay.docCount} documents of the package in the side panel${documentSay.leftOutList.length ? ` (left out: ${documentSay.leftOutList.join(', ')})` : ''}\n`);
}

main().catch((error) => {
	process.stderr.write(`${error.message}\n`);
	process.exitCode = 1;
});
