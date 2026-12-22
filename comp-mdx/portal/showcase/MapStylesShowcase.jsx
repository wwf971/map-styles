import { useEffect, useMemo, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useDocStores } from '@wwf971/react-doc';
import { SegmentedControl } from '@wwf971/react-comp-misc';
import { GalleryHorizontal, LayoutGrid } from 'lucide-react';
import { mapStylesLanguage, t, tData } from '../../i18n/map-styles-i18n.js';
import { MapStylesLanguageSwitch } from '../../i18n/MapStylesLanguageSwitch.jsx';
import { MapAssistantToggle } from '../../assistant/MapAssistant.jsx';
import { MapAssistantStore } from '../../assistant/MapAssistantStore.js';
import { mapAssistantHostShowcaseBuild } from '../../assistant/map-assistant-host-showcase.js';
import { demoMapChoiceListGet, demoMapRead } from './showcase-map.js';
import { showcaseAtBuild, showcaseAtRead, showcasePlanRead } from './showcase-plan.js';
import { ShowcaseAccount } from './ShowcaseAccount.jsx';
import { showcaseAccountBuild } from './showcase-account.js';
import { ShowcaseEditor } from './ShowcaseEditor.jsx';
import { ShowcaseEditorStore } from './ShowcaseEditorStore.js';
import { ShowcaseStage } from './ShowcaseStage.jsx';
import { ShowcaseStore } from './ShowcaseStore.js';
import './MapStylesShowcase.css';

// The portal Showcase (doc/map-styles-showcase.md): the home page of the package, as a product has
// one. It says what the package gives under three topics, and under each topic shows it: the
// demonstrations stand side by side and pass by on their own, one in the middle at a time; a
// press on the one in the middle enlarges it, and the passing stops while it is worked with.
//
//   ┌──────────────────────────────────────────────────────────────────────────┐
//   │ ▦ map-styles                                        Documents   GitHub ↗ │  the bar
//   │              Maps drawn in styles of their own                           │  the head
//   │              [ Maps | Components | Studio ]          [ Ring | Grid ]     │  the topics, the view
//   │              what the topic gives, in a sentence                         │
//   │     ┌──────┐   ┌══════════════════┐   ┌──────┐                           │  the stage: the
//   │     │      │   ║   the one in     ║   │      │                           │  demonstrations,
//   │     └──────┘   ║   the middle     ║   └──────┘                           │  passing by
//   │                ╚══════════════════╝                                      │
//   │                    ‹  ●━━ ● ● ●  ›                                       │  where it is
//   └──────────────────────────────────────────────────────────────────────────┘
//
// The whole page is one window high on a desktop: nothing is scrolled to. Everything shown is data
// of the portal (param, in portal.yaml of the object providing it): showcase-plan.js reads it.
//
//   param.title, param.text   the head of the page (byLanguage: its words in another language)
//   param.topicList           the topics and their demonstrations
//   param.linkList            links of the bar leading elsewhere: [{ label, url }]
//
// The demonstrations of a topic stand on a ring, or, the reader's other choice, all at once in a grid
// (the switch Ring | Grid at the right of the topics, ShowcaseStage.jsx); the choice is remembered.
//
// A topic of kind editor is no ring: it is the editor (ShowcaseEditor.jsx), where the reader makes
// maps of their own, kept in the browser or, on a page that has accounts, for the account
// (ShowcaseEditorStore.js); the head of the page folds away there as it does for a demonstration
// enlarged. On a page that has accounts (doc/map-styles-product.md) the bar shows who is signed in
// and the links of their account (ShowcaseAccount.jsx). The editor has an assistant (doc/map-assistant.md):
// shown and hidden by the button of the bar while the editor is, drawn beside the editor or floating
// over it.
//
// The place of the portal is the topic shown, the demonstration enlarged and the variant it shows
// (/map, /map/jp-prefecture, /map/jp-prefecture/square), so all are links, and Back of the browser
// leaves an enlarged demonstration.

// the alias the package gives its own documents (.doc-page/source.yaml)
const DOC_ALIAS = 'map-styles';

