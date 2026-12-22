import { makeAutoObservable, observable, reaction, runInAction } from 'mobx';
import { toolAnswerBuild } from '@react-doc-package/ai-utils/comp-mdx/agent/agent-message.js';
import { ChatBoxStore } from '@react-doc-package/ai-utils/comp-mdx/chat/ChatBoxStore.js';
import { AgentConfirmStore } from '@react-doc-package/ai-utils/comp-mdx/confirm/AgentConfirmStore.js';
import { ConversationListStore } from '@react-doc-package/ai-utils/comp-mdx/conversation/ConversationListStore.js';
import { conversationKeeperBrowserCreate } from '@react-doc-package/ai-utils/comp-mdx/conversation/conversation-keeper-browser.js';
import { conversationKeeperJoin } from '@react-doc-package/ai-utils/comp-mdx/conversation/conversation-keeper-join.js';
import { claudeDirectHarness } from '@react-doc-package/ai-utils/comp-mdx/direct/claude-direct-harness.js';
import { AssistantPlaceStore } from '@react-doc-package/ai-utils/comp-mdx/place/AssistantPlaceStore.js';
import { AgentServiceStore } from '@react-doc-package/ai-utils/comp-mdx/service/AgentServiceStore.js';
import { aiLanguageSet } from '@react-doc-package/ai-utils/comp-mdx/word/ai-word.js';
import { mapStylesLanguage, t } from '../i18n/map-styles-i18n.js';
import { MAP_STYLES_APP } from '../map-styles-app.js';
import { keepPlaceIconGet } from '../keep/KeepPlaceMark.jsx';
import { KEEP_PLACE_ACCOUNT, KEEP_PLACE_BROWSER, keepPlaceLabelGet, keepPlaceMoveLabelGet, keepPlaceMoveSaysGet, keepPlaceSaysGet } from '../keep/map-styles-keep.js';
import { mapBlockPngBuild } from '../map-block/image/map-block-image-browser.js';
import { mapBlockShotBuild } from '../map-block/image/map-block-shot.js';
import { MAP_ASSISTANT_CONFIRM_KIND_LIST, mapAssistantConfirmModeRead } from './map-assistant-confirm.js';
import { MAP_ASSISTANT_RESUME_HINT, MAP_ASSISTANT_SYSTEM_TEXT, mapAssistantContextTextGet, mapAssistantToolListBuild } from './map-assistant-tool.js';

// The assistant of an editor of block maps, as its page keeps it (doc/map-assistant.md): what
// asks the model, where its panel stands, what the person is asked about first, the conversations,
// and what is being written in its box. Made once by the host of the editor (the portal Showcase),
// with the editor handed in as a host of the tools (map-assistant-tool.js); everything of a model,
// a key, a chat and a panel is react-doc's package ai-utils.
//
//   new MapAssistantStore({ host, storageKey?, confirmModeByKind?, serviceStore?, account?, accessGet? })
//     host               the editor, as the tools need it
//     storageKey         what the choices of the person are kept under in the browser
//     confirmModeByKind  { delete, create, edit }: each enforced | asked | free
//                        (map-assistant-confirm.js). the page's policy (the plan of the portal)
//     serviceStore       the service layer of the page: where it declares the conversation service,
//                        a model is asked through it for the account
//     account            the account the person acts as (portal/showcase/showcase-account.js:
//                        isOffered, access, isLink), read when it is asked: which places their
//                        conversations are kept in. without one, accessGet says what they may do
//     accessGet          () -> full | edit | read | none (the auth layer of the page). read: the
//                        conversations are shown, and nothing is said in them
//
// A CONVERSATION IS KEPT IN ONE OF TWO PLACES (keep/map-styles-keep.js, doc/map-assistant.md#conversations),
// and WHERE IT IS KEPT AND HOW ITS MODEL IS ASKED GO TOGETHER:
//   browser   kept in this browser (its IndexedDB), and asked FROM THE PAGE ITSELF, with a key of the
//             person's own held by the browser (claudeDirectHarness of ai-utils). Nothing of it
//             reaches a backend of the page: what is said goes to the provider of the model, and
//             nowhere else
//   account   kept at the conversation service, for the account, and asked THROUGH THE SERVICE, with
//             a key the account may use there (a key group opened to it, a key of its own kept
//             there, or a key of this browser handed on with the call): there again on every device
//             the account signs in on
// WHICH PLACES THERE ARE is said by the page and by who the person is:
//   a page without the conversation service (the static site)        browser
//   a page with it, nobody signed in                                  browser
//   a page with it, a person signed in                                browser and account: a new
//                                                                     conversation is the account's, and
//                                                                     one is moved from a place to the other
//   a page with it, an account used through a link somebody shared    account (read only where the link only reads)
// The two are listed as one list (ai-utils: conversationKeeperJoin), each conversation marked with
// its place. The agent shown in the head of the panel (the model, the key) is that of the place of
// the conversation open (agent): a conversation of the browser says the key of the browser, one of
// the account what the account may use.
//
// MOVED, a conversation is kept in the place it went to alone (written there first, removed here
// last), its pictures carried over (inside the entries in the browser, files at the service). The
// one open is moved from what the page holds, and goes on from it: only how it is asked changes.
//
// Either way a conversation is there again after the page was closed, one is taken up again from
// the list of those kept, and one is deleted there (ai-utils: ConversationListStore). What is said
// next in a conversation read back says to the model that it paused, and for how long, and that
// what it saw of the editor before has to be looked at again (MAP_ASSISTANT_RESUME_HINT).

