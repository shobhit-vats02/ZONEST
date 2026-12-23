/// <reference types="jest" />
import type { UserReport } from '@/features/trust/trustTypes';

import {
  isTerminalReportStatus,
  mergeReportQueue,
  nextReportStatuses,
  queueCounts,
  type ListingReport,
} from '../reportQueue';

const listing = (overrides: Partial<ListingReport> = {}): ListingReport => ({
  id: 'l1',
  reporterId: 'reporter-1',
  propertyId: 'p1',
  ownerId: 'owner-1',
  category: 'fake_listing',
  description: null,
  status: 'submitted',
  createdAt: '2026-12-20T10:00:00Z',
  ...overrides,
});

const user = (overrides: Partial<UserReport> = {}): UserReport => ({
  id: 'u1',
  reporterId: 'reporter-2',
  reportedUserId: 'target-1',
  connectionId: null,
  category: 'spam',
  details: null,
  status: 'under_review',
  createdAt: '2026-12-21T10:00:00Z',
  ...overrides,
});

describe('mergeReportQueue', () => {
  it('merges both kinds newest-first', () => {
    const merged = mergeReportQueue(
      [listing({ id: 'old', createdAt: '2026-12-19T00:00:00Z' })],
      [user({ id: 'new', createdAt: '2026-12-21T00:00:00Z' })],
    );
    expect(merged.map((item) => item.report.id)).toEqual(['new', 'old']);
    expect(merged[0]?.kind).toBe('user');
    expect(merged[1]?.kind).toBe('listing');
  });

  it('is deterministic on equal timestamps (id tie-break)', () => {
    const same = '2026-12-21T00:00:00Z';
    const a = mergeReportQueue([listing({ id: 'b-id', createdAt: same })], [
      user({ id: 'a-id', createdAt: same }),
    ]);
    const b = mergeReportQueue([listing({ id: 'b-id', createdAt: same })], [
      user({ id: 'a-id', createdAt: same }),
    ]);
    expect(a).toEqual(b);
    expect(a.map((item) => item.report.id)).toEqual(['a-id', 'b-id']);
  });

  it('handles empty inputs', () => {
    expect(mergeReportQueue([], [])).toEqual([]);
  });
});

describe('report status transitions', () => {
  it('resolved/dismissed are terminal', () => {
    expect(isTerminalReportStatus('resolved')).toBe(true);
    expect(isTerminalReportStatus('dismissed')).toBe(true);
    expect(isTerminalReportStatus('submitted')).toBe(false);
    expect(isTerminalReportStatus('action_required')).toBe(false);
    expect(nextReportStatuses('resolved')).toEqual([]);
    expect(nextReportStatuses('dismissed')).toEqual([]);
  });

  it('open states can always be resolved or dismissed', () => {
    for (const status of ['submitted', 'under_review', 'action_required'] as const) {
      const next = nextReportStatuses(status);
      expect(next).toContain('resolved');
      expect(next).toContain('dismissed');
      expect(next).not.toContain(status);
    }
  });

  it('submitted can move to review/action; action_required cannot go backwards', () => {
    expect(nextReportStatuses('submitted')).toContain('under_review');
    expect(nextReportStatuses('action_required')).not.toContain('under_review');
    expect(nextReportStatuses('action_required')).not.toContain('submitted');
  });
});

describe('queueCounts', () => {
  it('counts open reports per kind, excluding terminal ones', () => {
    const items = mergeReportQueue(
      [listing({ status: 'submitted' }), listing({ id: 'l2', status: 'resolved' })],
      [user({ status: 'under_review' }), user({ id: 'u2', status: 'dismissed' })],
    );
    expect(queueCounts(items)).toEqual({ total: 4, open: 2, listingOpen: 1, userOpen: 1 });
  });
});
