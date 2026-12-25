/// <reference types="jest" />
import { evaluateGroupCompatibility, computeSharedBudget } from '@/features/groups/groupCompatibility';
import { rankCandidates } from '@/features/roommates/compatibility';
import { createDefaultFilters } from '@/features/properties/propertyFilters';
import type { PropertyWithMedia } from '@/features/properties/propertyTypes';
import { DEMO_GROUPS, DEMO_PROPERTIES, DEMO_ROOMMATES, DEMO_VIEWER_INPUTS, mergeDemoProperties } from '../demoData';
import { resolveDemoModeEnabled } from '../demoConfig';

describe('controlled demo mode', () => {
  it('can explicitly enable demos in a production build and explicitly disable them in development', () => {
    expect(resolveDemoModeEnabled('true', false)).toBe(true);
    expect(resolveDemoModeEnabled('false', true)).toBe(false);
    expect(resolveDemoModeEnabled(undefined, true)).toBe(true);
    expect(resolveDemoModeEnabled(undefined, false)).toBe(false);
  });
});

describe('demo marketplace records', () => {
  it('provides twelve uniquely photographed, marked sample listings', () => {
    expect(DEMO_PROPERTIES).toHaveLength(12);
    expect(DEMO_PROPERTIES.every((property) => property.isDemo === true)).toBe(true);
    expect(new Set(DEMO_PROPERTIES.map((property) => property.cover_image_url)).size).toBe(12);
    expect(DEMO_PROPERTIES.every((property) => property.description && property.amenity_codes.length > 0)).toBe(true);
  });

  it('uses the marketplace filters and sort order while preserving real records', () => {
    const localityFilters = { ...createDefaultFilters(), locality: 'Waghodia Road' };
    const page: { items: PropertyWithMedia[]; total: number; hasMore: boolean; page: number } = {
      items: [],
      total: 0,
      hasMore: false,
      page: 0,
    };
    const waghodia = mergeDemoProperties(page, localityFilters, 'lowest_total');
    expect(waghodia.items).toHaveLength(2);
    expect(waghodia.items.every((property) => property.locality === 'Waghodia Road')).toBe(true);
    expect(waghodia.items[0]?.monthly_known_total).toBeLessThanOrEqual(
      waghodia.items[1]?.monthly_known_total ?? 0,
    );

    const { isDemo: _sample, ...realFixtureData } = DEMO_PROPERTIES[0]!;
    const realFixture: PropertyWithMedia = { ...realFixtureData, id: 'real-property-1' };
    const mixed = mergeDemoProperties(
      { items: [realFixture], total: 1, hasMore: true, page: 0 },
      createDefaultFilters(),
      'recommended',
    );
    expect(mixed.total).toBe(13);
    expect(mixed.hasMore).toBe(true);
    expect(mixed.items.some((property) => property.id === 'real-property-1')).toBe(true);
    expect(mixed.items.filter((property) => property.isDemo)).toHaveLength(12);
  });
});

describe('roommate and group fixtures', () => {
  it('provides ten complete, unverified fictional profiles ranked by the existing engine', () => {
    expect(DEMO_ROOMMATES).toHaveLength(10);
    expect(DEMO_ROOMMATES.every((candidate) => candidate.isDemo && !candidate.idVerified)).toBe(true);
    const ranked = rankCandidates(DEMO_VIEWER_INPUTS, DEMO_ROOMMATES);
    expect(ranked.length).toBeGreaterThan(0);
    expect(new Set(ranked.map(({ result }) => result.totalScore)).size).toBeGreaterThan(1);
  });

  it('provides four groups whose visible score and shared budget derive from actual members', () => {
    expect(DEMO_GROUPS).toHaveLength(4);
    for (const demoGroup of DEMO_GROUPS) {
      expect(demoGroup.members.length).toBeGreaterThanOrEqual(2);
      expect(demoGroup.members.every((member) => member.isDemo && !member.idVerified)).toBe(true);
      const score = evaluateGroupCompatibility(
        demoGroup.members.map((member) => ({ userId: member.userId, inputs: member.inputs })),
      );
      const budget = computeSharedBudget(
        demoGroup.members.map((member) => ({
          userId: member.userId,
          budgetMaxMonthly: member.inputs.budgetMaxMonthly,
        })),
      );
      expect(score.memberCount).toBe(demoGroup.members.length);
      expect(budget.totalBudget).toBe(
        (budget.perPersonBudget ?? 0) * demoGroup.members.length,
      );
    }
  });
});
