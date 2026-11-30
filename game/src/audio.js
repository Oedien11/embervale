// Embervale sound: tiny synthesized effects + a soft valley drone,
// all made with WebAudio — no sound files, no network.
let ctx = null;
let droneNodes = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, lowFreq) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.5, 900); tone(140, 0.08, 'square', 0.12, 70); },
  gather() { tone(660, 0.09, 'sine', 0.16, 990); },
  pickup() { tone(520, 0.07, 'triangle', 0.18, 780); tone(780, 0.1, 'triangle', 0.12, 1040); },
  build() { noiseBurst(0.16, 0.4, 500); tone(220, 0.14, 'triangle', 0.16, 330); },
  hurt() { tone(180, 0.22, 'sawtooth', 0.22, 60); },
  wolfDie() { tone(320, 0.35, 'sawtooth', 0.18, 50); noiseBurst(0.25, 0.25, 400); },
  growl() { tone(75, 0.5, 'sawtooth', 0.14, 55); tone(95, 0.4, 'square', 0.06, 60); },
  eat() { tone(440, 0.08, 'sine', 0.18, 330); tone(550, 0.09, 'sine', 0.14, 440); },
  dawn() { tone(392, 0.5, 'sine', 0.14); tone(523, 0.6, 'sine', 0.12); tone(659, 0.7, 'sine', 0.1); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.16), i * 140)); },
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.15), i * 200)); },
};

// A quiet two-oscillator drone + slow wind noise; starts on first gesture.
export function startAmbience() {
  ensureAudio();
  if (!ctx || droneNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  gain.connect(ctx.destination);
  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.value = 110;
  const o2 = ctx.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = 164.8;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.015;
  lfo.connect(lfoGain).connect(gain.gain);
  o1.connect(gain);
  o2.connect(gain);
  o1.start();
  o2.start();
  lfo.start();
  droneNodes = { gain, o1, o2, lfo };
}

export function setMuted(value) {
  muted = value;
  if (droneNodes) droneNodes.gain.gain.value = value ? 0 : 0.035;
}
