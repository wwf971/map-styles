import { makeAutoObservable } from 'mobx';
import { showcaseIndexStep } from './showcase-plan.js';

// What the portal Showcase keeps beside its place (doc/map-styles-showcase.md#the-state): which
// demonstration stands in the middle of each topic, and whether the pointer rests on it, which
// holds the passing by. The topic shown and the demonstration enlarged are the place of the
// portal, in the address; they are not kept here.
export class ShowcaseStore {
	// the demonstration in the middle, by topic: a topic left and come back to is where it was
	indexByTopicId = {};
	// the pointer is on the demonstration in the middle, or on the controls under it
	isHeld = false;
	// counted up with every step, so that the mark of the time left starts again
	stepCount = 0;
	// a map chosen in a demonstration that offers several, by `{topicId}/{demoId}`
	mapByDemoKey = {};
	// the variant shown by a demonstration drawn more than one way, by `{topicId}/{demoId}`: kept
	// while the ring turns, and while the demonstration is enlarged and let go again
	variantByDemoKey = {};
	// the editor shows its Home (the templates, the reader's maps), not the map chosen: so it opens
	isEditorHome = true;

	constructor() {
		makeAutoObservable(this, {}, { autoBind: true });
	}

	indexGet(topic) {
		const index = this.indexByTopicId[topic?.id] ?? 0;
		return Math.min(Math.max(0, index), Math.max(0, (topic?.demoList.length ?? 1) - 1));
	}

	indexSet(topic, index) {
		if (!topic || index < 0 || index >= topic.demoList.length) return;
		this.indexByTopicId[topic.id] = index;
		this.stepCount += 1;
	}

	step(topic, step) {
		if (!topic) return;
		this.indexSet(topic, showcaseIndexStep(this.indexGet(topic), topic.demoList.length, step));
	}

	demoShow(topic, demoId) {
		const index = topic?.demoList.findIndex((demo) => demo.id === demoId) ?? -1;
		if (index >= 0) this.indexSet(topic, index);
	}

	heldSet(isHeld) {
		this.isHeld = isHeld;
	}

	mapGet(topicId, demo) {
		return this.mapByDemoKey[`${topicId}/${demo.id}`] ?? null;
	}

	mapSet(topicId, demoId, mapRef) {
		this.mapByDemoKey[`${topicId}/${demoId}`] = mapRef;
	}

	editorHomeSet(isHome) {
		this.isEditorHome = isHome;
	}

	variantIdGet(topicId, demo) {
		return this.variantByDemoKey[`${topicId}/${demo.id}`] ?? '';
	}

	variantIdSet(topicId, demoId, variantId) {
		this.variantByDemoKey[`${topicId}/${demoId}`] = variantId;
	}
}
