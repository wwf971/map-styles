// What the assistant of an editor of block maps asks the person about before it does it
// (doc/map-assistant.md#asking-first): the kinds of things, and the mode of each, which the page
// that shows the editor decides (the plan of the portal Showcase: assistant.confirm of its topic
// of kind editor). Pure.
//
//   kinds   delete   a map of the person removed
//           create   a map made
//           edit     the open map changed (one step, which undo takes back)
//   modes   enforced   asked about always: the person cannot switch it off
//           asked      asked about, unless the person switches it off in the panel
//           free       done without asking, unless the person switches the asking on

export const MAP_ASSISTANT_CONFIRM_KIND_LIST = ['delete', 'create', 'edit'];
export const MAP_ASSISTANT_CONFIRM_MODE_LIST = ['enforced', 'asked', 'free'];
export const MAP_ASSISTANT_CONFIRM_MODE_DEFAULT = { delete: 'enforced', create: 'asked', edit: 'free' };

// the modes as a page gives them, read forgivingly -> { modeByKind, problemList }: a kind without a
// valid mode has its default, and a mode that is none is said
export function mapAssistantConfirmModeRead(modeByKindInput) {
	const modeByKind = {};
	const problemList = [];
	const given = modeByKindInput && typeof modeByKindInput === 'object' && !Array.isArray(modeByKindInput) ? modeByKindInput : {};
	for (const kind of MAP_ASSISTANT_CONFIRM_KIND_LIST) {
		const mode = given[kind];
		if (mode === undefined || mode === null) modeByKind[kind] = MAP_ASSISTANT_CONFIRM_MODE_DEFAULT[kind];
		else if (MAP_ASSISTANT_CONFIRM_MODE_LIST.includes(mode)) modeByKind[kind] = mode;
		else {
			modeByKind[kind] = MAP_ASSISTANT_CONFIRM_MODE_DEFAULT[kind];
			problemList.push(`assistant.confirm.${kind} is one of ${MAP_ASSISTANT_CONFIRM_MODE_LIST.join(', ')} (${String(mode)})`);
		}
	}
	for (const kind of Object.keys(given)) {
		if (!MAP_ASSISTANT_CONFIRM_KIND_LIST.includes(kind)) problemList.push(`assistant.confirm has no kind ${kind}: ${MAP_ASSISTANT_CONFIRM_KIND_LIST.join(', ')}`);
	}
	return { modeByKind, problemList };
}
