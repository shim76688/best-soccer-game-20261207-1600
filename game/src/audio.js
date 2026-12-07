// Pocket Cup Soccer — sound: every effect is synthesised with WebAudio.
// No audio files ship with the game; the crowd, whistle and kicks are oscillators
// and filtered noise, written here from scratch.

let ctx = null;
let muted = false;
let crowdGain = null;
let crowdOn = false;

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Start the audio engine (call from a user gesture). */
export function unlockAudio() {
  audioCtx();
}

/** Mute or unmute everything. Returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (crowdGain) crowdGain.gain.value = muted || !crowdOn ? 0 : 0.05;
  return muted;
}

/** A short thump for a kick: a sine that drops in pitch. */
export function playKick(power = 0.5) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + power * 90, t);
  osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
  gain.gain.setValueAtTime(0.35 + power * 0.4, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.13);
}

/** A referee whistle: two tones, one or two blasts. */
export function playWhistle(blasts = 1) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  for (let b = 0; b < blasts; b++) {
    const t = ac.currentTime + b * 0.35;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, t);
    osc.frequency.setValueAtTime(2450, t + 0.06);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    gain.gain.setValueAtTime(0.12, t + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  }
}

/** A goal horn: a rising major chord that swells, then fades. */
export function playGoalHorn() {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t = ac.currentTime;
  for (const [freq, delay] of [[220, 0], [277, 0.05], [330, 0.1], [440, 0.15]]) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + delay);
    gain.gain.exponentialRampToValueAtTime(0.09, t + delay + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 1.1);
    osc.connect(gain).connect(ac.destination);
    osc.start(t + delay);
    osc.stop(t + delay + 1.2);
  }
}

/** A crowd roar: band-passed noise that swells and decays over a few seconds. */
export function playCheer(big = false) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const dur = big ? 3.2 : 1.6;
  const t = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.min(1, (i / ac.sampleRate) * 6) * Math.pow(1 - i / len, 1.4);
    data[i] = (Math.random() * 2 - 1) * env * 0.5;
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(big ? 0.5 : 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

/** A low crowd bed under open play: looped noise, quiet enough to sit behind the game. */
export function setCrowdBed(on) {
  crowdOn = on;
  const ac = audioCtx();
  if (!ac) return;
  if (!crowdGain) {
    const len = ac.sampleRate * 2;
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = ac.createGain();
    crowdGain.gain.value = 0;
    src.connect(filter).connect(crowdGain).connect(ac.destination);
    src.start();
  }
  crowdGain.gain.linearRampToValueAtTime(muted || !on ? 0 : 0.05, ac.currentTime + 0.5);
}