export const MapStylesShowcase = observer(function MapStylesShowcase({ data = {}, config = {} }) {
	const portal = config.portal;
	const service = config.objectFrontend;
	const plan = useMemo(() => showcasePlanRead(data.param), [data.param]);
	const [store] = useState(() => new ShowcaseStore());
	const stores = useDocStores();
	// the page as it is now, for what outlives a drawing of it (the assistant of the editor)
	const pageRef = useRef(null);
	// the account the reader acts as, where the page has accounts (the product): what it may do
	// decides where the maps and the conversations are kept, and whether anything is changed
	const [account] = useState(() => showcaseAccountBuild({ stores, serviceGet: () => pageRef.current?.service ?? service }));
	// the maps of the reader: each kept in this browser or for the account (doc/map-styles-keep.md);
	// which of the two places there are is what the page and the session say
	const [editor] = useState(() => new ShowcaseEditorStore({ service, accessGet: () => account.access, isLinkGet: () => account.isLink }));
	useEffect(() => () => editor.dispose(), [editor]);
	// the assistant of the editor: made once, with the editor as the host of its tools; none where
	// the plan has no editor, or says its editor has none
	const [assistant] = useState(() => {
		const topicOfEditor = plan.topicList.find((one) => one.kind === 'editor');
		if (!topicOfEditor || topicOfEditor.assistant?.isOff) return null;
		return new MapAssistantStore({
			host: mapAssistantHostShowcaseBuild(() => pageRef.current),
			confirmModeByKind: topicOfEditor.assistant?.confirm,
			// where the page has the conversation service (the product), the model is asked through it
			serviceStore: stores.serviceStore,
			// the account the person acts as: which places their conversations are kept in
			account,
			accessGet: () => account.access,
		});
	});
	const place = showcaseAtRead(portal?.at, plan);
	const topic = plan.topicList.find((one) => one.id === place.topicId) ?? null;
	const demoFocused = topic?.demoList.find((one) => one.id === place.demoId) ?? null;
	const topicEditor = plan.topicList.find((one) => one.kind === 'editor') ?? null;
	const isEditorShown = topic?.kind === 'editor';

	// a demonstration enlarged by the address (a link, Back) is the one in the middle, in the variant
	// the address names
	useEffect(() => {
		if (!topic || !demoFocused) return;
		store.demoShow(topic, demoFocused.id);
		if (place.variantId) store.variantIdSet(topic.id, demoFocused.id, place.variantId);
	}, [store, topic, demoFocused, place.variantId]);

	// the way into the editor enlarged by the address (a link from before the editor was a topic):
	// the editor, in place of it
	useEffect(() => {
		if (demoFocused?.kind === 'editor') pageRef.current?.editorOpen?.({ object: demoFocused.object, map: demoFocused.map }, 'replace');
	}, [demoFocused]);

	if (!portal || !service) return <p className="doc-error">MapStylesShowcase is the component of a portal of a frontend object holding block maps.</p>;

	const isDocOffered = portal.portalList.some((one) => one.providerKind === 'docPage' && one.docPageAlias === (portal.portal?.docPageAlias ?? ''));
	const page = {
		plan,
		store,
		service,
		portal,
		topic,
		demoFocused,
		editor,
		assistant,
		account,
		topicShow: (topicId) => portal.atSet(showcaseAtBuild(topicId), { historyMode: 'push' }),
		// a demonstration enlarged, in the variant it shows, and let go again; the way into the editor
		// opens the editor instead
		demoFocus: (demo, topicId = topic?.id) => {
			if (demo.kind === 'editor') {
				page.editorOpen?.({ object: demo.object, map: demo.map });
				return;
			}
			const topicOf = plan.topicList.find((one) => one.id === topicId);
			const variantId = demo.variantList ? store.variantIdGet(topicId, demo) : '';
			portal.atSet(showcaseAtBuild(topicId, demo.id, topicOf && variantId ? variantId : ''), { historyMode: 'push' });
		},
		demoLeave: () => portal.atSet(showcaseAtBuild(topic?.id), { historyMode: 'push' }),
		// another variant of a demonstration shown: in the address too while it is enlarged
		variantShow: (demo, variantId) => {
			store.variantIdSet(topic.id, demo.id, variantId);
			if (demoFocused?.id === demo.id) portal.atSet(showcaseAtBuild(topic.id, demo.id, variantId), { historyMode: 'replace' });
		},
		// the editor shown, with a copy of a map of the page when one is given ({ object, map })
		editorOpen: topicEditor ? (mapRef, historyMode = 'push') => {
			if (mapRef?.map) {
				const read = demoMapRead(page, { object: mapRef.object || '', map: mapRef.map });
				// who only reads is shown the editor without a copy made
				if (read.status === 'done' && !editor.isReadOnly) {
					const object = mapRef.object || '';
					const choice = demoMapChoiceListGet(page).find((one) => one.object === object && one.map === read.asset.key);
					editor.draftFromMap(read.data, { object, map: read.asset.key, name: choice?.name || read.asset.name || read.asset.key });
					store.editorHomeSet(false);
				}
			}
			portal.atSet(showcaseAtBuild(topicEditor.id), { historyMode });
		} : null,
		// the first demonstration of a kind in any topic, enlarged with a map of the reader's choice
		// (the component of a map looked at in another topic)
		demoOfKindFocus: (kind, mapRef) => {
			for (const topicOne of plan.topicList) {
				const demo = topicOne.demoList.find((one) => one.kind === kind);
				if (!demo) continue;
				if (mapRef) store.mapSet(topicOne.id, demo.id, mapRef);
				portal.atSet(showcaseAtBuild(topicOne.id, demo.id), { historyMode: 'push' });
				return;
			}
		},
		docOpen: isDocOffered ? (path = '') => {
			const answer = portal.docOpen(path ? `~${DOC_ALIAS}/${path}` : '');
			if (path && answer?.code !== 0) portal.docOpen();
		} : null,
	};
	pageRef.current = page;

	return (
		<div className={`map-showcase not-prose ${demoFocused ? 'is-focused' : ''} ${isEditorShown ? 'is-editor' : ''}`} data-device={portal.device} lang={mapStylesLanguage.code}>
			<header className="map-showcase-bar">
				<button type="button" className="map-showcase-brand" onClick={() => portal.atSet('', { historyMode: 'push' })} title={t('The home of the package')}>
					<ShowcaseMark />
					<span>map-styles</span>
				</button>
				<nav className="map-showcase-bar-link-list" aria-label={t('Elsewhere')}>
					{isEditorShown ? <MapAssistantToggle assistant={assistant} className="map-showcase-assistant-toggle" /> : null}
					<MapStylesLanguageSwitch className="map-showcase-language" />
					<ShowcaseAccount account={account} />
					{page.docOpen ? <button type="button" className="map-showcase-bar-link" onClick={() => page.docOpen()}>{t('Documents')}</button> : null}
					{plan.linkList.map((link) => (
						<a key={link.url} className="map-showcase-bar-link" href={link.url} target="_blank" rel="noreferrer">{link.label}<span aria-hidden="true"> ↗</span></a>
					))}
				</nav>
			</header>
			<main className="map-showcase-main">
				<section className="map-showcase-head">
					<h1 className="map-showcase-title">{tData(plan, 'title') || 'map-styles'}</h1>
					{plan.text ? <p className="map-showcase-lead">{tData(plan, 'text')}</p> : null}
				</section>
				{plan.topicList.length > 0 ? (
					<nav className="map-showcase-topic" aria-label={t('What the package gives')}>
						<div className="map-showcase-topic-row">
							<SegmentedControl
								data={{ valueSelected: topic?.id, options: plan.topicList.map((one) => ({ value: one.id, label: tData(one, 'label') })) }}
								config={{ color: '#1c2430', widthMode: 'equal', classNameTrack: 'map-showcase-topic-track' }}
								onEvent={(_eventName, eventData) => { if (eventData?.valueSelected) page.topicShow(eventData.valueSelected); }}
							/>
							{topic && !isEditorShown ? <ShowcaseViewSwitch store={store} /> : null}
						</div>
						{topic ? (
							<p className="map-showcase-topic-line" key={topic.id}>
								<strong>{tData(topic, 'title')}</strong>
								{topic.text ? <span>{tData(topic, 'text')}</span> : null}
							</p>
						) : null}
					</nav>
				) : <p className="map-showcase-empty">{t('This portal has no topic yet: its parameter topicList lists them.')}</p>}
				{topic && isEditorShown ? <ShowcaseEditor page={page} /> : null}
				{topic && !isEditorShown ? <ShowcaseStage key={topic.id} page={page} /> : null}
				{plan.problemList.length > 0 ? (
					<p className="map-showcase-problem" role="status">{t('Left out of the plan: {list}', { list: plan.problemList.join('; ') })}</p>
				) : null}
			</main>
		</div>
	);
});

