// Crash Yard — synthesized sounds: every effect is built from oscillators
// and noise, so the game ships no audio files at all.

export function createAudio() {
  let context = null;
  let master = null;
  let enabled = true;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, volume, slideTo) {
    if (!ensure()) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, volume, lowFreq) {
    if (!ensure()) return;
    const now = context.currentTime;
    const length = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      ensure();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    get enabled() {
      return enabled;
    },
    play(type, volume = 1) {
      if (!enabled) return;
      if (type === 'thud') {
        tone(90, 0.12, 'sine', 0.7 * volume, 45);
        noise(0.08, 0.25 * volume, 400);
      } else if (type === 'snap') {
        noise(0.09, 0.6 * volume, 2400);
        tone(620, 0.06, 'square', 0.16 * volume, 180);
      } else if (type === 'boom') {
        noise(0.55, 0.9 * volume, 300);
        tone(70, 0.5, 'sine', 0.9 * volume, 28);
      } else if (type === 'click') {
        tone(740, 0.05, 'square', 0.14 * volume, 520);
      } else if (type === 'whoosh') {
        noise(0.4, 0.4 * volume, 900);
      } else if (type === 'rumble') {
        tone(55, 0.6, 'sawtooth', 0.4 * volume, 30);
        noise(0.5, 0.3 * volume, 220);
      } else if (type === 'crack') {
        noise(0.14, 0.7 * volume, 3200);
        tone(180, 0.2, 'triangle', 0.3 * volume, 70);
      } else if (type === 'win') {
        tone(523, 0.14, 'triangle', 0.4 * volume);
        setTimeout(() => tone(659, 0.14, 'triangle', 0.4 * volume), 120);
        setTimeout(() => tone(784, 0.28, 'triangle', 0.45 * volume), 240);
      }
    },
  };
}
