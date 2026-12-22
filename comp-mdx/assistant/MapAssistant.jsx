import { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Camera, Crop, Eye, Map as MapIcon } from 'lucide-react';
import { DocMenu, docMenuEntryBuild } from '@wwf971/react-doc';
import { AgentConfirmControl } from '@react-doc-package/ai-utils/comp-mdx/confirm/AgentConfirmControl.jsx';
import { AssistantDock } from '@react-doc-package/ai-utils/comp-mdx/place/AssistantDock.jsx';
import { AssistantPanel } from '@react-doc-package/ai-utils/comp-mdx/service/AssistantPanel.jsx';
import { t } from '../i18n/map-styles-i18n.js';
import { KEEP_PLACE_ACCOUNT } from '../keep/map-styles-keep.js';
import { MapAssistantAreaPick } from './MapAssistantAreaPick.jsx';
import './MapAssistant.css';

// The assistant of an editor of block maps, as a panel (doc/map-assistant.md): a conversation with
// a language model that works in the editor through its apis (map-assistant-tool.js). The host of
// the editor puts it LAST in the row of its editor: it stands beside the editor, or floats over it,
// as the person chooses in its head (ai-utils: AssistantDock).
//
//   ┌ the editor ───────────────────────────────┐ ┌ Assistant  [model ▾] [key] [asks first] [▯|▣] × ┐
//   │                                           │ │ [▢ the conversation open ⌃⌄] [✎]: those kept     │
//   │                                           │ │ the conversation: what was said, the tools      │
//   │   the map                                 │ │ called, the pictures taken                      │
//   │                                           │ │ ┌ Delete the map “Kanto”?  [Keep it] [Delete] ┐ │
//   │                                           │ │ └──────────────────────────────────────────────┘ │
//   │                                           │ │ [+] [📷] / …                              [Send] │
//   └───────────────────────────────────────────┘ └──────────────────────────────────────────────────┘
//
// What is the editor's own here is little: the words around the panel, and the picture of the map a
// person puts into their message (the camera of the box: the whole map, what is in view, or a part
// they drag out on the map). The panel, its box, the keys, the model and the loop that runs the
// tools are ai-utils'.
//
// A conversation is kept in this browser or for the account (MapAssistantStore.js): the list of the
// conversations marks each with its place, and moves one where a person signed in has both. The
// head of the panel shows the model and the key of how the conversation OPEN is asked
// (assistant.agent): from the page with a key of the person's own, or through the service.
//
//   assistant            the MapAssistantStore of the editor
//   config.mainWidthMin  the least width of what stands before the panel in its row (the editor, and
//                        what the host shows beside it): narrower, the panel floats

const CONFIRM_LABEL = {
	delete: () => t('Deleting a map'),
	create: () => t('Making a new map'),
	edit: () => t('Changing the open map'),
};

