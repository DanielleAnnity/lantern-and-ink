// Every sound is synthesised here with the Web Audio API: no sound files, nothing borrowed. Footsteps
// are filtered noise, the echo is a falling ping with its own reflections, the beacon answers with a
// rising chord, and a low drone breathes under each depth, darker the deeper you go.

export function createAudio() {
  let ctx = null;
  let master = null;
  let ambientNodes = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.6;
      master.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let seed = 12345;
      for (let i = 0; i < data.length; i += 1) {
        seed = (seed * 1103515245 + 12345) >>> 0;
        data[i] = (seed / 4294967296) * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function envelope(gain, at, vol, attack, dur) {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  }

  function tone({ freq, type = 'sine', dur = 0.15, vol = 0.2, attack = 0.006, slide = 0, delay = 0, cutoff = 0 }) {
    if (!ensure()) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), at + dur);
    envelope(gain, at, vol, attack, dur);
    let node = osc;
    if (cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      osc.connect(filter);
      node = filter;
    }
    node.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function noise({ dur = 0.1, vol = 0.1, freq = 1000, q = 1, kind = 'bandpass', delay = 0, sweep = 0 }) {
    if (!ensure()) return;
    const at = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = kind;
    filter.frequency.setValueAtTime(freq, at);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freq + sweep), at + dur);
    filter.Q.value = q;
    const gain = ctx.createGain();
    envelope(gain, at, vol, 0.004, dur);
    src.connect(filter).connect(gain).connect(master);
    src.start(at, Math.random() * 0.5);
    src.stop(at + dur + 0.05);
  }

  const SOUNDS = {
    step: () => noise({ dur: 0.06, vol: 0.06, freq: 600 + Math.random() * 400, q: 0.8, kind: 'lowpass' }),
    bump: () => {
      tone({ freq: 110, dur: 0.14, vol: 0.28, slide: -50 });
      noise({ dur: 0.05, vol: 0.05, freq: 300, kind: 'lowpass' });
    },
    gateLocked: () => {
      tone({ freq: 196, type: 'square', dur: 0.09, vol: 0.06, cutoff: 900 });
      tone({ freq: 185, type: 'square', dur: 0.12, vol: 0.06, cutoff: 900, delay: 0.08 });
    },
    gateOpen: () => {
      noise({ dur: 0.35, vol: 0.09, freq: 2400, q: 6, sweep: -1800 });
      tone({ freq: 330, type: 'triangle', dur: 0.3, vol: 0.12, slide: 110 });
    },
    key: () => [784, 988, 1319, 1568].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.22, vol: 0.12, delay: i * 0.06 })),
    flask: () => {
      tone({ freq: 380, dur: 0.12, vol: 0.14, slide: 380 });
      tone({ freq: 520, dur: 0.12, vol: 0.1, slide: 420, delay: 0.09 });
    },
    pickBreak: () => {
      noise({ dur: 0.45, vol: 0.28, freq: 700, q: 0.7, kind: 'lowpass', sweep: -500 });
      tone({ freq: 70, dur: 0.3, vol: 0.3, slide: -30 });
      noise({ dur: 0.08, vol: 0.12, freq: 3200, q: 3, delay: 0.02 });
    },
    pickMiss: () => tone({ freq: 1760, type: 'triangle', dur: 0.08, vol: 0.08, slide: -200 }),
    echo: () => {
      for (let i = 0; i < 4; i += 1) tone({ freq: 1250, dur: 0.5, vol: 0.13 * Math.pow(0.5, i), slide: -650, delay: i * 0.22 });
    },
    flare: () => {
      noise({ dur: 0.7, vol: 0.16, freq: 400, q: 0.6, sweep: 3000 });
      tone({ freq: 880, type: 'triangle', dur: 0.6, vol: 0.06, slide: 440, delay: 0.1 });
    },
    pool: () => {
      tone({ freq: 260, dur: 0.45, vol: 0.14, slide: 420 });
      tone({ freq: 390, dur: 0.5, vol: 0.08, slide: 600, delay: 0.12 });
    },
    chalk: () => noise({ dur: 0.12, vol: 0.08, freq: 4200, q: 2, kind: 'highpass' }),
    deadEnd: () => {
      tone({ freq: 147, dur: 0.4, vol: 0.12, slide: -40 });
      tone({ freq: 139, dur: 0.5, vol: 0.08, slide: -40, delay: 0.05 });
    },
    exit: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.7 - i * 0.05, vol: 0.13, delay: i * 0.08 })),
    star: () => tone({ freq: 1568, type: 'triangle', dur: 0.3, vol: 0.12, slide: 200 }),
    gutter: () => {
      tone({ freq: 440, dur: 0.9, vol: 0.14, slide: -380 });
      noise({ dur: 0.6, vol: 0.06, freq: 900, sweep: -800 });
    },
    blotWake: () => {
      tone({ freq: 55, type: 'sawtooth', dur: 1.2, vol: 0.16, cutoff: 240, slide: 20 });
      tone({ freq: 58, type: 'sawtooth', dur: 1.2, vol: 0.12, cutoff: 200, slide: -10, delay: 0.1 });
    },
    blotHunt: () => tone({ freq: 73, type: 'sawtooth', dur: 0.6, vol: 0.1, cutoff: 300, slide: 30 }),
    caught: () => {
      tone({ freq: 233, type: 'sawtooth', dur: 0.5, vol: 0.14, cutoff: 1200, slide: -150 });
      tone({ freq: 247, type: 'sawtooth', dur: 0.5, vol: 0.14, cutoff: 1200, slide: -160 });
      noise({ dur: 0.5, vol: 0.12, freq: 500, kind: 'lowpass' });
    },
    ui: () => tone({ freq: 660, type: 'triangle', dur: 0.08, vol: 0.08 }),
    begin: () => [392, 523, 659].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.35, vol: 0.1, delay: i * 0.1 })),
  };

  function setAmbient(depthIndex) {
    if (!ensure()) return;
    stopAmbient();
    const base = 65.4 / Math.pow(1.06, depthIndex);
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain).connect(filter.frequency);
    const oscs = [base, base * 1.5, base * 2.01].map((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    filter.connect(gain).connect(master);
    lfo.start();
    ambientNodes = { gain, oscs, lfo };
  }

  function stopAmbient() {
    if (!ambientNodes || !ctx) return;
    const { gain, oscs, lfo } = ambientNodes;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    for (const osc of oscs) osc.stop(ctx.currentTime + 0.7);
    lfo.stop(ctx.currentTime + 0.7);
    ambientNodes = null;
  }

  return {
    unlock: ensure,
    play(name) {
      if (muted || !SOUNDS[name]) return;
      try {
        SOUNDS[name]();
      } catch {
        // Audio is a nicety: a browser that refuses it still plays the game.
      }
    },
    setAmbient,
    stopAmbient,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.6;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
