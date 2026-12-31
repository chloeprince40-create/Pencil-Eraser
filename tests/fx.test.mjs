// Particle caps: bursts from frequent input must not grow the particle arrays without limit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FX } from "../fx.js";

test("world bursts stay within the cap", () => {
  FX.reset();
  for (let i = 0; i < 200; i++) FX.worldBurst(i, 0, { count: 12 });   // 2400 requested
  const c = FX.counts();
  assert.ok(c.world <= c.maxWorld, `world ${c.world} <= ${c.maxWorld}`);
  assert.equal(c.world, c.maxWorld, "the cap is reached and held");
  FX.update(0.016);
  assert.ok(FX.counts().world <= c.maxWorld);
  FX.reset();
});

test("confetti stays within the cap and expires", () => {
  FX.reset();
  for (let i = 0; i < 50; i++) FX.confettiBurst(150);
  const c = FX.counts();
  assert.ok(c.screen <= c.maxScreen, `screen ${c.screen} <= ${c.maxScreen}`);
  for (let i = 0; i < 400; i++) FX.update(1 / 60);   // about 6.7 s, longer than any life
  assert.equal(FX.counts().screen, 0, "confetti expires");
  FX.reset();
});

test("a single oversized burst is clamped", () => {
  FX.reset();
  FX.worldBurst(0, 0, { count: 100000 });
  FX.confettiBurst(100000);
  const c = FX.counts();
  assert.ok(c.world <= c.maxWorld && c.screen <= c.maxScreen);
  FX.reset();
});


test("reboot material profiles give graphite, rubber, wood and paper distinct physical signatures", async () => {
  const { MATERIALS } = await import("../fx.js");
  assert.equal(MATERIALS.graphiteStroke.shape, "grain");
  assert.equal(MATERIALS.rubberCrumb.shape, "crumb");
  assert.equal(MATERIALS.woodShaving.shape, "shaving");
  assert.equal(MATERIALS.paperFibre.shape, "fibre");
  assert.notEqual(MATERIALS.graphiteStroke.drag, MATERIALS.rubberCrumb.drag);
  assert.notEqual(MATERIALS.woodShaving.life, MATERIALS.paperFibre.life);
});
