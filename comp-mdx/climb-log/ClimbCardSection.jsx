import { useState } from 'react';
import { CrossIcon } from '@wwf971/react-comp-misc';
import { t } from '../i18n/map-styles-i18n.js';
import { climbDateToday } from './ClimbLogStore.js';

// The climbing log's part of a mountain's card (doc/climb-log.md#the-card): climbed or not, the climbs
// with their days and words, each taken out by its cross, and a form to add one (its day and words,
// written by its button, never per letter); or why the record cannot be changed here. The rest of the
// card (the icon, the facts) is the icon map's (IconItemCard).
//
//   mountain, climbList     the mountain and its climbs, oldest first
//   isEditable, editReason  whether climbs can be added and taken out, and why not
//   placeText               where the record is kept
//   onClimbAdd({ mountainId, date, note }), onClimbRemove(climbId)

export function ClimbCardSection({ mountain, climbList, isEditable, editReason, placeText, onClimbAdd, onClimbRemove }) {
	// the climb being written: kept while this mountain's card is shown (the caller keys the section by it)
	const [date, setDate] = useState(climbDateToday);
	const [note, setNote] = useState('');
	const isDateValid = /^\d{4}-\d{2}-\d{2}$/.test(date);
	const isClimbed = climbList.length > 0;
	return (
		<section className="climb-card">
			<div className="climb-card-state">
				<span className={`climb-card-state-word ${isClimbed ? 'is-climbed' : ''}`}>{isClimbed ? t('Climbed') : t('Not yet climbed')}</span>
				{climbList.length > 1 ? <span className="climb-card-state-count">{t('{count} times', { count: climbList.length })}</span> : null}
			</div>
			{climbList.length ? (
				<ul className="climb-list">
					{climbList.map((climb) => (
						<li key={climb.id} className="climb-row">
							<span className={`climb-date ${climb.date ? '' : 'is-unknown'}`}>{climb.date ?? t('Day not known')}</span>
							<span className="climb-note">{climb.note ?? ''}</span>
							{isEditable ? (
								<button type="button" className="icon-button is-small" aria-label={t('Take this entry out')} title={t('Take this entry out')} onClick={() => onClimbRemove(climb.id)}><CrossIcon /></button>
							) : null}
						</li>
					))}
				</ul>
			) : null}
			{isEditable ? (
				<form
					className="climb-add"
					onSubmit={(event) => {
						event.preventDefault();
						if (!isDateValid) return;
						onClimbAdd({ mountainId: mountain.id, date, note: note.trim() });
						setDate(climbDateToday());
						setNote('');
					}}
				>
					<input type="date" className="climb-input" aria-label={t('Day')} value={date} max="9999-12-31" onChange={(event) => setDate(event.target.value)} />
					<input type="text" className="climb-input is-note" aria-label={t('Words, if you like')} placeholder={t('Words, if you like')} value={note} onChange={(event) => setNote(event.target.value)} />
					<button type="submit" className="climb-button is-primary" disabled={!isDateValid} title={isDateValid ? '' : t('Choose the day first')}>{t('Add a climb')}</button>
				</form>
			) : (
				<p className="climb-card-why">{editReason || t('This record is only read here')}</p>
			)}
			{placeText ? <p className="climb-card-place">{placeText}</p> : null}
		</section>
	);
}

export default ClimbCardSection;
