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
// Estimated synthesis load of each track, in oscillator starts per second of music. It reads the
// same track data and the same voice weights the scheduler uses, so a track that becomes heavy
// again (a dense comp, a busy groove on a fast tempo) fails the load test instead of stuttering.
const COMP_COST = 3;   // a comp chord hit costs the pads of one beat
const DRUM_COST = { kick: 2, snare: 2, hat: 2, rim: 2, tom: 1 };
function drumHits(groove, tr) {
  const hits = { count: 0 };
  const add = (kind, n) => { hits.count += n * (DRUM_COST[kind] || 1); };
  const bars = 2; // one loop is two bars of 16 sixteenth-feel steps
  for (let b = 0; b < 16; b++) {
    if (groove === 'jazz' || groove === 'bossa' || groove === 'soft') {
      if (b === 0 || b === 6 || (groove === 'jazz' && b === 10)) add('kick', 1);
      if (b === 4 || b === 12) add(groove === 'soft' ? 'rim' : 'snare', 1);
      if (b % 2 === 0) add('hat', 1);
      if (groove === 'bossa' && (b === 3 || b === 7 || b === 11 || b === 15)) add('rim', 1);
    } else if (groove === 'funk') {
      if (b === 0 || b === 3 || b === 8 || b === 10) add('kick', 1);
      if (b === 4 || b === 12) add('snare', 1);
      add('hat', 1);
      if (b === 7 || b === 15) add('rim', 1);
    } else if (groove === 'explore') {
      if (b === 0 || b === 8) add('kick', 1);
      if (b === 4 || b === 12) add('tom', 1);
      if (b % 4 === 2) add('hat', 1);
    } else {
      if (b === 0 || (groove === 'hero' && b === 8)) add('kick', 1);
      if (b === 4 || b === 12) add('snare', 1);
      if (b % 4 === 2) add('hat', 1);
      if (groove === 'hero' && (b === 7 || b === 15)) add('tom', 1);
    }
  }
  return hits.count * bars;
}
export function trackLoad(name) {
  const tr = TRACKS[name];
  if (!tr) return null;
  const loopNotes = (line) => (line ? line.filter(Boolean).length : 0);
  const comp = VOICE_COST[tr.comp] || 2;
  const lead = VOICE_COST[tr.lead || tr.voice] || 2;
  const arp = 1;   // the arpeggio plays on the light plucked voice
  // Seconds for one full 32-step loop (A and B sections together): 32 eighth-steps.
  const seconds = (60 / tr.bpm / 2) * 32;
  // One 32-step loop (4 bars): an A or B melody, four sustained pad chords, eight stabs, bass, drums.
  const melAvg = (loopNotes(tr.mel) + loopNotes(tr.melB || tr.mel)) / 2;
  const bassAvg = (loopNotes(tr.bass) + loopNotes(tr.bassB || tr.bass)) / 2;
  const padNotesPerLoop = 4 * (4 + 2);       // 4 bars x (4 sustained notes + one 2-note stab), 1 osc each
  const oscPerLoop = melAvg * lead + bassAvg + padNotesPerLoop
    + (tr.arp ? loopNotes(tr.arp) * 2 * arp : 0) + drumHits(tr.groove || tr.perc, tr);
  return { seconds, oscPerLoop, oscPerSecond: +(oscPerLoop / seconds).toFixed(1) };
}
export const SFX_NAMES = [
  'draw', 'rub', 'step', 'tap', 'pop', 'plate', 'gate', 'empty', 'chime', 'death', 'clear',
  'paper', 'sharpen', 'graphite', 'crayon', 'stretch', 'tear', 'button', 'collect', 'react',
  'victory', 'defeat', 'ui_move', 'ui_select',
  // §6.4: the cartoon effects. Every one is synthesised here; nothing is loaded.
  'boing', 'slide_whistle', 'clock_tick', 'train', 'gasp', 'applause', 'splat', 'projector',
];
const UI_SFX = new Set(['tap', 'ui_move', 'ui_select']);
// Oscillators each voice starts per note; trackLoad() and the synth both use this table.
const VOICE_COST = { bell: 2, epiano: 1, pluck: 1, marimba: 1, warm: 2, brass: 1 };

