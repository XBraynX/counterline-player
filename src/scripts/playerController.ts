import type { LyricCue, Track } from '../types/music';
import { findNearestCueContext, parseSrt } from '../utils/srtParser';
import { AudioVisualizer } from '../utils/audioVisualizer';
import {
  initMagneticButtons,
  revealActiveLyric,
  revealTrackMetadata,
} from '../utils/animations';

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function initCounterlinePlayer(tracks: Track[]): void {
  const rootEl = document.getElementById('player-root');
  const audioEl = document.getElementById('audio-engine') as HTMLAudioElement | null;
  const bgVideoEl = document.getElementById('bg-video') as HTMLVideoElement | null;
  const bgCoverEl = document.getElementById('bg-cover') as HTMLImageElement | null;
  const spectrumCanvas = document.getElementById('audio-spectrum') as HTMLCanvasElement | null;

  const trackThumbEl = document.getElementById('track-thumb') as HTMLImageElement | null;
  const trackTitleEl = document.getElementById('track-title');
  const trackAlbumEl = document.getElementById('track-album');
  const trackBadgeEl = document.getElementById('track-release-badge');

  const selectorTrigger = document.getElementById('track-selector-trigger');
  const selectorLabel = document.getElementById('selector-current-label');
  const selectorReleaseType = document.getElementById('selector-current-type');
  const selectorPopover = document.getElementById('track-selector-popover');
  const selectorChevron = document.getElementById('selector-chevron');
  const trackItems = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-track-index]')
  );

  const lyricPrevEl = document.getElementById('lyric-prev');
  const lyricActiveEl = document.getElementById('lyric-active');
  const lyricNextEl = document.getElementById('lyric-next');

  const btnPrev = document.getElementById('btn-prev');
  const btnPlayPause = document.getElementById('btn-play-pause');
  const btnNext = document.getElementById('btn-next');
  const iconPlay = document.getElementById('icon-play');
  const iconPause = document.getElementById('icon-pause');

  const progressRail = document.getElementById('progress-rail');
  const progressFill = document.getElementById('progress-fill');
  const progressThumb = document.getElementById('progress-thumb');
  const timeCurrentEl = document.getElementById('time-current');
  const timeDurationEl = document.getElementById('time-duration');

  const btnMute = document.getElementById('btn-mute');
  const iconVolOn = document.getElementById('icon-vol-on');
  const iconVolOff = document.getElementById('icon-vol-off');
  const volumeSlider = document.getElementById('volume-slider') as HTMLInputElement | null;

  if (!rootEl || !audioEl || !spectrumCanvas || tracks.length === 0) return;

  let currentIndex = 0;
  let cues: LyricCue[] = [];
  let lastActiveCueIndex = -2;
  let isScrubbing = false;
  let isPopoverOpen = false;
  let lastVolume = 0.85;

  audioEl.volume = lastVolume;
  if (volumeSlider) {
    volumeSlider.value = String(lastVolume);
    updateVolumeTrackFill(lastVolume);
  }

  const visualizer = new AudioVisualizer(audioEl, spectrumCanvas, rootEl);
  visualizer.init();

  const magneticTargets = [btnPrev, btnPlayPause, btnNext, selectorTrigger].filter(
    (el): el is HTMLElement => Boolean(el)
  );
  initMagneticButtons(magneticTargets, 0.28);

  function updateVolumeTrackFill(vol: number): void {
    if (!volumeSlider) return;
    const pct = Math.round(vol * 100);
    volumeSlider.style.background = `linear-gradient(to right, var(--color-accent) 0%, var(--color-accent) ${pct}%, rgba(255,255,255,0.16) ${pct}%, rgba(255,255,255,0.16) 100%)`;
  }

  function applyTheme(track: Track): void {
    if (!rootEl) return;
    rootEl.style.setProperty('--color-bg', track.theme.bg);
    rootEl.style.setProperty('--color-surface', track.theme.surface);
    rootEl.style.setProperty('--color-accent', track.theme.accent);
    rootEl.style.setProperty('--color-glow', track.theme.glow);
    rootEl.style.setProperty('--color-text-muted', track.theme.textMuted);
  }

  function setPlayIconState(isPlaying: boolean): void {
    if (iconPlay) iconPlay.classList.toggle('hidden', isPlaying);
    if (iconPause) iconPause.classList.toggle('hidden', !isPlaying);
    if (btnPlayPause) {
      btnPlayPause.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
    }
  }

  function setPopoverOpen(open: boolean): void {
    isPopoverOpen = open;
    if (!selectorPopover || !selectorTrigger) return;
    selectorTrigger.setAttribute('aria-expanded', String(open));
    selectorPopover.classList.toggle('pointer-events-none', !open);
    selectorPopover.classList.toggle('opacity-0', !open);
    selectorPopover.classList.toggle('translate-y-2', !open);
    selectorPopover.classList.toggle('opacity-100', open);
    selectorPopover.classList.toggle('translate-y-0', open);
    if (selectorChevron) {
      selectorChevron.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
    }
  }

  async function loadLyricsForTrack(srtSrc: string): Promise<void> {
    cues = [];
    lastActiveCueIndex = -2;
    try {
      const response = await fetch(srtSrc);
      if (!response.ok) throw new Error(`Failed to fetch ${srtSrc}`);
      const raw = await response.text();
      cues = parseSrt(raw);
    } catch {
      cues = [];
    }
    syncLyrics(audioEl?.currentTime ?? 0, true);
  }

  function syncLyrics(currentTime: number, forceReveal = false): void {
    if (!lyricPrevEl || !lyricActiveEl || !lyricNextEl) return;

    if (cues.length === 0) {
      if (lastActiveCueIndex !== -99) {
        lastActiveCueIndex = -99;
        lyricPrevEl.textContent = '';
        lyricActiveEl.textContent = 'Instrumental';
        lyricNextEl.textContent = '';
        revealActiveLyric(lyricActiveEl);
      }
      return;
    }

    const { activeIndex, prevIndex, nextIndex } = findNearestCueContext(
      cues,
      currentTime
    );

    if (activeIndex === lastActiveCueIndex && !forceReveal) {
      return;
    }

    lastActiveCueIndex = activeIndex;

    lyricPrevEl.textContent = prevIndex >= 0 ? cues[prevIndex].text : '';
    lyricNextEl.textContent = nextIndex >= 0 ? cues[nextIndex].text : '';

    if (activeIndex >= 0) {
      lyricActiveEl.textContent = cues[activeIndex].text;
      lyricActiveEl.style.color = '#ffffff';
      lyricActiveEl.style.textShadow = '0 0 28px var(--color-glow)';
      revealActiveLyric(lyricActiveEl);
    } else {
      const hasStarted = currentTime > 0.25 || (audioEl ? !audioEl.paused : false);
      lyricActiveEl.textContent = hasStarted ? '• • •' : 'Press Play to begin';
      lyricActiveEl.style.color = 'var(--color-text-muted)';
      lyricActiveEl.style.textShadow = 'none';
      if (forceReveal) revealActiveLyric(lyricActiveEl);
    }
  }

  function updateProgressUI(currentTime: number, duration: number): void {
    const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
    const ratio = safeDuration > 0 ? Math.min(1, Math.max(0, currentTime / safeDuration)) : 0;
    const pct = `${(ratio * 100).toFixed(2)}%`;

    if (progressFill) progressFill.style.width = pct;
    if (progressThumb) progressThumb.style.left = pct;
    if (timeCurrentEl) timeCurrentEl.textContent = formatTime(currentTime);
    if (timeDurationEl) timeDurationEl.textContent = formatTime(safeDuration);
  }

  async function selectTrack(index: number, autoPlay = false): Promise<void> {
    const normalized = (index + tracks.length) % tracks.length;
    currentIndex = normalized;
    const track = tracks[normalized];

    applyTheme(track);

    // Update selector state
    if (selectorLabel) selectorLabel.textContent = track.title;
    if (selectorReleaseType) {
      selectorReleaseType.textContent =
        track.releaseType === 'single' ? 'Single' : 'Album';
    }

    for (const item of trackItems) {
      const idx = Number(item.dataset.trackIndex);
      const isSelected = idx === normalized;
      item.classList.toggle('bg-white/10', isSelected);
      item.classList.toggle('border-[color:var(--color-accent)]/50', isSelected);
      item.classList.toggle('border-transparent', !isSelected);
      const dot = item.querySelector('[data-active-dot]');
      if (dot) dot.classList.toggle('opacity-100', isSelected);
      if (dot) dot.classList.toggle('opacity-0', !isSelected);
    }

    // Update visual backdrop (cover + optional silent video loop)
    if (bgCoverEl) {
      bgCoverEl.src = track.coverSrc;
      bgCoverEl.alt = `${track.title} cover art`;
    }

    if (bgVideoEl) {
      if (track.videoBgSrc) {
        bgVideoEl.src = track.videoBgSrc;
        bgVideoEl.classList.remove('opacity-0');
        bgVideoEl.classList.add('opacity-65');
        void bgVideoEl.play().catch(() => {
          // Autoplay silently ignored if browser pauses hidden video
        });
      } else {
        bgVideoEl.pause();
        bgVideoEl.removeAttribute('src');
        bgVideoEl.load();
        bgVideoEl.classList.add('opacity-0');
        bgVideoEl.classList.remove('opacity-65');
      }
    }

    // Update bottom metadata + GSAP masked text reveal
    if (trackThumbEl) {
      trackThumbEl.src = track.coverSrc;
      trackThumbEl.alt = `${track.title} artwork`;
    }
    if (trackTitleEl) trackTitleEl.textContent = track.title;
    if (trackAlbumEl) {
      const typeLabel = track.releaseType === 'single' ? 'Single' : 'Album';
      trackAlbumEl.textContent = `${track.album} · ${typeLabel} · ${track.year}`;
    }
    if (trackBadgeEl) {
      trackBadgeEl.textContent =
        track.releaseType === 'single' ? 'SINGLE' : 'ALBUM';
    }

    const revealTargets = [trackTitleEl, trackAlbumEl].filter(
      (el): el is HTMLElement => Boolean(el)
    );
    revealTrackMetadata(revealTargets);

    // Load audio & lyrics
    if (audioEl) {
      audioEl.src = track.audioSrc;
      audioEl.currentTime = 0;
      updateProgressUI(0, audioEl.duration);
    }

    await loadLyricsForTrack(track.srtSrc);

    if (autoPlay && audioEl) {
      visualizer.ensureAudioContext();
      try {
        await audioEl.play();
        setPlayIconState(true);
      } catch {
        setPlayIconState(false);
      }
    } else {
      setPlayIconState(false);
    }
  }

  async function togglePlayPause(): Promise<void> {
    if (!audioEl) return;
    visualizer.ensureAudioContext();

    if (audioEl.paused || audioEl.ended) {
      try {
        await audioEl.play();
        setPlayIconState(true);
        syncLyrics(audioEl.currentTime, true);
      } catch {
        setPlayIconState(false);
      }
    } else {
      audioEl.pause();
      setPlayIconState(false);
    }
  }

  function scrubToPointer(clientX: number): void {
    if (!progressRail || !audioEl) return;
    const rect = progressRail.getBoundingClientRect();
    if (rect.width <= 0) return;

    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
    if (duration > 0) {
      const targetTime = ratio * duration;
      audioEl.currentTime = targetTime;
      updateProgressUI(targetTime, duration);
      syncLyrics(targetTime);
    }
  }

  // Event bindings
  btnPlayPause?.addEventListener('click', () => {
    void togglePlayPause();
  });

  btnPrev?.addEventListener('click', () => {
    const shouldPlay = audioEl ? !audioEl.paused : false;
    void selectTrack(currentIndex - 1, shouldPlay);
  });

  btnNext?.addEventListener('click', () => {
    const shouldPlay = audioEl ? !audioEl.paused : false;
    void selectTrack(currentIndex + 1, shouldPlay);
  });

  selectorTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    setPopoverOpen(!isPopoverOpen);
  });

  document.addEventListener('click', (e) => {
    if (!isPopoverOpen) return;
    const target = e.target as Node;
    if (
      selectorPopover &&
      !selectorPopover.contains(target) &&
      selectorTrigger &&
      !selectorTrigger.contains(target)
    ) {
      setPopoverOpen(false);
    }
  });

  for (const item of trackItems) {
    item.addEventListener('click', () => {
      const idx = Number(item.dataset.trackIndex ?? 0);
      setPopoverOpen(false);
      void selectTrack(idx, true);
    });
  }

  // Progress rail scrubbing (mouse + touch via Pointer Events)
  progressRail?.addEventListener('pointerdown', (e) => {
    isScrubbing = true;
    progressRail.setPointerCapture(e.pointerId);
    scrubToPointer(e.clientX);
  });

  progressRail?.addEventListener('pointermove', (e) => {
    if (!isScrubbing) return;
    scrubToPointer(e.clientX);
  });

  progressRail?.addEventListener('pointerup', (e) => {
    if (!isScrubbing) return;
    isScrubbing = false;
    if (progressRail.hasPointerCapture(e.pointerId)) {
      progressRail.releasePointerCapture(e.pointerId);
    }
  });

  // Audio playback events
  audioEl.addEventListener('loadedmetadata', () => {
    updateProgressUI(audioEl.currentTime, audioEl.duration);
  });

  audioEl.addEventListener('timeupdate', () => {
    if (!isScrubbing) {
      updateProgressUI(audioEl.currentTime, audioEl.duration);
    }
    syncLyrics(audioEl.currentTime);
  });

  audioEl.addEventListener('play', () => setPlayIconState(true));
  audioEl.addEventListener('pause', () => setPlayIconState(false));
  audioEl.addEventListener('ended', () => {
    setPlayIconState(false);
    void selectTrack(currentIndex + 1, true);
  });

  // Volume & mute
  function updateMuteIcons(muted: boolean, vol: number): void {
    const isSilent = muted || vol === 0;
    iconVolOn?.classList.toggle('hidden', isSilent);
    iconVolOff?.classList.toggle('hidden', !isSilent);
  }

  btnMute?.addEventListener('click', () => {
    if (audioEl.muted || audioEl.volume === 0) {
      audioEl.muted = false;
      audioEl.volume = lastVolume > 0 ? lastVolume : 0.85;
      if (volumeSlider) volumeSlider.value = String(audioEl.volume);
      updateVolumeTrackFill(audioEl.volume);
      updateMuteIcons(false, audioEl.volume);
    } else {
      lastVolume = audioEl.volume;
      audioEl.muted = true;
      if (volumeSlider) volumeSlider.value = '0';
      updateVolumeTrackFill(0);
      updateMuteIcons(true, 0);
    }
  });

  volumeSlider?.addEventListener('input', () => {
    const val = Number.parseFloat(volumeSlider.value);
    audioEl.muted = val === 0;
    audioEl.volume = val;
    if (val > 0) lastVolume = val;
    updateVolumeTrackFill(val);
    updateMuteIcons(audioEl.muted, val);
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      void togglePlayPause();
    } else if (e.code === 'ArrowRight') {
      audioEl.currentTime = Math.min(audioEl.duration || 0, audioEl.currentTime + 5);
    } else if (e.code === 'ArrowLeft') {
      audioEl.currentTime = Math.max(0, audioEl.currentTime - 5);
    } else if (e.key.toLowerCase() === 'm') {
      btnMute?.click();
    } else if (e.key === 'Escape' && isPopoverOpen) {
      setPopoverOpen(false);
    }
  });

  // Initialize first track cleanly
  void selectTrack(0, false);
}
