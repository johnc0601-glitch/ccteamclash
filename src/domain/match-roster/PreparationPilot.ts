/** Server-only pilot gate. Missing configuration deliberately disables the feature. */
export function isPreparationPilotTeam(teamId:string|null|undefined,configuredTeams:string|undefined):boolean {
  if (!teamId || !configuredTeams) return false;
  return configuredTeams.split(',').map(value=>value.trim()).filter(Boolean).includes(teamId);
}
