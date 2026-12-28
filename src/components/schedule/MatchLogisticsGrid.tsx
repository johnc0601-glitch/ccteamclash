'use client';

import {useEffect, useMemo, useState} from 'react';
import type {Course} from '@/domain/course/Course';
import {MATCH_STATUSES, type Match, type MatchInput} from '@/domain/schedule/Match';
import type {Round} from '@/domain/schedule/Round';
import type {Team} from '@/models/Team';
import {formatScheduleDate, getTeamName} from '@/components/schedule/scheduleDisplay';
import styles from './ScheduleSpreadsheetManagement.module.css';

type Draft = Pick<MatchInput, 'courseId' | 'date' | 'time' | 'status' | 'notes'>;

type MatchLogisticsGridProps = {
  rounds: Round[];
  matches: Match[];
  teams: Team[];
  courses: Course[];
  editable: boolean;
  savingId: string | null;
  onSave: (match: Match, draft: Draft) => Promise<void>;
};

function toDraft(match: Match): Draft {
  return {
    courseId: match.courseId ?? '',
    date: match.date,
    time: match.time ?? '',
    status: match.status,
    notes: match.notes,
  };
}

export function MatchLogisticsGrid({
  rounds,
  matches,
  teams,
  courses,
  editable,
  savingId,
  onSave,
}: MatchLogisticsGridProps) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [expandedMatches, setExpandedMatches] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDrafts(Object.fromEntries(matches.map((match) => [match.id, toDraft(match)])));
  }, [matches]);

  const activeCourses = useMemo(
    () => courses.filter((course) => course.active).sort((left, right) => left.name.localeCompare(right.name)),
    [courses],
  );

  const roundGroups = useMemo(() => [...rounds]
    .sort((left, right) => left.number - right.number)
    .map((round) => ({
      round,
      matches: matches
        .filter((match) => match.roundId === round.id)
        .sort((left, right) => (left.time ?? '').localeCompare(right.time ?? '')
          || getTeamName(left.awayTeamId, teams).localeCompare(getTeamName(right.awayTeamId, teams))),
    }))
    .filter((group) => group.matches.length > 0), [matches, rounds, teams]);

  function setDraftField<K extends keyof Draft>(matchId: string, field: K, value: Draft[K]) {
    setDrafts((current) => ({
      ...current,
      [matchId]: {...current[matchId], [field]: value},
    }));
  }

  function isDirty(match: Match, draft: Draft | undefined) {
    if (!draft) return false;
    const original = toDraft(match);
    return original.courseId !== draft.courseId
      || original.date !== draft.date
      || original.time !== draft.time
      || original.status !== draft.status
      || original.notes !== draft.notes;
  }

  return (
    <div className={styles.logisticsGridWrap}>
      <table className={styles.logisticsGrid}>
        <thead>
          <tr>
            <th className={styles.gridStickyRound}>Round</th>
            <th className={styles.gridStickyMatchup}>Matchup</th>
            <th>Date</th>
            <th>Course</th>
            <th>Time</th>
            <th>Status</th>
            <th>Notes</th>
            <th className={styles.gridSaveHeader}>Save</th>
          </tr>
        </thead>
        {roundGroups.map(({round, matches: roundMatches}) => (
          <tbody key={round.id} className={styles.roundGroup}>
            <tr className={styles.roundDivider}>
              <th colSpan={8}>
                <div className={styles.roundDividerContent}>
                  <strong>Round {round.number}</strong>
                  <span>{round.name}</span>
                  <span>{formatScheduleDate(round.date)}</span>
                  <span>{roundMatches.length} matches</span>
                </div>
              </th>
            </tr>
            {roundMatches.map((match) => {
              const draft = drafts[match.id] ?? toDraft(match);
              const dirty = isDirty(match, draft);
              const saving = savingId === match.id;
              const awayName = getTeamName(match.awayTeamId, teams);
              const homeName = getTeamName(match.homeTeamId, teams);
              const dateIsTbd = draft.date === null;
              const expanded = Boolean(expandedMatches[match.id]);

              return (
                <tr
                  key={match.id}
                  className={`${styles.matchRow}${dirty ? ` ${styles.dirtyRow}` : ''}`}
                  data-expanded={expanded}
                >
                  <td className={styles.gridStickyRound}>
                    <strong>R{round.number}</strong>
                  </td>
                  <td className={styles.gridStickyMatchup}>
                    <span className={styles.matchupTeam}>{awayName}</span>
                    <span className={styles.matchupAt}>@</span>
                    <span className={styles.matchupTeam}>
                      {homeName}
                      <small className={styles.homeTag}>Home</small>
                    </span>
                  </td>
                  <td className={styles.dateCell}>
                    <span className={styles.mobileFieldLabel} aria-hidden="true">Match date</span>
                    <div className={styles.dateControls}>
                      <input
                        aria-label={`Date for ${awayName} at ${homeName}`}
                        type="date"
                        value={draft.date ?? ''}
                        disabled={!editable || saving || dateIsTbd}
                        onChange={(event) => setDraftField(match.id, 'date', event.target.value || null)}
                      />
                      <button
                        type="button"
                        aria-label={`Set date TBD for ${awayName} at ${homeName}`}
                        aria-pressed={dateIsTbd}
                        className={styles.tbdButton}
                        disabled={!editable || saving}
                        onClick={() => setDraftField(
                          match.id,
                          'date',
                          dateIsTbd ? (match.date ?? round.date) : null,
                        )}
                      >
                        TBD
                      </button>
                    </div>
                  </td>
                  <td className={`${styles.mobileExtra} ${styles.courseCell}`}>
                    <span className={styles.mobileFieldLabel} aria-hidden="true">Course</span>
                    <select
                      aria-label={`Course for ${awayName} at ${homeName}`}
                      value={draft.courseId ?? ''}
                      disabled={!editable || saving}
                      onChange={(event) => setDraftField(match.id, 'courseId', event.target.value)}
                    >
                      <option value="">Select course</option>
                      {activeCourses.map((course) => (
                        <option key={course.id} value={course.id}>{course.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className={styles.mobileExtra}>
                    <span className={styles.mobileFieldLabel} aria-hidden="true">Time</span>
                    <input
                      aria-label={`Time for ${awayName} at ${homeName}`}
                      type="time"
                      value={draft.time ?? ''}
                      disabled={!editable || saving}
                      onChange={(event) => setDraftField(match.id, 'time', event.target.value)}
                    />
                  </td>
                  <td className={styles.mobileExtra}>
                    <span className={styles.mobileFieldLabel} aria-hidden="true">Status</span>
                    <select
                      aria-label={`Status for ${awayName} at ${homeName}`}
                      className={styles.statusSelect}
                      data-status={draft.status}
                      value={draft.status}
                      disabled={!editable || saving}
                      onChange={(event) => setDraftField(match.id, 'status', event.target.value as Draft['status'])}
                    >
                      {MATCH_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                  </td>
                  <td className={`${styles.mobileExtra} ${styles.notesCell}`}>
                    <span className={styles.mobileFieldLabel} aria-hidden="true">Notes</span>
                    <input
                      aria-label={`Notes for ${awayName} at ${homeName}`}
                      type="text"
                      value={draft.notes}
                      disabled={!editable || saving}
                      placeholder="Optional"
                      onChange={(event) => setDraftField(match.id, 'notes', event.target.value)}
                    />
                  </td>
                  <td className={styles.gridSaveCell}>
                    <button
                      type="button"
                      className={styles.mobileDetailsButton}
                      aria-expanded={expanded}
                      aria-label={`${expanded ? 'Fewer' : 'More'} fields for ${awayName} at ${homeName}`}
                      onClick={() => setExpandedMatches((current) => ({...current, [match.id]: !expanded}))}
                    >
                      {expanded ? 'Fewer fields' : 'More fields'} <span aria-hidden="true">{expanded ? '−' : '+'}</span>
                    </button>
                    <button
                      type="button"
                      className={styles.gridSaveButton}
                      aria-label={`${saving ? 'Saving' : dirty ? 'Save' : 'Saved'} ${awayName} at ${homeName}`}
                      data-dirty={dirty ? 'true' : 'false'}
                      disabled={!editable || !dirty || saving}
                      onClick={() => void onSave(match, draft)}
                    >
                      {saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}
