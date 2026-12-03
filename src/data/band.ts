export interface ConcertDate {
  id: string;
  date: string;
  city: string;
  country: string;
  venue: string;
  status: string;
  ticketUrl?: string;
}

export interface SocialLink {
  id: 'spotify' | 'youtube' | 'instagram' | 'facebook';
  label: string;
  handle: string;
  url: string;
}

export const BAND_CONTACT = {
  bookingLabel: 'Management & Booking',
  bookingEmail: 'booking@counterlineband.com',
  pressEmail: 'press@counterlineband.com',
  featuredVideoUrl: 'https://www.youtube.com/watch?v=-gI-mwe0b1U',
  featuredVideoLabel: 'Find Me — Official Video',
} as const;

export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'spotify',
    label: 'Spotify',
    handle: 'Counterline',
    url: 'https://open.spotify.com/artist/59EXp1W7rCr7C73SHjM8NC',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    handle: '@counterlineband',
    url: 'https://www.youtube.com/@counterlineband/videos',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@counterlineband',
    url: 'https://www.instagram.com/counterlineband',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    handle: 'Counterline Official',
    url: 'https://www.facebook.com/counterlineband',
  },
];

export const CONCERTS: ConcertDate[] = [
  {
    id: 'madrid-2026',
    date: '14 MAR',
    city: 'Madrid',
    country: 'ES',
    venue: 'Sala La Riviera',
    status: 'Tickets',
    ticketUrl: '#concerts',
  },
  {
    id: 'milan-2026',
    date: '28 MAR',
    city: 'Milano',
    country: 'IT',
    venue: 'Legend Club',
    status: 'Tickets',
    ticketUrl: '#concerts',
  },
  {
    id: 'london-2026',
    date: '11 APR',
    city: 'London',
    country: 'UK',
    venue: 'O2 Academy Islington',
    status: 'On Sale Soon',
  },
];