// Track data. 32 steps = two bars of eighth notes (a phrase); `melB` / `bassB` give the loop a
// contrasting B section so the score unfolds like a real game track instead of repeating one bar.
// `groove` picks a drum kit pattern; `swing` delays off-beats for a light, nimble feel.
const TRACKS = {
  // Title / desk overture: a bright, bouncy stationery-pop theme (C major). The hook is a
  // glockenspiel-and-marimba tune over a walking bass and a crisp pop kit: cheerful, light and
  // easy to remember after one loop, the way a console title theme should be.
  menu: {
    bpm: 122, lp: 3800, voice: 'bell', perc: 'pop', groove: 'pop', swing: 0.05, lead: 'marimba', comp: 'epiano',
    pads: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]],
    mel: [76, 0, 79, 0, 81, 0, 79, 76,   74, 0, 72, 0, 69, 0, 72, 0,
          77, 0, 76, 0, 74, 0, 72, 69,   71, 0, 72, 0, 74, 0, 0, 0],
    melB: [84, 0, 83, 81, 79, 0, 76, 0,   72, 0, 74, 0, 77, 0, 79, 0,
           81, 0, 79, 77, 76, 0, 72, 0,   74, 0, 71, 67, 72, 0, 0, 0],
    bass: [36, 0, 43, 0, 40, 0, 43, 0,   33, 0, 40, 0, 36, 0, 40, 0,
           38, 0, 45, 0, 41, 0, 45, 0,   43, 0, 38, 0, 36, 0, 43, 0],
    arp: [0, 72, 0, 76, 0, 79, 0, 76, 0, 69, 0, 72, 0, 76, 0, 72,
          0, 74, 0, 77, 0, 81, 0, 77, 0, 71, 0, 74, 0, 79, 0, 74],
  },
  // I The First Pass: clean ruled paper, G major, marimba and bright brass, paper-tick kit.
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
  // II Marginalia: D dorian, celesta over plucked strings, brushed page turns.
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
  // III The Struck Page: A minor, dry struck paper, muted brass stabs, clockwork bass.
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
  // IV The Red Pen: F major played too politely, bells over typewriter keys.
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
  // V Rewrite: E dorian, warm strings and celesta over pasted slips and tape hiss.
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
  // VI Final Proof: B-flat major, almost everything taken away, one line left.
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

