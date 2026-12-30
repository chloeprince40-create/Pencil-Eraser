// audio-manager.js — music and sound effects for Pencil & Eraser.
// Everything is synthesised with the Web Audio API, so the game ships no audio files and uses no
// copyrighted music or effects. Three volume buses (music, sound effects, interface) feed a shared
// master with a compressor; each track runs through the same loop engine and mix, so the worlds
// differ in key, tempo, timbre and rhythm but share one game feel.
//
// Exposes a singleton `audio`:
//   init(on, volumes?)       set the on/off flag and initial bus volumes {music, sfx, ui} (0..1)
//   setEnabled(on)           on/off for everything (stops music when off)
//   setVolume(bus, v)        change one bus live
//   getVolumes()             current bus volumes
//   unlock()                 call from a user gesture so the browser allows audio
//   setTrack(name)           switch music track with a short crossfade ('menu', 'world1'..'world6')
//   startMusic(name?)        start the loop (default track 'menu')
//   stopMusic()              fade the loop out
//   sfx(name)                play a one-shot effect (see SFX_NAMES)
//   running                  true when sound can actually be heard (false until a press on this page)

export const TRACK_NAMES = ['menu', 'world1', 'world2', 'world3', 'world4', 'world5', 'world6'];
// Read-only copy of a track definition (for tests and tools).
export function trackDefinition(name) {
  const t = TRACKS[name];
  return t ? JSON.parse(JSON.stringify(t)) : null;
}
export const SFX_NAMES = [
  'draw', 'rub', 'step', 'tap', 'pop', 'plate', 'gate', 'empty', 'chime', 'death', 'clear',
  'paper', 'sharpen', 'graphite', 'crayon', 'stretch', 'tear', 'button', 'collect', 'react',
  'victory', 'defeat', 'ui_move', 'ui_select',
];
// Effects that belong to the interface bus rather than the game effects bus.
const UI_SFX = new Set(['tap', 'ui_move', 'ui_select']);

