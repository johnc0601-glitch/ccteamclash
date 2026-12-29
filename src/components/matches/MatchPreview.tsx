import {createClient} from '@/lib/supabase/server';
import type {PublicMatchday} from '@/services/matches/MatchdayService';
import {getMatchPreviewSeries} from '@/services/matches/MatchPreviewInsights';
import {saveMatchPreview} from './matchPreviewActions';
import styles from './MatchPreview.module.css';
import {PILOT_MATCH_ID} from '@/services/matches/MatchBriefingData';
import {MatchBriefingEditorial} from './MatchBriefing';
import {readerPreviewHref} from '@/services/stories/storyPresentation';
import {getStoryBySlug} from '@/services/stories/StoryService';
import {getPublicMatchHref} from '@/services/matches/MatchPublicIdentity';
import {parseMagazine,synchronizePreviewSpotlights} from '@/app/stories/round-4-magazine/magazineData';

type MatchPreviewRow = {
  excerpt: string;
  story_url: string | null;
};

const APPROVED_COPY: Record<string, {story: string; battle: string; proven?: string}> = {
  'wild turkey|cougar country': {
    story: 'WT brings a stronger top end',
    battle: 'The Turkeys head into Cougar Country, where the Cougars will be defending their ground.',
  },
  'kb|dark knights': {
    story: 'New Burnt Mill layout',
    battle: 'KB owns the history. Burnt Mill gives Dark Knights a clean slate—and a chance to make the series mean something different.',
    proven: 'Duncan · 15 wins / England · 14 wins',
  },
  'hayneous ogs|ninjas': {
    story: 'New faces on both sides',
    battle: 'The OG’s step into Ninja territory for another close-quarters fight.',
  },
  'beast mode|riptide': {
    story: 'Championship rematch',
    battle: 'Beast Mode meets the Riptide again, looking to turn the current after last year’s Championship.',
  },
};

