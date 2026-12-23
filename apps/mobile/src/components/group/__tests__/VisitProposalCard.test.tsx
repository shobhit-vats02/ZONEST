/// <reference types="jest" />
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { ProposalWithResponses } from '@/features/groups/groupTypes';
import { ThemeProvider } from '@/theme/ThemeContext';

import { VisitProposalCard } from '../VisitProposalCard';

async function renderWithTheme(ui: ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const names = new Map([
  ['me', 'Asha Verma'],
  ['u2', 'Priya Sharma'],
  ['u3', 'Rahul Mehta'],
]);

const proposal: ProposalWithResponses = {
  id: 'p1',
  groupId: 'g1',
  propertyId: 'prop1',
  proposedBy: 'u2',
  requestedDate: '2026-12-26',
  startTime: '10:00:00',
  endTime: '11:00:00',
  note: 'Meet at the gate',
  status: 'proposed',
  createdAt: '2026-12-21T00:00:00Z',
  responses: [
    { userId: 'u2', response: 'going' },
    { userId: 'u3', response: 'cant_go' },
  ],
  goingCount: 1,
  cantGoCount: 1,
  myResponse: null,
  propertyTitle: 'Sunny 2BHK near station',
};

describe('VisitProposalCard', () => {
  it('shows the home, proposer, and going/can’t-go tally', async () => {
    const view = await renderWithTheme(
      <VisitProposalCard
        proposal={proposal}
        memberNameById={names}
        canCancel={false}
        busy={false}
        onRespond={jest.fn()}
        onCancel={jest.fn()}
      />,
    );
    expect(view.getByText('Sunny 2BHK near station')).toBeTruthy();
    expect(view.getByText(/1 going · 1 can’t go/)).toBeTruthy();
    expect(view.getByText(/Going: Priya Sharma/)).toBeTruthy();
    expect(view.getByText(/Can’t go: Rahul Mehta/)).toBeTruthy();
    expect(view.getByText(/Proposed by Priya Sharma/)).toBeTruthy();
    view.unmount();
  });

  it('responding fires the right response', async () => {
    const onRespond = jest.fn();
    const view = await renderWithTheme(
      <VisitProposalCard
        proposal={proposal}
        memberNameById={names}
        canCancel={false}
        busy={false}
        onRespond={onRespond}
        onCancel={jest.fn()}
      />,
    );
    // Async act flushes the press's microtasks inside this test's act
    // scope; a bare sync press leaks an open scope that breaks the
    // NEXT test's render (RNTL v14 + React 19 overlapping-act flake).
    await act(async () => {
      fireEvent.press(view.getByLabelText('Respond: I am going'));
    });
    expect(onRespond).toHaveBeenCalledWith('going');
    await act(async () => {
      fireEvent.press(view.getByLabelText("Respond: I can't go"));
    });
    expect(onRespond).toHaveBeenCalledWith('cant_go');
    view.unmount();
  });

  it('shows cancel when allowed', async () => {
    const onCancel = jest.fn();
    const view = await renderWithTheme(
      <VisitProposalCard
        proposal={proposal}
        memberNameById={names}
        canCancel
        busy={false}
        onRespond={jest.fn()}
        onCancel={onCancel}
      />,
    );
    await act(async () => {
      fireEvent.press(view.getByLabelText('Cancel this visit proposal'));
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it('hides responses once cancelled', async () => {
    const view = await renderWithTheme(
      <VisitProposalCard
        proposal={{ ...proposal, status: 'cancelled' }}
        memberNameById={names}
        canCancel={false}
        busy={false}
        onRespond={jest.fn()}
        onCancel={jest.fn()}
      />,
    );
    expect(view.queryByLabelText('Respond: I am going')).toBeNull();
    expect(view.getByText('Cancelled')).toBeTruthy();
    view.unmount();
  });
});
