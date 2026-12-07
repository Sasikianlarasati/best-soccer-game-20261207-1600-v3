// Stadium Strikers — all sound is synthesized, nothing is downloaded.
// A tiny WebAudio bank: whistle, boot, pass, goal cheer and crowd swell.
// The context starts on the first user gesture; until then every call is
// a silent no-op, so the headless and screenshot runs stay quiet.

export function createSoundBank() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdSrc = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A looping crowd bed: filtered noise, kept low until a goal swells it.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.35;
      crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = buf;
      crowdSrc.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.015;
      crowdSrc.connect(filter).connect(crowdGain).connect(ctx.destination);
      crowdSrc.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function thump(vol, freq) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    setMuted(m) {
      muted = m;
      if (crowdGain && ctx) crowdGain.gain.value = m ? 0 : 0.015;
    },
    isMuted() {
      return muted;
    },
    kick(power = 0.7) {
      ensure();
      thump(0.25 + power * 0.45, 150 + power * 60);
    },
    pass() {
      ensure();
      tone(620, 0.07, 'triangle', 0.12, 0, 880);
    },
    tackle() {
      ensure();
      thump(0.2, 110);
    },
    whistle(long = false) {
      ensure();
      tone(2350, long ? 0.5 : 0.16, 'square', 0.07);
      tone(2350, long ? 0.5 : 0.16, 'square', 0.07, long ? 0.55 : 0.2);
      if (long) tone(2350, 0.5, 'square', 0.07, 1.1);
    },
    click() {
      ensure();
      tone(980, 0.05, 'triangle', 0.1);
    },
    goalCheer() {
      ensure();
      if (!ctx) return;
      // A rising arpeggio over a swelling crowd.
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.09));
      if (crowdGain) {
        const t = ctx.currentTime;
        crowdGain.gain.cancelScheduledValues(t);
        crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
        crowdGain.gain.linearRampToValueAtTime(muted ? 0 : 0.16, t + 0.15);
        crowdGain.gain.exponentialRampToValueAtTime(0.015, t + 2.6);
      }
    },
    save() {
      ensure();
      tone(340, 0.12, 'sawtooth', 0.08, 0, 180);
    },
  };
}
