/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ThemeProvider } from '@/theme/ThemeContext';
import { evaluateCompatibility } from '@/features/roommates/compatibility';
import type { RoommateCandidate } from '@/features/roommates/roommateTypes';

import { CandidateCard } from '../CandidateCard';

async function renderWithTheme(ui: ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const candidate: RoommateCandidate = {
  userId: 'u2',
  idVerified: false,
  displayName: 'Priya Sharma',
  avatarUrl: null,
  city: 'Vadodara',
  preferredLocality: 'Waghodia Road',
  moveInPeriod: 'within_month',
  accommodationType: 'private_room',
  intro: 'Design student.',
  showInDiscovery: true,
  inputs: {
    lifestyle: {
      sleepSchedule: 'early_bird',
      wakeBucket: 'm6_8',
      cleanliness: 4,
      studyWorkStyle: 'morning_focus',
      foodHabit: 'veg',
      cookingFrequency: 'often',
      smoking: 'never',
      drinking: 'never',
      guestsFrequency: 'sometimes',
      socialStyle: 'balanced',
      noiseTolerance: 3,
      sharingComfort: 'private_only',
      hasPets: false,
      petAllergy: false,
      occupation: 'student',
    },
    budgetMinMonthly: 5000,
    budgetMaxMonthly: 10000,
    preferredCity: 'Vadodara',
  },
};

const mine = {
  lifestyle: { ...candidate.inputs.lifestyle },
  budgetMinMonthly: 6000,
  budgetMaxMonthly: 9000,
  preferredCity: 'Vadodara',
};

const result = evaluateCompatibility(mine, candidate.inputs);

function handlers() {
  return {
    onView: jest.fn(),
    onSendRequest: jest.fn(),
    onAccept: jest.fn(),
    onDecline: jest.fn(),
    onCancel: jest.fn(),
    onMessage: jest.fn(),
  };
}

describe('CandidateCard', () => {
  it('shows the compatibility score, reasons, and a Connect action', async () => {
    const h = handlers();
    await renderWithTheme(
      <CandidateCard candidate={candidate} result={result} connectionState="none" {...h} />,
    );
    expect(screen.getByText('Priya Sharma')).toBeTruthy();
    expect(screen.getByText(`${result.totalScore}%`)).toBeTruthy();
    expect(result.reasons.length).toBeGreaterThan(0);
    fireEvent.press(screen.getByLabelText('Send a connection request to Priya'));
    expect(h.onSendRequest).toHaveBeenCalledTimes(1);
  });

  it('offers Accept/Decline for received requests and Message when connected', async () => {
    const h = handlers();
    await renderWithTheme(
      <CandidateCard candidate={candidate} result={result} connectionState="received" {...h} />,
    );
    fireEvent.press(screen.getByLabelText('Accept connection from Priya'));
    expect(h.onAccept).toHaveBeenCalledTimes(1);
    expect(h.onSendRequest).not.toHaveBeenCalled();
  });

  it('shows Message instead of Connect once connected', async () => {
    const h = handlers();
    await renderWithTheme(
      <CandidateCard candidate={candidate} result={result} connectionState="connected" {...h} />,
    );
    expect(screen.getByLabelText('Message Priya')).toBeTruthy();
    expect(screen.queryByLabelText('Send a connection request to Priya')).toBeNull();
  });

  it('does not expose real connection actions for a demo profile', async () => {
    const h = handlers();
    await renderWithTheme(
      <CandidateCard
        candidate={{ ...candidate, userId: 'demo-roommate-1', isDemo: true }}
        result={result}
        connectionState="none"
        {...h}
      />,
    );
    expect(screen.getByText(/Sample profile/)).toBeTruthy();
    expect(screen.queryByLabelText(/Send a connection request/)).toBeNull();
    expect(screen.queryByLabelText('Message Priya')).toBeNull();
    expect(h.onSendRequest).not.toHaveBeenCalled();
  });
});
