export interface DemoGroup {
  id: string;
  name: string;
  description: string;
  members: number;
  combinedBudget: number;
  locality: string;
  moveInPeriod: string;
  compatibility: number;
  status: 'Looking for a home' | 'Shortlisting' | 'Planning visits';
}

export const DEMO_GROUPS: DemoGroup[] = [
  { id:'demo-group-1', name:'The Lime House Crew', description:'Three postgraduate students looking for a calm, student-friendly 3 BHK.', members:3, combinedBudget:42000, locality:'Near Parul University', moveInPeriod:'January 2027', compatibility:88, status:'Looking for a home' },
  { id:'demo-group-2', name:'Waghodia Weekenders', description:'Young professionals balancing office life, workouts and weekend hosting.', members:4, combinedBudget:68000, locality:'Waghodia Road', moveInPeriod:'February 2027', compatibility:82, status:'Shortlisting' },
  { id:'demo-group-3', name:'Sama Shared Space', description:'A social but organised group searching for a furnished shared apartment.', members:3, combinedBudget:51000, locality:'Sama', moveInPeriod:'Within 30 days', compatibility:76, status:'Planning visits' },
  { id:'demo-group-4', name:'Quiet Kota Collective', description:'Graduate researchers prioritising quiet rooms and strong Wi-Fi.', members:2, combinedBudget:36000, locality:'Gotri', moveInPeriod:'March 2027', compatibility:91, status:'Shortlisting' },
];
