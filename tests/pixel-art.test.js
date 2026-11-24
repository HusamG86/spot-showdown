const test = require("node:test");
const assert = require("node:assert/strict");

global.window = {};
require("../web/pixel.js");

// A canvas double that records every colour actually painted.
function recordingCtx() {
  const colors = new Set();
  return {
    colors,
    fillStyle: "",
    fillRect() { colors.add(this.fillStyle); }
  };
}

// The strict palette learned from the game's own launcher art.
const ALLOWED_BALL_COLORS = new Set([
  "#040710", "#1a2233", "#dfe7f8", "#fffdf5", "#ffffff", "#8298b8"
]);

test("drawBall paints only strict-palette colours", function () {
  const ctx = recordingCtx();
  window.drawBall(ctx, 40, 40, 8, 0.7);
  for (const color of ctx.colors) {
    assert.ok(ALLOWED_BALL_COLORS.has(color), "off-palette ball colour: " + color);
  }
});

test("drawBall has no semi-transparent pixels", function () {
  const ctx = recordingCtx();
  window.drawBall(ctx, 40, 40, 8, 0.7);
  for (const color of ctx.colors) {
    assert.ok(!color.startsWith("rgba("), "semi-alpha ball colour: " + color);
  }
});

test("ball and trophy icons have no isolated pixels", function () {
  for (const name of ["ball", "trophy"]) {
    const rows = window.PIXFONT.ICONS[name];
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        if (rows[y][x] !== "#") continue;
        let neighbours = 0;
        if (x > 0 && rows[y][x - 1] === "#") neighbours++;
        if (x < 6 && rows[y][x + 1] === "#") neighbours++;
        if (y > 0 && rows[y - 1][x] === "#") neighbours++;
        if (y < 6 && rows[y + 1][x] === "#") neighbours++;
        assert.ok(neighbours > 0, name + " has an isolated pixel at " + x + "," + y);
      }
    }
  }
});
