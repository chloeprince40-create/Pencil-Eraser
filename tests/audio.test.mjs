// Audio data and state rules that run without a browser: track shapes, distinct world identities,
// effect names, volume clamping and safe no-op calls when no AudioContext exists (as in Node).
import { test } from "node:test";
import assert from "node:assert/strict";
import { audio, TRACK_NAMES, SFX_NAMES, trackDefinition, trackTiming } from "../audio-manager.js";

const WORLD_TRACKS = ["world1", "world2", "world3", "world4", "world5", "world6"];

test("menu and six world tracks exist", () => {
  assert.deepEqual(TRACK_NAMES, ["menu", "world1", "world2", "world3", "world4", "world5", "world6"]);
  for (const n of TRACK_NAMES) assert.ok(trackDefinition(n), `track ${n}`);
});

test("every track has four chords, a 32-step melody and sane tempo, lowpass and percussion", () => {
  for (const n of TRACK_NAMES) {
    const t = trackDefinition(n);
    assert.ok(t.bpm >= 60 && t.bpm <= 160, `${n} bpm ${t.bpm}`);
    assert.ok(t.lp >= 800 && t.lp <= 4000, `${n} lp ${t.lp}`);
    assert.ok(["bell", "epiano", "pluck", "marimba", "warm", "brass"].includes(t.voice), `${n} voice ${t.voice}`);
    assert.ok(["none", "soft", "stone", "hat", "brush", "pop", "tom", "shaker"].includes(t.perc), `${n} perc ${t.perc}`);
    assert.equal(t.pads.length, 4, `${n} has four chords`);
    for (const c of t.pads) {
      assert.ok(c.length >= 3, `${n} chord has at least three notes`);
      for (const m of c) assert.ok(Number.isInteger(m) && m >= 36 && m <= 96, `${n} pad note ${m}`);
    }
    assert.equal(t.mel.length, 32, `${n} melody has 32 steps`);
    for (const m of t.mel) assert.ok(m === 0 || (Number.isInteger(m) && m >= 36 && m <= 96), `${n} melody note ${m}`);
    if (t.bass) {
      assert.equal(t.bass.length, 32, `${n} bass has 32 steps`);
      for (const m of t.bass) assert.ok(m === 0 || (Number.isInteger(m) && m >= 24 && m <= 60), `${n} bass note ${m}`);
    }
  }
});

test("world tracks each have their own identity (tempo, voice or key differs from the others)", () => {
  const sig = (n) => { const t = trackDefinition(n); return [t.bpm, t.voice, t.perc, t.pads[0].join(","), t.pads[2].join(",")].join("|"); };
  const sigs = WORLD_TRACKS.map(sig);
  assert.equal(new Set(sigs).size, WORLD_TRACKS.length, "no two worlds share a signature");
  const tempos = new Set(WORLD_TRACKS.map((n) => trackDefinition(n).bpm));
  assert.ok(tempos.size >= 4, "several distinct tempos across worlds");
});

test("effect names cover the brief's list", () => {
  for (const n of ["draw", "rub", "paper", "sharpen", "graphite", "crayon", "stretch", "tear", "button",
    "collect", "react", "victory", "defeat", "ui_move", "ui_select"]) {
    assert.ok(SFX_NAMES.includes(n), `sfx ${n}`);
  }
});

test("volumes clamp to 0..1, ignore bad values and report all three buses", () => {
  audio.setVolume("music", 2);
  assert.equal(audio.getVolumes().music, 1);
  audio.setVolume("sfx", -5);
  assert.equal(audio.getVolumes().sfx, 0);
  audio.setVolume("ui", "nope");
  assert.equal(audio.getVolumes().ui, 0.8, "a non-numeric value leaves the bus unchanged");
  audio.setVolume("bogus", 0.5);
  assert.deepEqual(Object.keys(audio.getVolumes()).sort(), ["music", "sfx", "ui"]);
  audio.init(true, { music: 0.25, sfx: 0.5, ui: 0.75 });
  assert.deepEqual(audio.getVolumes(), { music: 0.25, sfx: 0.5, ui: 0.75 });
});

test("calls are safe with no AudioContext (Node)", () => {
  assert.doesNotThrow(() => { audio.sfx("draw"); audio.sfx("paper"); audio.sfx("nonexistent"); });
  assert.doesNotThrow(() => { audio.startMusic("world2"); audio.setTrack("world9"); audio.stopMusic(); audio.unlock(); });
  audio.setTrack("world9");
  assert.equal(audio.track, "menu", "an unknown track falls back to the menu track");
});

// The menu loop used to sound bugged because its pad chords were held for 7.2 beats: every chord
// rang on top of the next one and across the loop point. One loop is 32 eighth-note steps, so every
// note must stop before the next note of its own kind starts and before the loop wraps around.
test("no note in any track rings past the next one or across the loop point", () => {
  for (const n of TRACK_NAMES) {
    const t = trackDefinition(n);
    const tm = trackTiming(t);
    assert.ok(tm.pad < tm.bar, `${n} pad (${tm.pad.toFixed(3)}s) is shorter than a bar (${tm.bar.toFixed(3)}s)`);
    assert.ok(Math.abs(tm.loop - tm.bar * 4) < 1e-9, `${n} loop is four bars`);
    for (let b = 0; b < 4; b++) {
      const start = b * tm.bar;
      assert.ok(start + tm.pad <= (b + 1) * tm.bar + 1e-9, `${n} bar ${b + 1} chord ends before the next one`);
    }
    const lines = [
      [t.mel, tm.mel, "melody"],
      [t.melB, tm.mel, "melody B"],
      [t.bass, tm.bass, "bass"],
      [t.arp, tm.arp, "arp"],
    ];
    for (const [line, dur, label] of lines) {
      if (!line) continue;
      for (let step = 0; step < line.length; step++) {
        if (!line[step]) continue;
        assert.ok(step * tm.step + dur <= tm.loop + 1e-9, `${n} ${label} step ${step} ends before the loop point`);
      }
    }
    assert.ok(24 * tm.step + tm.pad <= tm.loop + 1e-9, `${n} last chord of the loop stops before the loop point`);
  }
});

test("the menu loop is clean: chords and stabs never overlap", () => {
  const t = trackDefinition("menu");
  const tm = trackTiming(t);
  assert.ok(tm.pad <= tm.bar, "menu chord lasts one bar at most");
  assert.ok(tm.stab <= tm.step * 3, "menu stab stops before the next stab starts");
});

test("every track has a 32-step singable melody that rests between phrases", () => {
  for (const n of TRACK_NAMES) {
    const t = trackDefinition(n);
    assert.equal(t.mel.length, 32, `${n} melody length`);
    const notes = t.mel.filter(Boolean);
    assert.ok(notes.length >= 12, `${n} has enough notes`);
    assert.ok(Math.min(...notes) >= 55 && Math.max(...notes) <= 84, `${n} stays in a singable range`);
    assert.ok(t.mel.some((m) => m === 0), `${n} has rests`);
    const top = Math.max(...notes), bottom = Math.min(...notes);
    assert.ok(top - bottom <= 19, `${n} spans no more than an octave and a half`);
  }
});
