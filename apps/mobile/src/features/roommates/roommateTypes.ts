// Roommate discovery domain types. Lifestyle answers mirror the
// `lifestyle_profiles` table columns (snake_case in SQL, camelCase here).

export interface LifestyleAnswers {
  sleepSchedule: string | null; // early_bird | night_owl | flexible
  wakeBucket: string | null; // before_6 | m6_8 | m8_10 | after_10
  cleanliness: number | null; // 1..5
  studyWorkStyle: string | null; // morning_focus | night_focus | office_hours | flexible | mostly_away
  foodHabit: string | null; // veg | nonveg | vegan | eggetarian
  cookingFrequency: string | null; // daily | often | rarely | never
  smoking: string | null; // never | occasional_outdoor | regular_outdoor | regular_indoor
  drinking: string | null; // never | socially | regularly
  guestsFrequency: string | null; // rarely | sometimes | weekly | often
  socialStyle: string | null; // homebody | balanced | social
  noiseTolerance: number | null; // 1..5 (1 = needs quiet, 5 = lively is fine)
  sharingComfort: string | null; // private_only | shared_ok | either
  hasPets: boolean | null;
  petAllergy: boolean | null;
  occupation: string | null; // student | working_professional | both | other
}

export interface LifestyleProfile extends LifestyleAnswers {
  userId: string;
  showInDiscovery: boolean;
  intro: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Everything the engine needs about one side of a potential match. */
export interface CompatibilityInputs {
  lifestyle: LifestyleAnswers;
  budgetMinMonthly: number | null;
  budgetMaxMonthly: number | null;
  preferredCity: string | null;
}

/** A discovery candidate: public profile basics + engine inputs. */
export interface RoommateCandidate {
  userId: string;
  /** Client-only source marker; demo profiles are not Supabase users. */
  isDemo?: true;
  age?: number;
  /** Phase 5: government-ID verification approved by an admin. */
  idVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  city: string | null;
  preferredLocality: string | null;
  moveInPeriod: string | null;
  accommodationType: string | null;
  intro: string | null;
  showInDiscovery: boolean;
  inputs: CompatibilityInputs;
}

export type ConnectionStatus = 'pending' | 'accepted';

export interface RoommateConnection {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: ConnectionStatus;
  createdAt: string;
  respondedAt: string | null;
}

export interface ConnectionWithUser extends RoommateConnection {
  /** The other participant (never the current user). */
  otherUserId: string;
  otherDisplayName: string | null;
  otherAvatarUrl: string | null;
  otherCity: string | null;
  unreadCount: number;
}

export interface RoommateMessage {
  id: string;
  connectionId: string;
  senderId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}
