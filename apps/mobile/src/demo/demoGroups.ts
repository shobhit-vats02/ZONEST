import type { GroupMember, HousingGroup } from '@/features/groups/groupTypes';
import { DEMO_MODE_ENABLED } from './demoConfig';
import { DEMO_ROOMMATES } from './demoRoommates';

export interface DemoGroup {
  group: HousingGroup;
  members: GroupMember[];
  description: string;
  combinedBudgetLabel: string;
  preferredLocations: string[];
  requirements: string[];
  moveInPeriod: string;
  status: 'Looking for a home' | 'Shortlisting' | 'Planning visits';
}

function makeGroup(
  index: number,
  name: string,
  roommateIds: number[],
  description: string,
  combinedBudgetLabel: string,
  preferredLocations: string[],
  requirements: string[],
  moveInPeriod: string,
  status: DemoGroup['status'],
): DemoGroup {
  const id = `demo-group-${index}`;
  const createdAt = `2026-12-${String(24 - index).padStart(2, '0')}T00:00:00.000Z`;
  const group: HousingGroup = {
    id,
    isDemo: true,
    name,
    createdBy: `demo-roommate-${roommateIds[0]}`,
    createdAt,
    updatedAt: createdAt,
  };
  const members = roommateIds.map((roommateId, memberIndex) => {
    const candidate = DEMO_ROOMMATES.find((person) => person.userId === `demo-roommate-${roommateId}`);
    if (!candidate) throw new Error(`Missing demo roommate ${roommateId}`);
    return {
      groupId: id,
      userId: candidate.userId,
      isDemo: true as const,
      age: candidate.age,
      role: memberIndex === 0 ? 'admin' as const : 'member' as const,
      joinedAt: createdAt,
      displayName: candidate.displayName,
      avatarUrl: candidate.avatarUrl,
      city: candidate.city,
      idVerified: false,
      inputs: candidate.inputs,
    };
  });
  return {
    group,
    members,
    description,
    combinedBudgetLabel,
    preferredLocations,
    requirements,
    moveInPeriod,
    status,
  };
}

export const DEMO_GROUPS: DemoGroup[] = [
  makeGroup(
    1,
    'The Lime House Crew',
    [1, 7, 4],
    'Postgraduate and engineering students planning a calm, study-friendly shared home.',
    '₹30k–₹42k total',
    ['Waghodia Road', 'Near Parul University'],
    ['3 bedrooms or private rooms', 'Reliable Wi-Fi', 'Quiet study hours'],
    'January 2027',
    'Looking for a home',
  ),
  makeGroup(
    2,
    'Sama Shared Space',
    [2, 5, 9],
    'Young professionals with mixed office schedules looking for a bright, organised apartment.',
    '₹49k–₹67k total',
    ['Sama', 'Harni'],
    ['2–3 bedrooms', 'Furnished kitchen', 'Parking preferred'],
    'February 2027',
    'Shortlisting',
  ),
  makeGroup(
    3,
    'Late Shift Collective',
    [3, 8, 10],
    'A designer, developer and research student coordinating quiet late-evening routines.',
    '₹35k–₹61k total',
    ['Fatehgunj', 'Sayajigunj', 'Gotri'],
    ['Private rooms', 'Flexible quiet hours', 'Easy city access'],
    'Within 30 days',
    'Planning visits',
  ),
  makeGroup(
    4,
    'Harni Home Circle',
    [6, 1],
    'A postgraduate tutor and a student searching for a tidy, budget-conscious place near transit.',
    '₹16k–₹28k total',
    ['Harni', 'Waghodia Road'],
    ['2 bedrooms', 'Shared kitchen', 'Student-friendly terms'],
    'March 2027',
    'Shortlisting',
  ),
];

export function getDemoGroup(groupId: string): DemoGroup | undefined {
  return DEMO_MODE_ENABLED
    ? DEMO_GROUPS.find(({ group }) => group.id === groupId)
    : undefined;
}