// Track definitions. pads: four chords (MIDI), mel: 32 eighth-note steps (0 = rest),
// bass: optional 32 steps (0 = rest); when omitted the bass follows the chord root an octave down.
const TRACKS = {
  // Welcome: a calm C major theme, the way a title tune opens a game. Singable steps and a clear
  // four-bar phrase that comes home on C; a rest after each phrase lets it breathe.
  menu: {
    bpm: 88, lp: 2200, voice: 'bell', perc: 'none',
    pads: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    mel: [72, 0, 76, 0, 79, 0, 84, 0,   81, 0, 79, 0, 76, 0, 72, 0,
          77, 0, 79, 0, 81, 0, 77, 0,   79, 0, 74, 0, 71, 0, 72, 0],
  },
  // Notebook Kingdom: bright and bouncy. A short "bounce, bounce, hop" motif (E . E . C . E .)
  // that repeats with a variation, over a soft kick and an electric piano.
  world1: {
    bpm: 112, lp: 2600, voice: 'epiano', perc: 'soft',
    pads: [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]],
    mel: [76, 0, 76, 0, 72, 0, 76, 0,   79, 0, 0, 76, 0, 72, 0, 0,
          77, 0, 77, 0, 79, 0, 81, 0,   79, 0, 74, 0, 76, 0, 72, 0],
    bass: [36, 0, 0, 0, 36, 0, 38, 0,  33, 0, 0, 0, 33, 0, 36, 0,
           29, 0, 0, 0, 29, 0, 31, 0,  31, 0, 0, 0, 31, 0, 33, 0],
  },
  // Graphite Mountains: low, slow and stony. Long gaps between plucked notes, a hollow D minor
  // question, and an answer that falls back to D.
  world2: {
    bpm: 96, lp: 1800, voice: 'pluck', perc: 'stone',
    pads: [[50, 53, 57], [53, 57, 60], [58, 62, 65], [57, 60, 64]],
    mel: [62, 0, 0, 0, 65, 0, 69, 0,   70, 0, 0, 0, 69, 0, 65, 0,
          62, 0, 0, 0, 64, 0, 65, 0,   64, 0, 57, 0, 62, 0, 0, 0],
  },
  // Eraser Factory: mechanical and busy. Repeated notes in eighths, like a machine that clicks
  // through the phrase, then a run that turns back to A.
  world3: {
    bpm: 120, lp: 3000, voice: 'marimba', perc: 'hat',
    pads: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    mel: [69, 0, 69, 0, 72, 0, 71, 0,   65, 0, 65, 0, 69, 0, 72, 0,
          72, 0, 72, 0, 67, 0, 64, 0,   67, 0, 62, 0, 64, 0, 69, 0],
  },
  // Coloring Studio: bright bells in F major, sparkling arpeggios that climb and fall.
  world4: {
    bpm: 108, lp: 3200, voice: 'bell', perc: 'soft',
    pads: [[53, 57, 60], [57, 60, 64], [50, 53, 57], [48, 52, 55]],
    mel: [65, 0, 69, 0, 72, 0, 77, 0,   76, 0, 72, 0, 69, 0, 65, 0,
          77, 0, 74, 0, 70, 0, 74, 0,   72, 0, 67, 0, 64, 0, 72, 0],
  },
  // Magical Desk: dreamy E dorian. Rising and falling arpeggios over warm pads, the way a music
  // box or a dream sounds.
  world5: {
    bpm: 90, lp: 1900, voice: 'warm', perc: 'none',
    pads: [[52, 55, 59], [57, 60, 64], [50, 54, 57], [52, 55, 59]],
    mel: [64, 67, 71, 74, 71, 67, 64, 0,   69, 72, 76, 72, 69, 64, 0, 0,
          62, 66, 69, 74, 69, 66, 62, 0,   64, 67, 71, 67, 64, 0, 0, 0],
  },
  // Master Sketchbook: a slow, grand B-flat major. A broad phrase that rises to F and falls home
  // to B-flat.
  world6: {
    bpm: 84, lp: 2000, voice: 'warm', perc: 'soft',
    pads: [[58, 62, 65], [55, 58, 62], [53, 57, 60], [60, 63, 67]],
    mel: [70, 0, 74, 0, 77, 0, 74, 0,   70, 0, 69, 0, 67, 0, 65, 0,
          65, 0, 69, 0, 72, 0, 77, 0,   79, 0, 77, 0, 74, 0, 70, 0],
  },
};

const DEFAULT_VOLUMES = { music: 0.6, sfx: 0.9, ui: 0.8 };
const LOOP = 32;

