// audio-manager.js — original, Switch-inspired procedural soundtrack and stationery foley.
// Everything is synthesised live with the Web Audio API: no audio files, no copyrighted material.
// A single loop engine runs a two-part (A/B) score per world with swing, chord comping, walking
// bass, counter-arpeggios, lead motifs and a drum kit. Three volume buses (music, sfx, ui) feed a
// compressor so the mix stays punchy and never clips.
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
const UI_SFX = new Set(['tap', 'ui_move', 'ui_select']);

// Track data. 32 steps = two bars of eighth notes (a phrase); `melB` / `bassB` give the loop a
// contrasting B section so the score unfolds like a real game track instead of repeating one bar.
// `groove` picks a drum kit pattern; `swing` delays off-beats for a light, nimble feel.
const TRACKS = {
  // Title / desk overture: a bright, jazzy chamber-pop theme (C major).
  menu: {
    bpm: 116, lp: 3400, voice: 'brass', perc: 'brush', groove: 'jazz', swing: 0.14, lead: 'brass', comp: 'epiano',
    pads: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]],
    mel: [72, 0, 76, 79, 0, 76, 74, 0,   72, 0, 69, 72, 74, 0, 76, 0,
          77, 0, 76, 74, 72, 0, 69, 0,   71, 74, 72, 0, 72, 0, 0, 0],
    melB: [79, 0, 81, 79, 76, 0, 74, 72,   74, 0, 77, 76, 74, 0, 72, 0,
           69, 72, 74, 76, 79, 0, 76, 74,   72, 0, 67, 71, 72, 0, 0, 0],
    bass: [36, 0, 43, 0, 40, 0, 43, 0,   33, 0, 40, 0, 36, 0, 40, 0,
           38, 0, 45, 0, 41, 0, 45, 0,   43, 0, 38, 0, 36, 0, 43, 0],
    arp: [0, 72, 0, 76, 0, 79, 0, 76, 0, 69, 0, 72, 0, 76, 0, 72,
          0, 74, 0, 77, 0, 81, 0, 77, 0, 71, 0, 74, 0, 79, 0, 74],
  },
  // Notebook Kingdom: cheerful adventure in G major, marimba + bright brass, snappy kit.
  world1: {
    bpm: 126, lp: 3600, voice: 'marimba', perc: 'pop', groove: 'pop', swing: 0.04, lead: 'brass', comp: 'marimba',
    pads: [[55, 59, 62, 67], [60, 64, 67, 71], [57, 60, 64, 69], [62, 66, 69, 74]],
    mel: [74, 0, 79, 0, 81, 79, 74, 0,   76, 0, 79, 0, 83, 0, 79, 0,
          81, 0, 79, 76, 74, 0, 71, 0,   74, 76, 79, 0, 74, 0, 0, 0],
    melB: [83, 0, 81, 79, 76, 0, 79, 0,   81, 0, 79, 76, 74, 0, 71, 0,
           72, 0, 76, 79, 81, 0, 83, 0,   79, 0, 76, 74, 74, 0, 0, 0],
    bass: [43, 0, 43, 50, 43, 0, 47, 0,   48, 0, 48, 55, 48, 0, 52, 0,
           45, 0, 45, 52, 45, 0, 48, 0,   50, 0, 50, 57, 43, 0, 50, 0],
    arp: [67, 0, 71, 0, 74, 0, 79, 0, 69, 0, 72, 0, 76, 0, 81, 0,
          69, 0, 72, 0, 76, 0, 79, 0, 71, 0, 74, 0, 78, 0, 81, 0],
  },
  // Graphite Mountains: exploratory D dorian, celesta lead over plucked strings and toms.
  world2: {
    bpm: 104, lp: 2800, voice: 'pluck', perc: 'tom', groove: 'explore', swing: 0.08, lead: 'bell', comp: 'pluck',
    pads: [[50, 53, 57, 60], [57, 60, 64, 67], [53, 57, 60, 64], [55, 58, 62, 65]],
    mel: [62, 0, 65, 0, 69, 0, 72, 0,   74, 0, 72, 0, 69, 0, 65, 0,
          67, 0, 69, 0, 72, 0, 69, 0,   65, 0, 62, 0, 62, 0, 0, 0],
    melB: [74, 0, 76, 0, 77, 0, 76, 0,   72, 0, 69, 0, 65, 0, 69, 0,
           67, 0, 69, 0, 72, 0, 74, 0,   72, 0, 69, 0, 62, 0, 0, 0],
    bass: [38, 0, 0, 45, 38, 0, 41, 0,   45, 0, 0, 52, 45, 0, 48, 0,
           41, 0, 0, 48, 41, 0, 45, 0,   43, 0, 0, 50, 38, 0, 45, 0],
  },
  // Eraser Factory: funky clockwork in A minor, muted brass stabs and a nimble bass line.
  world3: {
    bpm: 132, lp: 3800, voice: 'brass', perc: 'hat', groove: 'funk', swing: 0.10, lead: 'brass', comp: 'epiano',
    pads: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62]],
    mel: [69, 0, 72, 0, 76, 0, 72, 71,   69, 0, 64, 0, 69, 0, 0, 72,
          74, 0, 72, 0, 71, 0, 67, 0,   64, 67, 69, 0, 71, 0, 69, 0],
    melB: [76, 0, 79, 0, 81, 0, 79, 76,   74, 0, 72, 0, 69, 0, 72, 0,
           71, 0, 74, 0, 76, 0, 74, 71,   69, 0, 67, 64, 69, 0, 0, 0],
    bass: [45, 0, 45, 52, 0, 48, 45, 0,   41, 0, 41, 48, 0, 45, 41, 0,
           43, 0, 43, 50, 0, 47, 43, 0,   40, 40, 0, 47, 45, 0, 52, 0],
    arp: [0, 69, 72, 0, 76, 0, 72, 69, 0, 65, 69, 0, 72, 0, 69, 65,
          0, 67, 71, 0, 74, 0, 71, 67, 0, 64, 67, 0, 71, 0, 67, 64],
  },
  // Coloring Studio: sunlit F major bossa-jazz with bell leads and shaker.
  world4: {
    bpm: 118, lp: 3700, voice: 'bell', perc: 'shaker', groove: 'bossa', swing: 0.12, lead: 'bell', comp: 'epiano',
    pads: [[53, 57, 60, 64], [57, 60, 64, 67], [50, 53, 57, 60], [55, 58, 62, 65]],
    mel: [72, 0, 76, 0, 77, 0, 81, 0,   79, 0, 76, 0, 72, 0, 0, 0,
          74, 0, 77, 0, 81, 0, 79, 0,   77, 0, 72, 0, 74, 0, 0, 0],
    melB: [81, 0, 79, 77, 76, 0, 72, 0,   74, 0, 77, 79, 81, 0, 0, 0,
           77, 0, 74, 72, 70, 0, 74, 0,   72, 0, 69, 65, 72, 0, 0, 0],
    bass: [41, 0, 0, 48, 41, 0, 45, 0,   45, 0, 0, 52, 45, 0, 48, 0,
           38, 0, 0, 45, 38, 0, 41, 0,   43, 0, 0, 50, 41, 0, 48, 0],
    arp: [0, 65, 69, 72, 0, 76, 72, 69, 0, 69, 72, 76, 0, 79, 76, 72,
          0, 62, 65, 69, 0, 72, 69, 65, 0, 67, 70, 74, 0, 77, 74, 70],
  },
  // Magical Desk: dreamy E dorian, celesta and warm strings with a gentle pulse.
  world5: {
    bpm: 98, lp: 2600, voice: 'warm', perc: 'brush', groove: 'soft', swing: 0.06, lead: 'bell', comp: 'warm',
    pads: [[52, 55, 59, 62], [57, 60, 64, 67], [50, 54, 57, 62], [52, 55, 59, 64]],
    mel: [64, 0, 67, 71, 74, 0, 71, 0,   69, 0, 72, 76, 72, 0, 69, 0,
          66, 0, 69, 74, 69, 0, 66, 0,   64, 0, 67, 71, 64, 0, 0, 0],
    melB: [76, 0, 74, 71, 69, 0, 67, 0,   71, 0, 74, 78, 76, 0, 71, 0,
           74, 0, 71, 69, 66, 0, 69, 0,   71, 0, 67, 64, 64, 0, 0, 0],
    bass: [40, 0, 0, 0, 40, 0, 47, 0,   45, 0, 0, 0, 45, 0, 52, 0,
           38, 0, 0, 0, 38, 0, 45, 0,   40, 0, 47, 0, 40, 0, 0, 0],
  },
  // Master Sketchbook: heroic B-flat major finale with brass fanfares and a driving kit.
  world6: {
    bpm: 138, lp: 3900, voice: 'brass', perc: 'pop', groove: 'hero', swing: 0.02, lead: 'brass', comp: 'epiano',
    pads: [[58, 62, 65, 70], [55, 58, 62, 67], [53, 57, 60, 65], [60, 64, 67, 72]],
    mel: [70, 0, 74, 0, 77, 0, 81, 0,   79, 0, 77, 0, 74, 0, 70, 0,
          72, 0, 74, 77, 79, 0, 82, 0,   81, 0, 77, 74, 70, 0, 0, 0],
    melB: [82, 0, 81, 79, 77, 0, 74, 0,   77, 0, 79, 81, 82, 0, 0, 0,
           79, 0, 77, 74, 72, 0, 70, 0,   74, 77, 81, 0, 82, 0, 0, 0],
    bass: [46, 0, 46, 53, 46, 0, 50, 0,   43, 0, 43, 50, 43, 0, 46, 0,
           41, 0, 41, 48, 41, 0, 45, 0,   48, 0, 48, 55, 46, 0, 53, 0],
    arp: [0, 70, 74, 77, 0, 82, 77, 74, 0, 67, 70, 74, 0, 79, 74, 70,
          0, 65, 69, 72, 0, 77, 72, 69, 0, 72, 76, 79, 0, 84, 79, 76],
  },
};

