import type { LyricCue } from '../types/music';

/**
 * Parses an SRT timestamp string (`HH:MM:SS,mmm` or `HH:MM:SS.mmm`) into seconds.
 */
function parseSrtTimestamp(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  const parts = normalized.split(':');
  if (parts.length !== 3) return 0;

  const hours = Number.parseFloat(parts[0]) || 0;
  const minutes = Number.parseFloat(parts[1]) || 0;
  const seconds = Number.parseFloat(parts[2]) || 0;

  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Parses raw `.srt` subtitle content into time-ordered LyricCue objects.
 */
export function parseSrt(raw: string): LyricCue[] {
  const cleaned = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const blocks = cleaned.split(/\n{2,}/);
  const cues: LyricCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length < 2) continue;

    // Support optional numeric sequence line before the timestamp line
    const timeLineIndex = lines[0].includes('-->') ? 0 : 1;
    const timeLine = lines[timeLineIndex];
    if (!timeLine || !timeLine.includes('-->')) continue;

    const [startRaw, endRaw] = timeLine.split('-->');
    if (!startRaw || !endRaw) continue;

    const startTime = parseSrtTimestamp(startRaw);
    const endTime = parseSrtTimestamp(endRaw.trim().split(/\s+/)[0] ?? '');
    const text = lines
      .slice(timeLineIndex + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\[[^\]]+\]/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();

    if (!text) continue;

    cues.push({
      index: cues.length,
      startTime,
      endTime,
      text,
    });
  }

  return cues.sort((a, b) => a.startTime - b.startTime);
}

/**
 * Finds the active cue index for a given playback time in seconds.
 * When adjacent cues share a boundary timestamp, prefers the incoming cue.
 */
export function findActiveCueIndex(cues: LyricCue[], currentTime: number): number {
  if (cues.length === 0) return -1;

  for (let i = cues.length - 1; i >= 0; i--) {
    const cue = cues[i];
    const isLast = i === cues.length - 1;
    const withinEnd = isLast ? currentTime <= cue.endTime : currentTime < cue.endTime;
    if (currentTime >= cue.startTime && withinEnd) {
      return i;
    }
  }

  return -1;
}

/**
 * Finds the active, previous, and next cue context for karaoke rendering.
 */
export function findNearestCueContext(
  cues: LyricCue[],
  currentTime: number
): { activeIndex: number; prevIndex: number; nextIndex: number } {
  if (cues.length === 0) {
    return { activeIndex: -1, prevIndex: -1, nextIndex: -1 };
  }

  const activeIndex = findActiveCueIndex(cues, currentTime);
  if (activeIndex !== -1) {
    return {
      activeIndex,
      prevIndex: activeIndex > 0 ? activeIndex - 1 : -1,
      nextIndex: activeIndex < cues.length - 1 ? activeIndex + 1 : -1,
    };
  }

  // Instrumental gap: locate the last passed cue and the upcoming cue
  let lastPassed = -1;
  for (let i = 0; i < cues.length; i++) {
    if (cues[i].endTime <= currentTime) {
      lastPassed = i;
    } else {
      break;
    }
  }

  const upcoming = lastPassed + 1 < cues.length ? lastPassed + 1 : -1;
  return {
    activeIndex: -1,
    prevIndex: lastPassed,
    nextIndex: upcoming,
  };
}
