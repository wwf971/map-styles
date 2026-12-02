import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { ShowcaseDemo } from './ShowcaseDemo.jsx';
import { showcaseOffsetGet } from './showcase-plan.js';

// The stage of the portal Showcase (doc/map-styles-showcase.md#the-stage): the demonstrations of
// the topic shown, as cards side by side on a ring. One stands in the middle, its neighbours
// smaller beside it; every few seconds the ring turns by one, on its own.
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
// the moving, so nothing is measured here.

// how long a demonstration stays in the middle
const TURN_MS = 6500;
// a card farther than this from the middle is not drawn
const OFFSET_DRAWN_MAX = 2;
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
	const isTurning = count > 1 && !isFocused && !store.isHeld && isPageSeen && isMotionWanted;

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
		if (isFocused || count < 2) return;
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
		} else if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			page.demoFocus(demoList[indexActive]);
		}
	};

	// a drag sideways over the cards turns the ring; the click ending it presses no card
	const pointerDownHandle = (event) => {
		if (isFocused || event.button !== 0) return;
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
		if (isFocused || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
		const wheel = wheelRef.current;
		const now = performance.now();
		if (now < wheel.restUntil) return;
		wheel.sum += event.deltaX;
		if (Math.abs(wheel.sum) < WHEEL_PX) return;
		turn(wheel.sum > 0 ? 1 : -1);
		wheel.sum = 0;
		wheel.restUntil = now + WHEEL_REST_MS;
	};

	const cardPress = (demo, index) => {
		if (performance.now() < clickSwallowUntilRef.current) return;
		if (index === indexActive) page.demoFocus(demo);
		else store.indexSet(topic, index);
	};

	return (
		<section className={`map-showcase-stage-shell ${isFocused ? 'is-focused' : ''}`} aria-roledescription="carousel" aria-label={`${topic.label}: demonstrations`}>
			<div
				ref={stageRef}
				className="map-showcase-stage"
				tabIndex={isFocused ? -1 : 0}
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
					const isDrawn = Math.abs(offset) <= OFFSET_DRAWN_MAX || isThisFocused;
					return (
						<article
							key={demo.id}
							className={`map-showcase-card is-kind-${demo.kind} ${isActive ? 'is-active' : ''} ${isThisFocused ? 'is-focused' : ''} ${isFocused && !isThisFocused ? 'is-away' : ''} ${jumpIdSet.has(demo.id) ? 'is-jump' : ''}`}
							style={{ '--offset': offset, '--offset-abs': Math.abs(offset) }}
							aria-roledescription="slide"
							aria-label={`${index + 1} of ${count}: ${demo.title}`}
							aria-hidden={isFocused ? !isThisFocused : Math.abs(offset) > 1}
							onPointerEnter={isActive && !isFocused ? () => store.heldSet(true) : undefined}
							onPointerLeave={isActive && !isFocused ? () => store.heldSet(false) : undefined}
						>
							{isDrawn ? <ShowcaseDemo page={page} demo={demo} isActive={isActive} isFocused={isThisFocused} /> : null}
							{isThisFocused ? (
								<button type="button" className="map-showcase-card-close" onClick={page.demoLeave} title="Back to the demonstrations (Esc)">
									<span aria-hidden="true">✕</span>
									<span>Close</span>
								</button>
							) : (
								<button
									type="button"
									className="map-showcase-card-hit"
									tabIndex={-1}
									aria-label={isActive ? `Enlarge: ${demo.title}` : `Show: ${demo.title}`}
									onClick={() => cardPress(demo, index)}
								>
									{isActive ? <span className="map-showcase-card-open" aria-hidden="true">Open<span className="map-showcase-card-open-mark">⤢</span></span> : null}
								</button>
							)}
						</article>
					);
				})}
			</div>
			{count > 1 ? (
				<div className="map-showcase-turn" onPointerEnter={() => store.heldSet(true)} onPointerLeave={() => store.heldSet(false)} aria-hidden={isFocused}>
					<button type="button" className="map-showcase-turn-arrow" onClick={() => turn(-1)} aria-label="The demonstration before" tabIndex={isFocused ? -1 : 0}>‹</button>
					<div className="map-showcase-turn-dot-list">
						{demoList.map((demo, index) => (
							<button
								key={demo.id}
								type="button"
								className={`map-showcase-turn-dot ${index === indexActive ? 'is-active' : ''} ${index === indexActive && isTurning ? 'is-turning' : ''}`}
								style={{ '--turn-ms': `${TURN_MS}ms` }}
								aria-label={demo.title}
								aria-current={index === indexActive}
								title={demo.title}
								tabIndex={isFocused ? -1 : 0}
								onClick={() => store.indexSet(topic, index)}
							>
								{index === indexActive ? <span key={store.stepCount} className="map-showcase-turn-fill" /> : null}
							</button>
						))}
					</div>
					<button type="button" className="map-showcase-turn-arrow" onClick={() => turn(1)} aria-label="The next demonstration" tabIndex={isFocused ? -1 : 0}>›</button>
				</div>
			) : null}
		</section>
	);
});
