import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { ShowcaseDemo } from './ShowcaseDemo.jsx';
import { SHOWCASE_GRID, showcaseGridGet, showcaseOffsetGet } from './showcase-plan.js';
import { t, tData } from '../../i18n/map-styles-i18n.js';

// The stage of the portal Showcase (doc/map-styles-showcase.md#the-stage): the demonstrations of
// the topic shown, as cards side by side on a ring. One stands in the middle, its neighbours
// smaller beside it; every few seconds the ring turns by one, on its own. Or, the reader's other
// choice (the view Grid, ShowcaseStore.view), all of them at once in a grid that fits the stage
// (showcaseGridGet), which does not turn: a press on any card enlarges it.
//
//   the reader turns it      a press on a card beside the middle, the arrows, the dots, ← and →,
//                            a swipe (a drag sideways, the wheel sideways)
//   the turning waits        while the pointer rests on the card in the middle or on the controls,
//                            while the page is not looked at, and where motion is not wanted
//   a demonstration enlarged a press on the card in the middle (Enter): the card grows to the
//                            whole stage, the others leave, and the turning stops until it is
//                            closed (its button, Esc, Back)
//
// A card is placed by how far it stands from the middle (--offset): the transitions of css do
// the moving, so nothing is measured here. A turn costs no work beyond the moving: every card of the
// topic is drawn once and stays drawn (those near the middle at once, the others when the browser
// has nothing else to do), a card is a box of its own for the browser (MapStylesShowcase.css:
// contain), and what a card shows is not drawn again when it comes to the middle or leaves it.

// how long a demonstration stays in the middle
const TURN_MS = 6500;
// the cards drawn at once when a topic is shown: those this near the middle
const OFFSET_DRAWN_FIRST_MAX = 1;
// the dots under the ring: their size, how far apart, how much longer the pill is than a dot
const DOT_PX = 9;
const DOT_PITCH_PX = 16;
const DOT_PILL_EXTRA_PX = 25;
// a drag sideways that turns the ring, and the wheel sideways that does
const SWIPE_PX = 48;
const WHEEL_PX = 60;
const WHEEL_REST_MS = 520;

