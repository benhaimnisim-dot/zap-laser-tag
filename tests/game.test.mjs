import test from "node:test";
import assert from "node:assert/strict";
import { Match, levelOf, xpForLevel } from "../game.js";
test("levels start at 1 and rise", () => { assert.equal(levelOf(0), 1); assert.equal(levelOf(xpForLevel(5)), 5); assert.equal(levelOf(xpForLevel(5) - 1), 4); });
test("a new match has not started", () => assert.equal(new Match().phase(1), "none"));
