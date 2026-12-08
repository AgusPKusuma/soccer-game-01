// All sound is synthesised with WebAudio: no audio files. A kick is a short filtered
// thump, the whistle two shrill bursts, a goal a rising arpeggio over crowd noise, and a
// save or tackle a soft knock. The context is created lazily on the first user gesture,
// and every call is a no-op until then (and forever in screenshot mode).

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqFrom, freqTo, seconds, type, volume, delay = 0) {
    if (!context) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  let noiseState = 987654321;
  function noise(seconds, volume, filterFreq, delay = 0) {
    if (!context) return;
    const start = context.currentTime + delay;
    const count = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, count, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < count; i += 1) {
      // A little linear-congruential generator: white noise without Math.random.
      noiseState = (Math.imul(noiseState, 1103515245) + 12345) & 0x7fffffff;
      data[i] = (noiseState / 0x40000000) - 1;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  }

  return {
    unlock: ensure,
    kick(power = 1) { tone(120, 45, 0.09, 'sine', 0.5 * power); noise(0.05, 0.12 * power, 900); },
    bounce() { tone(180, 90, 0.06, 'sine', 0.18); },
    tackle() { noise(0.09, 0.25, 500); tone(90, 55, 0.08, 'triangle', 0.25); },
    save() { noise(0.12, 0.3, 700); tone(150, 70, 0.1, 'sine', 0.3); },
    post() { tone(1250, 1180, 0.28, 'sine', 0.22); },
    whistle(times = 1) {
      for (let i = 0; i < times; i += 1) tone(2350, 2250, 0.16, 'square', 0.06, i * 0.22);
    },
    goal() {
      noise(1.4, 0.35, 1000);
      noise(1.4, 0.2, 1600, 0.05);
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => tone(freq, freq, 0.34, 'triangle', 0.22, i * 0.11));
    },
    click() { tone(660, 520, 0.05, 'triangle', 0.15); },
  };
}
