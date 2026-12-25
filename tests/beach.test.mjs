import test from "node:test"; import assert from "node:assert/strict";
import { beachHeight, inland } from "../arena/shore.js";
test("the beach is the same for both sides", () => { for (let i = 0; i < 400; i++) { const x = Math.sin(i * 7.1) * 30, z = Math.cos(i * 3.3) * 30; assert.ok(Math.abs(beachHeight(x, z) - beachHeight(-x, -z)) < 1e-9); } });
test("sand is above the water, and the water inside the fence is shallow enough to walk in", () => { for (let x = -31; x <= 31; x += 0.5) for (let z = -31; z <= 31; z += 0.5) { const h = beachHeight(x, z), u = inland(x, z); assert.ok(u > 0.5 ? h > 0 : h >= -0.62, `${x},${z}`); assert.ok(Math.abs(beachHeight(x + 0.1, z) - h) < 0.08); } });
