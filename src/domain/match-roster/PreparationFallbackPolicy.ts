/** The database decides which matches use private preparation.
 * A missing RPC is compatible with pre-release installations only. Other
 * read failures must not be interpreted as permission to use legacy writes.
 */
export function requiresPrivatePreparation(summary:{privateAttendance:boolean}|null,releaseConfigured:boolean,readFailed=false):boolean{
 return readFailed||summary?.privateAttendance===true||(summary===null&&releaseConfigured);
}
