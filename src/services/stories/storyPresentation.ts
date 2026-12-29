import type {Story} from '@/shared/types';

export function getStoryPreview(story: Pick<Story, 'body'>, maxLength = 170): string {
  const clean = story.body.join(' ')
    .replace(/^#{2,3}\s+/gm, '')
    .replace(/(?:^|\s)(?:[-*]|\d+\.)\s+/g, ' ')
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*/g, (_match, bold, underlined, italic) => bold || underlined || italic || '')
    .replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLength) return clean;

  const cutoff = Math.max(1, maxLength - 3);
  const candidate = clean.slice(0, cutoff);
  const lastSpace = candidate.lastIndexOf(' ');
  const trimmed = (lastSpace > cutoff * 0.65 ? candidate.slice(0, lastSpace) : candidate).trimEnd();
  return `${trimmed}...`;
}

export function formatStoryDate(publishedAt: string | null): string {
  if (!publishedAt) return 'Not published';
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) return 'Not published';

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function storyDateInputValue(publishedAt: string | null): string {
  if (!publishedAt) return '';
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/** The approved Round 4 magazine is the homepage's reader-facing edition. */
export function homepageStoryHref(slug: string): string {
  return slug === '2026-27-round-4-preview' ? '/stories/round-4-magazine' : `/stories/${slug}`;
}

/** Replace the legacy Round 4 link only on our own origins. Preserve anchors. */
export function readerPreviewHref(value: string): string {
  try {
    const url = new URL(value,'https://ccteamclash.com');
    const local = value.startsWith('/')&&!value.startsWith('//') ||
      ['https://ccteamclash.com','https://www.ccteamclash.com','https://app.ccteamclash.com'].includes(url.origin);
    if (local && url.pathname === '/stories/2026-27-round-4-preview') {
      return homepageStoryHref('2026-27-round-4-preview')+url.search+url.hash;
    }
  } catch { /* Preserve existing safe links. */ }
  return value;
}
