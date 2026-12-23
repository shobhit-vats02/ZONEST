// Moderation queue shaping (pure). Merges listing reports (Phase 2)
// and user reports (Phase 5) into one newest-first admin queue and
// encodes which status transitions an admin may take from each state.
// The database is the real gate (admin-only RLS); this module keeps
// the UI honest about terminal states.

import type { ReportStatus, UserReport } from '@/features/trust/trustTypes';

export interface ListingReport {
  id: string;
  reporterId: string;
  propertyId: string;
  ownerId: string;
  category: string;
  description: string | null;
  status: ReportStatus;
  createdAt: string;
}

export type QueueItem =
  | { kind: 'listing'; report: ListingReport }
  | { kind: 'user'; report: UserReport };

/** Both report kinds, newest first (ties broken by id for determinism). */
export function mergeReportQueue(
  listings: readonly ListingReport[],
  users: readonly UserReport[],
): QueueItem[] {
  const items: QueueItem[] = [
    ...listings.map((report): QueueItem => ({ kind: 'listing', report })),
    ...users.map((report): QueueItem => ({ kind: 'user', report })),
  ];
  return items.sort((a, b) => {
    const byDate = b.report.createdAt.localeCompare(a.report.createdAt);
    return byDate !== 0 ? byDate : a.report.id.localeCompare(b.report.id);
  });
}

export function isTerminalReportStatus(status: ReportStatus): boolean {
  return status === 'resolved' || status === 'dismissed';
}

/** Statuses an admin can move a report TO from its current status. */
export function nextReportStatuses(status: ReportStatus): ReportStatus[] {
  switch (status) {
    case 'submitted':
      return ['under_review', 'action_required', 'resolved', 'dismissed'];
    case 'under_review':
      return ['action_required', 'resolved', 'dismissed'];
    case 'action_required':
      return ['resolved', 'dismissed'];
    case 'resolved':
    case 'dismissed':
      return [];
  }
}

export interface QueueCounts {
  total: number;
  open: number;
  listingOpen: number;
  userOpen: number;
}

export function queueCounts(items: readonly QueueItem[]): QueueCounts {
  let listingOpen = 0;
  let userOpen = 0;
  for (const item of items) {
    if (isTerminalReportStatus(item.report.status)) continue;
    if (item.kind === 'listing') listingOpen += 1;
    else userOpen += 1;
  }
  return { total: items.length, open: listingOpen + userOpen, listingOpen, userOpen };
}
