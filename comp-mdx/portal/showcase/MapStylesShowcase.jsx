import { useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { SegmentedControl } from '@wwf971/react-comp-misc';
import { showcaseAtBuild, showcaseAtRead, showcasePlanRead } from './showcase-plan.js';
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
//   │              [ Maps | Components | Studio ]                              │  the topics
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
//   param.title, param.text   the head of the page
//   param.topicList           the topics and their demonstrations
//   param.linkList            links of the bar leading elsewhere: [{ label, url }]
//
// The place of the portal is the topic shown and the demonstration enlarged (/map, /map/jp-square),
// so both are links, and Back of the browser leaves an enlarged demonstration.

// the alias the package gives its own documents (.doc-page/source.yaml)
const DOC_ALIAS = 'map-styles';

export const MapStylesShowcase = observer(function MapStylesShowcase({ data = {}, config = {} }) {
	const portal = config.portal;
	const service = config.objectFrontend;
	const plan = useMemo(() => showcasePlanRead(data.param), [data.param]);
	const [store] = useState(() => new ShowcaseStore());
	const place = showcaseAtRead(portal?.at, plan);
	const topic = plan.topicList.find((one) => one.id === place.topicId) ?? null;
	const demoFocused = topic?.demoList.find((one) => one.id === place.demoId) ?? null;

	// a demonstration enlarged by the address (a link, Back) is the one in the middle
	useEffect(() => {
		if (topic && demoFocused) store.demoShow(topic, demoFocused.id);
	}, [store, topic, demoFocused]);

	if (!portal || !service) return <p className="doc-error">MapStylesShowcase is the component of a portal of a frontend object holding block maps.</p>;

	const isDocOffered = portal.portalList.some((one) => one.providerKind === 'docPage' && one.docPageAlias === (portal.portal?.docPageAlias ?? ''));
	const page = {
		plan,
		store,
		service,
		portal,
		topic,
		demoFocused,
		topicShow: (topicId) => portal.atSet(showcaseAtBuild(topicId), { historyMode: 'push' }),
		// a demonstration enlarged, and let go again
		demoFocus: (demo, topicId = topic?.id) => portal.atSet(showcaseAtBuild(topicId, demo.id), { historyMode: 'push' }),
		demoLeave: () => portal.atSet(showcaseAtBuild(topic?.id), { historyMode: 'push' }),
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

	return (
		<div className={`map-showcase not-prose ${demoFocused ? 'is-focused' : ''}`} data-device={portal.device}>
			<header className="map-showcase-bar">
				<button type="button" className="map-showcase-brand" onClick={() => portal.atSet('', { historyMode: 'push' })} title="The home of the package">
					<ShowcaseMark />
					<span>map-styles</span>
				</button>
				<nav className="map-showcase-bar-link-list" aria-label="Elsewhere">
					{page.docOpen ? <button type="button" className="map-showcase-bar-link" onClick={() => page.docOpen()}>Documents</button> : null}
					{plan.linkList.map((link) => (
						<a key={link.url} className="map-showcase-bar-link" href={link.url} target="_blank" rel="noreferrer">{link.label}<span aria-hidden="true"> ↗</span></a>
					))}
				</nav>
			</header>
			<main className="map-showcase-main">
				<section className="map-showcase-head">
					<h1 className="map-showcase-title">{plan.title || 'map-styles'}</h1>
					{plan.text ? <p className="map-showcase-lead">{plan.text}</p> : null}
				</section>
				{plan.topicList.length > 0 ? (
					<nav className="map-showcase-topic" aria-label="What the package gives">
						<SegmentedControl
							data={{ valueSelected: topic?.id, options: plan.topicList.map((one) => ({ value: one.id, label: one.label })) }}
							config={{ color: '#1c2430', widthMode: 'equal', classNameTrack: 'map-showcase-topic-track' }}
							onEvent={(_eventName, eventData) => { if (eventData?.valueSelected) page.topicShow(eventData.valueSelected); }}
						/>
						{topic ? (
							<p className="map-showcase-topic-line" key={topic.id}>
								<strong>{topic.title}</strong>
								{topic.text ? <span>{topic.text}</span> : null}
							</p>
						) : null}
					</nav>
				) : <p className="map-showcase-empty">This portal has no topic yet: its parameter topicList lists them.</p>}
				{topic ? <ShowcaseStage key={topic.id} page={page} /> : null}
				{plan.problemList.length > 0 ? (
					<p className="map-showcase-problem" role="status">{`Left out of the plan: ${plan.problemList.join('; ')}`}</p>
				) : null}
			</main>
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
