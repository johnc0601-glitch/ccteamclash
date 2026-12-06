'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import {expandRoundPointLedger, encodeRoundPointNote, sourcePointRound, type PointRound, correctionReviewIssues, remainingScoreboardPositions, hydrateImportRows, applyIdentityCorrection, editedBoardIssues, resultSlotsReviewed, resultVacancyKey as vacancyKey, preparePenaltyEdits, type PenaltyEditRow, prepareWhiteboardImport, type WhiteboardReview, type WhiteboardAward, type WhiteboardImportPlayer} from '@/services/matches/TCWhiteboardImport';
import {
  loadResultContests,
  loadResultCorrectionDraft,
  saveResultCorrectionDraft,
  publishResultCorrection,
  loadResultProcessingStatus,
  loadResultRosterPlayers,
  loadResultStructuralPoints,
  loadResultsRound,
  loadResultsWorkspace,
  saveOfficeResult,
  type ResultProcessingStatus,
  type ResultRosterPlayer,
  type ResultStructuralCategory,
  type ResultStructuralPointInput,
} from '@/app/office/results/actions';
import type {Course} from '@/domain/course/Course';
import type {
  MatchResult,
  ResultContest,
  ResultContestFormat,
  ResultContestInput,
  ResultContestOutcome,
  ResultContestSide,
  ResultsFieldErrors,
} from '@/domain/results/MatchResult';
import type {LaunchPlayer} from '@/domain/launch/LaunchData';
import type {Match} from '@/domain/schedule/Match';
import type {Round} from '@/domain/schedule/Round';
import type {Schedule} from '@/domain/schedule/Schedule';
import type {Team} from '@/models/Team';
import styles from './ResultsManagement.module.css';

const NO_PLAYER = '__confirmed_no_player__';

type EditorState = {
  match: Match;
  result?: MatchResult;
};

type ResultsManagementProps = {
  initialSchedules: Schedule[];
  initialRounds: Round[];
  initialMatches: Match[];
  initialResults: MatchResult[];
  initialTeams: Team[];
  initialCourses: Course[];
  initialRoundId: string;
  initialPlayers: LaunchPlayer[];
  initialMatchId?: string;
  requestedMatchNotFound?: boolean;
  previewReadOnly?: boolean;
};

