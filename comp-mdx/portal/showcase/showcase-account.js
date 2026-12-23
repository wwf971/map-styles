import { MAP_STYLES_POLICY } from '../../map-styles-app.js';
import { DRAFT_PARTITION_ACCOUNT } from './ShowcaseEditorStore.js';

// The account the reader acts as in the portal Showcase (doc/map-styles-product.md): none on a page
// without a backend (the static site), the account signed in on a page that has one (the product),
// or the account of a link somebody shared, used without signing in.
//
//   showcaseAccountBuild({ stores, serviceGet }) -> account
//     stores       the stores of the page (useDocStores of react-doc): its auth layer, its service layer
//     serviceGet   () -> the api of the object providing the portal (config.objectFrontend)
//
//   account.providerRef   the auth provider the account is of ('' : the page has no accounts)
//   account.isOffered     the page has accounts
//   account.access        full | edit | read | none: what the reader may do as the account
//                         (react-doc: sessionAccessGet). full on a page without accounts
//   account.isLink        the account is acted as through a link (edit or read)
//   account.name          what the account is called ('' while nobody is signed in)
//   account.isSignedOut   the page has accounts and nobody is acted as: a visitor, whose things are
//                         kept in this browser alone (doc/map-styles-keep.md)
//   account.signIn(reason)   the sign-in of the page opened, saying why it is asked for: a person
//                         signs in, or registers, under the sign-up policy of the product
//
// Every member is read from the stores when it is asked: read inside an observer, a reaction or a
// computed value, it is followed (a link taken by the tab, a person signing in or out).

const TEMPLATE_CONVERSATION = 'conversation';

export function showcaseAccountBuild({ stores, serviceGet }) {
	const authStore = stores?.authStore ?? null;
	const serviceStore = stores?.serviceStore ?? null;
	const account = {
		// the provider of the storage point the maps of the reader are kept at, else that of the
		// backend of the conversation service: one account for both, on a page that has them
		get providerRef() {
			if (!authStore) return '';
			const ofPartition = serviceGet()?.partitionProviderRefGet?.(DRAFT_PARTITION_ACCOUNT) || '';
			if (ofPartition) return ofPartition;
			return serviceStore?.requireGet?.(TEMPLATE_CONVERSATION) ? serviceStore.providerRefOfTargetGet?.({ templateName: TEMPLATE_CONVERSATION }) || '' : '';
		},
		get isOffered() {
			return account.providerRef !== '';
		},
		get access() {
			const providerRef = account.providerRef;
			return providerRef ? authStore.sessionAccessGet(providerRef) : 'full';
		},
		get isLink() {
			const providerRef = account.providerRef;
			return providerRef ? Boolean(authStore.sessionLinkGet(providerRef)) : false;
		},
		get name() {
			const providerRef = account.providerRef;
			const identity = providerRef ? authStore.sessionGet(providerRef)?.identity : null;
			return identity?.name || identity?.userName || '';
		},
		get isSignedOut() {
			return account.isOffered && account.access === 'none';
		},
		// the maps of the account asked for again (the account was just given what it needs to keep them)
		placeRefresh() {
			void serviceGet()?.partitionRefresh?.(DRAFT_PARTITION_ACCOUNT);
		},
		signIn(reason = '') {
			const providerRef = account.providerRef;
			if (!providerRef) return;
			void authStore.signInOpen(providerRef, { reason, policy: MAP_STYLES_POLICY });
		},
	};
	return account;
}
