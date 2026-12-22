/**
 * DATAVISTA — CENTRAL EVENT CONFIGURATION
 * -----------------------------------------------------------------------------
 * This file is the single source of truth for event information.
 * Components never hardcode event details; they read from this file.
 *
 * ⚠ SAMPLE DATA NOTICE
 * The details below (dates, venues, eligibility, seats) are PLACEHOLDERS for the
 * frontend demo build. Replace every field marked "SAMPLE" with the verified
 * details before publishing. The UI labels this data as sample briefing data.
 */

export type MissionId = 'workshops' | 'speakers' | 'hackathons' | 'internships';

export interface Mission {
  id: MissionId;
  number: string;
  code: string;
  name: string;
  shortName: string;
  category: string;
  district: string;
  locationLabel: string;
  tagline: string;
  description: string;
  /** SAMPLE — replace with verified date */
  date: string;
  /** SAMPLE — replace with verified time */
  time: string;
  /** SAMPLE — replace with verified venue */
  venue: string;
  /** SAMPLE — replace with verified eligibility */
  eligibility: string;
  /** SAMPLE — replace with verified team rules */
  teamSize: string;
  /** SAMPLE — replace with verified intake */
  seats: string;
  image: string;
  accent: string;
  accentSoft: string;
  /** Position of the destination marker on the aerial map, in percent of the artwork. */
  map: { x: number; y: number };
  /** Fictional map coordinates shown in the HUD. */
  coords: { lat: number; lng: number };
  objectives: string[];
  ctaLabel: string;
}

export const SAMPLE_DATA_NOTICE =
  'SAMPLE BRIEFING — dates, venues and eligibility are placeholder data. Replace them in src/data/events.ts.';

export const MISSIONS: Mission[] = [
  {
    id: 'workshops',
    number: '01',
    code: 'OPS—01',
    name: 'WORKSHOPS',
    shortName: 'Workshops',
    category: 'Hands-on build sessions',
    district: 'MARINA GARAGE',
    locationLabel: 'The Marina Garage',
    tagline: 'Learn it. Build it. Take the keys.',
    description:
      'Guided, hands-on sessions where you turn raw data into working tools. Small rooms, real datasets, and mentors at every bench. Come in with a laptop; leave with something you built.',
    date: 'SAMPLE — Day 1',
    time: 'SAMPLE — To be announced',
    venue: 'SAMPLE — Marina District lab',
    eligibility: 'SAMPLE — Open to all MIT Manipal students',
    teamSize: 'SAMPLE — Individual or up to 2',
    seats: 'SAMPLE — Limited seats',
    image: '/assets/events/workshops.jpg',
    accent: '#ffb347',
    accentSoft: '#ffe0b0',
    map: { x: 28.5, y: 47 },
    coords: { lat: 25.7412, lng: -80.1834 },
    objectives: ['Tooling and data pipelines', 'Cleaning, shaping and shipping', 'Mentor review at the bench'],
    ctaLabel: 'REGISTER FOR WORKSHOPS',
  },
  {
    id: 'speakers',
    number: '02',
    code: 'OPS—02',
    name: 'SPEAKER SESSIONS',
    shortName: 'Speaker Sessions',
    category: 'Talks from the field',
    district: 'SKYLINE AMPHITHEATRE',
    locationLabel: 'The Skyline Amphitheatre',
    tagline: 'Stories from the people who ship.',
    description:
      'Practitioners from analytics, AI and product take the stage above the city. Short talks, sharp ideas, honest stories about the work behind the dashboards.',
    date: 'SAMPLE — Day 1',
    time: 'SAMPLE — To be announced',
    venue: 'SAMPLE — Downtown auditorium',
    eligibility: 'SAMPLE — Open to all registered delegates',
    teamSize: 'SAMPLE — Individual',
    seats: 'SAMPLE — Open hall',
    image: '/assets/events/speakers.jpg',
    accent: '#ff6a55',
    accentSoft: '#ffc2b0',
    map: { x: 62, y: 16 },
    coords: { lat: 25.7905, lng: -80.1582 },
    objectives: ['Keynotes and lightning talks', 'Live Q&A with speakers', 'Evening networking terrace'],
    ctaLabel: 'REGISTER INTEREST',
  },
  {
    id: 'hackathons',
    number: '03',
    code: 'OPS—03',
    name: 'HACKATHONS',
    shortName: 'Hackathons',
    category: 'Build sprint',
    district: 'CORAL ISLE',
    locationLabel: 'Coral Isle Hall',
    tagline: 'One night. One city. One build.',
    description:
      'A timed build sprint on a real problem statement. Form a crew, pick your stack, and present a working data product to a panel of judges before the lights come up.',
    date: 'SAMPLE — Day 2',
    time: 'SAMPLE — To be announced',
    venue: 'SAMPLE — Coral Isle convention hall',
    eligibility: 'SAMPLE — Teams of 2 to 4 students',
    teamSize: 'SAMPLE — Teams of 2–4',
    seats: 'SAMPLE — Team slots limited',
    image: '/assets/events/hackathons.jpg',
    accent: '#3fd0c9',
    accentSoft: '#b9f2ee',
    map: { x: 76.5, y: 44 },
    coords: { lat: 25.7408, lng: -80.1312 },
    objectives: ['Problem statement reveal', 'Mentored build sprint', 'Judging and live demo'],
    ctaLabel: 'REGISTER YOUR TEAM',
  },
  {
    id: 'internships',
    number: '04',
    code: 'OPS—04',
    name: 'INTERNSHIP TALKS',
    shortName: 'Internship Talks',
    category: 'Careers and referrals',
    district: 'PALM HEIGHTS',
    locationLabel: 'The Palm Terrace',
    tagline: 'Get your foot in the door.',
    description:
      'A candid session on internships: how hiring works, what teams look for, and how to tell your story. Meet alumni and recruiters, ask the awkward questions, swap contacts.',
    date: 'SAMPLE — Day 2',
    time: 'SAMPLE — To be announced',
    venue: 'SAMPLE — Palm Heights terrace',
    eligibility: 'SAMPLE — Open to all MIT Manipal students',
    teamSize: 'SAMPLE — Individual',
    seats: 'SAMPLE — Limited seats',
    image: '/assets/events/internships.jpg',
    accent: '#f6c36a',
    accentSoft: '#ffe9bf',
    map: { x: 46.5, y: 67 },
    coords: { lat: 25.7125, lng: -80.1640 },
    objectives: ['How hiring really works', 'Portfolio and resume clinic', 'Alumni and recruiter Q&A'],
    ctaLabel: 'REGISTER INTEREST',
  },
];

export const getMission = (id: string | null | undefined): Mission | undefined =>
  MISSIONS.find((m) => m.id === id);

export const MISSION_IDS = MISSIONS.map((m) => m.id);