const DEFAULT_VOLUMES = { music: 0.6, sfx: 0.9, ui: 0.8 };
const LOOP = 32;

const audio = (() => {
  let ctx = null;
  let master = null, comp = null, musicBus = null, musicGain = null, musicFilter = null, sfxBus = null, uiBus = null;
  let enabled = true, wanted = false;
  let volumes = { ...DEFAULT_VOLUMES };
  let noiseBuf = null;
  let mTimer = null, mNext = 0, mStep = 0, mCycles = 0;
  let track = null, trackName = null;

  function ensure() {
    if (!ctx) {
      const host = typeof window !== 'undefined' ? window : globalThis;
      const AC = host.AudioContext || host.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.85;
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10; comp.knee.value = 12; comp.ratio.value = 4;
      comp.attack.value = 0.004; comp.release.value = 0.16;
      master.connect(comp); comp.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = volumes.music; musicBus.connect(master);
      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass'; musicFilter.frequency.value = 3400; musicFilter.Q.value = 0.55;
      musicGain = ctx.createGain(); musicGain.gain.value = 0.0001;
      musicGain.connect(musicFilter); musicFilter.connect(musicBus);
      sfxBus = ctx.createGain(); sfxBus.gain.value = volumes.sfx; sfxBus.connect(master);
      uiBus = ctx.createGain(); uiBus.gain.value = volumes.ui; uiBus.connect(master);
    }
    if (ctx.state === 'suspended') {
      // A fade scheduled while the context was suspended can land on a stale value and leave the
      // music chain at 0.0001 for good, which sounds exactly like "there is no music".
      const p = ctx.resume();
      const reopen = () => { if (wanted && enabled && mTimer && ctx.state === 'running') fadeMusic(0.9, 0.35); };
      if (p && typeof p.then === 'function') p.then(reopen).catch(() => {}); else reopen();
    }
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

  function env(g, t, peak, attack, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  function blip(freq, t0, dur, type, vol, dest) {
    if (!ctx) return null;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    env(g, t0, vol, 0.008, dur);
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
    g.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(dest || sfxBus);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }

  function noiseSweep(t0, dur, f0, f1, q, vol, type, dest) {
    if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = noise();
    const f = ctx.createBiquadFilter();
    f.type = type || 'bandpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = ctx.createGain();
    env(g, t0, vol, Math.min(0.02, dur * 0.2), dur);
    src.connect(f); f.connect(g); g.connect(dest || sfxBus);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }

  // ---- music voices -------------------------------------------------------
  // FM electric piano: a warm tine with a bell-like attack that decays into a sine body.
  function epianoNote(midi, t, dur, dest, vol = 0.11) {
    const f = mtf(midi);
    const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain();
    const g = ctx.createGain(), body = ctx.createOscillator(), bg = ctx.createGain();
    car.type = 'sine'; car.frequency.value = f;
    mod.type = 'sine'; mod.frequency.value = f * 2;
    mg.gain.setValueAtTime(f * 1.4, t);
    mg.gain.exponentialRampToValueAtTime(0.5, t + Math.min(0.36, dur));
    mod.connect(mg); mg.connect(car.frequency);
    body.type = 'sine'; body.frequency.value = f * 0.5;
    env(g, t, vol, 0.006, dur);
    env(bg, t, vol * 0.3, 0.01, dur * 0.7);
    car.connect(g); body.connect(bg); g.connect(dest); bg.connect(dest);
    car.start(t); mod.start(t); body.start(t);
    car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05); body.stop(t + dur + 0.05);
  }
  // Celesta / bell: a pure fundamental with an inharmonic sparkle partial.
  function bellNote(midi, t, dur, dest, vol = 0.13) {
    const f = mtf(midi);
    for (const [mul, amp, dec] of [[1, 1, dur], [2.76, 0.24, Math.min(0.45, dur)], [5.4, 0.08, 0.18]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * mul;
      env(g, t, vol * amp, 0.004, dec);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + dec + 0.04);
    }
  }
  // Warm string/pad: detuned triangles with a slow bow attack and a filter that opens gently.
  function warmNote(midi, t, dur, dest, vol = 0.065) {
    const f = mtf(midi);
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1600;
    env(g, t, vol, Math.min(0.22, dur * 0.3), dur);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.05);
    }
    lp.connect(g); g.connect(dest);
  }
  // Plucked string / pizzicato: a triangle with a crisp filtered snap.
  function pluckNote(midi, t, dur, dest, vol = 0.13) {
    const f = mtf(midi), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(7000, f * 9), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(250, f * 1.5), t + Math.min(0.3, dur));
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    env(g, t, vol, 0.005, Math.min(dur, 0.55));
    o.connect(lp); lp.connect(g); g.connect(dest);
    o.start(t); o.stop(t + Math.min(dur, 0.55) + 0.04);
  }
  // Marimba / wood bar: fundamental plus a short woody 4x overtone and a mallet tick.
  function marimbaNote(midi, t, dur, dest, vol = 0.14) {
    const f = mtf(midi);
    blip(f, t, Math.min(dur, 0.4), 'sine', vol, dest);
    blip(f * 4, t, 0.07, 'sine', vol * 0.22, dest);
    noiseHit(t, 0.015, 2400, 2, vol * 0.14, 'bandpass', dest);
  }
  // Brass-like lead: two saw/triangle oscillators through a filter with a punchy attack and light vibrato.
  function brassNote(midi, t, dur, dest, vol = 0.11) {
    const f = mtf(midi), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(Math.min(6000, f * 2), t);
    lp.frequency.exponentialRampToValueAtTime(Math.min(4200, f * 7), t + 0.05);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 3), t + dur);
    env(g, t, vol, 0.014, dur);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = f;
    o2.type = 'triangle'; o2.frequency.value = f * 1.003;
    const vib = ctx.createOscillator(), vg = ctx.createGain();
    vib.frequency.value = 5.5; vg.gain.value = f * 0.004;
    vib.connect(vg); vg.connect(o.frequency);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(dest);
    o.start(t); o2.start(t); vib.start(t);
    o.stop(t + dur + 0.04); o2.stop(t + dur + 0.04); vib.stop(t + dur + 0.04);
  }
  function voiceNote(voice, midi, t, dur, dest, vol) {
    if (voice === 'brass') brassNote(midi, t, dur, dest, vol);
    else if (voice === 'bell') bellNote(midi, t, dur, dest, vol);
    else if (voice === 'warm') warmNote(midi, t, dur, dest, vol);
    else if (voice === 'pluck') pluckNote(midi, t, dur, dest, vol);
    else if (voice === 'marimba') marimbaNote(midi, t, dur, dest, vol);
    else epianoNote(midi, t, dur, dest, vol);
  }
  function bassNote(midi, t, dur, dest) {
    const f = mtf(midi);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o2.type = 'triangle';
    o.frequency.setValueAtTime(f * 1.02, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    o2.frequency.value = f * 2;
    env(g, t, 0.16, 0.006, dur);
    o.connect(g); o2.connect(g); g.connect(dest);
    o.start(t); o2.start(t); o.stop(t + dur + 0.04); o2.stop(t + dur + 0.04);
  }

  // ---- drum kit ------------------------------------------------------------
  function kick(t, vol = 0.28) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.21);
    noiseHit(t, 0.012, 2600, 1, 0.04, 'highpass', musicGain);
  }
  function snare(t, vol = 0.14) {
    noiseHit(t, 0.12, 1900, 0.8, vol, 'bandpass', musicGain);
    blip(185, t, 0.075, 'triangle', vol * 0.5, musicGain);
  }
  function hat(t, vol = 0.055, open = false) {
    noiseHit(t, open ? 0.15 : 0.035, 8200, 0.9, vol, 'highpass', musicGain);
  }
  function rim(t, vol = 0.09) {
    blip(980, t, 0.03, 'square', vol * 0.5, musicGain);
    noiseHit(t, 0.025, 3200, 2, vol, 'bandpass', musicGain);
  }
  function tom(t, f = 150) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.16);
    g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.22);
  }
  function percussion(groove, step, t) {
    const b = step % 16;
    if (groove === 'jazz' || groove === 'bossa' || groove === 'soft') {
      if (b === 0 || b === 6 || (groove === 'jazz' && b === 10)) kick(t, groove === 'soft' ? 0.18 : 0.24);
      if (b === 4 || b === 12) (groove === 'soft' ? rim : snare)(t, groove === 'bossa' ? 0.09 : 0.12);
      if (b % 2 === 0) hat(t, groove === 'soft' ? 0.025 : 0.045);
      if (groove === 'bossa' && (b === 3 || b === 7 || b === 11 || b === 15)) rim(t, 0.05);
    } else if (groove === 'funk') {
      if (b === 0 || b === 3 || b === 8 || b === 10) kick(t, 0.27);
      if (b === 4 || b === 12) snare(t, 0.16);
      hat(t, b % 2 ? 0.032 : 0.065, b === 14);
      if (b === 7 || b === 15) rim(t, 0.06);
    } else if (groove === 'explore') {
      if (b === 0 || b === 8) kick(t, 0.2);
      if (b === 4 || b === 12) tom(t, b === 12 ? 130 : 190);
      if (b % 4 === 2) hat(t, 0.03);
    } else { // pop / hero
      if (b === 0 || b === 4 || b === 8 || b === 12) kick(t, groove === 'hero' ? 0.3 : 0.26);
      if (b === 4 || b === 12) snare(t, 0.15);
      hat(t, b % 2 ? 0.03 : 0.06, b === 14);
      if (groove === 'hero' && (b === 7 || b === 15)) tom(t, 160);
    }
  }

  function scheduleStep(tr, step, t) {
    const bar = Math.floor(step / 8) % 4;
    const bSection = mCycles % 2 === 1;
    const dest = musicGain;
    // Chord comping: a sustained warm bed on bar 1 plus syncopated stabs on off-beats.
    if (step % 8 === 0) {
      for (const c of tr.pads[bar]) voiceNote(tr.comp, c + 12, t, (60 / tr.bpm) * 7.2, dest, tr.comp === 'warm' ? 0.055 : 0.06);
    }
    if (step % 8 === 3 || step % 8 === 6) {
      for (const c of tr.pads[bar]) voiceNote(tr.comp, c + 12, t, (60 / tr.bpm) * 1.2, dest, 0.055);
    }
    const bassLine = (bSection && tr.bassB) ? tr.bassB : tr.bass;
    const b = bassLine ? bassLine[step] : (step % 4 === 0 ? tr.pads[bar][0] - 12 : 0);
    if (b) bassNote(b, t, (60 / tr.bpm / 2) * 0.9, dest);
    const melLine = (bSection && tr.melB) ? tr.melB : tr.mel;
    const m = melLine[step];
    if (m) voiceNote(tr.lead || tr.voice, m, t, (60 / tr.bpm / 2) * 1.7, dest, 0.125);
    if (tr.arp && tr.arp[step]) voiceNote(tr.voice, tr.arp[step], t, (60 / tr.bpm / 2) * 0.85, dest, 0.055);
    if (tr.perc !== 'none') percussion(tr.groove || tr.perc, step, t);
    // A turnaround fill at the end of the B section makes the A/B form audible.
    if (bSection && step === 30 && tr.perc !== 'none') { tom(t, 210); tom(t + 0.08, 170); }
  }

  function scheduler() {
    if (!ctx || !track || !mTimer) return;
    const stepS = 60 / track.bpm / 2;
    const swing = track.swing || 0;
    // The clock stands still while the context is suspended (the browser's autoplay gate, or a
    // backgrounded tab) but the scheduler keeps running. Without this the first thing the player
    // hears is the whole backlog dumped at once, or nothing at all if the notes were swallowed.
    if (mNext < ctx.currentTime - 0.2) mNext = ctx.currentTime + 0.02;
    while (mNext < ctx.currentTime + 0.13) {
      const swung = mStep % 2 ? mNext + stepS * swing : mNext;
      scheduleStep(track, mStep, swung);
      mStep = (mStep + 1) % LOOP;
      if (mStep === 0) mCycles++;
      mNext += stepS;
    }
  }

  function fadeMusic(to, secs) {
    if (!ctx || !musicGain) return;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.setValueAtTime(Math.max(0.0001, musicGain.gain.value), ctx.currentTime);
    musicGain.gain.linearRampToValueAtTime(to, ctx.currentTime + secs);
  }

  function setTrack(name) {
    const next = TRACKS[name] ? name : 'menu';
    if (next === trackName && mTimer) return;
    trackName = next;
    track = TRACKS[next];
    if (!ctx) return;
    mStep = 0;
    mNext = ctx.currentTime + 0.09;
    musicFilter.frequency.setTargetAtTime(track.lp, ctx.currentTime, 0.12);
    if (mTimer) {
      fadeMusic(0.0001, 0.08);
      setTimeout(() => { if (mTimer && enabled && wanted && ctx) fadeMusic(0.9, 0.4); }, 100);
    }
  }

  function startMusic(name) {
    if (!enabled) return;
    wanted = true;
    ensure();
    if (!ctx) return;
    setTrack(name || trackName || 'menu');
    if (mTimer) {
      if (ctx.state === 'running') fadeMusic(0.9, 0.25);
      return;
    }
    mCycles = 0;
    mNext = ctx.currentTime + 0.06;
    mTimer = setInterval(scheduler, 25);
    fadeMusic(0.9, 0.4);
  }

  function stopMusic() {
    wanted = false;
    if (mTimer) { clearInterval(mTimer); mTimer = null; }
    fadeMusic(0.0001, 0.25);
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
        noiseSweep(t, 0.05, 2600, 1500, 1.5, 0.10, 'bandpass', bus);
        noiseHit(t + 0.02, 0.03, 1800, 1, 0.06, 'bandpass', bus);
        break;
      case 'rub':
        noiseSweep(t, 0.09, 1100, 500, 0.8, 0.10, 'lowpass', bus);
        break;
      case 'step':
        blip(170 + Math.random() * 40, t, 0.045, 'sine', 0.055, bus);
        noiseHit(t, 0.02, 900, 1, 0.025, 'bandpass', bus);
        break;
      case 'tap':
        blip(660, t, 0.06, 'triangle', 0.09, uiBus);
        break;
      case 'ui_move':
        blip(540, t, 0.045, 'triangle', 0.06, uiBus);
        break;
      case 'ui_select':
        blip(660, t, 0.07, 'triangle', 0.09, uiBus);
        blip(990, t + 0.055, 0.11, 'sine', 0.06, uiBus);
        break;
      case 'pop': {
        const b = blip(720, t, 0.13, 'sine', 0.17, bus);
        if (b) b.o.frequency.exponentialRampToValueAtTime(280, t + 0.13);
        break;
      }
      case 'plate':
      case 'button':
        blip(880, t, 0.16, 'sine', 0.13, bus);
        blip(1320, t + 0.02, 0.18, 'sine', 0.08, bus);
        break;
      case 'gate':
        blip(523, t, 0.13, 'triangle', 0.13, bus);
        blip(784, t + 0.07, 0.16, 'triangle', 0.11, bus);
        break;
      case 'empty': {
        const b = blip(160, t, 0.18, 'square', 0.09, bus);
        if (b) b.o.frequency.setValueAtTime(110, t + 0.18);
        break;
      }
      case 'chime':
        blip(784, t, 0.22, 'sine', 0.12, bus);
        blip(1175, t + 0.02, 0.22, 'sine', 0.07, bus);
        break;
      case 'collect':
        [784, 988, 1175].forEach((f, i) => blip(f, t + i * 0.07, 0.2, 'sine', 0.1, bus));
        break;
      case 'paper':
        noiseSweep(t, 0.22, 1600, 500, 0.8, 0.08, 'bandpass', bus);
        break;
      case 'sharpen':
        noiseSweep(t, 0.4, 900, 3200, 2.5, 0.07, 'bandpass', bus);
        for (let i = 0; i < 4; i++) noiseHit(t + 0.08 + i * 0.07, 0.02, 4000, 1, 0.05, 'highpass', bus);
        break;
      case 'graphite':
        noiseSweep(t, 0.3, 3000, 1800, 1.2, 0.05, 'bandpass', bus);
        break;
      case 'crayon':
        for (let i = 0; i < 5; i++) noiseHit(t + i * 0.05, 0.05, 1100 + (i % 2) * 300, 2.2, 0.05, 'bandpass', bus);
        break;
      case 'stretch': {
        const b = blip(220, t, 0.3, 'sawtooth', 0.04, bus);
        if (b) b.o.frequency.exponentialRampToValueAtTime(520, t + 0.3);
        break;
      }
      case 'tear':
        noiseSweep(t, 0.26, 4000, 500, 0.6, 0.12, 'bandpass', bus);
        noiseHit(t + 0.2, 0.05, 300, 0.7, 0.08, 'lowpass', bus);
        break;
      case 'react': {
        const b = blip(440, t, 0.14, 'triangle', 0.10, bus);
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
          blip(f, t + tt[i], 0.32, 'triangle', 0.14, bus);
          blip(f * 2, t + tt[i], 0.22, 'sine', 0.05, bus);
        });
        for (let i = 0; i < 5; i++) noiseHit(t + 0.42 + i * 0.05, 0.05, 3200, 1, 0.05, 'highpass', bus);
        break;
      }
      default: break;
    }
  }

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
  // Called from a user gesture so the browser allows audio to start. If music was requested
  // before the gesture was allowed, start it now.
  // Plays a short phrase straight into one bus. 'music' exercises the whole music chain (gain, filter,
  // bus), which is the only way to tell a broken route from a track that never started.
  function testBus(bus) {
    const dest = bus === 'music' ? null : bus === 'sfx' ? sfxBus : bus === 'ui' ? uiBus : null;
    if (bus === 'music') { ensure(); if (!ctx || !musicGain) return false; fadeMusic(0.9, 0.05); }
    else { ensure(); if (!ctx || !dest) return false; }
    const target = bus === 'music' ? musicGain : dest;
    const t0 = ctx.currentTime + 0.04;
    [72, 76, 79, 84].forEach((n, i) => voiceNote('bell', n, t0 + i * 0.17, 0.6, target, 0.55));
    return true;
  }

  function unlock() {
    ensure();
    if (wanted && enabled && ctx && ctx.state === 'running' && !mTimer) startMusic(trackName || 'menu');
  }

  return {
    init, setEnabled, setVolume, getVolumes, testBus, unlock, setTrack, startMusic, stopMusic, sfx,
    get enabled() { return enabled; }, get track() { return trackName; }, get playing() { return !!mTimer; },
    // True only when the browser lets the audio context run; browsers hold it silent until a press on that page.
    get running() { return !!ctx && ctx.state === 'running'; },
  };
})();

export { audio };
