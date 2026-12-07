// Synthesised sound: whistle, kick, cheer and horn, all from WebAudio
// oscillators and filtered noise. No audio files, nothing to download —
// the crowd is a loop of noise shaped by a filter, the whistle is two
// detuned square waves. Audio starts only after a user gesture (browsers
// demand that), and M toggles mute.

let ctx = null;
let muted = false;
let crowdGain = null;
let crowdFilter = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.05;
  return muted;
}

/** Create the audio context on the first gesture; safe to call any time. */
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    startCrowdBed(ctx);
    return ctx;
  } catch {
    return null;
  }
}

/** A quiet bed of crowd murmur that runs under the whole match. */
function startCrowdBed(audio) {
  const len = audio.sampleRate * 2;
  const buffer = audio.createBuffer(1, len, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  crowdFilter = audio.createBiquadFilter();
  crowdFilter.type = 'bandpass';
  crowdFilter.frequency.value = 420;
  crowdFilter.Q.value = 0.6;
  crowdGain = audio.createGain();
  crowdGain.gain.value = muted ? 0 : 0.05;
  const lfo = audio.createOscillator();
  lfo.frequency.value = 0.4;
  const lfoGain = audio.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain);
  lfoGain.connect(crowdGain.gain);
  source.connect(crowdFilter);
  crowdFilter.connect(crowdGain);
  crowdGain.connect(audio.destination);
  source.start();
  lfo.start();
}

/** Turn the crowd bed up briefly — called on goals and big chances. */
export function cheer(excitement = 1) {
  const audio = ensureAudio();
  if (!audio || !crowdGain || muted) return;
  const now = audio.currentTime;
  crowdGain.gain.cancelScheduledValues(now);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
  crowdGain.gain.linearRampToValueAtTime(Math.min(0.32, 0.1 + 0.16 * excitement), now + 0.12);
  crowdGain.gain.exponentialRampToValueAtTime(0.05, now + 2.6);
}

/** Short thump for a kick or a tackle. */
export function thump(power = 1) {
  const audio = ensureAudio();
  if (!audio || muted) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.1);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.5 * power, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + 0.16);
}

/** The referee's whistle: `blasts` short peeps, or one long one. */
export function whistle(blasts = 1) {
  const audio = ensureAudio();
  if (!audio || muted) return;
  const now = audio.currentTime;
  blasts = Math.max(1, blasts);
  for (let i = 0; i < blasts; i++) {
    const start = now + i * 0.28;
    const dur = i === blasts - 1 ? 0.55 : 0.18;
    for (const detune of [-6, 6]) {
      const osc = audio.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 2350;
      osc.detune.value = detune;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.setValueAtTime(0.12, start + dur - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }
  }
}

/** A low horn for a goal, two notes a fifth apart. */
export function goalHorn() {
  const audio = ensureAudio();
  if (!audio || muted) return;
  const now = audio.currentTime;
  for (const freq of [196, 294]) {
    const osc = audio.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    gain.gain.setValueAtTime(0.16, now + 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 1.15);
  }
}
