import { test } from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { drawCharacter } from "../characters.js";
import { cleanLook } from "../protocol.js";
import { FX, MATERIALS } from "../fx.js";

test("Tilly and Mo render their reboot material details at gameplay detail", () => {
  for (const role of ["pencil", "eraser"]) {
    const canvas = createCanvas(220, 240);
    const ctx = canvas.getContext("2d");
    ctx.translate(110, 220);
    assert.doesNotThrow(() => drawCharacter(ctx, role, cleanLook(role, {}), {
      expression: "focus", tool: 0.7, squash: 0.12, armLift: 0.4,
    }, { time: 1.2, detail: 3 }));
    const pixels = ctx.getImageData(0, 0, 220, 240).data;
    let visible = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) visible++;
    assert.ok(visible > 700, role + " should render a substantial silhouette");
  }
});

test("material-specific burst presets stay under the existing particle cap", () => {
  FX.reset();
  for (const material of ["graphiteStroke", "rubberCrumb", "woodShaving", "paperFibre"]) {
    FX.worldBurst(0, 0, { material, count: 18 });
  }
  assert.ok(FX.counts().world <= FX.counts().maxWorld);
  FX.update(1 / 60);
  assert.ok(FX.counts().world > 0);
  FX.reset();
  assert.ok(MATERIALS.rubberCrumb);
});
