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
  const centerStageEl = document.getElementById('center-stage');
  const stageTapSurface = document.getElementById('stage-tap-surface');
  const audioEl = document.getElementById('audio-engine') as HTMLAudioElement | null;
  const bgVideoA = document.getElementById('bg-video-a') as HTMLVideoElement | null;
  const bgVideoB = document.getElementById('bg-video-b') as HTMLVideoElement | null;
  const bgCoverEl = document.getElementById('bg-cover') as HTMLImageElement | null;
  const spectrumCanvas = document.getElementById('audio-spectrum') as HTMLCanvasElement | null;

  const trackThumbEl = document.getElementById('track-thumb') as HTMLImageElement | null;
  const trackTitleEl = document.getElementById('track-title');
  const trackAlbumEl = document.getElementById('track-album');
  const trackCounterEl = document.getElementById('track-counter');

  // Desktop lateral fade carousel previews
  const carouselPrevZone = document.getElementById('carousel-prev-zone');
  const carouselNextZone = document.getElementById('carousel-next-zone');
  const prevGhostPreview = document.getElementById('prev-ghost-preview');
  const nextGhostPreview = document.getElementById('next-ghost-preview');
  const prevGhostCover = document.getElementById('prev-ghost-cover') as HTMLImageElement | null;
  const nextGhostCover = document.getElementById('next-ghost-cover') as HTMLImageElement | null;
  const prevGhostTitle = document.getElementById('prev-ghost-title');
  const nextGhostTitle = document.getElementById('next-ghost-title');

  // Mobile edge glow & large adjacent cover peeks
  const mobileEdgePrevImg = document.getElementById('mobile-edge-prev-img') as HTMLImageElement | null;
  const mobileEdgeNextImg = document.getElementById('mobile-edge-next-img') as HTMLImageElement | null;
  const mobilePrevPeek = document.getElementById('mobile-prev-peek');
  const mobileNextPeek = document.getElementById('mobile-next-peek');
  const mobilePrevCover = document.getElementById('mobile-prev-cover') as HTMLImageElement | null;
  const mobileNextCover = document.getElementById('mobile-next-cover') as HTMLImageElement | null;
  const mobilePrevTitle = document.getElementById('mobile-prev-title');
  const mobileNextTitle = document.getElementById('mobile-next-title');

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

  // Mobile/Tablet drawers
  const mobileOverlay = document.getElementById('mobile-drawer-overlay');
  const mobileConcertsTrigger = document.getElementById('mobile-concerts-trigger');
  const mobileContactTrigger = document.getElementById('mobile-contact-trigger');
  const mobileConcertsPanel = document.getElementById('mobile-concerts-panel');
  const mobileContactPanel = document.getElementById('mobile-contact-panel');
  const drawerCloseBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-close-drawer]')
  );

  if (!rootEl || !audioEl || !spectrumCanvas || tracks.length === 0) return;

  let currentIndex = 0;
  let cues: LyricCue[] = [];
  let lastActiveCueIndex = -2;
  let isScrubbing = false;
  let lastVolume = 0.85;
  let wheelLockUntil = 0;
  let ghostPulseTimer: number | null = null;

  // Dual-video multi-loop crossfade state
  let activeLoops: string[] = [];
  let loopIndex = 0;
  let activeVideoSlot: 'a' | 'b' = 'a';

  audioEl.volume = lastVolume;
  if (volumeSlider) {
    volumeSlider.value = String(lastVolume);
    updateVolumeTrackFill(lastVolume);
  }

  const visualizer = new AudioVisualizer(audioEl, spectrumCanvas, rootEl);
  visualizer.init();

  const magneticTargets = [btnPrev, btnPlayPause, btnNext].filter(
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

  function updateLateralGhostPreviews(index: number, pulse = false): void {
    const prevIdx = (index - 1 + tracks.length) % tracks.length;
    const nextIdx = (index + 1) % tracks.length;
    const prevTrack = tracks[prevIdx];
    const nextTrack = tracks[nextIdx];

    if (rootEl) {
      rootEl.style.setProperty('--prev-accent', prevTrack.theme.accent);
      rootEl.style.setProperty('--prev-glow', prevTrack.theme.glow);
      rootEl.style.setProperty('--next-accent', nextTrack.theme.accent);
      rootEl.style.setProperty('--next-glow', nextTrack.theme.glow);
    }

    if (prevGhostCover) prevGhostCover.src = prevTrack.coverSrc;
    if (prevGhostTitle) prevGhostTitle.textContent = prevTrack.title;
    if (nextGhostCover) nextGhostCover.src = nextTrack.coverSrc;
    if (nextGhostTitle) nextGhostTitle.textContent = nextTrack.title;

    if (mobileEdgePrevImg) mobileEdgePrevImg.src = prevTrack.coverSrc;
    if (mobileEdgeNextImg) mobileEdgeNextImg.src = nextTrack.coverSrc;
    if (mobilePrevCover) mobilePrevCover.src = prevTrack.coverSrc;
    if (mobilePrevTitle) mobilePrevTitle.textContent = prevTrack.title;
    if (mobileNextCover) mobileNextCover.src = nextTrack.coverSrc;
    if (mobileNextTitle) mobileNextTitle.textContent = nextTrack.title;

    if (pulse) {
      if (ghostPulseTimer !== null) window.clearTimeout(ghostPulseTimer);
      prevGhostPreview?.classList.add('opacity-100');
      nextGhostPreview?.classList.add('opacity-100');
      ghostPulseTimer = window.setTimeout(() => {
        prevGhostPreview?.classList.remove('opacity-100');
        nextGhostPreview?.classList.remove('opacity-100');
      }, 1400);
    }
  }

  function getTrackVideoLoops(track: Track): string[] {
    if (track.videoBgLoops && track.videoBgLoops.length > 0) {
      return track.videoBgLoops;
    }
    return track.videoBgSrc ? [track.videoBgSrc] : [];
  }

  function clearVideoSlot(videoEl: HTMLVideoElement | null): void {
    if (!videoEl) return;
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
    videoEl.classList.remove('opacity-85');
    videoEl.classList.add('opacity-0');
  }

  function configureBackdropVisuals(track: Track): void {
    activeLoops = getTrackVideoLoops(track);
    loopIndex = 0;
    activeVideoSlot = 'a';

    if (bgCoverEl) {
      bgCoverEl.src = track.coverSrc;
      bgCoverEl.alt = `${track.title} cover art`;
      bgCoverEl.classList.toggle('opacity-28', activeLoops.length > 0);
      bgCoverEl.classList.toggle('opacity-70', activeLoops.length === 0);
    }

    if (activeLoops.length === 0) {
      clearVideoSlot(bgVideoA);
      clearVideoSlot(bgVideoB);
      return;
    }

    if (bgVideoA) {
      bgVideoA.loop = activeLoops.length === 1;
      bgVideoA.src = activeLoops[0];
      bgVideoA.classList.remove('opacity-0');
      bgVideoA.classList.add('opacity-85');
      void bgVideoA.play().catch(() => {});
    }

    if (bgVideoB) {
      clearVideoSlot(bgVideoB);
      if (activeLoops.length > 1) {
        bgVideoB.loop = false;
        bgVideoB.src = activeLoops[1];
      }
    }
  }

  function advanceMultiLoop(finishedSlot: 'a' | 'b'): void {
    if (activeLoops.length <= 1 || finishedSlot !== activeVideoSlot) return;

    loopIndex = (loopIndex + 1) % activeLoops.length;
    const nextSlot: 'a' | 'b' = finishedSlot === 'a' ? 'b' : 'a';
    const currentVideo = finishedSlot === 'a' ? bgVideoA : bgVideoB;
    const incomingVideo = nextSlot === 'a' ? bgVideoA : bgVideoB;

    if (!incomingVideo) return;

    const targetSrc = activeLoops[loopIndex];
    if (incomingVideo.getAttribute('src') !== targetSrc) {
      incomingVideo.src = targetSrc;
    }
    incomingVideo.currentTime = 0;
    incomingVideo.loop = false;
    void incomingVideo.play().catch(() => {});

    incomingVideo.classList.remove('opacity-0');
    incomingVideo.classList.add('opacity-85');
    currentVideo?.classList.remove('opacity-85');
    currentVideo?.classList.add('opacity-0');

    activeVideoSlot = nextSlot;
  }

  bgVideoA?.addEventListener('ended', () => advanceMultiLoop('a'));
  bgVideoB?.addEventListener('ended', () => advanceMultiLoop('b'));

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
      lyricActiveEl.style.textShadow =
        '0 2px 20px rgba(0,0,0,0.95), 0 0 28px var(--color-glow)';
      revealActiveLyric(lyricActiveEl);
    } else {
      const hasStarted = currentTime > 0.25 || (audioEl ? !audioEl.paused : false);
      lyricActiveEl.textContent = hasStarted ? '•  •  •' : 'Tap anywhere to play';
      lyricActiveEl.style.color = 'var(--color-text-muted)';
      lyricActiveEl.style.textShadow = '0 2px 14px rgba(0,0,0,0.85)';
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

  async function selectTrack(
    index: number,
    autoPlay = false,
    pulseGhosts = true
  ): Promise<void> {
    const normalized = (index + tracks.length) % tracks.length;
    currentIndex = normalized;
    const track = tracks[normalized];

    applyTheme(track);
    configureBackdropVisuals(track);
    updateLateralGhostPreviews(normalized, pulseGhosts);

    if (trackThumbEl) {
      trackThumbEl.src = track.coverSrc;
      trackThumbEl.alt = `${track.title} artwork`;
    }
    if (trackTitleEl) trackTitleEl.textContent = track.title;
    if (trackAlbumEl) {
      trackAlbumEl.textContent = `${track.album} · ${track.year}`;
    }
    if (trackCounterEl) {
      trackCounterEl.textContent = `${String(normalized + 1).padStart(2, '0')} / ${String(
        tracks.length
      ).padStart(2, '0')}`;
    }

    const revealTargets = [trackTitleEl, trackAlbumEl].filter(
      (el): el is HTMLElement => Boolean(el)
    );
    revealTrackMetadata(revealTargets);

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

  function switchTrackStep(delta: number): void {
    const shouldPlay = audioEl ? !audioEl.paused : false;
    void selectTrack(currentIndex + delta, shouldPlay, true);
  }

  // Transport & lateral fade carousel clicks
  btnPlayPause?.addEventListener('click', () => {
    void togglePlayPause();
  });
  btnPrev?.addEventListener('click', () => switchTrackStep(-1));
  btnNext?.addEventListener('click', () => switchTrackStep(1));
  carouselPrevZone?.addEventListener('click', (e) => {
    e.stopPropagation();
    switchTrackStep(-1);
  });
  carouselNextZone?.addEventListener('click', (e) => {
    e.stopPropagation();
    switchTrackStep(1);
  });
  mobilePrevPeek?.addEventListener('click', (e) => {
    e.stopPropagation();
    switchTrackStep(-1);
  });
  mobileNextPeek?.addEventListener('click', (e) => {
    e.stopPropagation();
    switchTrackStep(1);
  });

  // Tap / Click anywhere on the center stage surface (non-swipe) toggles Play/Pause
  let stagePointerDownX = 0;
  let stagePointerDownY = 0;

  stageTapSurface?.addEventListener('pointerdown', (e) => {
    stagePointerDownX = e.clientX;
    stagePointerDownY = e.clientY;
  });

  stageTapSurface?.addEventListener('pointerup', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, [role="slider"]')) return;

    const dx = Math.abs(e.clientX - stagePointerDownX);
    const dy = Math.abs(e.clientY - stagePointerDownY);
    if (dx > 12 || dy > 12) return;

    void togglePlayPause();
  });

  // Horizontal wheel / trackpad gesture on center stage
  centerStageEl?.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaX) > 28 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const now = Date.now();
        if (now < wheelLockUntil) return;
        wheelLockUntil = now + 700;
        switchTrackStep(e.deltaX > 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  // Touch horizontal swipe on center stage
  let touchStartX = 0;
  let touchStartY = 0;

  centerStageEl?.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );

  centerStageEl?.addEventListener(
    'touchend',
    (e) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        switchTrackStep(dx < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  // Progress rail scrubbing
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
    void selectTrack(currentIndex + 1, true, true);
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

  // Mobile translucent drawers
  function openDrawer(kind: 'concerts' | 'contact'): void {
    if (!mobileOverlay || !mobileConcertsPanel || !mobileContactPanel) return;
    mobileConcertsPanel.classList.toggle('hidden', kind !== 'concerts');
    mobileContactPanel.classList.toggle('hidden', kind !== 'contact');
    mobileOverlay.classList.remove('pointer-events-none', 'opacity-0');
    mobileOverlay.classList.add('opacity-100');
  }

  function closeDrawers(): void {
    if (!mobileOverlay) return;
    mobileOverlay.classList.add('pointer-events-none', 'opacity-0');
    mobileOverlay.classList.remove('opacity-100');
  }

  mobileConcertsTrigger?.addEventListener('click', () => openDrawer('concerts'));
  mobileContactTrigger?.addEventListener('click', () => openDrawer('contact'));
  for (const btn of drawerCloseBtns) {
    btn.addEventListener('click', closeDrawers);
  }
  mobileOverlay?.addEventListener('click', (e) => {
    if (e.target === mobileOverlay) closeDrawers();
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
    } else if (e.key === 'Escape') {
      closeDrawers();
    }
  });

  // Initialize first track cleanly without pulsing ghosts on load
  void selectTrack(0, false, false);
}