// how the demonstrations are shown: on a ring, or all at once in a grid (a state, so a segmented
// control: the view shown is the one marked). equal widths, so nothing is measured when the words
// change with the language
const ShowcaseViewSwitch = observer(function ShowcaseViewSwitch({ store }) {
	const optionList = [
		{ value: 'ring', label: <span className="map-showcase-view-label" title={t('One at a time, passing by')}><GalleryHorizontal size={15} strokeWidth={2.2} aria-hidden="true" />{t('Ring')}</span> },
		{ value: 'grid', label: <span className="map-showcase-view-label" title={t('All at once')}><LayoutGrid size={15} strokeWidth={2.2} aria-hidden="true" />{t('Grid')}</span> },
	];
	return (
		<div className="map-showcase-view" aria-label={t('How the demonstrations are shown')}>
			<SegmentedControl
				data={{ valueSelected: store.view, options: optionList }}
				config={{ color: '#1c2430', widthMode: 'equal', classNameTrack: 'map-showcase-view-track' }}
				onEvent={(_eventName, eventData) => { if (eventData?.valueSelected) store.viewSet(eventData.valueSelected); }}
			/>
		</div>
	);
});

// the mark of the package: four tiles of a map
function ShowcaseMark() {
	return (
		<svg className="map-showcase-mark" viewBox="0 0 24 24" aria-hidden="true">
			<rect x="2" y="3" width="8" height="8" rx="1.6" fill="#f2a391" />
			<rect x="12" y="3" width="10" height="8" rx="1.6" fill="#f3e889" />
			<rect x="2" y="13" width="12" height="8" rx="1.6" fill="#bceee0" />
			<rect x="16" y="13" width="6" height="8" rx="1.6" fill="#8a91d9" />
		</svg>
	);
}
