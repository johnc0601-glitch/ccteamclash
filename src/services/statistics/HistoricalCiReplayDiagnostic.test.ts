import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {formatHistoricalCiReplayFailure} from '@/services/statistics/HistoricalCiReplayDiagnostic';

describe('formatHistoricalCiReplayFailure', () => {
  it('preserves the ledger validation reason when replay lacks the service-role key', () => {
    const message = formatHistoricalCiReplayFailure(
      'historical CI ledger/source count mismatch: 2567 facts vs 2568 matchup rows',
      new Error('Missing SUPABASE_SERVICE_ROLE_KEY.'),
    );

    assert.ok((message).includes('historical CI ledger/source count mismatch: 2567 facts vs 2568 matchup rows'));
    assert.ok((message).includes('Missing SUPABASE_SERVICE_ROLE_KEY.'));
    assert.ok((message).includes('deterministic replay fallback failed'));
  });
});
