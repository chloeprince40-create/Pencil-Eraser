// audio.js — procedural music + sound effects for Pencil & Eraser.
// Everything is synthesised with the Web Audio API so the game needs no asset files.
// Exposes a singleton `audio` with sfx(name), startMusic(), stopMusic(), setEnabled(), init(), unlock().

const audio = (() => {
  let ctx = null;
  let master = null, musicGain = null, sfxGain = null, musicFilter = null;
  let enabled = true;
  let noiseBuf = null;
  let mTimer = null, mNext = 0, mStep = 0;

  // ---- music patterns (16 steps, eighth notes) ----
  const BPM = 112;
  const STEP = 60 / BPM / 2;
  const BASS  = [36,0,36,0, 31,0,31,0, 33,0,33,0, 29,0,29,0];
  const CHORDS = [[60,64,67],[55,59,62],[57,60,64],[53,57,60]];
  const MEL   = [72,76,79,76, 74,71,74,0, 76,79,84,79, 77,72,74,0];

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

  function padNote(midi, t, dur) {
    if (!ctx) return;
    const f = mtf(midi);
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.10);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function scheduleStep(step, t) {
    const b = BASS[step];
    if (b) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = mtf(b);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.17, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + STEP * 0.9);
      o.connect(g); g.connect(musicGain);
      o.start(t); o.stop(t + STEP);
    }
    if (step % 4 === 0) {
      const ch = CHORDS[(step / 4) % 4];
      for (const c of ch) padNote(c + 12, t, STEP * 4 * 0.98);
    }
    const m = MEL[step];
    if (m) blip(mtf(m), t, STEP * 0.85, 'triangle', 0.11, musicGain);
  }

  function scheduler() {
    if (!ctx) return;
    while (mNext < ctx.currentTime + 0.12) {
      scheduleStep(mStep, mNext);
      mStep = (mStep + 1) % 16;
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
    musicGain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.6);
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
