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
    videoBgSrc: '/media/discography/singles/find-me/videos/find-me-bg.mp4',
    srtSrc: '/media/discography/singles/find-me/lyrics/find-me.srt',
    theme: {
      bg: '#0B0A14',
      surface: '#181426',
      accent: '#E8B26B',
      glow: '#8A63D2',
      textMuted: '#9A92B2',
    },
  },
  {
    id: 'one',
    title: 'One',
    album: 'One',
    releaseType: 'album',
    trackNumber: 1,
    year: 2022,
    // Uses Find Me audio temporarily as a playable preview until One's .mp3 is added to albums/one/audio/
    audioSrc: '/media/discography/singles/find-me/audio/find-me.mp3',
    coverSrc: '/media/discography/albums/one/cover.png',
    srtSrc: '/media/discography/albums/one/lyrics/one.srt',
    theme: {
      bg: '#08070E',
      surface: '#1D0B12',
      accent: '#E63946',
      glow: '#F4C55C',
      textMuted: '#B58D99',
    },
  },
];

export const BRAND_ASSETS = {
  logoWhite: '/media/logos/counterline-logo-white.png',
  logoMetallic: '/media/logos/counterline-logo-metallic.png',
  symbol3d: '/media/logos/counterline-symbol-3d.png',
} as const;
