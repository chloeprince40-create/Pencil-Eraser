// audio.js — procedural music + sound effects for Pencil & Eraser.
// Everything is synthesised with the Web Audio API so the game needs no asset files.
// Exposes a singleton `audio` with sfx(name), startMusic(), stopMusic(), setEnabled(), init(), unlock().

const audio = (() => {
  let ctx = null;
  let master = null, musicGain = null, sfxGain = null, musicFilter = null;
  let enabled = true;
  let noiseBuf = null;
  let mTimer = null, mNext = 0, mStep = 0;

  // ---- music: bright, bouncy original loop (4 bars of 8 eighth-note steps) ----
  // C -> Am -> F -> G at 112 BPM, played on a soft electric-piano voice.
  const BPM = 112;
  const STEP = 60 / BPM / 2;
  const LOOP = 32;
  const CHORDS = [[60,64,67,72],[57,60,64,69],[53,57,60,65],[55,59,62,67]];
  const BASS = [
    36,0,0,0, 36,0,38,0,   // C: C2 with a passing D2
    33,0,0,0, 33,0,36,0,   // Am
    29,0,0,0, 29,0,31,0,   // F
    31,0,0,0, 31,0,33,0,   // G
  ];
  // Sparse, unhurried melody that lands on chord tones.
  const MEL = [
    72,0,76,0, 79,0,76,0,  // C5 E5 G5 E5
    72,0,74,0, 76,0,81,0,  // A4 C5 D5 A5
    77,0,76,0, 72,0,69,0,  // F5 E5 C5 A4
    71,0,74,0, 79,0,74,0,  // B4 D5 G5 D5
  ];

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass'; musicFilter.frequency.value = 2600; musicFilter.Q.value = 0.6;
      musicGain = ctx.createGain(); musicGain.gain.value = 0.0;
      musicGain.connect(musicFilter); musicFilter.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.95;
      sfxGain.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function noise() {
    if (!noiseBuf && ctx) {
      const n = Math.floor(ctx.sampleRate * 1.0);
      noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  function mtf(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  function blip(freq, t0, dur, type, vol, dest) {
    if (!ctx) return null;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.03);
    return { o, g };
  }

  function noiseHit(t0, dur, freq, q, vol, type) {
    if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = noise();
    const bp = ctx.createBiquadFilter();
    bp.type = type || 'bandpass'; bp.frequency.value = freq; bp.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(sfxGain);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }

  // Soft electric-piano voice: a sine fundamental with a quiet octave overtone,
  // struck softly and allowed to decay.
  function padNote(midi, t, dur) {
    if (!ctx) return;
    const f = mtf(midi);
    const o = ctx.createOscillator(); const o2 = ctx.createOscillator();
    const g = ctx.createGain(); const g2 = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    o2.type = 'sine'; o2.frequency.value = f * 2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g2.gain.setValueAtTime(0.012, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.5);
    o.connect(g); o2.connect(g2); g.connect(musicGain); g2.connect(musicGain);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  function scheduleStep(step, t) {
    const b = BASS[step];
    if (b) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = mtf(b);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + STEP * 0.9);
      o.connect(g); g.connect(musicGain);
      o.start(t); o.stop(t + STEP);
    }
    if (step % 8 === 0) {
      const ch = CHORDS[(step / 8) % 4];
      for (const c of ch) padNote(c, t, STEP * 8 * 0.98);
    }
    const m = MEL[step];
    if (m) blip(mtf(m), t, STEP * 1.6, 'sine', 0.06, musicGain);
  }

  function scheduler() {
    if (!ctx) return;
    while (mNext < ctx.currentTime + 0.12) {
      scheduleStep(mStep, mNext);
      mStep = (mStep + 1) % LOOP;
      mNext += STEP;
    }
  }

  function startMusic() {
    if (!enabled) return;
    ensure();
    if (!ctx || mTimer) return;
    mNext = ctx.currentTime + 0.08;
    mStep = 0;
    mTimer = setInterval(scheduler, 25);
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setValueAtTime(musicGain.gain.value, ctx.currentTime);
    musicGain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.6);
  }

  function stopMusic() {
    if (mTimer) { clearInterval(mTimer); mTimer = null; }
    if (ctx && musicGain) {
      musicGain.gain.cancelScheduledValues(ctx.currentTime);
      musicGain.gain.setValueAtTime(musicGain.gain.value, ctx.currentTime);
      musicGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
    }
  }

  function sfx(name) {
    if (!enabled) return;
    ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    switch (name) {
      case 'draw':
        noiseHit(t, 0.05, 2100, 1.2, 0.10, 'bandpass');
        noiseHit(t + 0.025, 0.04, 1600, 1.0, 0.07, 'bandpass');
        break;
      case 'rub':
        noiseHit(t, 0.09, 900, 0.8, 0.09, 'lowpass');
        break;
      case 'step':
        blip(180 + Math.random() * 40, t, 0.05, 'sine', 0.05, sfxGain);
        break;
      case 'tap':
        blip(680, t, 0.07, 'triangle', 0.09, sfxGain);
        break;
      case 'pop': {
        const b = blip(720, t, 0.13, 'sine', 0.16, sfxGain);
        if (b) b.o.frequency.exponentialRampToValueAtTime(300, t + 0.13);
        break;
      }
      case 'plate':
        blip(880, t, 0.18, 'sine', 0.12, sfxGain);
        blip(1320, t, 0.18, 'sine', 0.07, sfxGain);
        break;
      case 'gate':
        blip(523, t, 0.14, 'triangle', 0.12, sfxGain);
        blip(784, t + 0.08, 0.16, 'triangle', 0.10, sfxGain);
        break;
      case 'empty': {
        const b = blip(160, t, 0.18, 'square', 0.09, sfxGain);
        if (b) b.o.frequency.setValueAtTime(120, t + 0.18);
        break;
      }
      case 'chime':
        blip(784, t, 0.22, 'sine', 0.12, sfxGain);
        blip(1175, t, 0.22, 'sine', 0.07, sfxGain);
        break;
      case 'death': {
        const b1 = blip(330, t, 0.42, 'sawtooth', 0.12, sfxGain);
        if (b1) b1.o.frequency.exponentialRampToValueAtTime(110, t + 0.42);
        const b2 = blip(247, t + 0.05, 0.42, 'sawtooth', 0.10, sfxGain);
        if (b2) b2.o.frequency.exponentialRampToValueAtTime(82, t + 0.47);
        break;
      }
      case 'clear': {
        const seq = [523, 659, 784, 1046];
        const tt = [0, 0.10, 0.20, 0.34];
        seq.forEach((f, i) => {
          blip(f, t + tt[i], 0.30, 'triangle', 0.14, sfxGain);
          blip(f * 2, t + tt[i], 0.20, 'sine', 0.05, sfxGain);
        });
        for (let i = 0; i < 5; i++) noiseHit(t + 0.42 + i * 0.05, 0.05, 3200, 1, 0.05, 'highpass');
        break;
      }
      default: break;
    }
  }

  // Music is never started implicitly: callers decide when to start it (the TV,
  // once a game begins). init/setEnabled only manage the on/off flag.
  function init(on) {
    enabled = !!on;
  }
  function setEnabled(on) {
    enabled = !!on;
    if (!enabled) stopMusic();
  }
  // Called from a user gesture so the browser allows audio to start.
  function unlock() {
    ensure();
  }

  return { init, setEnabled, unlock, startMusic, stopMusic, sfx, get enabled() { return enabled; } };
})();

export { audio };
