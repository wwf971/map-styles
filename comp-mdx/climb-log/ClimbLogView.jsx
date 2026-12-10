import { useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { timeTextGet } from '@wwf971/react-doc';
import { IconMapGallery } from '../icon-map/IconMapGallery.jsx';
import { iconMapAssetRead, iconMapViewRead } from '../icon-map/IconMapObject.js';
import { t } from '../i18n/map-styles-i18n.js';
import { ClimbCardSection } from './ClimbCardSection.jsx';
import { ClimbLogStore } from './ClimbLogStore.js';
import { climbAdd, climbProgressGet, climbRecordByMountainGet, climbRecordEmptyBuild, climbRecordTextParse, climbRemove } from './ClimbRecord';
import './ClimbLog.css';

// The mode "log" of a climbing log (doc/climb-log.md): the mountains of an icon set on their map and
// in their gallery (the icon map's layout, IconMapGallery), with one person's climbs. What the icon map
// is given of them: the classes climbed and not-climbed on every mountain (the looks of the log draw a
// flag and a paler color by them), how many are climbed in each group, a head with the count, and the
// log's part of each card.
//
//   param.set, param.look, param.view, param.layout   as for the mode icons (IconMapObjectView.jsx)
//   param.record   a record of the object (an asset reference): read, and changed in the edit mode of
//                  the page (a draft, written by Save); "browser": the reader's own record, kept in this
//                  browser; "session": the reader's own for this visit, starting from param.recordFrom
//                  (a record of the object) and what this browser kept, changed freely and never
//                  written (a demonstration); absent, no record: the mountains only
//   param.recordFrom   with record: session, the record of the object it starts from

export const CLIMB_LOG_KIND_RECORD = 'climb-record';
const RECORD_BROWSER = 'browser';
const RECORD_SESSION = 'session';
const recordKeyGet = (service, setKey) => `map-styles.climb-log.record.${service.ref}.${setKey}`;
const climbRecordRead = (service, ref) => iconMapAssetRead(service, CLIMB_LOG_KIND_RECORD, ref, { parse: climbRecordTextParse });

// the classes the looks of a climbing log go by
const CLASS_CLIMBED = ['climbed'];
const CLASS_NOT_CLIMBED = ['not-climbed'];

export const ClimbLogView = observer(function ClimbLogView({ data = {}, config = {} }) {
	const service = config.objectFrontend;
	const [store] = useState(() => new ClimbLogStore());
	const param = data.param ?? {};
	const read = service ? iconMapViewRead(service, param) : null;
	const isSession = param.record === RECORD_SESSION;
	const isKept = param.record === RECORD_BROWSER || isSession;
	const recordRead = service && !isKept && param.record ? climbRecordRead(service, param.record) : null;
	const recordFromRead = service && isSession && param.recordFrom ? climbRecordRead(service, param.recordFrom) : null;
	const setKey = read?.setAsset?.key ?? '';
	const recordKey = service ? recordKeyGet(service, setKey) : '';
	const isReady = read?.status === 'done' && (!recordFromRead || recordFromRead.status === 'done' || recordFromRead.status === 'error');
	const sessionStart = isSession ? (recordFromRead?.status === 'done' ? recordFromRead.data : climbRecordEmptyBuild()) : null;
	const record = !isReady ? null
		: isKept ? store.recordKeptGet(recordKey, setKey, sessionStart)
			: recordRead?.status === 'done' ? store.recordDraft ?? recordRead.data : null;
	const iconSet = read?.iconSet ?? null;
	const climbListByMountain = useMemo(() => climbRecordByMountainGet(record), [record]);
	// every mountain climbed or not, an array of one class each (the same arrays: a mountain whose state
	// stays is not drawn again); no record, no classes
	const classListById = useMemo(() => (record && iconSet ? new Map(iconSet.itemList.map((item) => [item.id, climbListByMountain.has(item.id) ? CLASS_CLIMBED : CLASS_NOT_CLIMBED])) : null), [record, iconSet, climbListByMountain]);
	const progress = useMemo(() => (record && iconSet ? climbProgressGet(iconSet, record) : null), [record, iconSet]);
	const groupNoteById = useMemo(() => (progress ? new Map(progress.byGroup.map((one) => [one.groupId, `${one.climbedCount} / ${one.mountainCount}`])) : null), [progress]);

	if (!service) return <p className="doc-error">ClimbLogMode is a mode of a frontend object (ObjectFrontend).</p>;
	if (read.status === 'error') return <p className="doc-error">{t('The mountains cannot be read: {message}', { message: read.message })}</p>;
	if (!isReady) return <p className="climb-log-wait">{t('Reading the mountains…')}</p>;

	const isEditing = service.docState?.isEditing === true;
	const isEditable = isKept || (recordRead?.status === 'done' && isEditing && service.isEditable === true);
	const editReason = isKept || recordRead?.status !== 'done' ? '' : !isEditing ? t('Switch the page to Edit to add to this record') : service.isEditable === true ? '' : service.editUnavailableReason || t('This page cannot be changed here');
	const placeText = isSession ? t('A try-out: what you add here lasts until the page is left, and nothing is saved.') : isKept ? t('Your record is kept in this browser only.') : '';
	const recordChange = (next) => (isSession ? store.recordKeptSet(`${recordKey}#session`, next, false) : isKept ? store.recordKeptSet(recordKey, next) : store.recordDraftSet(next));
	const onClimbAdd = (climb) => {
		if (!record || !isEditable) return;
		const result = climbAdd(record, climb, { time: timeTextGet() });
		if (result.code === 0) recordChange(result.data);
		else store.messageSet(result.message, true);
	};
	const onClimbRemove = (climbId) => {
		if (record && isEditable) recordChange(climbRemove(record, climbId));
	};
	const isDirty = !isKept && store.recordDraft !== null;
	const isFilled = param.layout === 'fill';
	return (
		<div className={`climb-log not-prose ${isFilled ? 'is-filled' : ''}`}>
			{recordRead?.status === 'error' ? <p className="doc-error">{t('The record cannot be read: {message}', { message: recordRead.message })}</p> : null}
			{recordFromRead?.status === 'error' ? <p className="doc-error">{t('The record cannot be read: {message}', { message: recordFromRead.message })}</p> : null}
			{read.baseMessage ? <p className="doc-error">{t('The base map cannot be read: {message}', { message: read.baseMessage })}</p> : null}
			{isDirty || store.message ? (
				<div className={`climb-log-bar ${isDirty ? 'is-dirty' : ''}`}>
					<span className={store.isMessageError ? 'is-error' : ''}>{isDirty ? t('The record has unsaved changes') : t(store.message)}</span>
					{isDirty ? (
						<span className="climb-log-bar-button-list">
							<button type="button" className="climb-button" disabled={store.status !== 'idle'} onClick={() => store.recordDraftSet(null)}>{t('Revert')}</button>
							<button type="button" className="climb-button is-primary" disabled={store.status !== 'idle' || !isEditable} title={isEditable ? t('Write the record as the next version of its asset') : editReason} onClick={() => store.save(service, recordRead.asset.key)}>{t('Save')}</button>
						</span>
					) : null}
				</div>
			) : null}
			<IconMapGallery
				data={{ iconSet, baseMap: read.baseMap, lookList: read.lookList }}
				config={{ view: param.view, lookId: read.lookFirstId, isFilled }}
				head={(
					<>
						{iconSet.label ? <strong>{iconSet.label}</strong> : null}
						{progress ? <ClimbProgress progress={progress} /> : null}
					</>
				)}
				classListById={classListById}
				groupNoteById={groupNoteById}
				cardContentGet={record ? (mountain) => (
					<ClimbCardSection
						key={mountain.id}
						mountain={mountain}
						climbList={climbListByMountain.get(mountain.id) ?? []}
						isEditable={isEditable}
						editReason={editReason}
						placeText={placeText}
						onClimbAdd={onClimbAdd}
						onClimbRemove={onClimbRemove}
					/>
				) : null}
			/>
		</div>
	);
});

export default ClimbLogView;

// how many mountains are climbed, of how many: a count and a bar
function ClimbProgress({ progress }) {
	const share = progress.mountainCount ? progress.climbedCount / progress.mountainCount : 0;
	return (
		<span className="climb-progress" title={t('{climbed} of {count} climbed', { climbed: progress.climbedCount, count: progress.mountainCount })}>
			<span className="climb-progress-count">
				<strong>{progress.climbedCount}</strong>
				<span> / {progress.mountainCount}</span>
			</span>
			<span className="climb-progress-word">{t('Climbed')}</span>
			<span className="climb-progress-bar" aria-hidden="true">
				<span style={{ width: `${share * 100}%` }} />
			</span>
		</span>
	);
}
