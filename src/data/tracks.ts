import type { Track } from '../types/music';

/**
 * Centralized Counterline discography catalog.
 * Media assets live under self-contained release directories:
 * - public/media/discography/singles/<slug>/
 * - public/media/discography/albums/<slug>/
 */
export const TRACKS: Track[] = [
  {
    id: 'find-me',
    title: 'Find Me',
    album: 'Find Me',
    releaseType: 'single',
    year: 2025,
    audioSrc: '/media/discography/singles/find-me/audio/find-me.mp3',
    coverSrc: '/media/discography/singles/find-me/cover.jpeg',
    videoBgLoops: [
      '/media/discography/singles/find-me/videos/find-me-bg.mp4',
    ],
    srtSrc: '/media/discography/singles/find-me/lyrics/find-me.srt',
    theme: {
      bg: '#07060D',
      surface: '#110F1B',
      accent: '#D99B52',
      glow: '#7C52D9',
      textMuted: '#9A92B2',
    },
  },
  {
    id: 'the-one',
    title: 'The One',
    album: 'One',
    releaseType: 'album',
    trackNumber: 1,
    year: 2021,
    audioSrc: '/media/discography/albums/one/audio/the-one.mp3',
    coverSrc: '/media/discography/albums/one/cover.png',
    videoBgLoops: [
      '/media/discography/albums/one/videos/the-one-bg.mp4',
    ],
    srtSrc: '/media/discography/albums/one/lyrics/the-one.srt',
    theme: {
      bg: '#07050A',
      surface: '#16090E',
      accent: '#D63447',
      glow: '#E5A94C',
      textMuted: '#B08A96',
    },
  },
];

export const BRAND_ASSETS = {
  logoMetallic: '/media/logos/counterline-logo-metallic.png',
  logoWhite: '/media/logos/counterline-logo-white.png',
  symbol3d: '/media/logos/counterline-symbol-3d.png',
} as const;