export async function MatchPreview({matchId, matchday, readOnly = false, compact = false}: {matchId: string; matchday: PublicMatchday; readOnly?: boolean; compact?: boolean}) {
  const supabase = await createClient();
  const db = supabase as any;
  const [previewResult, claimsResult, series] = await Promise.all([
    db.from('launch_match_previews').select('excerpt,story_url').eq('match_id', matchId).maybeSingle(),
    supabase.auth.getClaims(),
    compact ? Promise.resolve('') : getMatchPreviewSeries({
      awayName: matchday.awayTeam.name,
      homeName: matchday.homeTeam.name,
    }),
  ]);

  if (previewResult.error) {
    console.error('Match preview is unavailable.', {
      matchId,
      code: previewResult.error.code,
      message: previewResult.error.message,
    });
  } else if (!previewResult.data) {
    console.warn('Match preview was not found.', {matchId});
  }

  const preview = previewResult.data as MatchPreviewRow | null;
  const userId = typeof claimsResult.data?.claims?.sub === 'string'
    ? claimsResult.data.claims.sub
    : undefined;

  let canEdit = false;
  if (userId && !readOnly) {
    const {data: profile} = await supabase
      .from('launch_profiles')
      .select('role,status')
      .eq('user_id', userId)
      .maybeSingle();
    canEdit = profile?.role === 'Commissioner' && profile?.status === 'Approved';
  }

  const excerpt = preview?.excerpt?.trim() ?? '';
  if (!compact && !excerpt && !canEdit) return readOnly ? <p>No saved preview is available for this match.</p> : null;

  const savedStoryUrl = safeStoryUrl(preview?.story_url);
  const storyUrl = savedStoryUrl ? readerPreviewHref(savedStoryUrl) : undefined;
  let displayExcerpt=excerpt;
  let sharesSpotlights=false;
  // Existing saved excerpts retain their editorial independence except for the
  // approved player highlights. Never infer the fixture from its legacy ID.
  if(!readOnly&&excerpt&&storyUrl?.split(/[?#]/)[0]==='/stories/round-4-magazine'){
    try{
      const [story,href]=await Promise.all([getStoryBySlug('2026-27-round-4-preview'),getPublicMatchHref(db,matchId)]);
      const chapter=story&&parseMagazine(story.body)?.chapters.find(c=>href==='/matches/'+c.slug);
      if(chapter){displayExcerpt=synchronizePreviewSpotlights(excerpt,chapter);sharesSpotlights=displayExcerpt!==excerpt;}
    }catch{ /* Keep the saved excerpt if the published edition is unavailable. */ }
  }
  const approved = APPROVED_COPY[pairKey(matchday.awayTeam.name, matchday.homeTeam.name)];
  if (compact) {
    const parsed = excerpt.startsWith('BRIEFING\n') ? excerpt.split(/\r?\n\s*\r?\n/) : [];
    const custom = parsed.length >= 4 && parsed[1]?.trim() && parsed[2]?.trim() && /^What to watch:/i.test(parsed[3])
      ? {headline: parsed[1].trim(), story: parsed[2].trim(), watch: parsed[3].replace(/^What to watch:\s*/i,'').trim()}
      : null;
    const compactUrl = storyUrl || (matchId===PILOT_MATCH_ID && excerpt ? '/stories/round-4-magazine' : '');
    if (!custom) return <section className={styles.card}><h2 className={styles.title}>Match storyline</h2>{excerpt?<PreviewCopy excerpt={displayExcerpt}/>:<p className={styles.empty}>No match preview has been published yet.</p>}{compactUrl?<a className={styles.storyLink} href={compactUrl}>Read Full Preview →</a>:null}{canEdit?<details className={styles.editor}><summary>{excerpt?'Edit':'Add preview'}</summary><form action={saveMatchPreview} className={styles.form}><input type="hidden" name="matchId" value={matchId}/><label>Preview text<textarea name="excerpt" defaultValue={excerpt} maxLength={2000}/></label><label>Full story link<input name="storyUrl" defaultValue={compactUrl} maxLength={600}/></label>{sharesSpotlights?<small>Published magazine spotlights are shared with this matchup.</small>:null}<button type="submit">Save Preview</button></form></details>:null}</section>;
    const editValue = ['BRIEFING', custom.headline, custom.story, 'What to watch: '+custom.watch].join('\n\n');
    return <MatchBriefingEditorial copy={custom} storyUrl={compactUrl} editor={canEdit ? (
      <details className={styles.editor}>
        <summary>Edit</summary>
        <form action={saveMatchPreview} className={styles.form}>
          <input type="hidden" name="matchId" value={matchId}/>
          <label>Briefing copy<textarea name="excerpt" defaultValue={editValue} maxLength={2000}/></label>
          <small>Keep BRIEFING as the first line, followed by a headline, one paragraph, and What to watch.</small>
          <label>Full story link<input name="storyUrl" defaultValue={compactUrl} maxLength={600}/></label>
          <button type="submit">Save Preview</button>
        </form>
      </details>
    ) : undefined}/>;
  }


  return (
    <div className={styles.wrap} id="match-preview">
      <section className={styles.card} aria-labelledby={`match-preview-title-${matchId}`}>
        <div className={styles.header}>
          <div>
            <p className={styles.kicker}>Before the clash</p>
            <h2 className={styles.title} id={`match-preview-title-${matchId}`}>Match Preview</h2>
          </div>
          {canEdit ? (
            <details className={styles.editor}>
              <summary>{excerpt ? 'Edit' : 'Add preview'}</summary>
              <form action={saveMatchPreview} className={styles.form}>
                <input type="hidden" name="matchId" value={matchId} />
                <label>
                  Preview text
                  <textarea name="excerpt" defaultValue={excerpt} maxLength={2000} placeholder="Paste the approved match preview here." />
                </label>
                <label>
                  Full story link (optional)
                  <input name="storyUrl" defaultValue={storyUrl ?? ''} maxLength={600} placeholder="/stories/..." />
                </label>
                <small>Leave the preview text blank and save to remove this block from the public match page.</small>
                <button type="submit">Save Preview</button>
              </form>
            </details>
          ) : null}
        </div>
        {excerpt ? (
          <>
            <div className={styles.synopsis}>
              <Stat label={readOnly ? "Series (current record)" : "Series"} value={series} />
            </div>
            <p className={styles.battleLine} data-preview-part="battle">{approved?.battle ?? `${matchday.awayTeam.name} meets ${matchday.homeTeam.name}.`}</p>
            <div className={styles.fullPreview}>
              <div className={styles.fullPreviewBody}>
                <PreviewCopy excerpt={displayExcerpt} />
                {storyUrl ? <a className={styles.storyLink} href={storyUrl}>Read Full Preview →</a> : null}
              </div>
            </div>
          </>
        ) : <p className={styles.empty}>No match preview has been added yet.</p>}
      </section>
    </div>
  );
}

function Stat({label, value}: {label: string; value: string}) {
  return <div className={styles.stat}><span>{label}</span><strong>{value}</strong></div>;
}

function PreviewCopy({excerpt}: {excerpt: string}) {
  const paragraphs = excerpt.split(/\r?\n\s*\r?\n/).map((paragraph) => paragraph.trim()).filter(Boolean);

  return (
    <div className={styles.previewCopy} data-preview-copy>
      {paragraphs.map((paragraph, index) => {
        const watch = paragraph.match(/^What to watch:\s*(.*)$/i);
        if (watch) {
          return (
            <aside className={styles.previewWatch} key={paragraph}>
              <span>What to watch</span>
              <strong>{watch[1]}</strong>
            </aside>
          );
        }

        const lines = paragraph.split(/\r?\n/);
        const playerHeading = lines[0].match(/^(.+? — CI \d+)$/);
        if (playerHeading) {
          return <p className={styles.previewParagraph} data-preview-part="player" key={paragraph}>
            <strong>{playerHeading[1]}</strong><br />{lines.slice(1).join(' ')}
          </p>;
        }
        if (/^PLAYERS TO WATCH/i.test(paragraph)) {
          return <p className={styles.previewParagraph} data-preview-part="team-watch" key={paragraph}><strong>{paragraph}</strong></p>;
        }

        return (
          <p className={index === 0 ? styles.previewLead : styles.previewParagraph} data-preview-part={/^(?:CI checked|Ratings checked|Records refer to)/i.test(paragraph) ? "note" : "prose"} key={paragraph}>
            {paragraph}
          </p>
        );
      })}
    </div>
  );
}

function pairKey(away: string, home: string) {
  return `${normalizeTeamName(away)}|${normalizeTeamName(home)}`;
}

function normalizeTeamName(value: string) {
  return value.toLocaleLowerCase('en').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function safeStoryUrl(value: string | null | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:' ? trimmed : undefined;
  } catch {
    return undefined;
  }
}
