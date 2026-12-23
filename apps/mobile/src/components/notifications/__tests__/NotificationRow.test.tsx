/// <reference types="jest" />
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { AppNotification } from '@/features/notifications/notificationCopy';
import { ThemeProvider } from '@/theme/ThemeContext';

import { NotificationRow } from '../NotificationRow';

async function renderWithTheme(ui: ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const message: AppNotification = {
  id: 'n1',
  userId: 'me',
  type: 'new_message',
  payload: { actor_name: 'Priya Sharma', connection_id: 'c1' },
  isRead: false,
  createdAt: new Date().toISOString(),
};

describe('NotificationRow', () => {
  it('shows copy from the pure mapping and marks unread', async () => {
    const view = await renderWithTheme(
      <NotificationRow notification={message} onPress={jest.fn()} />,
    );
    expect(view.getByText('Priya Sharma')).toBeTruthy();
    expect(view.getByText(/new message in Rooms/)).toBeTruthy();
    expect(view.getByLabelText(/Unread/)).toBeTruthy();
    view.unmount();
  });

  it('fires onPress (flushed inside async act to avoid leaking act scope)', async () => {
    const onPress = jest.fn();
    const view = await renderWithTheme(
      <NotificationRow notification={message} onPress={onPress} />,
    );
    await act(async () => {
      fireEvent.press(view.getByLabelText(/Priya Sharma/));
    });
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('read notifications show no unread marker', async () => {
    const view = await renderWithTheme(
      <NotificationRow notification={{ ...message, isRead: true }} onPress={jest.fn()} />,
    );
    expect(view.queryByLabelText(/Unread/)).toBeNull();
    view.unmount();
  });
});
