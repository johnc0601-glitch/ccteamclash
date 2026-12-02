import type {MetadataRoute} from 'next';

export default function manifest(): MetadataRoute.Manifest {
  const pilot = process.env.VERCEL_ENV === 'preview' && process.env.NEXT_PUBLIC_APP_SURFACE === 'true';
  return {
    id: '/',
    name: pilot ? 'Team Clash Pilot' : 'Team Clash',
    short_name: pilot ? 'Clash Pilot' : 'Team Clash',
    description: 'CCTeamClash league schedules, Matchday, standings, players, teams, and team activity.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#090b0c',
    theme_color: '#090b0c',
    orientation: 'portrait-primary',
    categories: ['sports'],
    icons: [
      {
        src: '/pwa/team-clash-app-icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa/team-clash-app-icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa/team-clash-app-icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/pwa/team-clash-app-icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
    shortcuts: [
      {
        name: 'Matchday',
        short_name: 'Matchday',
        description: 'Open your next Team Clash match.',
        url: '/matchday',
        icons: [{src: '/pwa/team-clash-app-icon-192.png', sizes: '192x192', type: 'image/png'}],
      },
      {
        name: 'Schedule',
        short_name: 'Schedule',
        description: 'Open the current Team Clash schedule.',
        url: '/schedule',
        icons: [{src: '/pwa/team-clash-app-icon-192.png', sizes: '192x192', type: 'image/png'}],
      },
      {
        name: 'League',
        short_name: 'League',
        description: 'Standings, players, teams, and league information.',
        url: '/league',
        icons: [{src: '/pwa/team-clash-app-icon-192.png', sizes: '192x192', type: 'image/png'}],
      },
    ],
  };
}
