/** Only the documented, transient concurrent refresh conflict is retried. */
export function isAuthRefreshConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null &&
    'status' in error && error.status === 409 &&
    'code' in error && error.code === 'conflict';
}

export async function refreshClaimsWithRetry(
  refresh: () => PromiseLike<{error: unknown}>,
  pause: () => PromiseLike<void> = () => new Promise(resolve => setTimeout(resolve, 150)),
): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const {error} = await refresh();
      if (error) throw error;
      return;
    } catch (error) {
      if (attempt !== 0 || !isAuthRefreshConflict(error)) throw error;
      await pause();
    }
  }
}
