export type OfficeSectionConfig = {
  title: string;
  description: string;
  href: string;
};

export const OFFICE_SECTIONS = {
  dashboard: {
    title: 'Dashboard',
    description: 'A central view of league operations and commissioner workflows.',
    href: '/office',
  },
  teams: {
    title: 'Teams',
    description: 'Organize team identities, captains, and roster assignments.',
    href: '/office/teams',
  },
  modelLab: {
    title: 'Model Lab',
    description: 'Compare live roster-based match predictions and experimental home-course advantages.',
    href: '/office/model-lab',
  },
  players: {
    title: 'Players',
    description: 'Maintain player records, accounts, history links, team assignments, and captain access.',
    href: '/office/players',
  },
  clubhouses: {
    title: 'Clubhouses',
    description: 'Review private team Clubhouse posts and conversations.',
    href: '/office/clubhouses',
  },
  seasons: {
    title: 'Seasons',
    description: 'Set the active season and preserve the structure of past seasons.',
    href: '/office/seasons',
  },
  schedule: {
    title: 'Schedule',
    description: 'Plan league dates, matchups, and course assignments.',
    href: '/office/schedule',
  },
  communityCalendar: {title:'Community Calendar',description:'Maintain source-linked regional events and review stale listings.',href:'/office/community-calendar'},
  results: {
    title: 'Results',
    description: 'Record completed matches and review submitted scores.',
    href: '/office/results',
  },
  imports: {
    title: 'Imports',
    description: 'Import historical team and player summary records.',
    href: '/office/imports',
  },
  standings: {
    title: 'Standings',
    description: 'Review the competitive order produced by league results.',
    href: '/office/standings',
  },
  playoffs: {
    title: 'Playoffs',
    description: 'Generate, publish, and advance the championship bracket.',
    href: '/office/playoffs',
  },
  courses: {
    title: 'Courses',
    description: 'Maintain the course directory used across league operations.',
    href: '/office/courses',
  },
  clashPulse: {
    title: 'Clash Pulse',
    description: 'Review league facts, manage the Pulse Queue, and publish Clash Pulse updates.',
    href: '/office/clash-pulse',
  },
  previewDesk: {
    title: 'Preview Desk',
    description: 'Prepare and save round editorial drafts and check coverage.',
    href: '/office/preview-desk',
  },
  media: {
    title: 'Media',
    description: 'Coordinate league stories, photos, and publishing assets.',
    href: '/office/media',
  },
  aiStats: {
    title: 'AI Stats Gateway',
    description: 'Manage external AI statistics access, data freshness and request limits.',
    href: '/office/ai-stats',
  },
  settings: {
    title: 'Settings',
    description: 'Configure league-wide preferences and office access.',
    href: '/office/settings',
  },
} as const satisfies Record<string, OfficeSectionConfig>;

export type OfficeSectionId = keyof typeof OFFICE_SECTIONS;

export const OFFICE_NAV_ITEMS = Object.values(OFFICE_SECTIONS);