// the panel of the assistant has its words in both languages itself (ai-utils: its chat, its keys,
// its conversations): it is told which one the package shows
aiLanguageSet(() => mapStylesLanguage.code);

// how many times the model may be asked in one turn: drawing a map after a picture takes many steps
const STEP_MAX = 60;
const TEMPLATE_CONVERSATION = 'conversation';
const CONFIRM_LABEL_BY_KIND = { delete: 'Deleting a map', create: 'Making a new map', edit: 'Changing the open map' };
const AGENT_STATUS_READY = 'ready';
// the agent of a place is being reached (not asked yet, or on its way)
const AGENT_STATUS_PENDING_LIST = ['idle', 'connecting'];

// a place as the list of the conversations says it: its words are read when they are drawn, in the
// language shown then
const placeBuild = (id) => ({
	id,
	label: () => keepPlaceLabelGet(id),
	says: () => keepPlaceSaysGet(id),
	moveLabel: () => keepPlaceMoveLabelGet(id),
	moveSays: () => keepPlaceMoveSaysGet(id),
	icon: keepPlaceIconGet(id),
});
const PLACE_BROWSER = placeBuild(KEEP_PLACE_BROWSER);
const PLACE_ACCOUNT = placeBuild(KEEP_PLACE_ACCOUNT);

function blobDataUrlGet(blob) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result ?? ''));
		reader.onerror = () => reject(reader.error ?? new Error('the picture was not read'));
		reader.readAsDataURL(blob);
	});
}

export class MapAssistantStore {
	// the person is dragging out a part of the map to put into their message: { resolve }
	areaPick = null;
	disposeList = [];

	// the agent that asks through the conversation service (null on a page without it): made anew
	// when the account leaves, so the next one signed in is reached as itself
	agentService = null;

	constructor({ host, storageKey = 'map-styles.assistant', confirmModeByKind, serviceStore, account, accessGet } = {}) {
		this.host = host;
		this.storageKey = storageKey;
		this.serviceStore = serviceStore;
		const accessOf = typeof accessGet === 'function' ? accessGet : () => 'full';
		// without an account handed, what the page says the person may do is all that is known
		this.account = account ?? { get access() { return accessOf(); }, isLink: false };
		// the page declares the conversation service: an account is asked through it
		this.isServed = Boolean(serviceStore?.requireGet?.(TEMPLATE_CONVERSATION));
		// the agent that asks from the page itself, with a key of the person's own. on a page with the
		// service it keeps its model and its key apart from those of the service
		this.agentDirect = new AgentServiceStore({ harnessCreate: claudeDirectHarness.create, storageKey: this.isServed ? `${storageKey}.direct` : storageKey });
		this.agentService = this.agentServiceMake();
		// the conversations of this browser
		this.keeperBrowser = conversationKeeperBrowserCreate({ name: storageKey });
		this.keeperShown = { key: null, keeper: null };
		this.place = new AssistantPlaceStore({ storageKey: `${storageKey}.place` });
		const { modeByKind } = mapAssistantConfirmModeRead(confirmModeByKind);
		this.confirm = new AgentConfirmStore({
			storageKey: `${storageKey}.confirm`,
			kindList: MAP_ASSISTANT_CONFIRM_KIND_LIST.map((kind) => ({ id: kind, label: CONFIRM_LABEL_BY_KIND[kind], isEnforced: modeByKind[kind] === 'enforced', isAsked: modeByKind[kind] !== 'free' })),
		});
		this.box = new ChatBoxStore();
		this.toolList = mapAssistantToolListBuild({
			host,
			confirm: this.confirm,
			pictureAnswer: toolAnswerBuild,
			shotRender: async (svg) => blobDataUrlGet(await mapBlockPngBuild(svg, { scale: 1 })),
		});
		// the conversations: kept by the service of the harness (for the account), else in the browser.
		// there is a keeper once a model can be asked
		this.conversations = new ConversationListStore({
			keeperGet: this.keeperGet,
			sessionMake: this.sessionMake,
			storageKey: `${storageKey}.conversation`,
		});
		makeAutoObservable(this, {
			host: false, storageKey: false, serviceStore: false, account: false, isServed: false, agentDirect: false, agentService: observable.ref,
			// read inside what follows the account (computed values, the reaction of the list): no actions
			accessGet: false, keeperHold: false, agentServiceMake: false,
			keeperBrowser: false, keeperShown: false, conversations: false,
			place: false, confirm: false, box: false, toolList: false, disposeList: false, keeperGet: false, sessionMake: false,
		}, { autoBind: true });
		this.disposeList = [
			// a tool that waits for the person is seen: the panel is shown
			reaction(() => Boolean(this.session?.confirmPending), (isPending) => { if (isPending) this.place.open(); }),
			// the agents of the places there are reached once the panel is shown, and again when a place
			// arrives (a person signed in)
			reaction(() => [this.place.isOpen, this.isBrowserOffered, this.isAccountOffered].join('|'), () => this.connect(), { fireImmediately: true }),
			// the account left (signed out, a link ended): whoever comes next is reached as themselves
			reaction(() => this.isAccountOffered, (isOffered) => { if (!isOffered && this.isServed) this.agentService = this.agentServiceMake(); }),
		];
	}

