import { t } from '../i18n/map-styles-i18n.js';

// Where a thing of the reader's is kept (doc/map-styles-keep.md): a map of the editor, a conversation
// with the assistant. Each thing is kept in ONE of two places, and says which:
//
//   browser   in this browser only: its own storage, on this device. Nothing of it is sent anywhere
//             to be kept. The only place there is on a page without accounts, and for whoever is not
//             signed in
//   account   for the account signed in, at the services of the page: there again on every device
//             the account signs in on
//
// A person signed in sees both, each marked, and moves a thing from one place to the other: it is
// then kept in the place it went to alone, and what the page holds of it goes on being used as it is.
//
// The words and the mark of a place are here, so that maps and conversations say them alike.

export const KEEP_PLACE_BROWSER = 'browser';
export const KEEP_PLACE_ACCOUNT = 'account';
export const KEEP_PLACE_LIST = [KEEP_PLACE_BROWSER, KEEP_PLACE_ACCOUNT];

// a place, in a word or two: what a switch and a mark are labelled with
export function keepPlaceLabelGet(place) {
	return place === KEEP_PLACE_ACCOUNT ? t('Your account') : t('This browser');
}

// a place, in a sentence: what being kept there means
export function keepPlaceSaysGet(place) {
	return place === KEEP_PLACE_ACCOUNT
		? t('Kept for your account: there again wherever you sign in.')
		: t('Kept in this browser only: not on another device, and gone when the data of this site is cleared.');
}

// the action that moves a thing to a place, as a menu names it
export function keepPlaceMoveLabelGet(place) {
	return place === KEEP_PLACE_ACCOUNT ? t('Move to your account') : t('Move to this browser');
}

// what moving a thing to a place does, in a sentence under the action
export function keepPlaceMoveSaysGet(place) {
	return place === KEEP_PLACE_ACCOUNT
		? t('Kept for your account from then on, and no longer in this browser.')
		: t('Kept in this browser only from then on, and no longer for your account.');
}