export const ShowcaseStage = observer(function ShowcaseStage({ page }) {
	const { store, topic, demoFocused } = page;
	const stageRef = useRef(null);
	const swipeRef = useRef(null);
	const clickSwallowUntilRef = useRef(0);
	const wheelRef = useRef({ sum: 0, restUntil: 0 });
	const offsetPrevRef = useRef(new Map());
	const [isPageSeen, isPageSeenSet] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
	const [isMotionWanted] = useState(() => typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
	const demoList = topic.demoList;
	const count = demoList.length;
	const indexActive = store.indexGet(topic);
	const isFocused = Boolean(demoFocused);
	const isGrid = store.view === 'grid';
	const isTurning = !isGrid && count > 1 && !isFocused && !store.isHeld && isPageSeen && isMotionWanted;

	// the grid: its columns and the size of a card, from the size of the stage, measured again when
	// the stage is resized (the window), never while anything moves
	const [gridSize, gridSizeSet] = useState(null);
	useLayoutEffect(() => {
		const stage = stageRef.current;
		if (!isGrid || !stage) return undefined;
		const measure = () => {
			const style = getComputedStyle(stage);
			const width = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
			const height = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
			gridSizeSet((sizePrev) => (sizePrev && sizePrev.width === width && sizePrev.height === height ? sizePrev : { width, height }));
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(stage);
		return () => observer.disconnect();
	}, [isGrid]);
	const grid = isGrid && gridSize ? showcaseGridGet(gridSize.width, gridSize.height, count) : null;

	// a card of the grid enlarged covers the stage where it is scrolled to the top; let go, the grid
	// is where it was
	const gridScrollTopRef = useRef(0);
	useLayoutEffect(() => {
		const stage = stageRef.current;
		if (!isGrid || !stage) return;
		if (isFocused) {
			gridScrollTopRef.current = stage.scrollTop;
			stage.scrollTop = 0;
		} else if (gridScrollTopRef.current) {
			stage.scrollTop = gridScrollTopRef.current;
			gridScrollTopRef.current = 0;
		}
	}, [isGrid, isFocused]);

	useEffect(() => {
		const visibilityHandle = () => isPageSeenSet(document.visibilityState !== 'hidden');
		document.addEventListener('visibilitychange', visibilityHandle);
		return () => document.removeEventListener('visibilitychange', visibilityHandle);
	}, []);

	// the ring turns by one when a demonstration has stood in the middle long enough
	useEffect(() => {
		if (!isTurning) return undefined;
		const timer = setTimeout(() => store.step(topic, 1), TURN_MS);
		return () => clearTimeout(timer);
	}, [isTurning, store, topic, indexActive, store.stepCount]);

	// Esc closes the demonstration enlarged, unless something inside it took the key (a dialog, a field)
	useEffect(() => {
		if (!isFocused) return undefined;
		const keyHandle = (event) => {
			if (event.key !== 'Escape' || event.defaultPrevented) return;
			const element = event.target;
			if (element instanceof HTMLElement && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.isContentEditable)) return;
			page.demoLeave();
		};
		window.addEventListener('keydown', keyHandle);
		return () => window.removeEventListener('keydown', keyHandle);
	}, [isFocused, page]);

	// leaving the stage with the pointer, or enlarging, ends the hold
	useEffect(() => {
		if (isFocused) store.heldSet(false);
	}, [isFocused, store]);

	const offsetList = demoList.map((_, index) => showcaseOffsetGet(index, indexActive, count));

	// the cards drawn: those near the middle at first, then the others one at a time while the
	// browser is idle, so that none is drawn while the ring turns
	const [drawnIdSet, drawnIdSetSet] = useState(() => new Set(demoList.filter((_, index) => Math.abs(offsetList[index]) <= OFFSET_DRAWN_FIRST_MAX).map((demo) => demo.id)));
	const demoIdUndrawn = demoList.find((demo) => !drawnIdSet.has(demo.id))?.id ?? '';
	useEffect(() => {
		if (!demoIdUndrawn) return undefined;
		const draw = () => drawnIdSetSet((idSet) => new Set(idSet).add(demoIdUndrawn));
		if (typeof window.requestIdleCallback === 'function') {
			const handle = window.requestIdleCallback(draw, { timeout: 1500 });
			return () => window.cancelIdleCallback(handle);
		}
		const timer = setTimeout(draw, 250);
		return () => clearTimeout(timer);
	}, [demoIdUndrawn]);
	// a card that goes around behind the others (from one end of the ring to the other) does not
	// sweep across the stage: it is put at its new place unseen, and appears there
	const jumpIdSet = new Set(demoList.filter((demo, index) => {
		const offsetPrev = offsetPrevRef.current.get(demo.id);
		return offsetPrev !== undefined && Math.abs(offsetPrev - offsetList[index]) > 1;
	}).map((demo) => demo.id));
	useLayoutEffect(() => {
		offsetPrevRef.current = new Map(demoList.map((demo, index) => [demo.id, offsetList[index]]));
	});
	const [, jumpSettle] = useState(0);
	useEffect(() => {
		if (jumpIdSet.size === 0) return undefined;
		const frame = requestAnimationFrame(() => jumpSettle((value) => value + 1));
		return () => cancelAnimationFrame(frame);
	});

	const turn = (step) => {
		if (isFocused || isGrid || count < 2) return;
		store.step(topic, step);
	};

	const keyHandle = (event) => {
		if (isFocused || event.target !== event.currentTarget) return;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			turn(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			turn(1);
		} else if ((event.key === 'Enter' || event.key === ' ') && !isGrid) {
			event.preventDefault();
			page.demoFocus(demoList[indexActive]);
		}
	};

	// a drag sideways over the cards turns the ring; the click ending it presses no card
	const pointerDownHandle = (event) => {
		if (isFocused || isGrid || event.button !== 0) return;
		swipeRef.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY };
	};
	const pointerUpHandle = (event) => {
		const swipe = swipeRef.current;
		swipeRef.current = null;
		if (!swipe || swipe.pointerId !== event.pointerId) return;
		const moveX = event.clientX - swipe.clientX;
		if (Math.abs(moveX) < SWIPE_PX || Math.abs(moveX) < Math.abs(event.clientY - swipe.clientY)) return;
		clickSwallowUntilRef.current = performance.now() + 350;
		turn(moveX < 0 ? 1 : -1);
	};
	const wheelHandle = (event) => {
		if (isFocused || isGrid || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
		const wheel = wheelRef.current;
		const now = performance.now();
		if (now < wheel.restUntil) return;
		wheel.sum += event.deltaX;
		if (Math.abs(wheel.sum) < WHEEL_PX) return;
		turn(wheel.sum > 0 ? 1 : -1);
		wheel.sum = 0;
		wheel.restUntil = now + WHEEL_REST_MS;
	};

	// a card of the ring: the one in the middle is enlarged, another comes to the middle; a card of
	// the grid is enlarged, and stands in the middle of the ring if the reader goes back to it
	const cardPress = (demo, index) => {
		if (performance.now() < clickSwallowUntilRef.current) return;
		if (isGrid) {
			store.indexSet(topic, index);
			page.demoFocus(demo);
		} else if (index === indexActive) page.demoFocus(demo);
		else store.indexSet(topic, index);
	};
	const gridStyle = grid ? { '--grid-col-count': grid.colCount, '--grid-card-w': `${grid.cardWidth}px`, '--grid-card-h': `${grid.cardHeight}px`, '--grid-gap': `${SHOWCASE_GRID.gap}px` } : undefined;

	return (
		<section className={`map-showcase-stage-shell ${isFocused ? 'is-focused' : ''}`} aria-roledescription={isGrid ? undefined : 'carousel'} aria-label={t('{label}: demonstrations', { label: tData(topic, 'label') })}>
			<div
				ref={stageRef}
				className={`map-showcase-stage ${isGrid ? 'is-grid' : 'is-ring'} ${grid?.isScrolled ? 'is-scrolled' : ''}`}
				style={gridStyle}
				tabIndex={isFocused || isGrid ? -1 : 0}
				onKeyDown={keyHandle}
				onPointerDown={pointerDownHandle}
				onPointerUp={pointerUpHandle}
				onPointerCancel={() => { swipeRef.current = null; }}
				onWheel={wheelHandle}
			>
				{demoList.map((demo, index) => {
					const offset = offsetList[index];
					const isActive = index === indexActive;
					const isThisFocused = isFocused && demoFocused.id === demo.id;
					const isDrawn = drawnIdSet.has(demo.id) || isThisFocused;
					return (
						<article
							key={demo.id}
							className={`map-showcase-card is-kind-${demo.kind} ${isActive ? 'is-active' : ''} ${isThisFocused ? 'is-focused' : ''} ${isFocused && !isThisFocused ? 'is-away' : ''} ${jumpIdSet.has(demo.id) ? 'is-jump' : ''}`}
							style={{ '--offset': offset, '--offset-abs': Math.abs(offset) }}
							aria-roledescription={isGrid ? undefined : 'slide'}
							aria-label={t('{index} of {count}: {title}', { index: index + 1, count, title: tData(demo, 'title') })}
							aria-hidden={isFocused ? !isThisFocused : !isGrid && Math.abs(offset) > 1}
							onPointerEnter={isActive && !isFocused && !isGrid ? () => store.heldSet(true) : undefined}
							onPointerLeave={isActive && !isFocused && !isGrid ? () => store.heldSet(false) : undefined}
						>
							<div className="map-showcase-card-lift" aria-hidden="true" />
							<div className="map-showcase-card-face">
							{isDrawn ? <ShowcaseDemo page={page} demo={demo} isFocused={isThisFocused} /> : null}
							{isThisFocused ? (
								<button type="button" className="map-showcase-card-close" onClick={page.demoLeave} title={t('Back to the demonstrations (Esc)')}>
									<span aria-hidden="true">✕</span>
									<span>{t('Close')}</span>
								</button>
							) : (
								<button
									type="button"
									className="map-showcase-card-hit"
									tabIndex={isGrid && !isFocused ? 0 : -1}
									aria-label={t(isActive || isGrid ? 'Enlarge: {title}' : 'Show: {title}', { title: tData(demo, 'title') })}
									onClick={() => cardPress(demo, index)}
								>
									{isActive || isGrid ? <span className="map-showcase-card-open" aria-hidden="true">{t('Open')}<span className="map-showcase-card-open-mark">⤢</span></span> : null}
								</button>
							)}
							</div>
						</article>
					);
				})}
			</div>
			{count > 1 && !isGrid ? (
				<div className="map-showcase-turn" onPointerEnter={() => store.heldSet(true)} onPointerLeave={() => store.heldSet(false)} aria-hidden={isFocused}>
					<button type="button" className="map-showcase-turn-arrow" onClick={() => turn(-1)} aria-label={t('The demonstration before')} tabIndex={isFocused ? -1 : 0}>‹</button>
					{/* a dot a demonstration, and a pill over the one in the middle: both are moved by
					    transforms only, so a turn lays out nothing (doc/map-styles-showcase.md#the-stage) */}
					<div className="map-showcase-turn-dot-list" style={{ width: `${(count - 1) * DOT_PITCH_PX + DOT_PX + DOT_PILL_EXTRA_PX}px` }}>
						{demoList.map((demo, index) => (
							<button
								key={demo.id}
								type="button"
								className={`map-showcase-turn-dot ${index === indexActive ? 'is-active' : ''}`}
								style={{ transform: `translateX(${index * DOT_PITCH_PX + (index > indexActive ? DOT_PILL_EXTRA_PX : 0)}px)` }}
								aria-label={tData(demo, 'title')}
								aria-current={index === indexActive}
								title={tData(demo, 'title')}
								tabIndex={isFocused ? -1 : 0}
								onClick={() => store.indexSet(topic, index)}
							/>
						))}
						<span className={`map-showcase-turn-pill ${isTurning ? 'is-turning' : ''}`} style={{ transform: `translateX(${indexActive * DOT_PITCH_PX}px)`, '--turn-ms': `${TURN_MS}ms` }} aria-hidden="true">
							<span key={store.stepCount} className="map-showcase-turn-fill" />
						</span>
					</div>
					<button type="button" className="map-showcase-turn-arrow" onClick={() => turn(1)} aria-label={t('The next demonstration')} tabIndex={isFocused ? -1 : 0}>›</button>
				</div>
			) : null}
		</section>
	);
});