	agentServiceMake() {
		return this.isServed ? new AgentServiceStore({ serviceStore: this.serviceStore, templateName: TEMPLATE_CONVERSATION, docPage: MAP_STYLES_APP, storageKey: this.storageKey }) : null;
	}

	// what the person may do as the account they act as: full | edit | read | none
	accessGet() {
		return this.account.access ?? 'full';
	}

	// ---------- the places the conversations are kept in ----------

	// the account: where the page has the conversation service, and an account is acted as
	get isAccountOffered() {
		return this.isServed && ['full', 'edit', 'read'].includes(this.accessGet());
	}

	// this browser: everywhere but in a tab that uses an account through a link somebody shared
	get isBrowserOffered() {
		if (!this.isServed) return true;
		const access = this.accessGet();
		return this.account.isLink !== true && (access === 'none' || access === 'full');
	}

	// a conversation is moved from a place to the other: by a person signed in, who has both
	get isMoveOffered() {
		return this.isBrowserOffered && this.isAccountOffered && this.accessGet() === 'full';
	}

	// the place of the conversation open (where a new one is made, while none is open yet)
	get placeOpen() {
		return this.conversations.currentPlace || (this.isAccountOffered ? KEEP_PLACE_ACCOUNT : KEEP_PLACE_BROWSER);
	}

	// the agent of the conversation open: what asks its model, with its models and its key. what the
	// head of the panel shows
	get agent() {
		return this.placeOpen === KEEP_PLACE_ACCOUNT && this.agentService ? this.agentService : this.agentDirect;
	}

	// the agents of the places there are, reached (asked once each; asked again after one failed)
	connect() {
		if (!this.place.isOpen) return;
		if (this.isBrowserOffered) void this.agentDirect.connect();
		if (this.isAccountOffered) void this.agentService?.connect();
	}

	dispose() {
		for (const dispose of this.disposeList) dispose();
		this.conversations.dispose();
		this.session?.stop();
	}

	// the conversation open: a session of the harness on its log (null until a model can be asked)
	get session() {
		return this.conversations.session;
	}

	// the person acts as an account through a link that only reads: the conversations are shown, and
	// nothing is said in them
	get isReadOnly() {
		return this.isAccountOffered && this.accessGet() === 'read';
	}

	// where the conversations are kept, once the agents of the places are reached: the places there
	// are, as one keeper (ai-utils: conversationKeeperJoin). the same keeper is answered as the same
	// thing while nothing of it changed: a keeper that changes begins the list again
	keeperGet = () => {
		const direct = this.isBrowserOffered ? this.agentDirect : null;
		const service = this.isAccountOffered ? this.agentService : null;
		// nothing is listed while a place is still being reached: the list is read once, whole
		if ([direct, service].some((agent) => agent && AGENT_STATUS_PENDING_LIST.includes(agent.status))) return this.keeperHold(null, null);
		const isReadOnly = this.isReadOnly;
		const keeperOfBrowser = direct?.status === AGENT_STATUS_READY ? this.keeperBrowser : null;
		const keeperOfAccount = service?.status === AGENT_STATUS_READY ? service.conversationKeeper : null;
		// a service that was not reached: said as a place that lists nothing, beside what the browser keeps
		const accountMessage = service && !keeperOfAccount ? service.message || t('the service was not reached') : '';
		if (!keeperOfBrowser && !keeperOfAccount) return this.keeperHold(null, null);
		const isMoveOffered = this.isMoveOffered && Boolean(keeperOfBrowser && keeperOfAccount) && !isReadOnly;
		const key = [keeperOfBrowser, keeperOfAccount, isReadOnly, isMoveOffered, accountMessage];
		return this.keeperHold(key, () => conversationKeeperJoin({
			partList: [
				...(keeperOfBrowser ? [{ place: PLACE_BROWSER, keeper: keeperOfBrowser }] : []),
				...(keeperOfAccount ? [{ place: PLACE_ACCOUNT, keeper: isReadOnly ? { ...keeperOfAccount, isReadOnly: true } : keeperOfAccount }] : []),
				...(service && !keeperOfAccount && keeperOfBrowser ? [{ place: PLACE_ACCOUNT, keeper: null, message: accountMessage }] : []),
			],
			// a new conversation is the account's where there is one to write to
			placeNewGet: () => (keeperOfAccount && !isReadOnly ? KEEP_PLACE_ACCOUNT : KEEP_PLACE_BROWSER),
			isMoveOffered,
		}));
	};

