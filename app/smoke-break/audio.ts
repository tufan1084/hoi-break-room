// Smoke Break — ASMR audio.
//
// Two-tier: it PREFERS real recorded samples from /public/sounds/*.mp3, and if a
// file is absent it SYNTHESISES the sound. The synth is deliberately not "flat
// noise": the burning crackle is granular (many tiny randomly-timed pops, like
// real fire), the ambience is slow-moving wind, and the lighter/exhale are shaped
// bursts. Drop real recordings into public/sounds/ (see the README there) and
// they take over automatically.
//
// The AudioContext must be created from a user gesture (browser autoplay policy),
// so the graph is built + samples fetched lazily on the first resume()/start().

type Ctx = AudioContext;

// Real-audio sample files (served from /public). All optional — anything missing
// is synthesised. Swap these paths/files for your own licensed recordings.
export const SAMPLES = {
  ambient: "/sounds/ambient.mp3", // quiet outdoor room tone — loops
  burn: "/sounds/burn.mp3", // cigarette burning / crackle — loops, louder while dragging
  exhale: "/sounds/exhale.mp3", // breathy exhale — one-shot on release
  lighter: "/sounds/lighter.mp3", // flint flick + flame — one-shot on light up
  ring: "/sounds/ring.mp3", // soft "poot" — one-shot on a smoke ring
} as const;
type SampleKey = keyof typeof SAMPLES;

