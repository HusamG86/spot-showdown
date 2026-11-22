/* Spot Showdown — pixel helpers, font, icons, spinning ball, and trophy art. */
(function () {
  "use strict";

  const FONT = {
    " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
    "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    "B": ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
    "C": [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
    "D": ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
    "E": ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
    "F": ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
    "G": [".####", "#....", "#....", "#..##", "#...#", "#...#", ".####"],
    "H": ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    "I": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
    "J": ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
    "K": ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
    "L": ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
    "M": ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
    "N": ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
    "O": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    "P": ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
    "Q": [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
    "R": ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
    "S": [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
    "T": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
    "U": ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    "V": ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
    "W": ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
    "X": ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
    "Y": ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
    "Z": ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
    "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
    "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
    "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
    "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
    "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
    "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
    "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
    "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
    "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
    "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
    ".": [".....", ".....", ".....", ".....", ".....", "..#..", "..#.."],
    ",": [".....", ".....", ".....", ".....", "..#..", "..#..", ".#..."],
    ":": [".....", "..#..", "..#..", ".....", "..#..", "..#..", "....."],
    "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
    "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
    "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
    "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
    "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
    "\\": ["#....", ".#...", ".#...", "..#..", "...#.", "...#.", "....#"],
    "%": ["#...#", "#..#.", "...#.", "..#..", ".#...", "#..#.", "#...#"],
    "'": ["..#..", "..#..", ".....", ".....", ".....", ".....", "....."],
    "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
    ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
    "[": ["...##", "...#.", "...#.", "...#.", "...#.", "...#.", "...##"],
    "]": ["##...", ".#...", ".#...", ".#...", ".#...", ".#...", "##..."],
    "<": ["....#", "...#.", "..#..", ".#...", "..#..", "...#.", "....#"],
    ">": ["#....", ".#...", "..#..", "...#.", "..#..", ".#...", "#...."],
    "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
    "*": [".....", "..#..", "#.#.#", ".###.", "#.#.#", "..#..", "....."],
    "#": [".#.#.", "#####", ".#.#.", ".#.#.", "#####", ".#.#.", "....."],
    "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
    "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".###."],
    "_": [".....", ".....", ".....", ".....", ".....", ".....", "#####"],
    "|": ["..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
    "\"": [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
    ";": [".....", "..#..", "..#..", ".....", "..#..", "..#..", ".#..."],
    "^": ["..#..", ".#.#.", "#...#", ".....", ".....", ".....", "....."],
    "`": [".#...", "..#..", ".....", ".....", ".....", ".....", "....."],
    "~": [".....", ".....", ".##.#", "#..#.", ".....", ".....", "....."],
    "·": [".....", ".....", ".###.", ".###.", ".###.", ".....", "....."],
    "←": ["..#..", ".#...", "#####", ".#...", "..#..", ".....", "....."],
    "→": ["..#..", "...#.", "#####", "...#.", "..#..", ".....", "....."],
    "↑": ["..#..", ".###.", "#.#.#", "..#..", "..#..", "..#..", "....."],
    "↓": [".....", "..#..", "..#..", "..#..", "#.#.#", ".###.", "..#.."]
  };

  const NUM3 = {
    "0": ["###", "#.#", "#.#", "#.#", "###"],
    "1": [".#.", "##.", ".#.", ".#.", "###"],
    "2": ["###", "..#", "###", "#..", "###"],
    "3": ["###", "..#", "###", "..#", "###"],
    "4": ["#.#", "#.#", "###", "..#", "..#"],
    "5": ["###", "#..", "###", "..#", "###"],
    "6": ["###", "#..", "###", "#.#", "###"],
    "7": ["###", "..#", "..#", "..#", "..#"],
    "8": ["###", "#.#", "###", "#.#", "###"],
    "9": ["###", "#.#", "###", "..#", "###"]
  };

  const C = {
    night: "#07101e",
    night2: "#111e35",
    panel: "#142542",
    panel2: "#1c3153",
    panel3: "#243d66",
    line: "#385579",
    lineBright: "#567ba8",
    ink: "#f3f7ff",
    muted: "#c3d0e2",
    gold: "#f5c451",
    gold2: "#ffd97a",
    goldDark: "#a8791c",
    grass: "#1d7545",
    grass2: "#28814c",
    grass3: "#145536",
    white: "#fffdf5",
    red: "#e5484d",
    blue: "#4c9aff",
    green: "#37c46b",
    purple: "#a66bff",
    cyan: "#2ee6d6",
    orange: "#ff8a3d",
    dark: "#050814",
    shadow: "rgba(0,0,0,0.45)",
    steel: "#8298b8",
    sky: "#122847",
    skin: "#d89a68",
    skinLight: "#f0bd86",
    skinShade: "#a8664a",
    hair: "#34232a",
    boot: "#182034",
    lime: "#a8e56b"
  };

  const PX = {
    rect(ctx, x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    },
    px(ctx, x, y, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    },
    frame(ctx, x, y, w, h, color, t) {
      t = t || 1;
      PX.rect(ctx, x, y, w, t, color);
      PX.rect(ctx, x, y + h - t, w, t, color);
      PX.rect(ctx, x, y, t, h, color);
      PX.rect(ctx, x + w - t, y, t, h, color);
    },
    line(ctx, x0, y0, x1, y1, color) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
      const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      ctx.fillStyle = color;
      for (;;) {
        ctx.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    },
    circle(ctx, cx, cy, r, color) {
      cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
      ctx.fillStyle = color;
      for (let y = -r; y <= r; y++) {
        const dx = Math.floor(Math.sqrt(r * r - y * y));
        ctx.fillRect(cx - dx, cy + y, dx * 2 + 1, 1);
      }
    },
    ellipse(ctx, cx, cy, rx, ry, color) {
      cx = Math.round(cx); cy = Math.round(cy); rx = Math.max(1, Math.round(rx)); ry = Math.max(1, Math.round(ry));
      ctx.fillStyle = color;
      for (let y = -ry; y <= ry; y++) {
        const dx = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
        ctx.fillRect(cx - dx, cy + y, dx * 2 + 1, 1);
      }
    },
    dither(ctx, x, y, w, h, color, step) {
      step = step || 2;
      ctx.fillStyle = color;
      for (let yy = 0; yy < h; yy++) {
        for (let xx = (yy % step); xx < w; xx += step) {
          ctx.fillRect(x + xx, y + yy, 1, 1);
        }
      }
    },
    spark(ctx, x, y, color, size) {
      x = Math.round(x); y = Math.round(y);
      const s = size || 2;
      ctx.fillStyle = color;
      ctx.fillRect(x - s, y, s * 2 + 1, 1);
      ctx.fillRect(x, y - s, 1, s * 2 + 1);
    }
  };

  function textWidth(str, scale) {
    if (window.SS && typeof window.SS.t === "function") {
      str = window.SS.t(str);
    }
    scale = scale || 1;
    if (!str || !str.length) return 0;
    return (str.length * 6 - 1) * scale;
  }

  function drawText(ctx, str, x, y, scale, color, style) {
    if (window.SS && typeof window.SS.t === "function") {
      str = window.SS.t(str);
    }
    scale = scale || 1;
    style = style || {};
    str = String(str || "").toUpperCase();
    x = Math.round(x); y = Math.round(y);
    if (style.align === "center") x = Math.round(x - textWidth(str, scale) / 2);
    else if (style.align === "right") x = Math.round(x - textWidth(str, scale));
    const shadow = style.shadow !== false;
    const off = style.shadowOffset != null ? style.shadowOffset : Math.max(1, scale - 1);
    if (shadow) {
      const sc = style.shadowColor || "rgba(0,0,0,0.58)";
      drawRaw(ctx, str, x + off, y + off, scale, sc);
    }
    if (style.outline) {
      const oc = style.outline;
      const o = Math.max(1, scale);
      drawRaw(ctx, str, x - o, y, scale, oc);
      drawRaw(ctx, str, x + o, y, scale, oc);
      drawRaw(ctx, str, x, y - o, scale, oc);
      drawRaw(ctx, str, x, y + o, scale, oc);
    }
    drawRaw(ctx, str, x, y, scale, color);
    return textWidth(str, scale);
  }

  function drawRaw(ctx, str, x, y, scale, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < str.length; i++) {
      const g = FONT[str[i]] || FONT["?"];
      const gx = x + i * 6 * scale;
      for (let row = 0; row < 7; row++) {
        const line = g[row];
        for (let col = 0; col < 5; col++) {
          if (line[col] === "#") {
            ctx.fillRect(gx + col * scale, y + row * scale, scale, scale);
          }
        }
      }
    }
  }

  function drawNum(ctx, num, x, y, scale, color) {
    const s = String(num);
    scale = scale || 1;
    ctx.fillStyle = color;
    for (let i = 0; i < s.length; i++) {
      const g = NUM3[s[i]] || NUM3["0"];
      const gx = x + i * 4 * scale;
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 3; col++) {
          if (g[row][col] === "#") ctx.fillRect(gx + col * scale, y + row * scale, scale, scale);
        }
      }
    }
  }

  function numWidth(num, scale) {
    const s = String(num);
    scale = scale || 1;
    return (s.length * 4 - 1) * scale;
  }

  // Tiny 7x7 icons, drawn with '#' pixels.
  const ICONS = {
    soundOn: [
      "...#...",
      "..##.#.",
      ".###..#",
      "####.#.",
      ".###..#",
      "..##.#.",
      "...#..."
    ],
    soundOff: [
      "...#...",
      "..##...",
      ".###.#.",
      "####...",
      ".###.#.",
      "..##...",
      "...#..."
    ],
    gear: [
      "..#.#..",
      ".#####.",
      "##...##",
      ".#.#.#.",
      "##...##",
      ".#####.",
      "..#.#.."
    ],
    ball: [
      "..###..",
      ".#.#.#.",
      "#..#..#",
      "###.###",
      "#..#..#",
      ".#.#.#.",
      "..###.."
    ],
    trophy: [
      "#######",
      "#.#.#.#",
      ".#####.",
      "..###..",
      "..###..",
      "...#...",
      ".#####."
    ],
    shirt: [
      ".##.##.",
      "#######",
      "##.#.##",
      ".#####.",
      ".#####.",
      ".#####.",
      ".#####."
    ],
    question: [
      ".#####.",
      "##...##",
      ".....##",
      "...###.",
      "...##..",
      ".......",
      "...##.."
    ],
    duel: [
      ".##.##.",
      "#..#..#",
      ".##.##.",
      ".#####.",
      "..#.#..",
      ".#####.",
      ".#...#."
    ],
    back: [
      "...#...",
      "..##...",
      ".#####.",
      "#######",
      ".#####.",
      "..##...",
      "...#..."
    ],
    next: [
      "...#...",
      "...##..",
      ".#####.",
      "#######",
      ".#####.",
      "...##..",
      "...#..."
    ],
    check: [
      ".......",
      "......#",
      ".....##",
      "#...##.",
      "##.##..",
      ".###...",
      "..#...."
    ],
    share: [
      "....###",
      ".....##",
      "..#.#.#",
      ".##....",
      "###....",
      ".##....",
      "..#####"
    ],
    home: [
      "...#...",
      "..###..",
      ".#####.",
      "#######",
      ".##.##.",
      ".##.##.",
      ".#####."
    ],
    star: [
      "...#...",
      "..###..",
      "#######",
      ".#####.",
      ".#####.",
      ".##.##.",
      "#.....#"
    ],
    lock: [
      "..###..",
      ".#...#.",
      ".#...#.",
      "#######",
      "###.###",
      "###.###",
      "#######"
    ],
    clock: [
      "..###..",
      ".#...#.",
      "#..#..#",
      "#..#..#",
      "#..###.",
      ".#...#.",
      "..###.."
    ],
    flame: [
      "...#...",
      "..##...",
      ".##.#..",
      "##.##..",
      "#######",
      ".#####.",
      "..###.."
    ]
  };

  function drawIcon(ctx, name, x, y, color, scale) {
    const icon = ICONS[name];
    if (!icon) return;
    scale = scale || 1;
    ctx.fillStyle = color;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 7; col++) {
        if (icon[row][col] === "#") {
          ctx.fillRect(Math.round(x + col * scale), Math.round(y + row * scale), scale, scale);
        }
      }
    }
  }

  // Enhanced soccer ball with optional spinAngle for rotating pentagon patches in flight.
  function drawBall(ctx, cx, cy, r, spinAngle) {
    cx = Math.round(cx); cy = Math.round(cy);
    r = Math.max(2, Math.round(r));
    const spin = spinAngle || 0;
    PX.circle(ctx, cx + 1, cy + 2, r + 1, "rgba(0,0,0,0.48)");
    PX.circle(ctx, cx, cy, r + 1, "#1e2b3e");
    PX.circle(ctx, cx, cy, r, C.white);
    // Crescent bottom-right shading for 3D spherical volume
    for (let a = 0; a < 10; a++) {
      const th = 0.2 + (a / 10) * 1.5;
      PX.px(ctx, cx + Math.cos(th) * (r - 0.4), cy + Math.sin(th) * (r - 0.4), "#c7d4ea");
    }
    const patch = "#2b394f", seam = "#7d8da8";
    const offX = Math.round(Math.cos(spin) * Math.max(1, r * 0.28));
    const offY = Math.round(Math.sin(spin) * Math.max(1, r * 0.22));
    if (r >= 6) {
      PX.rect(ctx, cx - 2 + offX, cy - 2 + offY, 4, 1, patch);
      PX.rect(ctx, cx - 3 + offX, cy - 1 + offY, 6, 3, patch);
      PX.rect(ctx, cx - 2 + offX, cy + 2 + offY, 4, 1, patch);
      for (let k = 0; k < 5; k++) {
        const a = spin + k * 1.2566;
        const px = cx + Math.round(Math.cos(a) * r * 0.65);
        const py = cy + Math.round(Math.sin(a) * r * 0.65);
        PX.rect(ctx, px - 1, py - 1, 2, 2, patch);
        PX.px(ctx, Math.round((cx + offX + px) / 2), Math.round((cy + offY + py) / 2), seam);
      }
    } else if (r >= 4) {
      PX.rect(ctx, cx - 1 + offX, cy - 1 + offY, 2, 2, patch);
      PX.px(ctx, cx - offX, cy + offY, patch);
      PX.px(ctx, cx + offY, cy - offX, patch);
    } else {
      PX.px(ctx, cx - 1, cy - 1, patch);
      PX.px(ctx, cx + 1, cy, patch);
    }
    // Specular shine top-left
    PX.rect(ctx, cx - Math.max(1, Math.floor(r / 2)), cy - r + 1, Math.max(1, Math.floor(r / 3)), 1, "#ffffff");
    PX.px(ctx, cx - r + 2, cy - Math.floor(r / 2), "#ffffff");
  }

  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIn(t) { return t * t * t; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  window.PX = PX;
  window.PIXFONT = { FONT, NUM3, textWidth, drawText, drawNum, numWidth, drawIcon, drawBall, ICONS };
  window.drawText = drawText;
  window.drawNum = drawNum;
  window.drawIcon = drawIcon;
  window.drawBall = drawBall;
  window.textWidth = textWidth;
  window.numWidth = numWidth;
  window.C = C;
  window.seeded = seeded;
  window.clamp = clamp;
  window.lerp = lerp;
  window.easeOut = easeOut;
  window.easeIn = easeIn;
  window.easeInOut = easeInOut;
})();
