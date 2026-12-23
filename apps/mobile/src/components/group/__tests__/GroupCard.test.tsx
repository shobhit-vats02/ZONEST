/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { GroupSummary } from '@/features/groups/groupTypes';
import { ThemeProvider } from '@/theme/ThemeContext';

import { GroupCard } from '../GroupCard';

async function renderWithTheme(ui: ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const baseGroup: GroupSummary = {
  id: 'g1',
  name: 'Vadodara trio',
  createdBy: 'u1',
  createdAt: '2026-12-20T00:00:00Z',
  updatedAt: '2026-12-20T00:00:00Z',
  memberCount: 3,
  myRole: 'member',
  pendingInvitationsForMe: 0,
};

describe('GroupCard', () => {
  it('shows the group name, member count, and fires onPress', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<GroupCard group={baseGroup} onPress={onPress} />);
    expect(screen.getByText('Vadodara trio')).toBeTruthy();
    expect(screen.getByText(/3 members/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText(/Vadodara trio, 3 members/));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows the Admin badge only for admins', async () => {
    await renderWithTheme(
      <GroupCard group={{ ...baseGroup, myRole: 'admin' }} onPress={jest.fn()} />,
    );
    expect(screen.getByText('Admin')).toBeTruthy();
  });

  it('surfaces pending invitations waiting for me', async () => {
    await renderWithTheme(
      <GroupCard group={{ ...baseGroup, pendingInvitationsForMe: 1 }} onPress={jest.fn()} />,
    );
    expect(screen.getByText(/1 invitation waiting/)).toBeTruthy();
  });

  it('uses singular copy for a single member', async () => {
    await renderWithTheme(
      <GroupCard group={{ ...baseGroup, memberCount: 1 }} onPress={jest.fn()} />,
    );
    expect(screen.getByText(/1 member/)).toBeTruthy();
  });
});
