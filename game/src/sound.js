// Synthesised sound effects, WebAudio only: no audio files, nothing fetched.
// Every effect is a short oscillator envelope, created lazily on the first user
// gesture (browsers will not start audio before one). A failed AudioContext
// simply leaves the game silent.
export function createSound() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  /** Resume the context after a user gesture; safe to call any time. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, at, dur, type, volume) {
    const ctx = ensure();
    if (!ctx || muted || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ctx.currentTime + at;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(at, dur, volume) {
    const ctx = ensure();
    if (!ctx || muted || !master) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(master);
    src.start(ctx.currentTime + at);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A soft tick when a tray tile is picked. */
    pick() {
      tone(660, 0, 0.07, 'triangle', 0.5);
    },
    /** A tile is put back. */
    unpick() {
      tone(440, 0, 0.06, 'triangle', 0.35);
    },
    /** A word is forged: a rising chord, higher with the chain. */
    forge(chain) {
      const base = 392 + Math.min(chain, 6) * 40;
      tone(base, 0, 0.14, 'triangle', 0.6);
      tone(base * 1.25, 0.07, 0.16, 'triangle', 0.55);
      tone(base * 1.5, 0.14, 0.22, 'sine', 0.5);
    },
    /** A word is not in the lexicon: a low buzz. */
    invalid() {
      tone(140, 0, 0.16, 'sawtooth', 0.4);
      tone(110, 0.08, 0.18, 'sawtooth', 0.35);
    },
    /** The tray spills: a thud of noise and a low tone. */
    spill() {
      noise(0, 0.25, 0.7);
      tone(90, 0, 0.3, 'sine', 0.7);
    },
    /** The round ends. */
    over() {
      tone(523, 0, 0.2, 'triangle', 0.5);
      tone(392, 0.18, 0.2, 'triangle', 0.5);
      tone(330, 0.36, 0.34, 'triangle', 0.5);
    },
    /** The last five seconds tick. */
    tick() {
      tone(880, 0, 0.05, 'square', 0.25);
    },
  };
}