const DEFAULT_VOLUMES = { music: 0.88, sfx: 0.72, ui: 0.8 };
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
      master = ctx.createGain(); master.gain.value = 0.95;
      comp = ctx.createDynamicsCompressor();
      // A gentle limiter, not a duck: SFX used to squash the score into silence.
      comp.threshold.value = -18; comp.knee.value = 18; comp.ratio.value = 2.4;
      comp.attack.value = 0.008; comp.release.value = 0.22;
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
      const reopen = () => { if (wanted && enabled && mTimer && ctx.state === 'running') fadeMusic(1, 0.35); };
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

  // ---- stationery voices ---------------------------------------------------
  // The effects are not game bleeps; each one is a friction sound of paper, graphite, rubber, wood
  // or wire (docs/THEME.md §5). They are built from noise and short bodies, never from melodies.
  function thock(t0, freq, dur, vol, dest) {
    if (!ctx) return;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 1.7, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.82), t0 + dur * 0.65);
    env(g, t0, vol, 0.004, dur);
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t0); o.stop(t0 + dur + 0.03);
    noiseHit(t0, Math.min(0.05, Math.max(0.012, dur * 0.35)), Math.max(120, freq * 3.2), 0.7, vol * 0.45, 'lowpass', dest);
  }

  // Graphite or chalk dragging on paper: grains of filtered noise, never a tone.
  function scratch(t0, dur, vol, dest, bright = 2400) {
    if (!ctx) return;
    const grains = Math.max(3, Math.round(dur / 0.02));
    for (let i = 0; i < grains; i++) {
      const at = t0 + (i / grains) * dur + Math.random() * 0.008;
      const v = vol * (0.45 + Math.random() * 0.75);
      noiseHit(at, 0.012 + Math.random() * 0.014, bright * (0.8 + Math.random() * 0.55), 2.6, v, 'bandpass', dest);
    }
  }

  // Rubber dragged across fibres: a soft, wide, low friction with no attack.
  function rubNoise(t0, dur, vol, dest) {
    if (!ctx) return;
    noiseSweep(t0, dur, 1400, 480, 0.7, vol, 'lowpass', dest);
    noiseSweep(t0 + dur * 0.28, dur * 0.72, 760, 320, 0.9, vol * 0.6, 'lowpass', dest);
    for (let i = 0; i < 4; i++) {
      noiseHit(t0 + dur * (0.15 + i * 0.2), 0.02, 2200 + Math.random() * 900, 3.2, vol * 0.2, 'bandpass', dest);
    }
  }

  // A paper clip biting: a metal tick, then the wire's ring.
  function snap(t0, vol, dest, pitch = 3200) {
    if (!ctx) return;
    noiseHit(t0, 0.012, 5400, 1.2, vol * 0.8, 'highpass', dest);
    const b = blip(pitch, t0, 0.12, 'sine', vol * 0.45, dest);
    if (b) b.o.frequency.exponentialRampToValueAtTime(pitch * 0.58, t0 + 0.12);
    noiseHit(t0 + 0.015, 0.05, 1900, 1.7, vol * 0.22, 'bandpass', dest);
  }

  // A page turning: a swish of paper with a soft landing on the desk.
  function pageTurn(t0, dur, vol, dest) {
    if (!ctx) return;
    noiseSweep(t0, dur, 480, 2700, 0.85, vol, 'bandpass', dest);
    noiseSweep(t0 + dur * 0.45, dur * 0.55, 2500, 850, 0.85, vol * 0.45, 'bandpass', dest);
    noiseHit(t0 + dur * 0.9, 0.06, 380, 0.8, vol * 0.35, 'lowpass', dest);
  }

  // ---- music voices -------------------------------------------------------
  // Every voice is kept light on purpose: an old TV browser creates every oscillator on the main
  // thread, so a note that needs five nodes per chord tone turns the menu and world 1 into a
  // stutter. One or two oscillators per note, no per-note noise source, no FM chains.
  // Light pad tone: one soft triangle with a slow attack, used for the sustained chords and stabs.
  function padNote(midi, t, dur, dest, vol = 0.06) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = mtf(midi);
    env(g, t, vol, Math.min(0.18, dur * 0.25), dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.04);
  }
  // Electric piano: one warm triangle tine with a rounded attack.
  function epianoNote(midi, t, dur, dest, vol = 0.11) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = mtf(midi);
    env(g, t, vol, 0.008, dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  // Celesta / bell: a pure fundamental with one inharmonic sparkle partial.
  function bellNote(midi, t, dur, dest, vol = 0.13) {
    const f = mtf(midi);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    env(g, t, vol, 0.004, dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.04);
    const dec = Math.min(0.4, dur);
    const o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o2.type = 'sine'; o2.frequency.value = f * 2.76;
    env(g2, t, vol * 0.22, 0.004, dec);
    o2.connect(g2); g2.connect(dest); o2.start(t); o2.stop(t + dec + 0.04);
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
  // Marimba / wood bar: one bright sine bar with a quick mallet attack.
  function marimbaNote(midi, t, dur, dest, vol = 0.14) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = mtf(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol * 1.25), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(dur, 0.4));
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + Math.min(dur, 0.4) + 0.04);
  }
  // Brass-like lead: one saw through a filter that opens on the attack and settles into the note.
  function brassNote(midi, t, dur, dest, vol = 0.12) {
    const f = mtf(midi), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(Math.min(6000, f * 2), t);
    lp.frequency.exponentialRampToValueAtTime(Math.min(4200, f * 7), t + 0.05);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 3), t + dur);
    env(g, t, vol, 0.014, dur);
    const o = ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = f;
    o.connect(lp); lp.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.04);
  }
  function voiceNote(voice, midi, t, dur, dest, vol) {
    if (voice === 'brass') brassNote(midi, t, dur, dest, vol);
    else if (voice === 'bell') bellNote(midi, t, dur, dest, vol);
    else if (voice === 'warm') warmNote(midi, t, dur, dest, vol);
    else if (voice === 'pluck') pluckNote(midi, t, dur, dest, vol);
    else if (voice === 'marimba') marimbaNote(midi, t, dur, dest, vol);
    else epianoNote(midi, t, dur, dest, vol);
  }
  // One round sine bass note: a small pitch drop for the pluck, then a steady low body.
  function bassNote(midi, t, dur, dest) {
    const f = mtf(midi);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 1.04, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.035);
    env(g, t, 0.3, 0.006, dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.04);
  }

  // ---- drum kit ------------------------------------------------------------
  function kick(t, vol = 0.32) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.21);
    noiseHit(t, 0.012, 2600, 1, 0.04, 'highpass', musicGain);
  }
  function snare(t, vol = 0.17) {
    noiseHit(t, 0.12, 1900, 0.8, vol, 'bandpass', musicGain);
    blip(185, t, 0.075, 'triangle', vol * 0.5, musicGain);
  }
  function hat(t, vol = 0.06, open = false) {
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
      // A lighter four-on-the-floor with off-beat hats only: the menu and world 1 use this kit, and
      // a hat on every step kept an old TV browser busy for no musical gain.
      if (b === 0 || (groove === 'hero' && b === 8)) kick(t, groove === 'hero' ? 0.3 : 0.26);
      if (b === 4 || b === 12) snare(t, 0.15);
      if (b % 4 === 2) hat(t, b === 14 ? 0.06 : 0.045, b === 14);
      if (groove === 'hero' && (b === 7 || b === 15)) tom(t, 160);
    }
  }

  // 0 = still page, 1 = the busiest the level ever gets (§62).
  let intensity = 0.5;
  let intensityTarget = 0.5;
  function setIntensity(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    intensityTarget = Math.max(0, Math.min(1, n));
  }

  // One step of the score. Kept lean: the old menu and world 1 tracks built five nodes for every
  // chord stab and an extra noise source for every marimba note, which is what stuttered on TV.
  function scheduleStep(tr, step, t) {
    notesScheduled++;
    const bar = Math.floor(step / 8) % 4;
    const bSection = mCycles % 2 === 1;
    const dest = musicGain;
    const loud = intensity;
    const chord = tr.pads[bar];
    const beat = 60 / tr.bpm / 2;
    // Chord comping: one light sustained pad chord per bar and a single two-note stab an octave
    // up. One triangle per pad note keeps every track inside the old TV browser's budget.
    if (step % 8 === 0) {
      for (const c of chord) padNote(c + 12, t, (60 / tr.bpm) * 7.2, dest, tr.comp === 'warm' ? 0.115 : 0.1);
    }
    if (step % 8 === 6) {
      padNote(chord[1] + 12, t, beat * 1.2, dest, 0.085);
      padNote(chord[2] + 12, t, beat * 1.2, dest, 0.085);
    }
    const bassLine = (bSection && tr.bassB) ? tr.bassB : tr.bass;
    const b = bassLine ? bassLine[step] : (step % 4 === 0 ? chord[0] - 12 : 0);
    if (b) bassNote(b, t, beat * 0.9, dest);
    const melLine = (bSection && tr.melB) ? tr.melB : tr.mel;
    const m = melLine[step];
    if (m) voiceNote(tr.lead || tr.voice, m, t, beat * 1.7, dest, 0.22 + 0.1 * loud);
    if (tr.arp && tr.arp[step]) pluckNote(tr.arp[step], t, beat * 0.85, dest, 0.1);
    // Layers come and go with the action: no hats on a still page, the groove only once it wakes up.
    if (tr.perc !== 'none' && (loud > 0.28 || step % 4 === 0)) percussion(tr.groove || tr.perc, step, t);
    if (loud > 0.8 && step % 8 === 6) rim(t, 0.07);
    // A turnaround fill at the end of the B section makes the A/B form audible.
    if (bSection && step === 30 && tr.perc !== 'none') { tom(t, 210); tom(t + 0.08, 170); }
  }

  function scheduler() {
    if (!ctx || !track || !mTimer) return;
    // A hidden tab or a suspended context gets no notes: the clock is parked just ahead of now so
    // the music picks up cleanly from the next step when the TV is visible (or resumed) again.
    const hidden = typeof document !== 'undefined' && document.hidden;
    if (hidden) {
      mNext = Math.max(mNext, ctx.currentTime + 0.05);
      return;
    }
    if (ctx.state !== 'running') {
      // The browser can park the context by itself (screen dim, focus change). Ask it to resume
      // and keep the clock just ahead so the music continues instead of stopping for good.
      try { ensure(); } catch (e) { /* ignore */ }
      mNext = Math.max(mNext, ctx.currentTime + 0.05);
      return;
    }
    if (Math.abs(intensityTarget - intensity) > 0.005) {
      intensity += (intensityTarget - intensity) * 0.18;
      if (musicFilter) musicFilter.frequency.setTargetAtTime(track.lp * (0.65 + 0.55 * intensity), ctx.currentTime, 0.25);
    }
    const stepS = 60 / track.bpm / 2;
    const swing = track.swing || 0;
    // The clock stands still while the context is suspended (the browser's autoplay gate, or a
    // backgrounded tab) but the scheduler keeps running. Without this the first thing the player
    // hears is the whole backlog dumped at once, or nothing at all if the notes were swallowed.
    if (mNext < ctx.currentTime - 0.2) mNext = ctx.currentTime + 0.02;
    // A long scheduling horizon hides timer stalls on TV browsers under load: 0.8 s of notes are
    // placed ahead, so a dropped timer tick never leaves a gap in the beat.
    while (mNext < ctx.currentTime + 0.8) {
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

  let trackFadeTimer = null;
  function setTrack(name) {
    const next = TRACKS[name] ? name : 'menu';
    if (next === trackName && mTimer) return;
    trackName = next;
    track = TRACKS[next];
    if (!ctx) return;
    mStep = 0;
    mNext = ctx.currentTime + 0.09;
    if (musicFilter) musicFilter.frequency.setTargetAtTime(track.lp, ctx.currentTime, 0.12);
    if (mTimer) {
      if (trackFadeTimer) { clearTimeout(trackFadeTimer); trackFadeTimer = null; }
      fadeMusic(0.0001, 0.08);
      trackFadeTimer = setTimeout(() => { trackFadeTimer = null; if (mTimer && enabled && wanted && ctx) fadeMusic(1, 0.4); }, 100);
    }
  }
  // Coming back to a visible TV after the browser parked the music: pick the tune up again.
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && ctx && wanted && enabled && mTimer) {
        if (ctx.state !== 'running') { try { ensure(); } catch (e) { /* ignore */ } }
        if (ctx.state === 'running') { mNext = ctx.currentTime + 0.05; fadeMusic(1, 0.3); }
      }
    });
  }
  // A tap or key press is a guaranteed way to wake a parked audio context.
  if (typeof document !== 'undefined' && document.addEventListener) {
    const wake = () => {
      if (!ctx) return;
      if (ctx.state === 'suspended') { try { ensure(); } catch (e) { /* ignore */ } }
    };
    document.addEventListener('pointerdown', wake, { passive: true });
    document.addEventListener('keydown', wake);
  }

  function startMusic(name) {
    if (!enabled) return;
    wanted = true;
    ensure();
    if (!ctx) return;
    setTrack(name || trackName || 'menu');
    if (mTimer) {
      if (ctx.state === 'running') fadeMusic(1, 0.25);
      return;
    }
    mCycles = 0;
    mNext = ctx.currentTime + 0.06;
    // 30 ms: 33 wake-ups a second instead of 50, with the 0.8 s horizon keeping the beat full.
    mTimer = setInterval(scheduler, 30);
    fadeMusic(1, 0.4);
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
        // Graphite touching down and dragging.
        scratch(t, 0.06, 0.10, bus, 2600);
        break;
      case 'rub':
        rubNoise(t, 0.12, 0.11, bus);
        break;
      case 'step':
        thock(t, 150 + Math.random() * 30, 0.05, 0.05, bus);
        break;
      case 'tap':
        thock(t, 240, 0.06, 0.10, uiBus);
        break;
      case 'ui_move':
        thock(t, 300, 0.04, 0.05, uiBus);
        break;
      case 'ui_select':
        thock(t, 210, 0.07, 0.10, uiBus);
        noiseHit(t + 0.01, 0.02, 3200, 2.2, 0.03, 'highpass', uiBus);
        break;
      case 'pop':
        // Paper letting go: a tick and a tiny body.
        thock(t, 330, 0.08, 0.12, bus);
        noiseHit(t, 0.02, 2600, 1.4, 0.06, 'bandpass', bus);
        break;
      case 'plate':
      case 'button':
        // A stamp coming down on the page.
        thock(t, 95, 0.17, 0.15, bus);
        noiseHit(t + 0.004, 0.035, 2200, 0.9, 0.05, 'bandpass', bus);
        break;
      case 'gate':
        snap(t, 0.13, bus);
        break;
      case 'empty': {
        // Nothing left on the nib: a dry rasp.
        scratch(t, 0.11, 0.05, bus, 1400);
        thock(t + 0.03, 120, 0.09, 0.05, bus);
        break;
      }
      // ---- §6.4: the eight cartoon effects, all built from the same primitives.
      case 'boing': {
        // A spring letting go: pitch drops, then wobbles back up.
        const b = blip(320, t, 0.42, 'triangle', 0.06, bus);
        if (b) {
          b.o.frequency.setValueAtTime(320, t);
          b.o.frequency.exponentialRampToValueAtTime(120, t + 0.09);
          b.o.frequency.exponentialRampToValueAtTime(260, t + 0.24);
          b.o.frequency.exponentialRampToValueAtTime(150, t + 0.42);
        }
        noiseHit(t, 0.03, 900, 1.2, 0.04, 'bandpass', bus);
        break;
      }
      case 'slide_whistle': {
        // Up the scale and back down: the oldest gag in the book.
        const w = blip(520, t, 0.5, 'sine', 0.05, bus);
        if (w) {
          w.o.frequency.setValueAtTime(520, t);
          w.o.frequency.exponentialRampToValueAtTime(1450, t + 0.26);
          w.o.frequency.exponentialRampToValueAtTime(430, t + 0.5);
        }
        noiseSweep(t, 0.5, 1800, 1200, 2.4, 0.012, 'bandpass', bus);
        break;
      }
      case 'clock_tick': {
        // Two ticks, a second apart in feel but tight enough for a frame.
        thock(t, 1400, 0.03, 0.05, bus);
        noiseHit(t + 0.004, 0.01, 5200, 3.0, 0.03, 'highpass', bus);
        thock(t + 0.16, 1100, 0.03, 0.04, bus);
        break;
      }
      case 'train': {
        // Chuffs on the beat, then a two-note whistle over the top.
        for (let i = 0; i < 6; i++) {
          noiseHit(t + i * 0.11, 0.05, 700 - i * 40, 0.9, 0.05, 'lowpass', bus);
          thock(t + i * 0.11, 90, 0.06, 0.04, bus);
        }
        const h = blip(700, t + 0.12, 0.34, 'sine', 0.035, bus);
        if (h) { h.o.frequency.setValueAtTime(700, t + 0.12); h.o.frequency.setValueAtTime(940, t + 0.24); }
        break;
      }
      case 'gasp': {
        // The audience drawing breath: a noise swell that opens up and cuts off.
        noiseSweep(t, 0.34, 600, 2600, 1.1, 0.09, 'bandpass', bus);
        noiseHit(t + 0.3, 0.06, 1200, 0.8, 0.04, 'lowpass', bus);
        break;
      }
      case 'applause': {
        // Many hands, never in time: twenty short claps with a soft body under them.
        for (let i = 0; i < 20; i++) {
          const at = t + i * 0.035 + Math.random() * 0.02;
          noiseHit(at, 0.02, 2000 + Math.random() * 1800, 1.6, 0.022 + Math.random() * 0.02, 'bandpass', bus);
        }
        noiseSweep(t, 0.7, 3000, 900, 0.7, 0.02, 'lowpass', bus);
        break;
      }
      case 'splat': {
        // Something wet hitting the lens.
        noiseSweep(t, 0.18, 2600, 300, 0.6, 0.11, 'lowpass', bus);
        thock(t, 80, 0.22, 0.08, bus);
        for (let i = 0; i < 4; i++) noiseHit(t + 0.12 + i * 0.09, 0.05, 500 + i * 120, 1.4, 0.04, 'lowpass', bus);
        break;
      }
      case 'projector': {
        // The gate rattling at 24 frames a second, with a motor under it.
        for (let i = 0; i < 12; i++) {
          noiseHit(t + i * (1 / 24), 0.008, 4200, 2.4, 0.018, 'highpass', bus);
        }
        const m = blip(120, t, 0.5, 'sawtooth', 0.012, bus);
        if (m) m.o.frequency.setValueAtTime(118, t);
        break;
      }
      case 'chime': {
        // Detuned music box, the only pitched sound the world allows itself.
        blip(1046, t, 0.34, 'sine', 0.055, bus);
        blip(2890, t, 0.16, 'sine', 0.018, bus);
        break;
      }
      case 'collect':
        pageTurn(t, 0.2, 0.06, bus);
        blip(880, t + 0.07, 0.26, 'sine', 0.05, bus);
        thock(t + 0.06, 280, 0.08, 0.04, bus);
        break;
      case 'paper':
        pageTurn(t, 0.24, 0.08, bus);
        break;
      case 'sharpen':
        // Wood being cut away: a longer scratch that brightens as the blade bites.
        scratch(t, 0.42, 0.075, bus, 1600);
        scratch(t + 0.16, 0.26, 0.06, bus, 3000);
        break;
      case 'graphite':
        scratch(t, 0.3, 0.07, bus, 2500);
        break;
      case 'crayon':
        // Wax on paper is duller and breaks up more than graphite.
        scratch(t, 0.34, 0.075, bus, 1150);
        break;
      case 'stretch': {
        // A rubber band pulled: the one effect that is a glide, because rubber is a pitch.
        const b = blip(210, t, 0.28, 'sawtooth', 0.035, bus);
        if (b) b.o.frequency.exponentialRampToValueAtTime(520, t + 0.28);
        noiseHit(t, 0.03, 1400, 1.2, 0.02, 'bandpass', bus);
        break;
      }
      case 'tear':
        // Fibres giving way in a jagged line.
        noiseSweep(t, 0.24, 4200, 700, 0.9, 0.09, 'bandpass', bus);
        for (let i = 0; i < 5; i++) noiseHit(t + i * 0.04 + Math.random() * 0.02, 0.03, 1800 + Math.random() * 2200, 2.4, 0.05, 'bandpass', bus);
        noiseHit(t + 0.2, 0.06, 320, 0.7, 0.06, 'lowpass', bus);
        break;
      case 'react':
        noiseHit(t, 0.02, 2100, 2.2, 0.05, 'bandpass', bus);
        thock(t + 0.01, 270, 0.05, 0.04, bus);
        break;
      case 'death':
      case 'defeat': {
        // The page crumpling around you.
        for (let i = 0; i < 6; i++) {
          noiseHit(t + i * 0.045, 0.06, 2600 - i * 300, 2.0, 0.06, 'bandpass', bus);
        }
        thock(t, 110, 0.5, 0.08, bus);
        const sink = blip(180, t + 0.06, 0.4, 'triangle', 0.05, bus);
        if (sink) sink.o.frequency.exponentialRampToValueAtTime(70, t + 0.46);
        break;
      }
      case 'clear':
      case 'victory': {
        // The revision lands: a page turn, then three warm strokes of a marimba.
        pageTurn(t, 0.26, 0.07, bus);
        [0, 0.1, 0.2].forEach((d, i) => {
          const f = [523, 659, 784][i];
          const b = blip(f, t + 0.08 + d, 0.42, 'sine', 0.075, bus);
          blip(f * 4, t + 0.08 + d, 0.1, 'sine', 0.012, bus);
          if (b) b.o.frequency.exponentialRampToValueAtTime(f * 0.995, t + 0.5 + d);
        });
        noiseHit(t + 0.44, 0.07, 500, 0.8, 0.04, 'lowpass', bus);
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
    if (bus === 'music') { ensure(); if (!ctx || !musicGain) return false; fadeMusic(1, 0.05); }
    else { ensure(); if (!ctx || !dest) return false; }
    const target = bus === 'music' ? musicGain : dest;
    const t0 = ctx.currentTime + 0.04;
    [72, 76, 79, 84].forEach((n, i) => voiceNote('bell', n, t0 + i * 0.17, 0.6, target, 0.55));
    return true;
  }

  function unlock() {
    ensure();
    if (!ctx || !enabled) return;
    if (wanted) {
      if (!mTimer) startMusic(trackName || 'menu');
      else if (ctx.state === 'running') fadeMusic(1, 0.35);
    }
  }

  // Every gain in the chain, plus what the scheduler has done. This is what the dev overlay prints
  // and what the chain test asserts on: a silent TV is diagnosable instead of mysterious.
  let notesScheduled = 0;
  function diagnose() {
    const d = {
      context: ctx ? ctx.state : 'none',
      enabled, wanted,
      playing: !!mTimer,
      track: trackName || '-',
      musicGain: musicGain ? +musicGain.gain.value.toFixed(3) : null,
      musicBus: musicBus ? +musicBus.gain.value.toFixed(3) : null,
      filter: musicFilter ? Math.round(musicFilter.frequency.value) : null,
      master: master ? +master.gain.value.toFixed(3) : null,
      volume: volumes.music,
      notes: notesScheduled,
      intensity: +intensity.toFixed(2),
      time: ctx ? +ctx.currentTime.toFixed(2) : 0,
    };
    d.lines = [
      `audio ctx=${d.context} enabled=${d.enabled} wanted=${d.wanted} playing=${d.playing}`,
      `track=${d.track} notes=${d.notes} intensity=${d.intensity} t=${d.time}`,
      `gate=${d.musicGain} bus=${d.musicBus} vol=${d.volume} lp=${d.filter}`,
      `master=${d.master}`,
    ];
    return d;
  }

  return {
    diagnose,
    init, setEnabled, setVolume, getVolumes, testBus, unlock, setTrack, startMusic, stopMusic, sfx, setIntensity,
    get enabled() { return enabled; }, get track() { return trackName; }, get playing() { return !!mTimer; },
    // True only when the browser lets the audio context run; browsers hold it silent until a press on that page.
    get running() { return !!ctx && ctx.state === 'running'; },
  };
})();

export { audio };