export function ResultsManagement({
  initialSchedules,
  initialRounds,
  initialMatches,
  initialResults,
  initialTeams,
  initialCourses,
  initialRoundId,
  initialPlayers,
  initialMatchId = '',
  requestedMatchNotFound = false,
  previewReadOnly = false,
}: ResultsManagementProps) {
  const [schedules, setSchedules] = useState(initialSchedules);
  const [rounds, setRounds] = useState(initialRounds);
  const [matches, setMatches] = useState(initialMatches);
  const [results, setResults] = useState(initialResults);
  const [teams, setTeams] = useState(initialTeams);
  const [courses, setCourses] = useState(initialCourses);
  const [roundId, setRoundId] = useState(initialRoundId);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [homeScore, setHomeScore] = useState('');
  const [awayScore, setAwayScore] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ResultsFieldErrors>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [contests, setContests] = useState<ResultContestInput[]>([]);
  const [correctionMode,setCorrectionMode]=useState(false);
  const [correctionText,setCorrectionText]=useState('');
  const [correctionSavedAt,setCorrectionSavedAt]=useState<string|null>(null);
  const [storedCorrection,setStoredCorrection]=useState<string|null>(null);
  const [pendingOutcomes,setPendingOutcomes]=useState<Set<string>>(new Set());
  const [boardTab,setBoardTab]=useState<'Singles'|'Doubles'|'Points'>('Singles');
  const [expandedRows,setExpandedRows]=useState<Set<string>>(new Set());
  const [playerSearch,setPlayerSearch]=useState<Record<string,string>>({});
  const [confirmedVacancies, setConfirmedVacancies] = useState<Set<string>>(new Set());
  const [officialRosterPlayers, setOfficialRosterPlayers] = useState<ResultRosterPlayer[]>([]);
  const [homeAdjustment, setHomeAdjustment] = useState<{category: ResultStructuralCategory | ''; note: string}>({category: '', note: ''});
  const [awayAdjustment, setAwayAdjustment] = useState<{category: ResultStructuralCategory | ''; note: string}>({category: '', note: ''});
  const [processingStatus, setProcessingStatus] = useState<ResultProcessingStatus | null>(null);
  const [whiteboardPreview, setWhiteboardPreview] = useState<WhiteboardReview | null>(null);
  const [importedAwards, setImportedAwards] = useState<WhiteboardAward[]>([]);
  const [savedAdjustments, setSavedAdjustments] = useState<ResultStructuralPointInput[]>([]);
  const [penaltyEdits, setPenaltyEdits] = useState<PenaltyEditRow[] | null>(null);
  const [penaltyEditError, setPenaltyEditError] = useState('');
  const [editorLoading, setEditorLoading] = useState(false);
  const [importAliasesReviewed, setImportAliasesReviewed] = useState(false);
  const [importAdjustmentsReviewed, setImportAdjustmentsReviewed] = useState(false);
  const [importApplied, setImportApplied] = useState(false);
  const boardIssues=editedBoardIssues(contests);
  const unresolvedSlots=contests.flatMap(c=>c.players.filter(p=>!p.playerId.trim()).map(p=>({contestId:c.id,side:p.side,slot:p.slot}))).filter(p=>!confirmedVacancies.has(vacancyKey(p.contestId,p.side,p.slot)));
  const importBlocked = Boolean(whiteboardPreview && (!importApplied || whiteboardPreview.sourceErrors.length || unresolvedSlots.length || boardIssues.length || contests.some(c=>c.players.some(p=>!p.playerId.trim()))
    || (!importAliasesReviewed)
    || (needsAdjustmentReview(whiteboardPreview) && !importAdjustmentsReviewed)));
  const openedDirectMatch = useRef(false);
  const editorGeneration = useRef(0);
  const [importReading, setImportReading] = useState(false);
  const [importFailed, setImportFailed] = useState(false);
  const [importPayload, setImportPayload] = useState<unknown>(null);
  const [identityOverrides, setIdentityOverrides] = useState<Record<string, string>>({});

  async function load(preferredRoundId?: string) {
    const workspace = await loadResultsWorkspace(preferredRoundId || roundId);
    if (!workspace.ok) {
      setMessage(workspace.message);
      return;
    }
    setSchedules(workspace.data.schedules);
    setTeams(workspace.data.teams);
    setCourses(workspace.data.courses);
    setResults(workspace.data.results);
    setRounds(workspace.data.rounds);
    setRoundId(workspace.data.roundId);
    setMatches(workspace.data.matches);
  }

  async function selectRound(nextRoundId: string) {
    editorGeneration.current += 1;
    setImportReading(false);
    setRoundId(nextRoundId);
    const round = await loadResultsRound(nextRoundId);
    if (!round.ok) {
      setMessage(round.message);
      setMatches([]);
      return;
    }
    setMatches(round.data);
    setEditor(null);
    setWhiteboardPreview(null);
    setConfirmedVacancies(new Set());
    setPenaltyEdits(null);
    setPenaltyEditError('');
    setImportedAwards([]);
    setSavedAdjustments([]);
    setImportApplied(false);
    setMessage('');
  }

  async function openEditor(match: Match) {
    setCorrectionMode(false);setCorrectionText('');setCorrectionSavedAt(null);setStoredCorrection(null);setPendingOutcomes(new Set());setBoardTab('Singles');setExpandedRows(new Set());setPlayerSearch({});
    const generation = ++editorGeneration.current;
    setImportReading(false);
    setImportPayload(null);
    setImportFailed(false);
    const result = results.find((candidate) => candidate.matchId === match.id);
    setEditor({match, result});
    setEditorLoading(true);
    setWhiteboardPreview(null);
    setConfirmedVacancies(new Set());
    setPenaltyEdits(null);
    setPenaltyEditError('');
    setImportedAwards([]);
    setSavedAdjustments([]);
    setImportApplied(false);
    setImportAliasesReviewed(false);
    setImportAdjustmentsReviewed(false);
    setHomeScore(result?.homeScore === null || result?.homeScore === undefined ? '' : String(result.homeScore));
    setAwayScore(result?.awayScore === null || result?.awayScore === undefined ? '' : String(result.awayScore));
    setFieldErrors({});
    setMessage('');
    const [contestResult, rosterResult, structuralResult, processingResult, correctionResult] = await Promise.all([
      loadResultContests(match.id),
      loadResultRosterPlayers(match.id),
      loadResultStructuralPoints(match.id),
      loadResultProcessingStatus(match.id),
      result?.status==='Published'?loadResultCorrectionDraft(match.id):Promise.resolve(null),
    ]);
    if (generation !== editorGeneration.current) return;
    if (!contestResult.ok) {
      setContests([]);
      setOfficialRosterPlayers([]);
      setProcessingStatus(null);
      setMessage(contestResult.message);
      setEditorLoading(false);
      return;
    }
    setContests(contestResult.data.map(contest => toContestInput(contest, match)));
    if (rosterResult.ok) {
      setOfficialRosterPlayers(rosterResult.data);
    } else {
      setOfficialRosterPlayers([]);
      setMessage(rosterResult.message);
    }
    if (structuralResult.ok) {
      // Keep ALL saved adjustment categories for this match. Imported results
      // may contain e.g. WomenBonus +2 and NoShow +0.5 for the same team.
      setSavedAdjustments(structuralResult.data.map(point => ({
        awardedTeamId: point.awardedTeamId,
        category: point.category,
        points: point.points,
        note: point.note ?? '',
      })));
      const homePoint = structuralResult.data.find((point) => point.awardedTeamId === match.homeTeamId);
      const awayPoint = structuralResult.data.find((point) => point.awardedTeamId === match.awayTeamId);
      setHomeAdjustment({
        category: homePoint?.category ?? '',
        note: homePoint?.note ?? '',
      });
      setAwayAdjustment({
        category: awayPoint?.category ?? '',
        note: awayPoint?.note ?? '',
      });
    } else {
      setSavedAdjustments([]);
      setHomeAdjustment({category: '', note: ''});
      setAwayAdjustment({category: '', note: ''});
      setMessage(structuralResult.message || 'Could not load official scoring adjustments. Saving is disabled.');
    }
    if(correctionResult?.ok&&correctionResult.data){setStoredCorrection(correctionResult.data.payload);setCorrectionSavedAt(correctionResult.data.updatedAt);}
    else if(correctionResult&&!correctionResult.ok)setMessage(correctionResult.message);
    setProcessingStatus(processingResult.ok ? processingResult.data : null);
    setEditorLoading(false);
  }

  // Direct commissioner review links open the exact match instead of a round list.
  useEffect(() => {
    if (!initialMatchId || openedDirectMatch.current) return;
    const selected = initialMatches.find((match) => match.id === initialMatchId);
    if (!selected) return;
    openedDirectMatch.current = true;
    void openEditor(selected);
    // Match is selected only once during initial hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMatchId]);

  async function save(action: 'draft' | 'publish' | 'reopen') {
    if(correctionMode){setMessage('Published correction worksheet only. Export the proposal for verified CI replay.');return;}
    if(action!=='reopen'&&pendingOutcomes.size){setMessage('Choose the official outcome for every new row before saving.');return;}
    if (!editor || editorLoading || importReading || saving || importFailed) return;
    if (action === 'publish' && !allSlotsReviewed) {setMessage('Select a player or explicitly choose No player for every slot. Remove completely empty matchups.');return;}
    if (action !== 'reopen' && penaltyEdits !== null) {setMessage('Apply or cancel penalty edits before saving.');return;}
    if (action !== 'reopen' && (importBlocked || boardIssues.length)) {
      setMessage('Resolve the highlighted import items before saving.');
      return;
    }
    if (previewReadOnly) {
      setMessage('Preview only: saving drafts and finalizing matches are disabled. Review the imported JSON locally.');
      return;
    }
    setSaving(true);
    setFieldErrors({});

    const parsedHomeScore = parseScore(homeScore);
    const parsedAwayScore = parseScore(awayScore);
    const audit = resultAudit(contests, parsedHomeScore, parsedAwayScore);

    if (editorLoading) {
      setSaving(false);
      setMessage('Wait for the official result and penalty entries to load before saving.');
      return;
    }
    if (hasBreakdown && !breakdownMatches) {
      setSaving(false);
      setMessage('The imported or saved penalty breakdown no longer matches the final score. Edit the penalty breakdown or correct the score before saving.');
      return;
    }
    if (action === 'publish') {
      if (audit.homeResidual < 0 || audit.awayResidual < 0) {
        setSaving(false);
        setMessage('The official score is lower than the entered matchup points. Review the result rows before finalizing.');
        return;
      }
      if (!adjustmentReasonsComplete) {
        setSaving(false);
        setMessage('Choose a reason for every additional scoring adjustment before finalizing.');
        return;
      }
    }

    const structuralPoints: ResultStructuralPointInput[] = hasBreakdown
      ? breakdown.map(point => ({...point}))
      : [];
    if (!hasBreakdown) {
      if (editor.match.homeTeamId && audit.homeResidual > 0 && homeAdjustment.category) {
        structuralPoints.push({
          awardedTeamId: editor.match.homeTeamId,
          category: homeAdjustment.category,
          points: audit.homeResidual,
          note: homeAdjustment.note,
        });
      }
      if (editor.match.awayTeamId && audit.awayResidual > 0 && awayAdjustment.category) {
        structuralPoints.push({
          awardedTeamId: editor.match.awayTeamId,
          category: awayAdjustment.category,
          points: audit.awayResidual,
          note: awayAdjustment.note,
        });
      }
    }

    const input = {
      homeScore: parsedHomeScore,
      awayScore: parsedAwayScore,
      contests,
    };
    const result = await saveOfficeResult(
      action,
      editor.match.id,
      editor.match.seasonId,
      input,
      structuralPoints,
    );
    setSaving(false);
    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? {});
      setMessage(result.message);
      return;
    }
    // Preserve every category across a draft save, so a follow-up Finalize
    // cannot silently replace a two-category official award with one category.
    if (action !== 'reopen') {
      setSavedAdjustments(structuralPoints);
      setImportedAwards([]);
    }
    setMessage(
      action === 'draft'
        ? 'Draft saved.'
        : action === 'publish'
          ? 'Match finalized. Clash Index, stats, standings, and Clash Pulse data are ready.'
          : 'Result reopened.',
    );
    if (whiteboardPreview && importApplied && JSON.stringify(contests) === JSON.stringify(whiteboardPreview.contests)) {
      try {
        const stored = JSON.parse(localStorage.getItem('cctc-whiteboard-identities-v1') || '{}');
        localStorage.setItem('cctc-whiteboard-identities-v1', JSON.stringify({...stored, ...Object.fromEntries(whiteboardPreview.identities.filter(x => x.playerId).map(x => [x.key, x.playerId]))}));
      } catch { /* Browser storage is optional. Import remains usable. */ }
    }
    await load(roundId);
    setEditor({match: editor.match, result: result.data});
    if (action === 'publish') {
      const status = await loadResultProcessingStatus(editor.match.id);
      setProcessingStatus(status.ok ? status.data : null);
    }
  }


  function stageImport(preview: WhiteboardReview) {
    if(!editor)return;
    setBoardTab('Singles');setExpandedRows(new Set());setPlayerSearch({});setPendingOutcomes(new Set());
    setConfirmedVacancies(new Set());
    setPenaltyEdits(null);
    setPenaltyEditError('');
    setWhiteboardPreview(preview);
    setImportApplied(false);
    setImportAliasesReviewed(false);
    setImportAdjustmentsReviewed(false);
    if (!preview.matchVerified) {setMessage('File does not match this scheduled match. Existing draft has not been replaced.'); return;}
    setHomeScore(String(preview.homeScore));
    setAwayScore(String(preview.awayScore));
    setContests(hydrateImportRows(preview,{id:editor.match.id,date:editor.match.date,homeTeamId:editor.match.homeTeamId,awayTeamId:editor.match.awayTeamId,homeTeamName:'',awayTeamName:''}));
    setSavedAdjustments([]);
    setImportedAwards(preview.awards);
    setHomeAdjustment({category: '', note: ''});
    setAwayAdjustment({category: '', note: ''});
    setImportApplied(true);
    setMessage('Scoreboard loaded. Correct highlighted players directly in their rows, review points, then finalize.');
  }

  function importCandidates(): WhiteboardImportPlayer[] {
    if (!editor) return [];
    const teamIds = new Set([editor.match.homeTeamId, editor.match.awayTeamId]);
    const official: WhiteboardImportPlayer[] = officialRosterPlayers.map(row => ({
      ...row, pdgaNumber: initialPlayers.find(p => p.id === row.id)?.pdgaNumber || '',
    }));
    const lockedIds = new Set(official.map(p => p.id));
    return [...official, ...initialPlayers.filter(p => p.active && p.currentTeamId && teamIds.has(p.currentTeamId) && !lockedIds.has(p.id)).map(p => ({
      id: p.id, name: p.name, teamId: p.currentTeamId!, pdgaNumber: p.pdgaNumber || '', outsideLockedRoster: true,
    }))];
  }

  function prepareImport(json: unknown, overrides: Record<string, string>) {
    if (!editor) return;
    const candidates = importCandidates();
    stageImport(prepareWhiteboardImport(json, {
      id: editor.match.id, date: editor.match.date, homeTeamId: editor.match.homeTeamId, awayTeamId: editor.match.awayTeamId,
      homeTeamName: teamNames.get(editor.match.homeTeamId || '') || '', awayTeamName: teamNames.get(editor.match.awayTeamId || '') || '',
    }, candidates, overrides));
  }

  async function reviewWhiteboardFile(file: File) {
    if (!editor || editorLoading || saving || editor.result?.status === 'Published') return;
    const generation = ++editorGeneration.current;
    setImportReading(true);
    setWhiteboardPreview(null);
    setConfirmedVacancies(new Set());
    setPenaltyEdits(null);
    setPenaltyEditError('');
    setImportApplied(false);
    setImportPayload(null);
    setImportFailed(false);
    try {
      if (file.size > 3_000_000) throw new Error('Export exceeds 3 MB.');
      const json: unknown = JSON.parse(await file.text());
      if (generation !== editorGeneration.current) return;
      let overrides: Record<string, string> = {};
      try {
        const stored = JSON.parse(localStorage.getItem('cctc-whiteboard-identities-v1') || '{}');
        if (stored && typeof stored === 'object' && !Array.isArray(stored)) overrides = stored;
      } catch { /* No saved mappings. */ }
      setIdentityOverrides(overrides);
      setImportPayload(json);
      prepareImport(json, overrides);
    } catch {
      if (generation === editorGeneration.current) {setImportFailed(true); setMessage('Unable to read this results file. Choose a valid export under 3 MB, or reopen this match to continue manually.');}
    } finally {
      if (generation === editorGeneration.current) setImportReading(false);
    }
  }

  function resolveIdentity(key: string, playerId: string) {
    if(!editor || !whiteboardPreview?.matchVerified)return;
    const next = {...identityOverrides, [key]: playerId};
    const review=prepareWhiteboardImport(importPayload,{
      id:editor.match.id,date:editor.match.date,homeTeamId:editor.match.homeTeamId,awayTeamId:editor.match.awayTeamId,
      homeTeamName:teamNames.get(editor.match.homeTeamId||'')||'',awayTeamName:teamNames.get(editor.match.awayTeamId||'')||'',
    },importCandidates(),next);
    setIdentityOverrides(next);
    setWhiteboardPreview(review);
    setContests(current=>applyIdentityCorrection(current,review,key));
    setImportAliasesReviewed(false);
    if(!review.identities.find(x=>x.key===key)?.playerId)setMessage('Identity could not be confirmed. Check the source PDGA number or choose the correct team player.');
  }

  const audit = useMemo(
    () => resultAudit(contests.filter(c=>!pendingOutcomes.has(c.id)), parseScore(homeScore), parseScore(awayScore)),
    [contests, homeScore, awayScore,pendingOutcomes],
  );

  const breakdown = useMemo((): ResultStructuralPointInput[] => {
    if (!editor?.match.homeTeamId || !editor?.match.awayTeamId) return [];
    // Use the new file's verified categories if freshly imported, otherwise
    // reuse the COMPLETE official draft adjustment ledger from the database.
    if (!importedAwards.length) return savedAdjustments;
    const grouped = new Map<string, ResultStructuralPointInput>();
    for (const award of importedAwards) {
      const awardedTeamId = award.side === 'Home' ? editor.match.homeTeamId : editor.match.awayTeamId;
      const key = awardedTeamId + '|' + award.category;
      const note=encodeRoundPointNote(sourcePointRound(award.note),award.points,award.note);
      const previous = grouped.get(key);
      grouped.set(key, previous
        ? {...previous, points: previous.points + award.points, note:(previous.note ?? '')+'; '+note}
        : {awardedTeamId, category:award.category, points:award.points, note});
    }
    return Array.from(grouped.values());
  }, [editor?.match.homeTeamId,editor?.match.awayTeamId,importedAwards,savedAdjustments]);
  const hasBreakdown = breakdown.length > 0;
  const breakdownMatches = Boolean(editor && Math.abs(
    breakdown.filter(point => point.awardedTeamId === editor.match.homeTeamId)
      .reduce((total, point) => total + point.points, 0) - audit.homeResidual,
  ) < 0.001 && Math.abs(
    breakdown.filter(point => point.awardedTeamId === editor.match.awayTeamId)
      .reduce((total, point) => total + point.points, 0) - audit.awayResidual,
  ) < 0.001);
  const adjustmentReasonsComplete = hasBreakdown
    ? breakdownMatches
    : (audit.homeResidual <= 0 || Boolean(homeAdjustment.category))
      && (audit.awayResidual <= 0 || Boolean(awayAdjustment.category));

  const allSlotsReviewed = resultSlotsReviewed(contests, confirmedVacancies);
  const correctionIssues=correctionMode?correctionReviewIssues(contests,confirmedVacancies,pendingOutcomes,adjustmentReasonsComplete,penaltyEdits!==null,parseScore(homeScore),parseScore(awayScore),audit.homeResidual,audit.awayResidual):[];
  const canEditPenalties = Boolean(editor && (editor.result?.status !== 'Published'||correctionMode) && !editorLoading && !importReading && !saving && !importFailed && (!whiteboardPreview || (importApplied && !whiteboardPreview.sourceErrors.length)) && contests.length > 0);

  function beginPenaltyEdits() {
    if (!editor || !canEditPenalties) return;
    const homeId = editor.match.homeTeamId || '', awayId = editor.match.awayTeamId || '';
    const rows: PenaltyEditRow[] = importedAwards.length ? importedAwards.map(a => ({
      awardedTeamId: a.side === 'Home' ? homeId : awayId, category:a.category, points:String(a.points), note:a.note, round:sourcePointRound(a.note),
    })) : expandRoundPointLedger(breakdown);
    if (!rows.length) {
      if (audit.homeResidual > 0) rows.push({awardedTeamId:homeId,category:homeAdjustment.category || 'Other',points:String(audit.homeResidual),note:homeAdjustment.note});
      if (audit.awayResidual > 0) rows.push({awardedTeamId:awayId,category:awayAdjustment.category || 'Other',points:String(audit.awayResidual),note:awayAdjustment.note});
    }
    setPenaltyEdits(rows);
    setPenaltyEditError('');
  }

  function applyPenaltyEdits() {
    if (!editor || !canEditPenalties || penaltyEdits === null || !editor.match.homeTeamId || !editor.match.awayTeamId) return;
    const result = preparePenaltyEdits(penaltyEdits, editor.match.homeTeamId, editor.match.awayTeamId, audit.homeContestPoints, audit.awayContestPoints);
    if (!result.ok) {setPenaltyEditError(result.message);return;}
    setSavedAdjustments(result.ledger);
    setImportedAwards([]);
    setHomeScore(String(result.homeScore));
    setAwayScore(String(result.awayScore));
    setHomeAdjustment({category:'',note:''});
    setAwayAdjustment({category:'',note:''});
    setImportAdjustmentsReviewed(true);
    setPenaltyEdits(null);
    setPenaltyEditError('');
    setMessage('Commissioner penalty edits applied to draft. Final scores recalculated; the original import and player contests are unchanged.');
  }

  const teamNames = useMemo(() => new Map(teams.map((team) => [team.id, team.name])), [teams]);
  const courseNames = useMemo(() => new Map(courses.map((course) => [course.id, course.name])), [courses]);
  const scheduleNames = useMemo(() => new Map(schedules.map((schedule) => [schedule.id, schedule.name])), [schedules]);
  const playersByTeam = useMemo(() => {
    const grouped = new Map<string, LaunchPlayer[]>();
    for (const player of initialPlayers.filter((candidate) => candidate.active && candidate.currentTeamId)) {
      const rows = grouped.get(player.currentTeamId!) ?? [];
      rows.push(player);
      grouped.set(player.currentTeamId!, rows);
    }
    return grouped;
  }, [initialPlayers]);

  const officialPlayersByTeam = useMemo(() => {
    const grouped = new Map<string, ResultRosterPlayer[]>();
    for (const player of officialRosterPlayers) {
      const rows = grouped.get(player.teamId) ?? [];
      rows.push(player);
      grouped.set(player.teamId, rows);
    }
    return grouped;
  }, [officialRosterPlayers]);

  function resultPlayersForTeam(teamId: string | null): Array<{id: string; name: string}> {
    if (!teamId) return [];
    const official = officialPlayersByTeam.get(teamId);
    if (!official?.length) return playersByTeam.get(teamId) ?? [];
    return [...official, ...(playersByTeam.get(teamId) ?? []).filter(p => !official.some(o => o.id === p.id))];
  }

  function addContest(format: ResultContestFormat) {
    if (!editor?.match.homeTeamId || !editor.match.awayTeamId) return;
    const position = Math.max(0, ...contests.filter((contest) => contest.format === format).map((contest) => contest.position)) + 1;
    const playerSlots = format === 'Singles' ? [1] as const : [1, 2] as const;
    const id = editor.match.id+'-'+format.toLowerCase()+'-'+position;
    setExpandedRows(current=>new Set([...current,id]));
    setPendingOutcomes(current=>new Set([...current,id]));
    setContests([...contests, {
      id,
      format,
      position,
      sourceDetails:{sourceMatchId:'manual-'+editor.match.id,sourceRound:format},
      homeOutcome: 'T',
      awayOutcome: 'T',
      homeScore: null,
      awayScore: null,
      players: (['Home', 'Away'] as const).flatMap((side) => playerSlots.map((slot) => ({
        playerId: '',
        teamId: side === 'Home' ? editor.match.homeTeamId! : editor.match.awayTeamId!,
        side,
        slot,
      }))),
    }]);
  }

  function replaceBoard(next:ResultContestInput[],recalculate:boolean){
    setContests(next);
    if(recalculate){
      const totals=resultAudit(next.filter(c=>!pendingOutcomes.has(c.id)),null,null);
      const previous=resultAudit(contests.filter(c=>!pendingOutcomes.has(c.id)),parseScore(homeScore),parseScore(awayScore));
      const homeExtras=hasBreakdown?breakdown.filter(p=>p.awardedTeamId===editor?.match.homeTeamId).reduce((s,p)=>s+p.points,0):Math.max(0,previous.homeResidual);
      const awayExtras=hasBreakdown?breakdown.filter(p=>p.awardedTeamId===editor?.match.awayTeamId).reduce((s,p)=>s+p.points,0):Math.max(0,previous.awayResidual);
      setHomeScore(String(totals.homeContestPoints+homeExtras));
      setAwayScore(String(totals.awayContestPoints+awayExtras));
    }
  }

  function updateContest(index: number, update: Partial<ResultContestInput>) {
    replaceBoard(contests.map((contest, contestIndex) => contestIndex === index ? {...contest, ...update} : contest), 'homeOutcome' in update);
  }

  function updateOutcome(index: number, homeOutcome: ResultContestOutcome) {
    if(pendingOutcomes.has(contests[index].id)){
      const id=contests[index].id, next=contests.map((c,i)=>i===index?{...c,homeOutcome,awayOutcome:(homeOutcome==='W'?'L':homeOutcome==='L'?'W':'T') as ResultContestOutcome}:c);
      const pending=new Set(pendingOutcomes);pending.delete(id);setPendingOutcomes(pending);
      const totals=resultAudit(next.filter(c=>!pending.has(c.id)),null,null);
      setHomeScore(String(totals.homeContestPoints+Math.max(0,audit.homeResidual)));
      setAwayScore(String(totals.awayContestPoints+Math.max(0,audit.awayResidual)));
      setContests(next);return;
    }
    updateContest(index, {
      homeOutcome,
      awayOutcome: homeOutcome === 'W' ? 'L' : homeOutcome === 'L' ? 'W' : 'T',
      homeScore: null,
      awayScore: null,
    });
  }

  function updatePlayer(index: number, side: ResultContestSide, slot: 1 | 2, playerId: string) {
    const source=whiteboardPreview?.sourceSlots.find(s=>s.contestId===contests[index].id&&s.side===side&&s.slot===slot);
    const existing=contests[index].players.find(p=>p.side===side&&p.slot===slot);
    if(source && !existing?.playerId && playerId && playerId!==NO_PLAYER){resolveIdentity(source.key,playerId);return;}
    const key = vacancyKey(contests[index].id,side,slot);
    setConfirmedVacancies(current => {
      const next = new Set(current);
      if (playerId === NO_PLAYER) next.add(key); else next.delete(key);
      return next;
    });
    if (whiteboardPreview) setImportAliasesReviewed(false);
    updateContest(index, {
      players: contests[index].players.map((player) =>
        player.side === side && player.slot === slot ? {...player, playerId:playerId === NO_PLAYER ? '' : playerId} : player),
    });
  }

  function buildCorrectionJson(){
    if(!editor||!correctionMode)return null;
    // Export is evidence only, not publication. Incomplete worksheets must be recoverable too.
    const data={schema:'ccteamclash.correction-proposal/v1',matchId:editor.match.id,seasonId:editor.match.seasonId,originalUpdatedAt:editor.result?.updatedAt,originalHomeScore:editor.result?.homeScore,originalAwayScore:editor.result?.awayScore,homeScore:parseScore(homeScore),awayScore:parseScore(awayScore),contests,adjustments:hasBreakdown?breakdown:[...(audit.homeResidual>0&&homeAdjustment.category?[{awardedTeamId:editor.match.homeTeamId,category:homeAdjustment.category,points:audit.homeResidual,note:homeAdjustment.note}]:[]),...(audit.awayResidual>0&&awayAdjustment.category?[{awardedTeamId:editor.match.awayTeamId,category:awayAdjustment.category,points:audit.awayResidual,note:awayAdjustment.note}]:[])],createdAt:new Date().toISOString(),reviewStatus:correctionIssues.length?'NeedsReview':'Reviewed',reviewIssues:correctionIssues,pendingOutcomeIds:[...pendingOutcomes],confirmedVacancies:[...confirmedVacancies],unappliedPenaltyEdits:penaltyEdits};
    return JSON.stringify(data,null,2);
  }

  function exportCorrection(){
    const json=buildCorrectionJson();if(!json||!editor)return;
    setCorrectionText(json);
    const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='ccteamclash-correction-'+editor.match.id+'.json';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    setMessage('Correction file prepared. If your browser does not download it, copy the JSON below. Official results and CI remain unchanged.');
  }

  function resumeCorrection(){
    if(!storedCorrection||!editor)return;
    try{
      const p=JSON.parse(storedCorrection);
      if(p.schema!=='ccteamclash.correction-proposal/v1'||p.matchId!==editor.match.id||!Array.isArray(p.contests)||!Array.isArray(p.adjustments))throw new Error('Invalid worksheet');
      setContests(p.contests);setHomeScore(p.homeScore===null?'':String(p.homeScore));setAwayScore(p.awayScore===null?'':String(p.awayScore));
      setSavedAdjustments(p.adjustments);setImportedAwards([]);setConfirmedVacancies(new Set<string>(p.confirmedVacancies||[]));setPendingOutcomes(new Set<string>(p.pendingOutcomeIds||[]));setPenaltyEdits(p.unappliedPenaltyEdits||null);
      setHomeAdjustment({category:'',note:''});setAwayAdjustment({category:'',note:''});setCorrectionMode(true);setMessage('Saved correction restored. Not yet published.');
    }catch{setMessage('Saved worksheet could not be restored. Official result remains unchanged.');}
  }
  async function saveCorrection(){
    const json=buildCorrectionJson();if(!json||!editor||saving||previewReadOnly)return;
    const generation=editorGeneration.current;
    setSaving(true);
    try{
      const response=await saveResultCorrectionDraft(editor.match.id,json,correctionSavedAt);
      if(generation!==editorGeneration.current)return;
      if(response.ok){setStoredCorrection(json);setCorrectionSavedAt(response.data.updatedAt);setMessage('Correction draft saved to the server. You can reopen it later. Public results remain unchanged pending CI replay.');}
      else{setMessage(response.message);setCorrectionText(json);}
    }catch{if(generation===editorGeneration.current){setMessage('Unable to save correction draft. Export your copy before leaving.');setCorrectionText(json);}}
    finally{if(generation===editorGeneration.current)setSaving(false);}
  }

  async function publishCorrection(){
    if(!editor||saving||previewReadOnly||correctionIssues.length||!allSlotsReviewed||contests.some(c=>c.players.some(p=>!p.playerId.trim())))return;
    if(!window.confirm('Publish this correction? The original result will be archived, ratings recalculated from frozen pre-match CI, and public Matchday updated. Later dependent ratings will block publication.'))return;
    const json=buildCorrectionJson();if(!json)return;
    const generation=editorGeneration.current;
    const matchId=editor.match.id;
    setSaving(true);
    try{
      const saved=await saveResultCorrectionDraft(matchId,json,correctionSavedAt);
      if(generation!==editorGeneration.current)return;
      if(!saved.ok){setMessage(saved.message);setCorrectionText(json);return;}
      setStoredCorrection(json);setCorrectionSavedAt(saved.data.updatedAt);
      const result=await publishResultCorrection(matchId,saved.data.updatedAt);
      if(generation!==editorGeneration.current)return;
      if(!result.ok){setMessage(result.message);return;}
      setResults(current=>current.map(r=>r.matchId===matchId?result.data:r));
      setEditor(current=>current?{...current,result:result.data}:current);
      setStoredCorrection(null);setCorrectionSavedAt(null);setCorrectionMode(false);setCorrectionText('');
      setMessage('Correction published. Matchday and CI have been updated.');
    }catch{if(generation===editorGeneration.current){setMessage('Publication could not be confirmed. Reload the match before retrying.');setCorrectionText(json);}}
    finally{if(generation===editorGeneration.current)setSaving(false);}
  }

  return (
    <div className={`${styles.workspace} ${initialMatchId ? styles.directMatch : ""}`}>
      {previewReadOnly ? <p className={styles.directMatchWarning} role="status"><strong>READ-ONLY PREVIEW</strong> — JSON imports stay in this browser. Save, reopen and finalization are disabled to protect official results and CI.</p> : null}
      <div className={styles.toolbar}>
        <label>
          <span>Round</span>
          <select value={roundId} onChange={(event) => void selectRound(event.target.value)}>
            {rounds.map((round) => (
              <option value={round.id} key={round.id}>
                {round.date} · {scheduleNames.get(round.scheduleId)} · Round {round.number}
              </option>
            ))}
          </select>
        </label>
      </div>

      {requestedMatchNotFound ? <p className={styles.directMatchWarning} role="alert">The requested match is not available in this commissioner workspace. No data was loaded.</p> : null}
      <section className={styles.list}>
        <header>
          <div><span>Selected round</span><h2>Record official outcomes</h2></div>
          <strong>{matches.length} matches</strong>
        </header>
        {matches.length ? matches.map((match) => {
          const result = results.find((candidate) => candidate.matchId === match.id);
          const status = result?.status === 'Published' ? 'Final' : result ? 'In Progress' : 'Scheduled';
          return (
            <button className={styles.matchRow} type="button" key={match.id} onClick={() => void openEditor(match)}>
              <span><small>{formatTime(match.time)}</small><b>{match.courseId ? courseNames.get(match.courseId) ?? match.courseId : 'Course TBD'}</b></span>
              <strong>{match.homeTeamId ? teamNames.get(match.homeTeamId) ?? match.homeTeamId : 'TBD'} <em>vs</em> {match.awayTeamId ? teamNames.get(match.awayTeamId) ?? match.awayTeamId : 'TBD'}</strong>
              <span className={`${styles.status} ${styles[status.replace(' ', '').toLowerCase()]}`}>{status}</span>
            </button>
          );
        }) : <p className={styles.empty}>No scheduled matches are available for this round.</p>}
      </section>

      {editor ? (
        <section className={styles.editor}>
          <header>
            <div><span>Result entry</span><h2>{editor.match.homeTeamId ? teamNames.get(editor.match.homeTeamId) : 'TBD'} vs {editor.match.awayTeamId ? teamNames.get(editor.match.awayTeamId) : 'TBD'}</h2></div>
            <button type="button" onClick={() => {editorGeneration.current += 1; setImportReading(false); setEditor(null);}}>Close</button>
          </header>

          {editor.result?.status !== 'Published' ? (
            <section className={styles.whiteboardImport}>
              <h3>Import TCWhiteboard results</h3>
              <p>Choose the final export. Review the score and matchups below, resolve any highlighted items, then publish.</p>
              <input type="file" accept=".json,application/json" disabled={editorLoading || saving || importReading}
                aria-label="Select TC Whiteboard results JSON"
                onChange={event => {const file=event.target.files?.[0]; if (file) void reviewWhiteboardFile(file);}} />
              {whiteboardPreview ? (
                <div className={styles.whiteboardReview} aria-live="polite">
                  <strong>{whiteboardPreview.identities.filter(x => x.playerId).length} of {whiteboardPreview.identities.length} player identities matched</strong>
                  {importApplied && unresolvedSlots.length>0 ? <strong className={styles.importBlocker}>{unresolvedSlots.length} player slots need review. Open highlighted rows.</strong>:null}
                  <span>Source final (away–home): {whiteboardPreview.awayScore}–{whiteboardPreview.homeScore} · {whiteboardPreview.contests.length} parsed contests ({whiteboardPreview.contests.filter(x=>x.format==='Singles').length} singles, {whiteboardPreview.contests.filter(x=>x.format==='Doubles').length} doubles)</span>
                  {whiteboardPreview.roundAdjustments.map(x=>(
                    <span key={x.round}>Round {x.round}: source team points outside matchups — Away +{x.away}, Home +{x.home}</span>
                  ))}
                  {whiteboardPreview.penalties.length ? (
                    <div className={styles.sourcePenalties}>
                      <b>Official source penalties</b>
                      {whiteboardPreview.penalties.map((p,i)=>(
                        <p key={i}>Round {p.round} · Against {p.against==='Home'?editor.match.homeTeamId ? teamNames.get(editor.match.homeTeamId) : 'Home':editor.match.awayTeamId ? teamNames.get(editor.match.awayTeamId) : 'Away'} · Awarded +{p.points} to {p.credited==='Home' ? editor.match.homeTeamId ? teamNames.get(editor.match.homeTeamId) : 'Home' : editor.match.awayTeamId ? teamNames.get(editor.match.awayTeamId) : 'Away'} · <strong>{p.note}</strong></p>
                      ))}
                      <b>Proposed accounting (review required)</b>
                      {whiteboardPreview.awards.map((a,i)=>(
                        <p key={i}>+{a.points} {a.category==='WomenBonus'?'Missing female position':a.category==='NoShow'?'Rostered no-show':a.category} — {a.note}</p>
                      ))}
                    </div>
                  ) : null}
                  {whiteboardPreview.sourceErrors.length ? <div role="alert">
                    <b>Blocking errors</b>
                    <ul>{whiteboardPreview.sourceErrors.map((x,i)=><li key={i}>{x}</li>)}</ul>
                  </div> : null}
                  {whiteboardPreview.warnings.length ? <div>
                    <b>Review notes</b>
                    <ul>{whiteboardPreview.warnings.map((x,i)=><li key={i}>{x}</li>)}</ul>
                  </div> : null}
                  {importApplied ? <label>
                    <input type="checkbox" checked={importAliasesReviewed} onChange={e=>setImportAliasesReviewed(e.target.checked)} />
                    I verified the player identities and reviewed any selections outside the locked roster.
                  </label> : null}
                  {needsAdjustmentReview(whiteboardPreview) ? <label>
                    <input type="checkbox" checked={importAdjustmentsReviewed} onChange={e=>setImportAdjustmentsReviewed(e.target.checked)} />
                    I reviewed the source penalties and the proposed category breakdown. Any inferred split has been verified against league rules.
                  </label> : null}
                  {importApplied ? <strong>Ready for review below</strong> : null}
                </div>
              ) : null}
            </section>
          ) : null}
          {editor.result?.status==='Published'&&!editorLoading?<div className={styles.correctionNotice}>{correctionMode?<><strong>Correction worksheet — not published</strong><p>Save your correction draft or publish after review. Latest-match corrections recalculate CI atomically; later dependent matches require historical replay.</p><button type="button" className={styles.secondary} onClick={()=>void openEditor(editor.match)}>Close worksheet</button></>:<><strong>Published result</strong><p>Correct a copy without changing official results or CI.</p>{storedCorrection?<><p>Saved correction draft available.</p><button type="button" className={styles.primary} onClick={resumeCorrection}>Resume saved correction</button></>:<button type="button" className={styles.primary} onClick={()=>setCorrectionMode(true)}>Start correction</button>}</>}</div>:null}
          <div className={styles.boardTabs} role="group" aria-label="Scoreboard section">{(['Singles','Doubles','Points'] as const).map(tab=><button type="button" key={tab} aria-pressed={boardTab===tab} onClick={()=>setBoardTab(tab)}>{tab}{tab!=='Points'?' ('+contests.filter(c=>(c.sourceDetails?.sourceRound??c.format)===tab).length+')':''}</button>)}</div>
          {boardTab==='Points' && (canEditPenalties || penaltyEdits !== null) ? <section id="commissioner-penalty-editor" className={styles.penaltyEditor}>
            <h3>Commissioner penalties &amp; participation points</h3>
            <p>Adjust the awarded team, category, points or explanation. Applying edits recalculates both final scores from the recorded contests. The original export remains unchanged.</p>
            {penaltyEdits === null ? <button type="button" className={styles.primary} onClick={beginPenaltyEdits}>Edit penalties / participation points</button> : <>
              {penaltyEdits.map((row,index) => <div className={styles.penaltyEditRow} key={index}>
                <label><span>Points awarded to</span><select value={row.awardedTeamId} onChange={e=>setPenaltyEdits(current=>current?.map((p,i)=>i===index?{...p,awardedTeamId:e.target.value}:p) ?? null)}>
                  <option value={editor.match.homeTeamId || ''}>{teamNames.get(editor.match.homeTeamId || '') || 'Home'}</option>
                  <option value={editor.match.awayTeamId || ''}>{teamNames.get(editor.match.awayTeamId || '') || 'Away'}</option>
                </select></label>
                <label><span>Category</span><select value={row.category} onChange={e=>setPenaltyEdits(current=>current?.map((p,i)=>i===index?{...p,category:e.target.value as ResultStructuralCategory}:p) ?? null)}>
                  <option value="NoShow">Rostered no-show</option><option value="WomenBonus">Women's participation points</option><option value="Penalty">Penalty points</option><option value="Other">Other / short roster</option>
                </select></label>
                <label><span>Scoring round</span><select value={row.round||''} onChange={e=>setPenaltyEdits(current=>current?.map((p,i)=>i===index?{...p,round:(e.target.value||undefined) as PointRound|undefined}:p)??null)}><option value="">Additional / not assigned</option><option value="Singles">Singles</option><option value="Doubles">Doubles</option></select></label>
                <label><span>Points</span><input type="number" min="0.5" step="0.5" value={row.points} onChange={e=>setPenaltyEdits(current=>current?.map((p,i)=>i===index?{...p,points:e.target.value}:p) ?? null)} /></label>
                <label><span>Explanation</span><input type="text" value={row.note} onChange={e=>setPenaltyEdits(current=>current?.map((p,i)=>i===index?{...p,note:e.target.value}:p) ?? null)} /></label>
                <button type="button" className={styles.secondary} onClick={()=>setPenaltyEdits(current=>current?.filter((_,i)=>i!==index) ?? null)}>Remove adjustment</button>
              </div>)}
              <button type="button" className={styles.secondary} onClick={()=>setPenaltyEdits(current=>[...(current ?? []),{awardedTeamId:editor.match.homeTeamId || '',category:'Penalty',points:'0.5',note:''}])}>Add adjustment</button>
              {penaltyEditError ? <p role="alert" className={styles.importBlocker}>{penaltyEditError}</p> : null}
              <div className={styles.penaltyEditActions}><button type="button" className={styles.primary} disabled={!canEditPenalties} onClick={applyPenaltyEdits}>Apply edits &amp; recalculate score</button><button type="button" className={styles.secondary} onClick={()=>{setPenaltyEdits(null);setPenaltyEditError('');}}>Cancel edits</button></div>
            </>}
          </section> : null}
          <div className={styles.scores}>
            <label>
              <span>{editor.match.homeTeamId ? teamNames.get(editor.match.homeTeamId) : 'TBD'} score</span>
              <input type="number" min="0" step="0.5" value={homeScore} disabled={editor.result?.status === 'Published'&&!correctionMode} onChange={(event) => setHomeScore(event.target.value)} />
              {fieldErrors.homeScore ? <small>{fieldErrors.homeScore}</small> : null}
            </label>
            <b>–</b>
            <label>
              <span>{editor.match.awayTeamId ? teamNames.get(editor.match.awayTeamId) : 'TBD'} score</span>
              <input type="number" min="0" step="0.5" value={awayScore} disabled={editor.result?.status === 'Published'&&!correctionMode} onChange={(event) => setAwayScore(event.target.value)} />
              {fieldErrors.awayScore ? <small>{fieldErrors.awayScore}</small> : null}
            </label>
          </div>
          {boardTab!=='Points' ? <section className={styles.contests}>
            <header><div><span>Player results</span><h3>{boardTab} scoreboard</h3></div>{(editor.result?.status!=='Published'||correctionMode) && <button type="button" className={styles.secondary} disabled={editorLoading||saving||Boolean(whiteboardPreview&&!importApplied)} onClick={()=>addContest(boardTab==='Doubles'?'Doubles':'Singles')}>+ Add {boardTab.toLowerCase()}</button>}</header>
            <div className={styles.scoreboardRow}><span className={styles.holeLabel}>H#</span><b>{teamNames.get(editor.match.awayTeamId||'')||'Away'}</b><b>Result</b><b>{teamNames.get(editor.match.homeTeamId||'')||'Home'}</b><span/></div>
            {whiteboardPreview&&!importApplied ? <p className={styles.emptyContest}>Wrong match or invalid file. Existing draft is unchanged.</p> : contests.map((contest,contestIndex)=>({contest,contestIndex})).filter(({contest})=>(contest.sourceDetails?.sourceRound??contest.format)===boardTab).map(({contest,contestIndex})=>{
              const expanded=expandedRows.has(contest.id);
              const name=(side:ResultContestSide)=>contest.players.filter(p=>p.side===side).map(p=>p.playerId?(resultPlayersForTeam(p.teamId).find(x=>x.id===p.playerId)?.name||p.playerId):confirmedVacancies.has(vacancyKey(contest.id,p.side,p.slot))?'No player':(whiteboardPreview?.sourceSlots.find(s=>s.contestId===contest.id&&s.side===p.side&&s.slot===p.slot)?.name||'Choose player')+' ?').join(' / ');
              const missing=contest.players.some(p=>!p.playerId.trim());
              const detail=contest.sourceDetails;
              const winner=pendingOutcomes.has(contest.id)?'Choose result':contest.homeOutcome==='T'?'Tie':contest.homeOutcome==='W'?teamNames.get(editor.match.homeTeamId||'')||'Home':teamNames.get(editor.match.awayTeamId||'')||'Away';
              return <article key={contest.id} className={styles.compactContest}>
                <button type="button" className={styles.scoreboardRow} aria-expanded={expanded} onClick={()=>setExpandedRows(current=>{const next=new Set(current);if(next.has(contest.id))next.delete(contest.id);else next.add(contest.id);return next;})}>
                  <span>{detail?.startingHole||contest.position}</span><span className={missing?styles.unresolvedPlayer:undefined}>{name('Away')}</span>
                  <b className={styles.rowResult}>{detail?.awayStrokes!=null&&detail.homeStrokes!=null?detail.awayStrokes+'–'+detail.homeStrokes:detail?.resultText||winner}<small>{winner}</small></b>
                  <span className={missing?styles.unresolvedPlayer:undefined}>{name('Home')}</span><span className={styles.rowEdit}>{expanded?'Close':missing?'Review':'Edit'}</span>
                </button>
                {expanded && <div className={styles.contest}>
                  <div className={styles.playerSides}>{(['Away','Home'] as const).map(side=>{
                    const teamId=side==='Home'?editor.match.homeTeamId:editor.match.awayTeamId;
                    return <div key={side}><b>{teamNames.get(teamId||'')||side}</b>{(contest.format==='Singles'?[1] as const:[1,2] as const).map(slot=>{
                      const p=contest.players.find(x=>x.side===side&&x.slot===slot);
                      const key=vacancyKey(contest.id,side,slot);
                      return <label key={slot}><span>Player {slot}</span><input type="search" disabled={editor.result?.status==='Published'&&!correctionMode} placeholder="Filter players" aria-label={'Filter '+side+' player '+slot} value={playerSearch[key]||''} onChange={e=>setPlayerSearch(old=>({...old,[key]:e.target.value}))}/><select disabled={editor.result?.status==='Published'&&!correctionMode} value={p?.playerId||(confirmedVacancies.has(key)?NO_PLAYER:'')} onChange={e=>updatePlayer(contestIndex,side,slot,e.target.value)}>
                        <option value="">Choose player</option><option value={NO_PLAYER}>No player — vacant slot</option>{resultPlayersForTeam(teamId).filter(x=>x.id===p?.playerId||x.name.toLowerCase().includes((playerSearch[key]||'').toLowerCase())).map(x=><option key={x.id} value={x.id}>{x.name}{officialRosterPlayers.some(o=>o.id===x.id&&o.teamId===teamId)?'':' (not locked)'}</option>)}
                      </select></label>;
                    })}</div>;
                  })}</div>
                  <label className={styles.outcome}><span>Official winner</span><select disabled={editor.result?.status==='Published'&&!correctionMode} value={pendingOutcomes.has(contest.id)?'':contest.homeOutcome} onChange={e=>{if(e.target.value)updateOutcome(contestIndex,e.target.value as ResultContestOutcome);}}><option value="" disabled>Choose winner or tie</option><option value="W">{teamNames.get(editor.match.homeTeamId||'')||'Home'}</option><option value="L">{teamNames.get(editor.match.awayTeamId||'')||'Away'}</option><option value="T">Tie</option></select></label>
                  {detail&&<div className={styles.contestScores}><label><span>Result / margin</span><input disabled={editor.result?.status==='Published'&&!correctionMode} value={detail.resultText||''} onChange={e=>updateContest(contestIndex,{sourceDetails:{...detail,resultText:e.target.value}})}/></label>{detail.sourceRound==='Doubles'&&(['awayStrokes','homeStrokes'] as const).map(key=><label key={key}><span>{key==='awayStrokes'?'Away':'Home'} strokes</span><input disabled={editor.result?.status==='Published'&&!correctionMode} type="number" min="0" step="1" value={detail[key]??''} onChange={e=>updateContest(contestIndex,{sourceDetails:{...detail,[key]:e.target.value===''?undefined:Number(e.target.value)}})}/></label>)}</div>}
                  {(editor.result?.status!=='Published'||correctionMode)&&<div className={styles.contestButtons}><button type="button" onClick={()=>setExpandedRows(old=>new Set([...old].filter(id=>id!==contest.id)))}>Done editing</button><button type="button" onClick={()=>{setConfirmedVacancies(old=>new Set([...old].filter(k=>!k.startsWith(contest.id+'|'))));setPendingOutcomes(old=>new Set([...old].filter(id=>id!==contest.id)));replaceBoard(contests.filter((_,i)=>i!==contestIndex),true);}}>Remove row</button></div>}
                  {missing&&whiteboardPreview&&<small>For an unopposed position, remove the played row and record the awarded team points on the Points tab. Do not record a fictitious victory.</small>}
                </div>}
              </article>;
            })}
            {(!whiteboardPreview||importApplied)&&Array.from({length:Math.ceil(remainingScoreboardPositions(contests,boardTab==='Doubles'?'Doubles':'Singles')/(boardTab==='Doubles'?2:1))},(_,i)=><button type="button" key={'blank-'+i} className={styles.blankScoreboardRow} disabled={editorLoading||(editor.result?.status==='Published'&&!correctionMode)} onClick={()=>addContest(boardTab==='Doubles'?'Doubles':'Singles')}><span>—</span><span>Empty position</span><span>—</span><span>Empty position</span><b>Add</b></button>)}
            {whiteboardPreview&&importApplied&&whiteboardPreview.roundAdjustments.filter(r=>r.round===(boardTab==='Singles'?1:2)).map(r=><p key={r.round} className={styles.slotHelp}>Original source team-only points: {teamNames.get(editor.match.awayTeamId||'')} +{r.away} · {teamNames.get(editor.match.homeTeamId||'')} +{r.home}. Edit on Points tab.</p>)}
            {expandRoundPointLedger(breakdown).filter(p=>p.round===boardTab).map((p,i)=><div key={'award-'+i} className={styles.blankScoreboardRow}><span>—</span><span>{p.awardedTeamId===editor.match.awayTeamId?teamNames.get(p.awardedTeamId):'—'}</span><strong>+{p.points}</strong><span>{p.awardedTeamId===editor.match.homeTeamId?teamNames.get(p.awardedTeamId):'—'}</span><button type="button" disabled={editor.result?.status==='Published'&&!correctionMode} onClick={()=>{setBoardTab('Points');beginPenaltyEdits();}}>Edit</button></div>)}
            {boardIssues.map(issue=><p key={issue} className={styles.contestError}>{issue}</p>)}
            {fieldErrors.contests&&<p className={styles.contestError}>{fieldErrors.contests}</p>}
          </section>:null}
          <div className={styles.review}>
            <strong>Finalize audit</strong>
            <div style={{display: 'grid', gap: 4, marginTop: 6}}>
              {whiteboardPreview && !importApplied ? <span>Import pending — the finalization audit will run on the imported contests once the blocking items are resolved.</span> : <span>Recorded matchups (home–away): {formatPoints(audit.homeContestPoints)}–{formatPoints(audit.awayContestPoints)}</span>}
              {audit.automaticHomePoints || audit.automaticAwayPoints ? (
                <span>
                  Vacant or unset slots: {editor.match.homeTeamId ? teamNames.get(editor.match.homeTeamId) : 'Home'} {formatPoints(audit.automaticAwayPoints)}
                  {' · '}
                  {editor.match.awayTeamId ? teamNames.get(editor.match.awayTeamId) : 'Away'} {formatPoints(audit.automaticHomePoints)}. No extra points are added here; verify the recorded outcome and avoid duplicating short-roster awards.
                </span>
              ) : null}
              {hasBreakdown ? (
                <div className={styles.savedBreakdown}>
                  <strong>Verified penalty breakdown</strong>
                  {breakdown.map((point, index) => (
                    <span key={index}>
                      {point.awardedTeamId === editor.match.homeTeamId
                        ? teamNames.get(editor.match.homeTeamId ?? '') : teamNames.get(editor.match.awayTeamId ?? '')}
                      {' '}+{formatPoints(point.points)} · {point.category === 'WomenBonus' ? 'Missing female position' : point.category === 'NoShow' ? 'Rostered no-show' : point.category}
                      {point.note ? <small>{point.note}</small> : null}
                    </span>
                  ))}
                  {!breakdownMatches ? (
                    <strong role="alert">Saved penalty totals no longer match the scores. Edit penalties or correct the result before finalizing.</strong>
                  ) : null}

                </div>
              ) : null}
              {canEditPenalties ? <a className={styles.penaltyJump} href="#commissioner-penalty-editor" onClick={()=>{setBoardTab('Points');if(penaltyEdits===null)beginPenaltyEdits();}}>Edit penalties / participation points</a> : null}
              {!hasBreakdown && audit.homeResidual > 0 ? (
                <label>
                  <span>{editor.match.homeTeamId ? teamNames.get(editor.match.homeTeamId) : 'Home'} additional +{formatPoints(audit.homeResidual)}</span>
                  <select
                    disabled={editor.result?.status === 'Published'&&!correctionMode}
                    value={homeAdjustment.category}
                    onChange={(event) => setHomeAdjustment((current) => ({...current, category: event.target.value as ResultStructuralCategory | ''}))}
                  >
                    <option value="">Choose reason</option>
                    <option value="NoShow">No-show</option>
                    <option value="WomenBonus">Women bonus</option>
                    <option value="Penalty">Penalty</option>
                    <option value="Other">Other</option>
                  </select>
                  <input
                    type="text"
                    aria-label="Adjustment explanation" placeholder="Enter explanation"
                    disabled={editor.result?.status === 'Published'&&!correctionMode}
                    value={homeAdjustment.note}
                    onChange={(event) => setHomeAdjustment((current) => ({...current, note: event.target.value}))}
                  />
                </label>
              ) : null}
              {!hasBreakdown && audit.awayResidual > 0 ? (
                <label>
                  <span>{editor.match.awayTeamId ? teamNames.get(editor.match.awayTeamId) : 'Away'} additional +{formatPoints(audit.awayResidual)}</span>
                  <select
                    disabled={editor.result?.status === 'Published'&&!correctionMode}
                    value={awayAdjustment.category}
                    onChange={(event) => setAwayAdjustment((current) => ({...current, category: event.target.value as ResultStructuralCategory | ''}))}
                  >
                    <option value="">Choose reason</option>
                    <option value="NoShow">No-show</option>
                    <option value="WomenBonus">Women bonus</option>
                    <option value="Penalty">Penalty</option>
                    <option value="Other">Other</option>
                  </select>
                  <input
                    type="text"
                    aria-label="Adjustment explanation" placeholder="Enter explanation"
                    disabled={editor.result?.status === 'Published'&&!correctionMode}
                    value={awayAdjustment.note}
                    onChange={(event) => setAwayAdjustment((current) => ({...current, note: event.target.value}))}
                  />
                </label>
              ) : null}
              {audit.homeResidual < 0 || audit.awayResidual < 0 ? (
                <span>Score audit mismatch — the official score is below the entered matchup points.</span>
              ) : null}
              {editor.result?.status === 'Published' && processingStatus?.ciProcessed ? (
                <span>CI processed · {processingStatus.factCount} rating facts · {processingStatus.playerUpdateCount} players updated · Clash Pulse ready</span>
              ) : editor.result?.status === 'Published' ? (
                <span>Published result · CI processing has not been completed for this match.</span>
              ) : null}
            </div>
            <p style={{marginBottom: 0}}>
              {editor.result?.status === 'Published'
                ? processingStatus?.ciProcessed
                  ? 'This result is final and CI-locked. Use Save & Publish Correction after reviewing the worksheet. Later dependent matches require historical replay.'
                  : 'This result is final. It can still be reopened because CI has not been published.'
                : 'Finalizing publishes the scoreboard, updates CI, refreshes stats/standings, and makes verified Clash Pulse facts available.'}
            </p>
          </div>
          {message ? <p className={styles.message} role="status">{message}</p> : null}
          {importApplied && (audit.awayResidual>0||audit.homeResidual>0) ? <p className={styles.importReminder}>
            TC Whiteboard import: administrative penalties are separate from contests. No extra player wins or CI results are created.
            {importedAwards.length ? ' Source categories are prepared for commissioner verification.' : ' Document each additional point before finalization.'}
          </p> : null}
          {previewReadOnly ? (
            <p className={styles.previewNotice} role="status">
              Test preview: JSON review and local editing only. Database saves, result publication, and Clash Index updates are disabled.
            </p>
          ) : null}
          {!previewReadOnly && editor.result?.status !== 'Published' && !editorLoading && !adjustmentReasonsComplete ? (
            <p className={styles.importBlocker} role="status">
              {hasBreakdown ? 'Finalize is disabled because the recorded penalty categories do not add up to the final score.' : 'Choose and explain the additional team points before finalizing.'}
            </p>
          ) : null}
          {correctionMode&&correctionIssues.length>0?<div className={styles.correctionNotice} role="status"><strong>Review needed ({correctionIssues.length})</strong><p>You can still export the worksheet. The following items will be marked for review; nothing will be published.</p><ul>{correctionIssues.map((issue,i)=><li key={i}>{issue}</li>)}</ul></div>:null}
          <div className={styles.actions}>
            {correctionMode ? <><button type="button" className={styles.primary} disabled={saving||editorLoading||previewReadOnly} onClick={()=>void saveCorrection()}>{saving?'Saving…':'Save correction draft'}</button><button type="button" className={styles.secondary} disabled={saving||editorLoading} onClick={exportCorrection}>Export correction proposal</button><button type="button" className={styles.primary} disabled={saving||editorLoading||previewReadOnly||correctionIssues.length>0||!allSlotsReviewed||contests.some(c=>c.players.some(p=>!p.playerId.trim()))} onClick={()=>void publishCorrection()}>Save &amp; Publish Correction</button></> : editor.result?.status === 'Published' ? (
              <button type="button" className={styles.secondary} disabled={saving || previewReadOnly || processingStatus?.ciProcessed!==false} onClick={() => void save('reopen')}>Reopen result</button>
            ) : (
              <>
                <button type="button" className={styles.secondary} disabled={saving || pendingOutcomes.size>0 || editorLoading || importReading || importFailed || importBlocked || penaltyEdits !== null || previewReadOnly || (hasBreakdown && !breakdownMatches)} onClick={() => void save('draft')}>Save draft</button>
                <button
                  type="button"
                  className={styles.primary}
                  disabled={saving || pendingOutcomes.size>0 || editorLoading || importReading || importFailed || importBlocked || penaltyEdits !== null || previewReadOnly || !allSlotsReviewed || audit.homeResidual < 0 || audit.awayResidual < 0 || !adjustmentReasonsComplete
                    || (importApplied && !hasBreakdown && ((audit.awayResidual>0 && awayAdjustment.note.trim().length<12) || (audit.homeResidual>0 && homeAdjustment.note.trim().length<12)))}
                  onClick={() => void save('publish')}
                >
                  Finalize match
                </button>
              </>
            )}
          </div>
          {correctionMode&&correctionText?<div className={styles.correctionNotice}><strong>Correction export backup</strong><p>If the download did not open, copy this JSON instead. Click Export again after further edits to refresh it.</p><button type="button" className={styles.secondary} onClick={async()=>{try{await navigator.clipboard.writeText(correctionText);setMessage('Correction JSON copied.');}catch{setMessage('Select and copy the JSON manually below.');}}}>Copy correction JSON</button><textarea aria-label="Correction JSON" readOnly rows={6} value={correctionText} style={{width:'100%',marginTop:8}} onFocus={e=>e.target.select()}/></div>:null}
        </section>
      ) : null}
    </div>
  );
}

