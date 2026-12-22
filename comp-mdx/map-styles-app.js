// The key this package names itself with at the services of a backend, where its page has one
// (doc/map-styles-product.md): what the conversations of the assistant are filed under (docPage),
// the app a model is asked from (a key group limited to apps answers by it), the space of the
// storage service the maps of an account are kept in, and the app a link of an account opens.
// One key for all of them: a link of an account opens what the account has under it, at every
// service, and nothing else of the account.
export const MAP_STYLES_APP = 'map-styles';

// The sign-up policy of the product (product.yaml: product.policy; doc/map-styles-product.md): the
// name the accounts of the backend know what a person of map-styles is given by (the role of the
// product, a space to keep maps in). A person who signs in or registers in the page does so under
// it, and an account signed in takes what it gives once. A backend without such a policy answers
// that it has none, and nothing else changes.
export const MAP_STYLES_POLICY = 'map-styles';
