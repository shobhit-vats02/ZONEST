import type { RoommateCandidate } from '@/features/roommates/roommateTypes';

const candidate = (
  index: number,
  displayName: string,
  photo: string,
  lifestyle: RoommateCandidate['inputs']['lifestyle'],
  budgetMinMonthly: number,
  budgetMaxMonthly: number,
  preferredLocality: string,
  intro: string,
  age: number,
): RoommateCandidate => ({
  userId: `demo-roommate-${index}`,
  isDemo: true,
  age,
  idVerified: false,
  displayName,
  avatarUrl: `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=500&q=82`,
  city: 'Vadodara',
  preferredLocality,
  moveInPeriod: 'within_1_month',
  accommodationType: 'any',
  intro,
  showInDiscovery: true,
  inputs: { lifestyle, budgetMinMonthly, budgetMaxMonthly, preferredCity: 'Vadodara' },
});

export const DEMO_ROOMMATES: RoommateCandidate[] = [
  candidate(1, 'Aarav Shah', 'photo-1500648767791-00dcc994a43e', { sleepSchedule:'early_bird',wakeBucket:'m6_8',cleanliness:5,studyWorkStyle:'morning_focus',foodHabit:'veg',cookingFrequency:'daily',smoking:'never',drinking:'never',guestsFrequency:'rarely',socialStyle:'balanced',noiseTolerance:2,sharingComfort:'shared_ok',hasPets:false,petAllergy:false,occupation:'student' }, 8000, 14000, 'Waghodia Road', 'Disciplined computer-science student; early mornings, focused study blocks and a tidy shared kitchen.', 21),
  candidate(2, 'Meera Patel', 'photo-1494790108377-be9c29b29330', { sleepSchedule:'flexible',wakeBucket:'m8_10',cleanliness:4,studyWorkStyle:'office_hours',foodHabit:'eggetarian',cookingFrequency:'often',smoking:'never',drinking:'socially',guestsFrequency:'sometimes',socialStyle:'balanced',noiseTolerance:3,sharingComfort:'either',hasPets:true,petAllergy:false,occupation:'working_professional' }, 12000, 22000, 'Akota', 'Product designer who enjoys quiet evenings, occasional board-game nights and weekend cafés.', 26),
  candidate(3, 'Kabir Mehta', 'photo-1506794778202-cad84cf45f1d', { sleepSchedule:'night_owl',wakeBucket:'after_10',cleanliness:3,studyWorkStyle:'night_focus',foodHabit:'nonveg',cookingFrequency:'rarely',smoking:'never',drinking:'socially',guestsFrequency:'weekly',socialStyle:'social',noiseTolerance:4,sharingComfort:'shared_ok',hasPets:false,petAllergy:true,occupation:'working_professional' }, 10000, 18000, 'Sama', 'Software developer who works late, cooks simple meals and likes a social-but-respectful home.', 25),
  candidate(4, 'Isha Desai', 'photo-1534528741775-53994a69daeb', { sleepSchedule:'early_bird',wakeBucket:'before_6',cleanliness:5,studyWorkStyle:'morning_focus',foodHabit:'vegan',cookingFrequency:'daily',smoking:'never',drinking:'never',guestsFrequency:'rarely',socialStyle:'homebody',noiseTolerance:1,sharingComfort:'private_only',hasPets:false,petAllergy:true,occupation:'student' }, 9000, 16000, 'New VIP Road', 'Architecture student who values quiet study time, a clean common area and predictable routines.', 22),
  candidate(5, 'Rohan Trivedi', 'photo-1507003211169-0a1dd7228f2d', { sleepSchedule:'flexible',wakeBucket:'m8_10',cleanliness:4,studyWorkStyle:'office_hours',foodHabit:'veg',cookingFrequency:'often',smoking:'occasional_outdoor',drinking:'socially',guestsFrequency:'sometimes',socialStyle:'balanced',noiseTolerance:3,sharingComfort:'either',hasPets:false,petAllergy:false,occupation:'working_professional' }, 14000, 24000, 'Fatehgunj', 'Marketing professional with a hybrid schedule; organised, easy-going and clear about shared chores.', 28),
  candidate(6, 'Nisha Joshi', 'photo-1544005313-94ddf0286df2', { sleepSchedule:'early_bird',wakeBucket:'m6_8',cleanliness:4,studyWorkStyle:'morning_focus',foodHabit:'veg',cookingFrequency:'daily',smoking:'never',drinking:'never',guestsFrequency:'sometimes',socialStyle:'balanced',noiseTolerance:2,sharingComfort:'shared_ok',hasPets:true,petAllergy:false,occupation:'both' }, 8000, 15000, 'Harni', 'Postgraduate student and part-time tutor who likes calm mornings, home-cooked food and a friendly home.', 24),
  candidate(7, 'Dev Amin', 'photo-1507591064344-4c6ce005b128', { sleepSchedule:'night_owl',wakeBucket:'m8_10',cleanliness:3,studyWorkStyle:'night_focus',foodHabit:'eggetarian',cookingFrequency:'rarely',smoking:'never',drinking:'socially',guestsFrequency:'often',socialStyle:'social',noiseTolerance:5,sharingComfort:'shared_ok',hasPets:false,petAllergy:false,occupation:'student' }, 7000, 13000, 'Near Parul University', 'Engineering student into robotics clubs, gaming and spontaneous tea runs; happy to agree guest hours.', 20),
  candidate(8, 'Tara Bhatt', 'photo-1517841905240-472988babdf9', { sleepSchedule:'flexible',wakeBucket:'m8_10',cleanliness:5,studyWorkStyle:'office_hours',foodHabit:'nonveg',cookingFrequency:'often',smoking:'never',drinking:'socially',guestsFrequency:'rarely',socialStyle:'balanced',noiseTolerance:2,sharingComfort:'private_only',hasPets:false,petAllergy:true,occupation:'working_professional' }, 16000, 26000, 'Gotri', 'Architect who likes art books, plants and a clean, peaceful flat, with occasional work-from-home days.', 30),
  candidate(9, 'Vihaan Rana', 'photo-1539571696357-5a69c17a67c6', { sleepSchedule:'early_bird',wakeBucket:'m6_8',cleanliness:4,studyWorkStyle:'flexible',foodHabit:'nonveg',cookingFrequency:'often',smoking:'never',drinking:'never',guestsFrequency:'sometimes',socialStyle:'social',noiseTolerance:3,sharingComfort:'shared_ok',hasPets:true,petAllergy:false,occupation:'working_professional' }, 13000, 21000, 'Sama', 'Fitness enthusiast and coffee person who works in operations and enjoys planning weekend hikes.', 27),
  candidate(10, 'Ananya Rao', 'photo-1488426862026-3ee34a7d66df', { sleepSchedule:'night_owl',wakeBucket:'after_10',cleanliness:4,studyWorkStyle:'night_focus',foodHabit:'veg',cookingFrequency:'daily',smoking:'never',drinking:'never',guestsFrequency:'rarely',socialStyle:'homebody',noiseTolerance:2,sharingComfort:'either',hasPets:false,petAllergy:false,occupation:'student' }, 9000, 17000, 'Sayajigunj', 'Research student who enjoys cooking, films and a quiet late-night routine after lab work.', 23),
];

export const DEMO_VIEWER_INPUTS: RoommateCandidate['inputs'] = {
  preferredCity: 'Vadodara',
  budgetMinMonthly: 10000,
  budgetMaxMonthly: 20000,
  lifestyle: {
    sleepSchedule: 'flexible',
    wakeBucket: 'm8_10',
    cleanliness: 4,
    studyWorkStyle: 'office_hours',
    foodHabit: 'veg',
    cookingFrequency: 'often',
    smoking: 'never',
    drinking: 'socially',
    guestsFrequency: 'sometimes',
    socialStyle: 'balanced',
    noiseTolerance: 3,
    sharingComfort: 'either',
    hasPets: false,
    petAllergy: false,
    occupation: 'working_professional',
  },
};
