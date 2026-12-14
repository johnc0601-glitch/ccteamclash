# Level Up Disc Golf application

This directory is reserved for the independently deployed Level Up website in the shared CCTeamClash repository. Production Clash routes, assets, authentication and data remain unchanged.

## Deployment boundary
- Dedicated Vercel project: `levelupdg`; planned project root: `apps/levelupdg`.
- Preserve existing Google Sites DNS until the replacement passes preview testing. Do not attach the public domains to an untested build.
- Separate Supabase project and credentials; do not reuse Clash service-role credentials, database, user roles or storage.
- Resend sender: `league@levelupdg.com` after verification, with a real monitored reply-to address.
- Resend segment: Level Up Disc Golf — Families. Only subscribed adult contacts. No minor email addresses, child names, attendance or private photos in Resend.
- Open/click tracking disabled. Use the provider's unsubscribe handling, honor suppression, and never re-subscribe a contact on import without renewed consent.

## First milestone
1. Build a separate Next.js app with a private Office, administrator authorization and scoped server-side environment variables.
2. Create family, guardian, youth player, season, event, attendance, consent, photo, and contact import tables in the separate database; validate policies before storing real records. Keep minors' data private by default. Use a private storage bucket for unapproved photos.
3. Build CSV dry-run/import with duplicate detection and error reports. Import existing sheets only after mapping and permission review; preserve original files. Publish aggregate participation statistics only.
4. Build a branded recap campaign preview with accessible images approved for distribution, plain text fallback, adult contact segment selection, unsubscribe and test-send flows. Require explicit approval before any bulk send.
5. Test the preview, ensure no Clash data or secrets are accessible, and only then update Namecheap web DNS. Existing email records must be preserved.

The repository is public. Never commit personal data, registration CSVs, private photos, API keys, or credentials.

## Status
Foundation planning only. No website deployment, database migration, or campaign send is authorized by the presence of this document.
