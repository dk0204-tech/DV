/** DATAVISTA — shared site copy and configuration. */

export const SITE = {
  name: 'DATAVISTA',
  club: 'THE DATA ANALYTICS CLUB',
  campus: 'MIT MANIPAL',
  tagline: 'ENTER THE WORLD. DISCOVER THE DATA.',
  invitation: 'THE CITY IS YOURS TO EXPLORE.',
  finalLines: ['YOUR CITY.', 'YOUR MISSION.', 'YOUR DATAVISTA.'],
  routes: {
    home: '/',
    access: '/access',
    world: '/world',
  },
  acts: [
    { id: 'hero', index: '01', label: 'ARRIVAL' },
    { id: 'coast', index: '02', label: 'THE COAST' },
    { id: 'city', index: '03', label: 'THE CITY' },
    { id: 'night', index: '04', label: 'NIGHTLIFE' },
    { id: 'data', index: '05', label: 'THE DATA' },
    { id: 'missions', index: '06', label: 'THE MISSIONS' },
    { id: 'enter', index: '07', label: 'ENTER' },
  ],
  map: {
    image: '/assets/world/aerial-map.jpg',
    aspect: 1392 / 752,
    // Fictional coordinate window covered by the aerial artwork.
    latTop: 25.823,
    latSpan: 0.148,
    lngLeft: -80.205,
    lngSpan: 0.11,
    baseName: 'VISTA BAY',
  },
  demoNotice:
    'FRONTEND DEMO BUILD · No server is connected. Accounts, sessions and registrations exist only in this browser.',
} as const;

export type ActId = (typeof SITE.acts)[number]['id'];