const audio = (() => {
  let ctx = null;
  let master = null, comp = null, musicBus = null, musicGain = null, musicFilter = null, sfxBus = null, uiBus = null;
  let enabled = true;
  let volumes = { ...DEFAULT_VOLUMES };
  let noiseBuf = null;
  let mTimer = null, mNext = 0, mStep = 0;
  let track = null, trackName = null;

  function ensure() {
    if (!ctx) {
      const host = typeof window !== 'undefined' ? window : globalThis;
      const AC = host.AudioContext || host.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = volumes.music; musicBus.connect(master);
      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass'; musicFilter.frequency.value = 2600; musicFilter.Q.value = 0.6;
      musicGain = ctx.createGain(); musicGain.gain.value = 0.0;
      musicGain.connect(musicFilter); musicFilter.connect(musicBus);
      sfxBus = ctx.createGain(); sfxBus.gain.value = volumes.sfx; sfxBus.connect(master);
      uiBus = ctx.createGain(); uiBus.gain.value = volumes.ui; uiBus.connect(master);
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
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t0); o.stop(t0 + dur + 0.03);
    return { o, g };
  }

  function noiseHit(t0, dur, freq, q, vol, type, dest) {
    if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = noise();
    const bp = ctx.createBiquadFilter();
    bp.type = type || 'bandpass'; bp.frequency.value = freq; bp.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(dest || sfxBus);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }

  // Sweeping noise: used for paper, graphite, crayon and tearing textures.
  function noiseSweep(t0, dur, f0, f1, q, vol, type, dest) {
    if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = noise();
    const f = ctx.createBiquadFilter();
    f.type = type || 'bandpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(dest || sfxBus);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }

  // ---- music voices -------------------------------------------------------
  // Soft electric-piano voice: a sine with a quiet octave overtone.
  function epianoNote(midi, t, dur, dest) {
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
    o.connect(g); o2.connect(g2); g.connect(dest); g2.connect(dest);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  // Bell: a sine with a quick inharmonic partial that dies away fast.
  function bellNote(midi, t, dur, dest) {
    const f = mtf(midi);
    const o = ctx.createOscillator(); const o2 = ctx.createOscillator();
    const g = ctx.createGain(); const g2 = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    o2.type = 'sine'; o2.frequency.value = f * 2.76;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g2.gain.setValueAtTime(0.008, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); o2.connect(g2); g.connect(dest); g2.connect(dest);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  // Warm pad: two slightly detuned sines with a slow attack.
  function warmNote(midi, t, dur, dest) {
    const f = mtf(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + Math.min(0.35, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const det of [-4, 4]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = det;
      o.connect(g); o.start(t); o.stop(t + dur + 0.05);
    }
    g.connect(dest);
  }
  // Plucked string: a triangle wave with a fast decay.
  function pluckNote(midi, t, dur, dest, vol = 0.09) {
    const b = blip(mtf(midi), t, Math.min(dur, 0.5), 'triangle', vol, dest);
    return b;
  }
  // Marimba: a sine with a short 4x overtone.
  function marimbaNote(midi, t, dur, dest, vol = 0.07) {
    const f = mtf(midi);
    blip(f, t, Math.min(dur, 0.35), 'sine', vol, dest);
    blip(f * 4, t, 0.08, 'sine', vol * 0.25, dest);
  }
  function voiceNote(voice, midi, t, dur, dest) {
    if (voice === 'bell') bellNote(midi, t, dur, dest);
    else if (voice === 'warm') warmNote(midi, t, dur, dest);
    else if (voice === 'pluck') pluckNote(midi, t, dur, dest);
    else if (voice === 'marimba') marimbaNote(midi, t, dur, dest);
    else epianoNote(midi, t, dur, dest);
  }

  function percussion(kind, step, t, step_s) {
    if (kind === 'soft') {
      if (step % 8 === 0 || step % 8 === 4) {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.18);
      }
    } else if (kind === 'stone') {
      if (step % 4 === 2) noiseHit(t, 0.05, 700, 1.4, 0.05, 'lowpass', musicGain);
    } else if (kind === 'hat') {
      noiseHit(t, 0.03, 7000, 1, step % 2 ? 0.02 : 0.035, 'highpass', musicGain);
    }
  }

  function scheduleStep(tr, step, t) {
    const bar = Math.floor(step / 8) % 4;
    const dest = musicGain;
    if (step % 8 === 0) {
      for (const c of tr.pads[bar]) voiceNote(tr.voice === 'bell' ? 'bell' : 'warm', c + 12, t, (60 / tr.bpm) * 8 * 0.98, dest);
    }
    let b = 0;
    if (tr.bass) b = tr.bass[step];
    else if (step % 4 === 0) b = tr.pads[bar][0] - 24;
    if (b) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = mtf(b);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (60 / tr.bpm / 2) * 0.9);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + 60 / tr.bpm / 2);
    }
    const m = tr.mel[step];
    if (m) voiceNote(tr.voice, m, t, (60 / tr.bpm / 2) * 1.6, dest);
    percussion(tr.perc, step, t, 60 / tr.bpm / 2);
  }

  function scheduler() {
    if (!ctx || !track) return;
    const stepS = 60 / track.bpm / 2;
    while (mNext < ctx.currentTime + 0.12) {
      scheduleStep(track, mStep, mNext);
      mStep = (mStep + 1) % LOOP;
      mNext += stepS;
    }
  }

  function fadeMusic(to, secs) {
    if (!ctx || !musicGain) return;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setValueAtTime(musicGain.gain.value, ctx.currentTime);
    musicGain.gain.linearRampToValueAtTime(to, ctx.currentTime + secs);
  }

  function setTrack(name) {
    const next = TRACKS[name] ? name : 'menu';
    if (next === trackName && mTimer) return;
    trackName = next;
    track = TRACKS[next];
    if (!ctx) return;
    // Quick dip, then the new track starts on its first step.
    fadeMusic(0.0001, 0.12);
    mStep = 0;
    mNext = ctx.currentTime + 0.18;
    musicFilter.frequency.setTargetAtTime(track.lp, ctx.currentTime, 0.2);
    if (mTimer) setTimeout(() => { if (mTimer && ctx) fadeMusic(0.18, 0.5); }, 150);
  }

  function startMusic(name) {
    if (!enabled) return;
    ensure();
    if (!ctx) return;
    setTrack(name || trackName || 'menu');
    if (mTimer) return;
    mNext = ctx.currentTime + 0.08;
    mTimer = setInterval(scheduler, 25);
    fadeMusic(0.18, 0.6);
  }

  function stopMusic() {
    if (mTimer) { clearInterval(mTimer); mTimer = null; }
    fadeMusic(0.0001, 0.3);
  }

  // ---- one-shot effects ------------------------------------------------------
  function sfx(name) {
    if (!enabled) return;
    ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const bus = UI_SFX.has(name) ? uiBus : sfxBus;
    switch (name) {
      case 'draw':
        noiseHit(t, 0.05, 2100, 1.2, 0.10, 'bandpass', bus);
        noiseHit(t + 0.025, 0.04, 1600, 1.0, 0.07, 'bandpass', bus);
        break;
      case 'rub':
        noiseHit(t, 0.09, 900, 0.8, 0.09, 'lowpass', bus);
        break;
      case 'step':
        blip(180 + Math.random() * 40, t, 0.05, 'sine', 0.05, bus);
        break;
      case 'tap':
        blip(680, t, 0.07, 'triangle', 0.09, uiBus);
        break;
      case 'ui_move':
        blip(560, t, 0.05, 'triangle', 0.06, uiBus);
        break;
      case 'ui_select':
        blip(660, t, 0.08, 'triangle', 0.08, uiBus);
        blip(990, t + 0.06, 0.1, 'sine', 0.05, uiBus);
        break;
      case 'pop': {
        const b = blip(720, t, 0.13, 'sine', 0.16, bus);
        if (b) b.o.frequency.exponentialRampToValueAtTime(300, t + 0.13);
        break;
      }
      case 'plate':
      case 'button':
        blip(880, t, 0.18, 'sine', 0.12, bus);
        blip(1320, t, 0.18, 'sine', 0.07, bus);
        break;
      case 'gate':
        blip(523, t, 0.14, 'triangle', 0.12, bus);
        blip(784, t + 0.08, 0.16, 'triangle', 0.10, bus);
        break;
      case 'empty': {
        const b = blip(160, t, 0.18, 'square', 0.09, bus);
        if (b) b.o.frequency.setValueAtTime(120, t + 0.18);
        break;
      }
      case 'chime':
        blip(784, t, 0.22, 'sine', 0.12, bus);
        blip(1175, t, 0.22, 'sine', 0.07, bus);
        break;
      case 'collect':
        [784, 988, 1175].forEach((f, i) => blip(f, t + i * 0.07, 0.2, 'sine', 0.1, bus));
        break;
      case 'paper':   // paper sliding or shifting: a soft, low sweep
        noiseSweep(t, 0.22, 1400, 500, 0.8, 0.08, 'bandpass', bus);
        break;
      case 'sharpen': // pencil sharpener: a quick rising grind with small ticks
        noiseSweep(t, 0.4, 900, 3200, 2.5, 0.07, 'bandpass', bus);
        for (let i = 0; i < 4; i++) noiseHit(t + 0.08 + i * 0.07, 0.02, 4000, 1, 0.05, 'highpass', bus);
        break;
      case 'graphite': // graphite dust moving: a dry, grainy hiss
        noiseSweep(t, 0.3, 3000, 1800, 1.2, 0.05, 'bandpass', bus);
        break;
      case 'crayon':   // crayon rolling: a wobbling, waxy scrape
        for (let i = 0; i < 5; i++) noiseHit(t + i * 0.05, 0.05, 1100 + (i % 2) * 300, 2.2, 0.05, 'bandpass', bus);
        break;
      case 'stretch': { // rubber band stretching: a rising, tense tone
        const b = blip(220, t, 0.3, 'sawtooth', 0.04, bus);
        if (b) b.o.frequency.exponentialRampToValueAtTime(520, t + 0.3);
        break;
      }
      case 'tear':    // paper tearing: a rough noise burst that sweeps down
        noiseSweep(t, 0.26, 4000, 500, 0.6, 0.12, 'bandpass', bus);
        noiseHit(t + 0.2, 0.05, 300, 0.7, 0.08, 'lowpass', bus);
        break;
      case 'react': { // character reaction: a small happy bounce
        const b = blip(440, t, 0.14, 'triangle', 0.1, bus);
        if (b) b.o.frequency.exponentialRampToValueAtTime(880, t + 0.12);
        break;
      }
      case 'death':
      case 'defeat': {
        const b1 = blip(330, t, 0.42, 'sawtooth', 0.12, bus);
        if (b1) b1.o.frequency.exponentialRampToValueAtTime(110, t + 0.42);
        const b2 = blip(247, t + 0.05, 0.42, 'sawtooth', 0.10, bus);
        if (b2) b2.o.frequency.exponentialRampToValueAtTime(82, t + 0.47);
        break;
      }
      case 'clear':
      case 'victory': {
        const seq = [523, 659, 784, 1046];
        const tt = [0, 0.10, 0.20, 0.34];
        seq.forEach((f, i) => {
          blip(f, t + tt[i], 0.30, 'triangle', 0.14, bus);
          blip(f * 2, t + tt[i], 0.20, 'sine', 0.05, bus);
        });
        for (let i = 0; i < 5; i++) noiseHit(t + 0.42 + i * 0.05, 0.05, 3200, 1, 0.05, 'highpass', bus);
        break;
      }
      default: break;
    }
  }

  // Music is never started implicitly: callers decide when to start it.
  function init(on, vols) {
    enabled = !!on;
    if (vols) setVolumes(vols);
  }
  function setEnabled(on) {
    enabled = !!on;
    if (!enabled) stopMusic();
  }
  function clamp01(v) { const n = Number(v); return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null; }
  function setVolumes(vols) {
    for (const k of Object.keys(DEFAULT_VOLUMES)) {
      const v = clamp01(vols && vols[k]);
      if (v !== null) volumes[k] = v;
    }
    if (musicBus) musicBus.gain.setTargetAtTime(volumes.music, ctx.currentTime, 0.02);
    if (sfxBus) sfxBus.gain.setTargetAtTime(volumes.sfx, ctx.currentTime, 0.02);
    if (uiBus) uiBus.gain.setTargetAtTime(volumes.ui, ctx.currentTime, 0.02);
  }
  function setVolume(bus, v) {
    if (!(bus in DEFAULT_VOLUMES)) return;
    setVolumes({ [bus]: v });
  }
  function getVolumes() { return { ...volumes }; }
  // Called from a user gesture so the browser allows audio to start.
  function unlock() {
    ensure();
  }

  return {
    init, setEnabled, setVolume, getVolumes, unlock, setTrack, startMusic, stopMusic, sfx,
    get enabled() { return enabled; }, get track() { return trackName; }, get playing() { return !!mTimer; },
    // True only when the browser lets the audio context run; browsers hold it silent until a press on that page.
    get running() { return !!ctx && ctx.state === 'running'; },
  };
})();

export { audio };
