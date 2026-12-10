import { makeAutoObservable, runInAction } from 'mobx';
import { climbRecordEmptyBuild, climbRecordMerge, climbRecordTextBuild, climbRecordTextParse } from './ClimbRecord';

// What one climbing log keeps while it is shown (doc/climb-log.md#where-a-record-lives): the record
// of the object as changed and not yet saved, the record kept in the browser and the one of a
// session, whether it is being saved, and the last message.

export const climbDateToday = (date = new Date()) => {
	const pad = (value) => String(value).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export class ClimbLogStore {
	// the record of the object as changed and not yet saved; null: as it is written
	recordDraft = null;
	// the record kept in this browser and those of sessions, by key: read once, when first shown (not
	// observed; the revision is, and counts the changes)
	recordByKey = new Map();
	recordRevision = 0;
	status = 'idle';
	message = '';
	isMessageError = false;

	constructor() {
		// reading a kept record is no action: what reads it follows the revision
		makeAutoObservable(this, { recordByKey: false, recordKeptGet: false }, { autoBind: true });
	}

	// what the browser kept under its key; a session (sessionStart given) begins from that record with
	// what the browser kept added, under a key of its own, so that the browser's copy is never touched
	recordKeptGet(key, setKey, sessionStart = null) {
		void this.recordRevision;
		if (sessionStart) {
			const sessionKey = `${key}#session`;
			if (!this.recordByKey.has(sessionKey)) this.recordByKey.set(sessionKey, climbRecordMerge({ ...sessionStart, label: '', set: setKey }, this.recordKeptGet(key, setKey)));
			return this.recordByKey.get(sessionKey);
		}
		if (!this.recordByKey.has(key)) {
			let record = null;
			try {
				const text = globalThis.localStorage?.getItem(key);
				const parsed = text ? climbRecordTextParse(text) : null;
				if (parsed?.code === 0) record = parsed.data;
			} catch {
				// no storage: a record for this visit of the page only
			}
			this.recordByKey.set(key, record ?? climbRecordEmptyBuild('', setKey));
		}
		return this.recordByKey.get(key);
	}

	// isWritten false: the change lasts until the page is left (a session)
	recordKeptSet(key, record, isWritten = true) {
		this.recordByKey.set(key, record);
		this.recordRevision += 1;
		if (!isWritten) return;
		try {
			globalThis.localStorage?.setItem(key, climbRecordTextBuild(record));
		} catch {
			this.messageSet('This browser keeps nothing: the record lasts until the page is left', true);
		}
	}

	recordDraftSet(record) {
		this.recordDraft = record;
		this.messageSet('');
	}

	messageSet(message, isError = false) {
		this.message = message;
		this.isMessageError = isError;
	}

	async save(service, assetKey) {
		if (!this.recordDraft) return;
		const text = climbRecordTextBuild(this.recordDraft);
		this.status = 'saving';
		const result = await service.assetWrite(assetKey, text, 'saved from the climbing log');
		runInAction(() => {
			this.status = 'idle';
			if (result.code !== 0) {
				this.messageSet(result.message || 'The record was not saved', true);
				return;
			}
			this.recordDraft = null;
			this.messageSet('Saved');
		});
	}
}
