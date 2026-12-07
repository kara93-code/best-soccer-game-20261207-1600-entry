// STORMSTRIKE audio — one job: every sound synthesised locally with WebAudio.
// No audio files, no network. Polish only: the game is fully playable muted.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
    const ac = ensure(); if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur);
  }
  function noise(dur, gain = 0.15, lowpass = 1200) {
    const ac = ensure(); if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass;
    const g = ac.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(ac.destination);
    src.start();
  }
  return {
    kick(power = 0.5) { tone(120, 0.12, 'sine', 0.15 + power * 0.1, 50); noise(0.08, 0.1, 800); },
    whoosh() { noise(0.5, 0.2, 3000); tone(300, 0.4, 'sawtooth', 0.05, 900); },
    whistle(times = 1) {
      for (let i = 0; i < times; i++) setTimeout(() => tone(2200, 0.25, 'square', 0.06), i * 300);
    },
    crowdRoar() { noise(1.6, 0.22, 900); tone(180, 1.2, 'sine', 0.04, 320); },
    click() { tone(800, 0.05, 'square', 0.05); },
    save() { tone(500, 0.2, 'triangle', 0.1, 900); noise(0.3, 0.12, 2000); },
  };
}
