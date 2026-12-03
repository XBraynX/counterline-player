export type ReleaseType = 'single' | 'album';

export interface TrackTheme {
  bg: string;
  surface: string;
  accent: string;
  glow: string;
  textMuted: string;
}

export interface Track {
  id: string;
  title: string;
  album: string;
  releaseType: ReleaseType;
  trackNumber?: number;
  year: number;
  audioSrc: string;
  coverSrc: string;
  videoBgSrc?: string;
  /** Optional sequence of short silent video loops that crossfade seamlessly */
  videoBgLoops?: string[];
  srtSrc: string;
  theme: TrackTheme;
}

export interface LyricCue {
  index: number;
  startTime: number;
  endTime: number;
  text: string;
}