	// the keeper made for a set of places, kept while the set is the same
	keeperHold(key, make) {
		const held = this.keeperShown;
		const isSame = key === null ? held.key === null : Array.isArray(held.key) && key.every((one, index) => one === held.key[index]);
		if (!isSame) this.keeperShown = { key, keeper: key === null ? null : make() };
		return this.keeperShown.keeper;
	}

	// a session of a conversation, as the keeper of the conversations asks for one (option: its log,
	// and its place: the agent of that place asks its model)
	sessionMake = ({ place, ...option } = {}) => (place === KEEP_PLACE_ACCOUNT && this.agentService ? this.agentService : this.agentDirect).sessionCreate({
		systemText: MAP_ASSISTANT_SYSTEM_TEXT,
		toolList: this.toolList,
		contextTextGet: () => mapAssistantContextTextGet({ host: this.host, confirm: this.confirm }),
		resumeHint: MAP_ASSISTANT_RESUME_HINT,
		stepMax: STEP_MAX,
		...option,
	});

	// another conversation: the one before stays kept, and is taken up again from the list
	conversationNew() {
		this.conversations.startNew();
	}

	// ---------- a picture of the map, put into the message of the person ----------

	// a picture of the open map (or a part of it, in grid lines) put with the message (a square in the row over the text), as a file the message carries
	async shotAttach(range) {
		const host = this.host;
		const id = host.placeGet() === 'map' ? host.mapShownIdGet() : '';
		const data = id ? host.mapDataGet(id) : null;
		if (!data) return { code: -1, message: 'No map is open' };
		try {
			const svg = mapBlockShotBuild(data, { range, width: 1000, drawing: host.drawingGet(id) });
			const blob = await mapBlockPngBuild(svg, { scale: 1 });
			const part = range ? `-rows-${Math.floor(svg.range.rowStart)}-${Math.ceil(svg.range.rowEnd) - 1}-cols-${Math.floor(svg.range.colStart)}-${Math.ceil(svg.range.colEnd) - 1}` : '';
			const name = `${String(data.label || 'map').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 40)}${part}.png`;
			// what the picture shows, said to the model in front of it (ai-utils: the note of a picture)
			const note = `A picture the person took of the editor: the map "${data.label || 'Untitled map'}" (id ${id}) as it is drawn now, ${range ? `its cells rows ${Math.floor(svg.range.rowStart)} to ${Math.ceil(svg.range.rowEnd) - 1}, columns ${Math.floor(svg.range.colStart)} to ${Math.ceil(svg.range.colEnd) - 1}` : 'the whole map'}. The numbers on its frame are cell indices (rows at the left, columns at the top).`;
			return this.box.assetTake(new File([blob], name, { type: 'image/png' }), 'over', { note });
		} catch (error) {
			return { code: -1, message: String(error?.message ?? error) };
		}
	}

	// the part of the map the person sees now
	async shotViewAttach() {
		const range = this.host.stageGet()?.viewportGet()?.lineRange;
		if (!range) return { code: -1, message: 'None of the map is in view' };
		// whole cells: a cell seen in part is drawn whole
		return this.shotAttach({ rowStart: Math.floor(range.rowStart), rowEnd: Math.ceil(range.rowEnd), colStart: Math.floor(range.colStart), colEnd: Math.ceil(range.colEnd) });
	}

	// the person drags out a part of the map: what they dragged, in grid lines, or null when they gave up
	areaPickBegin() {
		this.areaPick?.resolve(null);
		return new Promise((resolve) => {
			runInAction(() => { this.areaPick = { resolve }; });
		});
	}

	areaPickEnd(range) {
		const pick = this.areaPick;
		this.areaPick = null;
		pick?.resolve(range ?? null);
	}

	async shotAreaAttach() {
		const range = await this.areaPickBegin();
		if (!range) return { code: 0, message: '' };
		return this.shotAttach(range);
	}
}
