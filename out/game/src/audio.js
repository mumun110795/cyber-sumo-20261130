// Original WebAudio synth — no sound files. Every effect is oscillators and filtered
// noise shaped by hand: jab zaps, slam booms, parry pings, a rising charge tone, the
// ring-out fall sweep and small UI clicks. The context wakes on the first user gesture.

export function createAudio() {
  let ctx = null;
  let master = null;

  function wake() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return !!ctx;
  }
  window.addEventListener('keydown', wake, { once: false });
  window.addEventListener('pointerdown', wake, { once: false });

  function tone({ freq = 440, freqEnd = null, dur = 0.15, type = 'sine', gain = 0.3, delay = 0 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.2, freq = 1200, q = 0.8, gain = 0.25, delay = 0, sweepTo = null }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    if (sweepTo !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  return {
    wake,
    uiClick() {
      tone({ freq: 1250, dur: 0.05, type: 'square', gain: 0.12 });
    },
    uiLock() {
      tone({ freq: 740, dur: 0.07, type: 'square', gain: 0.14 });
      tone({ freq: 1180, dur: 0.09, type: 'square', gain: 0.12, delay: 0.06 });
    },
    bell() {
      tone({ freq: 660, dur: 0.5, type: 'triangle', gain: 0.3 });
      tone({ freq: 990, dur: 0.4, type: 'sine', gain: 0.18, delay: 0.02 });
    },
    jab() {
      tone({ freq: 920, freqEnd: 210, dur: 0.09, type: 'square', gain: 0.2 });
      noise({ dur: 0.06, freq: 2600, gain: 0.12 });
    },
    jabWhiff() {
      noise({ dur: 0.08, freq: 1800, sweepTo: 500, gain: 0.07 });
    },
    chargeRiser() {
      tone({ freq: 130, freqEnd: 760, dur: 0.4, type: 'sawtooth', gain: 0.1 });
    },
    slam() {
      tone({ freq: 170, freqEnd: 38, dur: 0.38, type: 'sine', gain: 0.55 });
      noise({ dur: 0.3, freq: 300, sweepTo: 60, gain: 0.4, q: 0.4 });
      tone({ freq: 90, freqEnd: 30, dur: 0.3, type: 'square', gain: 0.15, delay: 0.02 });
    },
    parry(perfect) {
      if (perfect) {
        tone({ freq: 1320, dur: 0.16, type: 'sine', gain: 0.3 });
        tone({ freq: 1980, dur: 0.22, type: 'sine', gain: 0.26, delay: 0.05 });
        noise({ dur: 0.12, freq: 3400, gain: 0.14 });
      } else {
        tone({ freq: 740, dur: 0.1, type: 'sine', gain: 0.22 });
        noise({ dur: 0.05, freq: 2000, gain: 0.1 });
      }
    },
    stun() {
      tone({ freq: 520, freqEnd: 180, dur: 0.25, type: 'triangle', gain: 0.2 });
    },
    tileWarn() {
      tone({ freq: 1180, dur: 0.07, type: 'square', gain: 0.08 });
      tone({ freq: 1180, dur: 0.07, type: 'square', gain: 0.08, delay: 0.12 });
    },
    tileFall() {
      noise({ dur: 0.5, freq: 500, sweepTo: 90, gain: 0.16, q: 0.5 });
    },
    ringOut() {
      tone({ freq: 880, freqEnd: 110, dur: 1.15, type: 'sawtooth', gain: 0.16 });
      noise({ dur: 1.1, freq: 2400, sweepTo: 200, gain: 0.1, q: 0.6 });
      tone({ freq: 220, freqEnd: 55, dur: 0.8, type: 'sine', gain: 0.3, delay: 0.15 });
    },
  };
}
