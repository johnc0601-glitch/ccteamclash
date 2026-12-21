import {OfficeTeamsContent} from './OfficeTeamsContent';

export const dynamic = 'force-dynamic';

export default async function OfficeTeamsPage({searchParams}: {
  searchParams: Promise<{rosterSaved?: string}>;
}) {
  return <OfficeTeamsContent rosterSaved={(await searchParams).rosterSaved === '1'} />;
}
