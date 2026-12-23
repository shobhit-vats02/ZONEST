/// <reference types="jest" />
import {
  notificationCopy,
  notificationRoute,
  notificationRouteFromPushData,
  timeAgo,
  type AppNotification,
} from '../notificationCopy';

function make(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 'n1',
    userId: 'me',
    type: 'connection_request',
    payload: {},
    isRead: false,
    createdAt: '2026-12-21T10:00:00Z',
    ...overrides,
  };
}

describe('notificationCopy', () => {
  it('connection request names the actor when known, else stays generic-honest', () => {
    expect(notificationCopy(make()).body).toContain('A member');
    expect(
      notificationCopy(make({ payload: { actor_name: 'Priya Sharma' } })).body,
    ).toContain('Priya Sharma');
  });

  it('message notifications never fabricate a preview', () => {
    const copy = notificationCopy(
      make({ type: 'new_message', payload: { actor_name: 'Rahul Mehta', connection_id: 'c1' } }),
    );
    expect(copy.title).toBe('Rahul Mehta');
    expect(copy.body).toBe('You have a new message in Rooms.');
  });

  it('visit responses distinguish going vs can’t-go', () => {
    const going = notificationCopy(
      make({ type: 'visit_response', payload: { actor_name: 'Asha', response: 'going' } }),
    );
    const cant = notificationCopy(
      make({ type: 'visit_response', payload: { actor_name: 'Asha', response: 'cant_go' } }),
    );
    expect(going.body).toContain('is going');
    expect(cant.body).toContain('can’t make');
  });

  it('enquiry/visit status copy follows the payload status', () => {
    expect(notificationCopy(make({ type: 'enquiry_update', payload: { status: 'responded' } })).body)
      .toContain('responded');
    expect(notificationCopy(make({ type: 'visit_update', payload: { status: 'declined' } })).body)
      .toContain('declined');
    expect(notificationCopy(make({ type: 'visit_update', payload: { status: 'mystery' } })).body)
      .toBe('Your visit was updated.');
  });

  it('unknown types degrade to honest generic copy', () => {
    const copy = notificationCopy(make({ type: 'something_new' }));
    expect(copy.title).toBe('Notification');
    expect(copy.body).toBe('Tap to view.');
  });
});

describe('notificationRoute', () => {
  it('routes chats deep when a connection id exists, else to the inbox', () => {
    expect(notificationRoute(make({ type: 'new_message', payload: { connection_id: 'c9' } })))
      .toBe('/chat/c9');
    expect(notificationRoute(make({ type: 'new_message' }))).toBe('/connections');
  });

  it('routes group events into the group when an id exists', () => {
    expect(notificationRoute(make({ type: 'visit_response', payload: { group_id: 'g7' } })))
      .toBe('/group/g7');
    expect(notificationRoute(make({ type: 'group_invitation_accepted' }))).toBe('/groups');
  });

  it('routes marketplace events to their Phase 2 screens', () => {
    expect(notificationRoute(make({ type: 'new_enquiry' }))).toBe('/enquiries');
    expect(notificationRoute(make({ type: 'visit_update', payload: { status: 'confirmed' } })))
      .toBe('/visits');
  });

  it('unknown types go nowhere (null, not a guessed screen)', () => {
    expect(notificationRoute(make({ type: 'nope' }))).toBeNull();
  });
});

describe('notificationRouteFromPushData', () => {
  it('routes a tapped message push straight into the chat', () => {
    expect(
      notificationRouteFromPushData({ type: 'new_message', connection_id: 'c42' }),
    ).toBe('/chat/c42');
    expect(notificationRouteFromPushData({ type: 'new_message' })).toBe('/connections');
  });

  it('routes group pushes into the group when a group id is present', () => {
    expect(
      notificationRouteFromPushData({ type: 'visit_response', group_id: 'g3' }),
    ).toBe('/group/g3');
    expect(notificationRouteFromPushData({ type: 'group_invitation' })).toBe('/groups');
  });

  it('accepts ids nested under a payload object (DB-row mirror)', () => {
    expect(
      notificationRouteFromPushData({
        type: 'new_message',
        payload: { connection_id: 'c7' },
      }),
    ).toBe('/chat/c7');
  });

  it('malformed or unknown push data goes nowhere instead of guessing', () => {
    expect(notificationRouteFromPushData(null)).toBeNull();
    expect(notificationRouteFromPushData(undefined)).toBeNull();
    expect(notificationRouteFromPushData({})).toBeNull();
    expect(notificationRouteFromPushData({ type: 42 })).toBeNull();
    expect(notificationRouteFromPushData({ type: 'totally_new_event' })).toBeNull();
    expect(
      notificationRouteFromPushData({ type: 'new_message', connection_id: 123 }),
    ).toBe('/connections');
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-12-21T12:00:00Z').getTime();

  it('buckets seconds/minutes/hours/days', () => {
    expect(timeAgo('2026-12-21T11:59:30Z', now)).toBe('now');
    expect(timeAgo('2026-12-21T11:45:00Z', now)).toBe('15m');
    expect(timeAgo('2026-12-21T09:00:00Z', now)).toBe('3h');
    expect(timeAgo('2026-12-19T12:00:00Z', now)).toBe('2d');
  });

  it('falls back to a short date after a week and survives bad input', () => {
    expect(timeAgo('2026-12-01T12:00:00Z', now)).toBe('1 Dec');
    expect(timeAgo('not-a-date', now)).toBe('');
  });

  it('future timestamps clamp to now instead of going negative', () => {
    expect(timeAgo('2026-12-22T12:00:00Z', now)).toBe('now');
  });
});
