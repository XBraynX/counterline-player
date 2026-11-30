/**
 * Minimalist Web Audio API spectrum & ambient energy controller.
 * Reads live CSS theme variables (`--color-accent`, `--color-glow`) from the root
 * so canvas colors interpolate smoothly alongside CSS transitions.
 */
export class AudioVisualizer {
  private audioEl: HTMLAudioElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private rootEl: HTMLElement;

  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private frequencyData: Uint8Array<ArrayBuffer> | null = null;

  private rafId: number | null = null;
  private smoothedEnergy = 0;
  private barValues: Float32Array;
  private readonly barCount = 48;

  constructor(
    audioEl: HTMLAudioElement,
    canvas: HTMLCanvasElement,
    rootEl: HTMLElement
  ) {
    this.audioEl = audioEl;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rootEl = rootEl;
    this.barValues = new Float32Array(this.barCount);

    this.handleResize = this.handleResize.bind(this);
    this.renderFrame = this.renderFrame.bind(this);
  }

  public init(): void {
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  /**
   * Must be called inside a user interaction (e.g. clicking Play)
   * to unlock browser AudioContext cleanly.
   */
  public ensureAudioContext(): void {
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      if (!AudioCtx) return;

      this.audioCtx = new AudioCtx();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.84;

      this.sourceNode = this.audioCtx.createMediaElementSource(this.audioEl);
      this.sourceNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);

      this.frequencyData = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount)
      );
    }

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
  }

  private handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    this.canvas.width = Math.floor(rect.width * dpr);
    this.canvas.height = Math.floor(rect.height * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(this.renderFrame);
  }

  private renderFrame(timestamp: number): void {
    this.rafId = requestAnimationFrame(this.renderFrame);
    if (!this.ctx) return;

    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width === 0 || height === 0) return;

    this.ctx.clearRect(0, 0, width, height);

    let bassMidEnergy = 0;
    const isPlaying = !this.audioEl.paused && !this.audioEl.ended;

    if (this.analyser && this.frequencyData && isPlaying) {
      this.analyser.getByteFrequencyData(this.frequencyData);
      // Focus on bass & low-mid bins (bins 1..24 of 128) for warm AOR reactivity
      let sum = 0;
      const sampleCount = 24;
      for (let i = 1; i <= sampleCount; i++) {
        sum += this.frequencyData[i] ?? 0;
      }
      bassMidEnergy = sum / (sampleCount * 255);
    } else {
      // Subtle ambient breathing baseline when idle
      bassMidEnergy = 0.04 + Math.sin(timestamp * 0.0014) * 0.02;
    }

    this.smoothedEnergy += (bassMidEnergy - this.smoothedEnergy) * 0.14;
    this.rootEl.style.setProperty(
      '--audio-energy',
      this.smoothedEnergy.toFixed(3)
    );

    const styles = getComputedStyle(this.rootEl);
    const accent = styles.getPropertyValue('--color-accent').trim() || '#e8b26b';
    const glow = styles.getPropertyValue('--color-glow').trim() || '#8a63d2';

    const gradient = this.ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, glow);
    gradient.addColorStop(0.5, accent);
    gradient.addColorStop(1, glow);

    const halfCount = this.barCount / 2;
    const step = width / this.barCount;
    const centerY = height;

    this.ctx.strokeStyle = gradient;
    this.ctx.lineWidth = 1.5;
    this.ctx.lineCap = 'round';

    for (let i = 0; i < this.barCount; i++) {
      // Symmetrical frequency mapping from center outward (lows in center, mids outward)
      const distFromCenter = Math.abs(i - halfCount + 0.5) / halfCount;
      let targetRatio = 0.06;

      if (this.analyser && this.frequencyData && isPlaying) {
        const binIndex = Math.min(
          this.frequencyData.length - 1,
          Math.floor(1 + distFromCenter * 34)
        );
        const raw = (this.frequencyData[binIndex] ?? 0) / 255;
        targetRatio = Math.max(0.05, raw * (1 - distFromCenter * 0.35));
      } else {
        const wave =
          Math.sin(timestamp * 0.0018 + distFromCenter * 4.5) * 0.5 + 0.5;
        targetRatio = 0.05 + wave * 0.08 * (1 - distFromCenter * 0.5);
      }

      this.barValues[i] += (targetRatio - this.barValues[i]) * 0.22;

      const x = i * step + step * 0.5;
      const barHeight = Math.max(2, this.barValues[i] * (height * 0.85));

      this.ctx.globalAlpha = 0.22 + this.barValues[i] * 0.55;
      this.ctx.beginPath();
      this.ctx.moveTo(x, centerY);
      this.ctx.lineTo(x, centerY - barHeight);
      this.ctx.stroke();
    }

    this.ctx.globalAlpha = 1;
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