function toContestInput(contest: ResultContest, match: Match): ResultContestInput {
  return {
    id: contest.id,
    sourceDetails: contest.sourceDetails,
    format: contest.format,
    position: contest.position,
    homeOutcome: contest.homeOutcome,
    awayOutcome: contest.awayOutcome,
    homeScore: null,
    awayScore: null,
    players: (['Home','Away'] as const).flatMap(side => (contest.format === 'Singles' ? [1] as const : [1,2] as const).map(slot => {
      const player = contest.players.find(p=>p.side===side && p.slot===slot);
      return {playerId:player?.playerId || '',teamId:player?.teamId || (side==='Home'?match.homeTeamId:match.awayTeamId) || '',side,slot};
    })),
  };
}


function resultAudit(
  contests: ResultContestInput[],
  homeScore: number | null,
  awayScore: number | null,
) {
  let homeContestPoints = 0;
  let awayContestPoints = 0;
  let automaticHomePoints = 0;
  let automaticAwayPoints = 0;

  for (const contest of contests) {
    const maximumPoints = contest.format === 'Singles' ? 1 : 2;
    const expectedPlayersPerSide = contest.format === 'Singles' ? 1 : 2;
    if (contest.homeOutcome === 'W') {
      homeContestPoints += maximumPoints;
    } else if (contest.homeOutcome === 'L') {
      awayContestPoints += maximumPoints;
    } else {
      homeContestPoints += maximumPoints / 2;
      awayContestPoints += maximumPoints / 2;
    }

    const homePlayers = contest.players.filter((player) => player.side === 'Home' && player.playerId.trim()).length;
    const awayPlayers = contest.players.filter((player) => player.side === 'Away' && player.playerId.trim()).length;
    automaticHomePoints += Math.max(0, expectedPlayersPerSide - awayPlayers);
    automaticAwayPoints += Math.max(0, expectedPlayersPerSide - homePlayers);
  }

  return {
    homeContestPoints,
    awayContestPoints,
    automaticHomePoints,
    automaticAwayPoints,
    homeResidual: homeScore == null ? 0 : homeScore - homeContestPoints,
    awayResidual: awayScore == null ? 0 : awayScore - awayContestPoints,
  };
}

function formatPoints(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function parseScore(value: string): number | null {
  if (!value.trim()) return null;
  return Number(value);
}

function formatTime(value: string | null): string {
  if (!value) return 'Time TBD';
  const [hours, minutes] = value.split(':').map(Number);
  return new Intl.DateTimeFormat('en-US', {hour: 'numeric', minute: '2-digit'})
    .format(new Date(2000, 0, 1, hours, minutes));
}

function needsAdjustmentReview(review: WhiteboardReview): boolean {
  const residual = review.roundAdjustments.reduce((sum, row) => sum + row.away + row.home, 0);
  const documented = review.awards.reduce((sum, row) => sum + row.points, 0);
  return residual !== documented || review.awards.some(row => row.category !== 'WomenBonus');
}
