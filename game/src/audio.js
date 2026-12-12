// Tiny WebAudio sound kit: every sound is synthesized, no audio files.
// Browsers only allow audio after a user gesture, so the context is created
// lazily on the first key press or click (unlock()).

let ctx = null;
let master = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function tone(freq, dur, { type = 'sine', gain = 0.16, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.08, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

export const sfx = {
  step() { noiseBurst(0.05, 0.035); },
  bump() { tone(110, 0.09, { type: 'triangle', gain: 0.10, slideTo: 70 }); },
  locked() { tone(220, 0.08, { type: 'square', gain: 0.05 }); tone(185, 0.12, { type: 'square', gain: 0.05, delay: 0.09 }); },
  key() { tone(880, 0.12, { gain: 0.14 }); tone(1318, 0.18, { gain: 0.14, delay: 0.09 }); },
  door() { tone(196, 0.35, { type: 'sawtooth', gain: 0.05, slideTo: 98 }); noiseBurst(0.25, 0.05, 0.05); },
  flask() { tone(520, 0.16, { gain: 0.12, slideTo: 780 }); },
  gem() { tone(1568, 0.14, { gain: 0.10 }); tone(2093, 0.2, { gain: 0.08, delay: 0.06 }); },
  moth() { tone(740, 0.28, { type: 'sawtooth', gain: 0.07, slideTo: 240 }); },
  flare() { noiseBurst(0.4, 0.10); tone(392, 0.4, { gain: 0.08, slideTo: 784 }); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, { gain: 0.14, delay: i * 0.13 }));
    tone(1318, 0.6, { gain: 0.12, delay: 0.55 });
  },
  click() { tone(660, 0.06, { type: 'triangle', gain: 0.08 }); },
};
