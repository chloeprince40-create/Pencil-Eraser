// tests/audio-chain.test.mjs — can the music actually make a sound?
//
// Static checks on TRACKS cannot tell a broken route from a track that never started. This test
// builds a small recording AudioContext, runs the real audio manager through it and measures the
// music chain the way a listener hears it: is the gate open, and does anything reach it?
import { test } from 'node:test';
import assert from 'node:assert/strict';

function makeParam(value = 0, log) {
  return {
    value,
    setValueAtTime(v, t) { this.value = v; log.push(['set', v, t]); return this; },
    linearRampToValueAtTime(v, t) { this.value = v; log.push(['ramp', v, t]); return this; },
    exponentialRampToValueAtTime(v, t) { this.value = v; log.push(['exp', v, t]); return this; },
    setTargetAtTime(v, t, k) { this.value = v; log.push(['target', v, t, k]); return this; },
    cancelScheduledValues() { return this; },
  };
}

function makeCtx() {
  const log = [];
  const ctx = {
    state: 'suspended',
    sampleRate: 48000,
    currentTime: 0,
    destination: { name: 'destination', connect() {} },
  };
  const nodes = [];
  let id = 0;
  function node(kind, extra = {}) {
    const n = { id: ++id, kind, connections: [], ...extra, connect(dest) { this.connections.push(dest); return dest; } };
    nodes.push(n);
    return n;
  }
  ctx.log = log;
  ctx.nodes = nodes;
  ctx.resume = () => { ctx.state = 'running'; return Promise.resolve(); };
  ctx.createGain = () => node('gain', { gain: makeParam(1, log) });
  ctx.createOscillator = () => node('osc', {
    type: 'sine',
    frequency: makeParam(440, log),
    detune: makeParam(0, log),
    started: 0, stopped: 0,
    start(t) { this.started = t ?? 0; ctx.log.push(['start', this.id, this.frequency.value]); },
    stop(t) { this.stopped = t ?? 0; },
  });
  ctx.createBiquadFilter = () => node('filter', { type: 'lowpass', frequency: makeParam(3500, log), Q: makeParam(1, log), gain: makeParam(0, log) });
  ctx.createDynamicsCompressor = () => node('comp', {
    threshold: makeParam(-24, log), knee: makeParam(30, log), ratio: makeParam(12, log),
    attack: makeParam(0.003, log), release: makeParam(0.25, log),
  });
  ctx.createBuffer = (ch, len, rate) => {
    const data = new Float32Array(len);
    for (let i = 0; i < len; i++) data[i] = Math.cos(i * 0.37) * 0.5;
    return { length: len, sampleRate: rate, getChannelData: () => data };
  };
  ctx.createBufferSource = () => node('bufsrc', {
    buffer: null, loop: false, playbackRate: makeParam(1, log),
    start(t) { this.started = t ?? 0; }, stop(t) { this.stopped = t ?? 0; },
  });
  ctx.createStereoPanner = () => node('panner', { pan: makeParam(0, log) });
  ctx.createWaveShaper = () => node('shaper', { curve: null, oversample: 'none' });
  ctx.createDelay = () => node('delay', { delayTime: makeParam(0, log) });
  ctx.createConvolver = () => node('convolver', { buffer: null, normalize: true });
  return ctx;
}

test("the music gate opens and notes are actually scheduled into it", async (t) => {
  const ctx = makeCtx();
  t.after(() => { try { audio.stopMusic(); } catch (e) { /* not started */ } });
  globalThis.AudioContext = function AudioContext() { return ctx; };
  const { audio } = await import('../audio-manager.js');
  audio.init(true, { music: 0.6, sfx: 0.9, ui: 0.8 });
  audio.startMusic('menu');
  // The browser holds the context until a gesture: resume it the way armAudio() does.
  await ctx.resume();
  audio.unlock();
  // Let the scheduler place a few beats of real time.
  for (let i = 0; i < 12; i++) { ctx.currentTime += 0.1; await new Promise((r) => setTimeout(r, 30)); }

  const diag = audio.diagnose();
  assert.equal(diag.context, 'running', 'the context is running');
  assert.equal(diag.track, 'menu', 'a track is selected');
  assert.ok(diag.playing, 'the scheduler is running');
  // The gate: musicGain is the only thing between the notes and the bus.
  assert.ok(diag.musicGain > 0.5, `music gate open, got ${diag.musicGain}`);
  assert.ok(diag.musicBus > 0.5, `music bus up, got ${diag.musicBus}`);
  assert.ok(diag.notes > 0, `notes scheduled into the music chain, got ${diag.notes}`);
  // Every scheduled voice must reach the music gate, not the destination or a dangling gain.
  const music = ctx.nodes.find((n) => n.kind === 'gain' && Math.abs(n.gain.value - diag.musicGain) < 1e-6 && n.connections.length);
  assert.ok(music, 'the music gate is connected to something');
  // Leave no interval behind: the module is a singleton shared with the other tests.
  audio.stopMusic();
  assert.equal(audio.diagnose().playing, false);
});