export const MapAssistant = observer(function MapAssistant({ assistant, config = {} }) {
	const [shotMenu, shotMenuSet] = useState(null);
	if (!assistant) return null;
	const host = assistant.host;
	const isMapOpen = host.placeGet() === 'map';
	const said = (answer) => {
		if (answer && answer.code !== 0) assistant.box.noticeSet(answer.message || t('The picture was not made'));
	};
	const isReadOnly = assistant.isReadOnly;
	// who only reads says nothing, so begins nothing
	const commandList = isReadOnly ? [] : [{
		name: 'new',
		label: t('New conversation'),
		description: t('Start a new conversation; this one stays kept, and is taken up again from the list of conversations'),
		run: () => assistant.conversationNew(),
	}];
	const actionList = [{
		id: 'map-shot',
		icon: Camera,
		title: t('Put a picture of the map into the message: the whole map, what is in view, or a part you drag out'),
		isDisabled: !isMapOpen,
		reason: t('Open a map first: a picture is taken of the map in the editor'),
		onPress: (event) => {
			const box = event.currentTarget.getBoundingClientRect();
			shotMenuSet(shotMenu ? null : { point: { x: box.left, y: box.top - 4 }, anchorElement: event.currentTarget });
		},
	}];
	const confirmControl = <AgentConfirmControl data={{ store: assistant.confirm }} config={{ labelGet: (kind) => CONFIRM_LABEL[kind.id]?.() ?? '' }} />;
	return (
		<>
			<AssistantDock data={{ store: assistant.place }} config={{ title: t('Assistant'), panelId: 'mapStylesAssistant', className: 'map-assistant-surface', mainWidthMin: config.mainWidthMin }}>
				{({ placement, headTrailing }) => (
					<AssistantPanel
						data={{ store: assistant.agent, conversations: assistant.conversations, boxStore: assistant.box }}
						config={{
							title: placement === 'side' ? t('Assistant') : '',
							// beside the editor the head has a row of its own for the name: what is asked about first
							// stands there, before the switch; floating, after the key
							...(placement === 'side' ? { headTrailing: <>{confirmControl}{headTrailing}</> } : { headExtra: confirmControl }),
							emptyText: isReadOnly
								? t('The conversations of this account with the assistant are listed above. You are reading them through a link that only reads: nothing can be said here.')
								: assistant.placeOpen === KEEP_PLACE_ACCOUNT
									? t('Ask about your maps, or ask for a change: “make the grid 20 × 14”, “color the northern blocks blue”, “draw this picture as a map”. The assistant works in the editor beside it: it looks at the map, shows you parts of it, and changes it when you ask. What you type, the pictures you put in and what it reads of your maps go to the model you choose, through the service of this site. Your conversations are kept for your account.')
									: t('Ask about your maps, or ask for a change: “make the grid 20 × 14”, “color the northern blocks blue”, “draw this picture as a map”. The assistant works in the editor beside it: it looks at the map, shows you parts of it, and changes it when you ask. What you type, the pictures you put in and what it reads of your maps go to the model you choose, with a key of your own. Your conversations are kept in this browser.'),
							placeholder: isMapOpen ? t('Ask about this map, or ask for a change') : t('Ask for a new map, or about your maps'),
							commandList,
							actionList,
							attachAccept: ['image/'],
						}}
					/>
				)}
			</AssistantDock>
			{shotMenu ? (
				<DocMenu
					point={shotMenu.point}
					anchorElement={shotMenu.anchorElement}
					minWidth={230}
					itemList={[
						docMenuEntryBuild('whole', MapIcon, t('The whole map')),
						docMenuEntryBuild('view', Eye, t('What is in view now')),
						docMenuEntryBuild('area', Crop, t('A part you drag out…'), { title: t('Drag over the part of the map to put into the message') }),
					]}
					onClose={() => shotMenuSet(null)}
					onChoose={(id) => {
						shotMenuSet(null);
						if (id === 'whole') void assistant.shotAttach().then(said);
						if (id === 'view') void assistant.shotViewAttach().then(said);
						if (id === 'area') void assistant.shotAreaAttach().then(said);
					}}
				/>
			) : null}
			{assistant.areaPick ? <MapAssistantAreaPick assistant={assistant} /> : null}
		</>
	);
});

// the button that shows and hides the assistant, for the bar of the host: a state of the editor, so
// it is marked while the panel is shown
export const MapAssistantToggle = observer(function MapAssistantToggle({ assistant, className = '' }) {
	if (!assistant) return null;
	const isOpen = assistant.place.isOpen;
	return (
		<button
			type="button"
			className={`map-assistant-toggle ${className}`}
			aria-pressed={isOpen}
			title={isOpen ? t('Hide the assistant: the conversation stays as it is') : assistant.isReadOnly ? t('The conversations of this account with the assistant of the editor') : t('An assistant that works in the editor with you: it looks at your maps and changes them when you ask')}
			onClick={assistant.place.toggle}
		>
			<AssistantMark />
			<span>{t('Assistant')}</span>
		</button>
	);
});

// the mark of the assistant: a spark
function AssistantMark() {
	return (
		<svg className="map-assistant-mark" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
			<path d="M12 2.5l2.2 6.3 6.3 2.2-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2z" fill="currentColor" />
			<path d="M19 15.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" fill="currentColor" opacity="0.7" />
		</svg>
	);
}
