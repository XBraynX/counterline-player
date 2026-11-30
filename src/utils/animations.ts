import gsap from 'gsap';

/**
 * Attaches subtle elastic magnetic attraction to primary interactive controls:
 * Play/Pause, Previous/Next track buttons, and the Track Selector trigger.
 */
export function initMagneticButtons(
  elements: HTMLElement[],
  strength = 0.28
): () => void {
  const cleanups: Array<() => void> = [];

  for (const el of elements) {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' });

    const onMouseMove = (event: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const relX = event.clientX - (rect.left + rect.width / 2);
      const relY = event.clientY - (rect.top + rect.height / 2);
      xTo(relX * strength);
      yTo(relY * strength);
    };

    const onMouseLeave = () => {
      gsap.to(el, {
        x: 0,
        y: 0,
        duration: 0.75,
        ease: 'elastic.out(1, 0.4)',
        overwrite: 'auto',
      });
    };

    el.addEventListener('mousemove', onMouseMove);
    el.addEventListener('mouseleave', onMouseLeave);

    cleanups.push(() => {
      el.removeEventListener('mousemove', onMouseMove);
      el.removeEventListener('mouseleave', onMouseLeave);
      gsap.killTweensOf(el);
    });
  }

  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

/**
 * Vertically reveals track title and album inside overflow-hidden clip masks.
 */
export function revealTrackMetadata(targets: HTMLElement[]): void {
  if (targets.length === 0) return;

  gsap.killTweensOf(targets);
  gsap.fromTo(
    targets,
    { yPercent: 115, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      duration: 0.75,
      ease: 'power4.out',
      stagger: 0.08,
      overwrite: 'auto',
    }
  );
}

/**
 * Smoothly reveals a newly active SRT lyric line inside its vertical clip mask.
 */
export function revealActiveLyric(target: HTMLElement | null): void {
  if (!target) return;

  gsap.killTweensOf(target);
  gsap.fromTo(
    target,
    { yPercent: 105, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      duration: 0.55,
      ease: 'power3.out',
      overwrite: 'auto',
    }
  );
}