// White noise (used raw for grains and filtered for beds).
function makeNoise(ctx: Ctx, seconds: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export class SmokeAudio {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sizzleGain: GainNode | null = null; // synth: continuous burning body
  private crackleGain: GainNode | null = null; // recorded: burn loop level
  private ambientSrc: AudioBufferSourceNode | null = null;
  private crackleSrc: AudioBufferSourceNode | null = null;
  private buffers: Partial<Record<SampleKey, AudioBuffer>> = {};
  private noise: AudioBuffer | null = null;

  private enabled = true;
  private running = false;
  private inhaling = false;
  private loadStarted = false;

  // Granular-crackle state (only used when there is no burn.mp3).
  private synthCrackle = false;
  private crackleTarget = 0; // 0 idle- off … 1 dragging
  private crackleLevel = 0; // smoothed toward target
  private schedTimer: ReturnType<typeof setInterval> | null = null;

  get isEnabled() {
    return this.enabled;
  }

  private ambTarget() {
    // Only play ambience if a REAL ambient sample is present. The synth "wind" bed
    // just reads as annoying airflow, so keep it silent otherwise.
    return this.buffers.ambient ? 0.5 : 0;
  }
  // Recorded burn-loop levels.
  private crkIdle() {
    return 0.35;
  }
  private crkInhale() {
    return 0.9;
  }

  private build() {
    if (this.ctx) return;
    const AC =
      typeof window === "undefined"
        ? undefined
        : window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.noise = makeNoise(ctx, 3);

    const master = ctx.createGain();
    master.gain.value = this.enabled ? 1 : 0;
    master.connect(ctx.destination);
    this.master = master;

    const amb = ctx.createGain();
    amb.gain.value = 0;
    amb.connect(master);
    this.ambientGain = amb;

    const siz = ctx.createGain();
    siz.gain.value = 0;
    siz.connect(master);
    this.sizzleGain = siz;

    const crk = ctx.createGain();
    crk.gain.value = 0;
    crk.connect(master);
    this.crackleGain = crk;
  }

  private async load() {
    if (!this.ctx || this.loadStarted) return;
    this.loadStarted = true;
    const ctx = this.ctx;
    await Promise.all(
      (Object.keys(SAMPLES) as SampleKey[]).map(async (k) => {
        try {
          const res = await fetch(SAMPLES[k]);
          if (!res.ok) return;
          this.buffers[k] = await ctx.decodeAudioData(await res.arrayBuffer());
        } catch {
          /* missing sample → stays synthesised */
        }
      })
    );
    if (this.running) {
      this.startLoops();
      this.applyRunningGains();
    }
  }

  resume() {
    this.build();
    void this.ctx?.resume?.();
    void this.load();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(on ? 1 : 0, t, 0.05);
    }
  }

  // ── Loops ────────────────────────────────────────────────────────────────
  private startLoops() {
    if (!this.ctx || !this.ambientGain) return;
    const ctx = this.ctx;

    // Ambient: recorded loop, or slow-moving synth wind.
    try { this.ambientSrc?.stop(); } catch { /* not started */ }
    const amb = ctx.createBufferSource();
    amb.loop = true;
    if (this.buffers.ambient) {
      amb.buffer = this.buffers.ambient;
      amb.connect(this.ambientGain);
    } else {
      amb.buffer = this.noise;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 500;
      // gentle gusts: an LFO wobbles the cutoff
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.08;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 220;
      lfo.connect(lfoGain).connect(lp.frequency);
      lfo.start();
      amb.connect(lp).connect(this.ambientGain);
    }
    amb.start();
    this.ambientSrc = amb;

    // Crackle: recorded burn loop, or granular synth.
    try { this.crackleSrc?.stop(); } catch { /* not started */ }
    if (this.schedTimer) { clearInterval(this.schedTimer); this.schedTimer = null; }
    if (this.buffers.burn && this.crackleGain) {
      this.synthCrackle = false;
      const crk = ctx.createBufferSource();
      crk.loop = true;
      crk.buffer = this.buffers.burn;
      crk.connect(this.crackleGain);
      crk.start();
      this.crackleSrc = crk;
    } else {
      this.synthCrackle = true;
      this.startGranularCrackle();
    }
  }

  // A soft continuous "sizzle" body + a stream of tiny randomly-timed pops whose
  // rate and loudness track crackleLevel. This is what makes it read as burning.
  private startGranularCrackle() {
    if (!this.ctx || !this.sizzleGain || !this.noise) return;
    const ctx = this.ctx;

    const siz = ctx.createBufferSource();
    siz.loop = true;
    siz.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1200; // breathy "draw", not a hiss
    bp.Q.value = 0.5;
    siz.connect(bp).connect(this.sizzleGain);
    siz.start();
    this.crackleSrc = siz;

    this.schedTimer = setInterval(() => this.tick(), 55);
  }

  private tick() {
    if (!this.ctx || !this.sizzleGain) return;
    this.crackleLevel += (this.crackleTarget - this.crackleLevel) * 0.25;
    const level = this.crackleLevel;
    const t = this.ctx.currentTime;
    this.sizzleGain.gain.setTargetAtTime(level * 0.035, t, 0.05);
    // A real drag is mostly a soft draw — only a few faint crackles while pulling,
    // and near-silent when the cigarette is just resting (level² keeps idle quiet).
    let n = level * level * 10 * 0.055;
    while (n >= 1) { this.popGrain(level); n -= 1; }
    if (Math.random() < n) this.popGrain(level);
  }

  private popGrain(level: number) {
    if (!this.ctx || !this.noise || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + Math.random() * 0.05;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1600 + Math.random() * 4200;
    bp.Q.value = 1.2 + Math.random() * 2.5;
    const g = ctx.createGain();
    const dur = 0.006 + Math.random() * 0.03;
    const peak = (0.015 + Math.random() * 0.04) * level;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t, Math.random() * 2.5);
    src.stop(t + dur + 0.02);
  }

  private applyRunningGains() {
    if (!this.ctx || !this.ambientGain) return;
    const t = this.ctx.currentTime;
    this.ambientGain.gain.setTargetAtTime(this.ambTarget(), t, 1.0);
    if (this.synthCrackle) {
      this.crackleTarget = this.inhaling ? 1 : 0.1;
    } else if (this.crackleGain) {
      this.crackleGain.gain.setTargetAtTime(
        this.inhaling ? this.crkInhale() : this.crkIdle(),
        t,
        0.3
      );
    }
  }

  // ── Public controls ────────────────────────────────────────────────────────
  start() {
    this.resume();
    if (!this.ctx) return;
    this.running = true;
    this.inhaling = false;
    this.startLoops();
    this.applyRunningGains();
  }

  stop() {
    if (!this.ctx) return;
    this.running = false;
    this.inhaling = false;
    const t = this.ctx.currentTime;
    this.ambientGain?.gain.setTargetAtTime(0, t, 0.8);
    this.crackleGain?.gain.setTargetAtTime(0, t, 0.4);
    this.crackleTarget = 0;
    this.sizzleGain?.gain.setTargetAtTime(0, t, 0.4);
    if (this.schedTimer) { clearInterval(this.schedTimer); this.schedTimer = null; }
  }

  setInhaling(on: boolean) {
    this.inhaling = on;
    if (!this.ctx || !this.running) return;
    if (this.synthCrackle) {
      this.crackleTarget = on ? 1 : 0.1;
    } else if (this.crackleGain) {
      const t = this.ctx.currentTime;
      this.crackleGain.gain.setTargetAtTime(
        on ? this.crkInhale() : this.crkIdle(),
        t,
        on ? 0.05 : 0.3
      );
    }
  }

  // ── One-shots (recorded sample → else shaped synth) ─────────────────────────
  private playSample(key: SampleKey, gain: number, rate = 1) {
    if (!this.ctx || !this.master || !this.buffers[key]) return false;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.buffers[key]!;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start();
    return true;
  }

  private burst(opts: {
    type: BiquadFilterType;
    freq: number;
    endFreq?: number;
    q?: number;
    peak: number;
    attack: number;
    dur: number;
    delay?: number;
  }) {
    if (!this.ctx || !this.noise || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = opts.type;
    f.frequency.setValueAtTime(opts.freq, t);
    if (opts.endFreq) f.frequency.exponentialRampToValueAtTime(opts.endFreq, t + opts.dur);
    if (opts.q) f.Q.value = opts.q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(opts.peak, t + opts.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 2.5);
    src.stop(t + opts.dur + 0.05);
  }

  // Exhale after a drag — a breathy fall-off; louder with a harder drag.
  puff(strength = 1) {
    if (!this.running) return;
    if (this.playSample("exhale", Math.min(1, 0.6 * strength))) return;
    this.burst({
      type: "bandpass",
      freq: 1000,
      endFreq: 380,
      q: 0.6,
      peak: Math.min(0.26, 0.13 * strength),
      attack: 0.05,
      dur: 0.5 + 0.3 * strength,
    });
  }

  // Lighter: just the flint scratches — no flame "whoosh" (that read as airflow).
  light() {
    this.resume();
    if (this.playSample("lighter", 0.9)) return;
    this.burst({ type: "highpass", freq: 4000, peak: 0.16, attack: 0.003, dur: 0.05 });
    this.burst({ type: "highpass", freq: 3200, peak: 0.14, attack: 0.003, dur: 0.06, delay: 0.07 });
  }

  // Smoke ring — a soft, rounded "poot".
  ring() {
    if (this.playSample("ring", 0.8)) return;
    this.burst({ type: "lowpass", freq: 650, endFreq: 300, peak: 0.16, attack: 0.02, dur: 0.4 });
  }

  dispose() {
    if (this.schedTimer) { clearInterval(this.schedTimer); this.schedTimer = null; }
    void this.ctx?.close?.();
    this.ctx = null;
    this.master = this.ambientGain = this.sizzleGain = this.crackleGain = null;
    this.ambientSrc = this.crackleSrc = null;
    this.buffers = {};
    this.running = false;
    this.loadStarted = false;
  }
}
