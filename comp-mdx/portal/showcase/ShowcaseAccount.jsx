import { useEffect, useMemo } from 'react';
import { observer } from 'mobx-react-lite';
import { AuthSessionLine, useDocStores } from '@wwf971/react-doc';
import { PublicLinkButton } from '@react-doc-package/public-link/comp-mdx/link/PublicLinkButton.jsx';
import { PublicLinkStore } from '@react-doc-package/public-link/comp-mdx/link/PublicLinkStore.js';
import { publicLinkLanguageSet } from '@react-doc-package/public-link/comp-mdx/word/public-link-word.js';
import { MAP_STYLES_APP, MAP_STYLES_POLICY } from '../../map-styles-app.js';
import { mapStylesLanguage, t } from '../../i18n/map-styles-i18n.js';

// The account of the reader in the bar of the portal (doc/map-styles-product.md): who is signed
// in (or whose link the tab uses), and, for a person signed in, the links of their account.
//
//   [ Share 2 ]  [ (T) Tim ⌄ ]         signed in: the links of the account, and the account
//   [ (T) Tim ⌄ ] Shared link · read only      a tab that uses an account through a link
//   [ Sign in ]                         nobody signed in: a visitor, whose maps and conversations
//                                       are kept in this browser alone (doc/map-styles-keep.md)
//
// A VISITOR SIGNS IN, OR REGISTERS, IN THE PAGE, under the sign-up policy of the product
// (map-styles-app.js): nothing of what the page holds is lost by it. An account signed in takes
// what that policy gives once in a browser (the role of the product, a space for its maps): one
// that registered elsewhere at the same backend has an account, and not yet what map-styles needs.
//
// Drawn only on a page that has accounts (account.isOffered): the static site shows nothing here.
//
// SHARE is the links of the account for this app (react-doc: backend_remote/account-link): an
// address anyone opens without signing in, to use map-styles as the account, reading only or
// reading and changing, as its owner says, for as long as they say. The panel is the package
// public-link's; the links are kept by the accounts of the backend, through the auth layer of the
// page (authStore.linkApiGet). A link is issued by a person signed in alone: a tab that itself
// uses a link offers none.
//
//   account   the account of the reader (showcase-account.js)

// the panel of the links has its words in both languages itself: it is told which one is shown
publicLinkLanguageSet(() => mapStylesLanguage.code);

const TEMPLATE_CONVERSATION = 'conversation';
// the accounts that took the sign-up policy of the product in this browser, by their subject
const POLICY_TAKEN_KEY = 'map-styles.account.policyTaken';

function policyTakenIs(subject) {
	try {
		return (JSON.parse(globalThis.localStorage?.getItem(POLICY_TAKEN_KEY) || '[]') ?? []).includes(subject);
	} catch {
		return false;
	}
}

function policyTakenRemember(subject) {
	try {
		const list = JSON.parse(globalThis.localStorage?.getItem(POLICY_TAKEN_KEY) || '[]') ?? [];
		globalThis.localStorage?.setItem(POLICY_TAKEN_KEY, JSON.stringify([...new Set([...list, subject])].slice(-20)));
	} catch {
		// asked again at the next visit
	}
}

// what a link gives, in the language shown. the service says them in English with its answer; the
// two it has are worded here, and one it would add later is shown as the service says it
const PERMISSION_WORD_BY_ID = {
	read: () => ({ label: t('Read only'), says: t('Whoever holds the link sees your maps and your conversations with the assistant. They change nothing, and ask the assistant nothing.') }),
	edit: () => ({ label: t('Read and change'), says: t('Whoever holds the link uses map-styles as you do: they change your maps, and talk to the assistant with the keys your account may use here.') }),
};

// the link api of the accounts, with what it says a link gives worded in the language shown
function linkApiWorded(api) {
	const describeWorded = (describe) => (describe && Array.isArray(describe.permissionList)
		? { ...describe, permissionList: describe.permissionList.map((one) => ({ ...one, ...(PERMISSION_WORD_BY_ID[one.id]?.() ?? {}) })) }
		: describe);
	return {
		...api,
		list: async (target) => {
			const result = await api.list(target);
			return result?.code === 0 && result.data ? { ...result, data: { ...result.data, describe: describeWorded(result.data.describe) } } : result;
		},
	};
}

export const ShowcaseAccount = observer(function ShowcaseAccount({ account }) {
	const { authStore, serviceStore } = useDocStores();
	const providerRef = account?.providerRef ?? '';
	const access = account?.access ?? 'none';
	// the links of the account for this app: for a person signed in, where the accounts keep links
	const linkApi = providerRef && access === 'full' ? authStore?.linkApiGet?.(providerRef, MAP_STYLES_APP) ?? null : null;
	const linkStore = useMemo(() => (linkApi ? new PublicLinkStore({
		api: linkApiWorded(linkApi),
		target: { app: MAP_STYLES_APP },
		// the address of a link: this page, with the link (a product leads whoever opens it through its way in)
		urlBuild: (link) => authStore.linkUrlBuild(providerRef, link, { pageUrl: window.location.href }),
	}) : null), [linkApi, authStore, providerRef]);
	useEffect(() => () => linkStore?.dispose(), [linkStore]);
	// whoever holds a link works with the assistant through the instance of the conversation service
	// the account holds, and a link makes none: a person signed in holds one from their first visit
	const isConversationOffered = Boolean(serviceStore?.requireGet?.(TEMPLATE_CONVERSATION));
	useEffect(() => {
		if (access === 'full' && isConversationOffered) void serviceStore.instanceOfTemplateEnsure(TEMPLATE_CONVERSATION);
	}, [access, isConversationOffered, serviceStore]);
	// a person signed in takes what the sign-up policy of the product gives, once in this browser:
	// asked before anything of the account is, so that its space and its role are there
	const subject = providerRef && access === 'full' ? authStore?.sessionGet(providerRef)?.identity?.subject ?? '' : '';
	useEffect(() => {
		if (!subject || policyTakenIs(subject)) return;
		void authStore.policyTake(providerRef, MAP_STYLES_POLICY).then((result) => {
			// a backend without such a policy (-3) is asked no more; one that did not answer is asked again
			if (result?.code === 0 || result?.code === -3) policyTakenRemember(subject);
			// what the account was given is in its session now: its maps are asked for again
			if (result?.code === 0) account.placeRefresh?.();
		});
	}, [subject, providerRef, authStore, account]);
	if (!account?.isOffered) return null;
	return (
		<span className="map-showcase-account">
			{linkStore ? (
				<PublicLinkButton
					store={linkStore}
					label={t('Share')}
					panelTitle={t('Links of your account')}
					targetLabel={t('your account in map-styles')}
					says={t('A link lets anyone who holds it use map-styles as your account, without signing in: your maps, and your conversations with the assistant. Give “Read only” to show them, “Read and change” to let somebody work in them. A link ends when you say, and at once when you revoke it.')}
					className="map-showcase-account-share"
				/>
			) : null}
			<AuthSessionLine providerRef={providerRef} isNameShown={false} signInOption={{ policy: MAP_STYLES_POLICY }} reason={t('Sign in to keep your maps and your conversations with the assistant for your account. What this browser keeps stays here until you move it.')} />
		</span>
	);
});
