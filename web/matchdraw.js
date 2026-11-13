/* Spot Showdown — match renderer: Jumbotron, La Ola crowd wave, referee sprite, horizontal keeper dives, knee-slide celebration, particles. */
(function () {
  "use strict";
  const SS = window.SS;
  const W = SS.W, H = SS.H;
  const GOAL = { x: 36, y: 78, w: 168, h: 80 };
  const ZX = [74, 120, 166];
  const GY = 156;
  const BALL0 = { x: 86, y: 314 };
  const LABELS = ["LEFT", "CENTER", "RIGHT"];

  const crowdDots = (function () {
    const rnd = seeded(424242);
    const pal = ["#263452", "#324264", "#3f527a", "#563f52", "#6a4a35", "#1f2b45"];
    const out = [];
    for (let i = 0; i < 260; i++) {
      out.push({
        x: Math.floor(rnd() * W),
        y: 42 + Math.floor(rnd() * 68),
        c: pal[Math.floor(rnd() * pal.length)],
        s: rnd() < 0.14 ? 2 : 1,
        f: rnd() < 0.12,
        i: i
      });
    }
    return out;
  })();

  const confetti = (function () {
    const rnd = seeded(777);
    const pal = [C.gold, C.white, C.cyan, C.red, C.purple, C.green];
    const out = [];
    for (let i = 0; i < 80; i++) {
      out.push({
        x: rnd() * W,
        y: rnd() * 380,
        vy: 30 + rnd() * 90,
        c: pal[Math.floor(rnd() * pal.length)],
        w: rnd() < 0.5 ? 2 : 3,
        h: rnd() < 0.4 ? 3 : 2,
        p: rnd() * 10
      });
    }
    return out;
  })();

  const playerLooks = [
    { skin: "#bd7956", light: "#e2a779", shade: "#824b3c", hair: "#281b27", hairLight: "#503744", band: "#f5c451" },
    { skin: "#d69a69", light: "#f0bd86", shade: "#986148", hair: "#36232a", hairLight: "#64404a", band: null },
    { skin: "#8f593f", light: "#bc8058", shade: "#633c34", hair: "#1e202d", hairLight: "#41465b", band: "#2ee6d6" },
    { skin: "#edbc8d", light: "#ffdaa7", shade: "#b37c5b", hair: "#76513d", hairLight: "#a67753", band: null }
  ];

  let fieldCanvas = null;
  const flashingCrowd = [];

  function drawGoalPosts(ctx) {
    const g = GOAL;
    PX.line(ctx, g.x - 1, g.y - 2, g.x - 6, g.y + 6, "#7187a1");
    PX.line(ctx, g.x + g.w + 1, g.y - 2, g.x + g.w + 6, g.y + 6, "#7187a1");
    PX.rect(ctx, g.x - 4, g.y - 4, g.w + 8, 2, "#d6e3f2");
    PX.rect(ctx, g.x - 4, g.y - 2, g.w + 8, 2, "#ffffff");
    PX.rect(ctx, g.x - 4, g.y, 3, g.h + 4, "#edf4fa");
    PX.rect(ctx, g.x - 1, g.y, 1, g.h + 2, "#ffffff");
    PX.rect(ctx, g.x + g.w, g.y, 3, g.h + 4, "#c0d1e3");
    PX.rect(ctx, g.x + g.w + 2, g.y + 1, 1, g.h + 2, "#f4f7fb");
    PX.rect(ctx, g.x - 4, g.y + g.h, g.w + 8, 3, "#c4d4e5");
    PX.rect(ctx, g.x - 4, g.y + g.h, g.w + 8, 1, "#ffffff");
    PX.rect(ctx, g.x - 5, g.y - 5, 5, 4, "#7187a1");
    PX.rect(ctx, g.x + g.w, g.y - 5, 5, 4, "#7187a1");
    PX.rect(ctx, g.x - 7, g.y + g.h + 4, 2, 4, "#a0b1c6");
    PX.rect(ctx, g.x + g.w + 5, g.y + g.h + 4, 2, 4, "#8297b2");
  }

  function buildFieldCache() {
    fieldCanvas = document.createElement("canvas");
    fieldCanvas.width = W;
    fieldCanvas.height = H;
    const ctx = fieldCanvas.getContext("2d", { alpha: false });
    ctx.imageSmoothingEnabled = false;
    flashingCrowd.length = 0;

    PX.rect(ctx, 0, 38, W, 82, "#101c33");
    PX.rect(ctx, 0, 40, W, 3, "#253856");
    PX.rect(ctx, 0, 44, W, 1, "#080f20");
    for (let row = 0; row < 6; row++) {
      const y = 48 + row * 11;
      PX.rect(ctx, 0, y, W, 2, row % 2 ? "#182943" : "#1f304b");
      PX.rect(ctx, 0, y + 3, W, 1, "#0a1427");
    }
    for (let i = 0; i < crowdDots.length; i++) {
      const d = crowdDots[i];
      // Leave space in top center for the stadium Jumbotron
      if (d.x >= 76 && d.x <= 164 && d.y >= 41 && d.y <= 67) continue;
      PX.rect(ctx, d.x, d.y, d.s, d.s + 1, d.c);
      if (d.f) flashingCrowd.push(d);
    }
    PX.rect(ctx, 0, 111, W, 3, "#344867");
    PX.rect(ctx, 0, 115, W, 1, "#080f20");
    for (let x = 12; x < W; x += 36) {
      if (x > 74 && x < 166) continue;
      PX.rect(ctx, x, 41, 2, 72, "#263a57");
      PX.rect(ctx, x - 4, 42, 10, 2, "#4a6180");
    }
    const adCols = ["#24517b", "#9a3c43", "#28784e", "#574684", "#b07832", "#276e82"];
    for (let i = 0; i < 8; i++) {
      const x = i * 30;
      PX.rect(ctx, x, 120, 29, 12, adCols[i % adCols.length]);
      PX.rect(ctx, x + 3, 122, 20, 1, "rgba(255,255,255,0.75)");
      PX.rect(ctx, x + 6, 126, 15, 1, "rgba(4,9,18,0.6)");
      PX.rect(ctx, x, 133, 29, 2, "#8392a7");
    }
    PX.rect(ctx, 0, 136, W, 3, "#304563");
    PX.rect(ctx, 0, 140, W, 18, "#0c172b");
    for (let x = 8; x < W; x += 24) {
      PX.rect(ctx, x, 143, 2, 2, "#ffe9aa");
      PX.rect(ctx, x - 1, 145, 4, 1, "rgba(255,233,170,0.35)");
    }

    // Volumetric floodlight cones onto the penalty pitch
    for (let b = 0; b < 14; b++) {
      const by = 158 + b * 12;
      const bw = 90 + b * 8;
      ctx.globalAlpha = 0.024;
      PX.rect(ctx, 120 - bw / 2, by, bw, 12, "#fff8d6");
    }
    ctx.globalAlpha = 1;

    PX.rect(ctx, 0, 158, W, H - 158, "#145536");
    let y = 158, band = 4, idx = 0;
    while (y < H) {
      const h = Math.min(H - y, Math.round(band));
      PX.rect(ctx, 0, y, W, h, idx % 2 ? "#1a663e" : "#1d7144");
      if (idx % 2 === 0) PX.rect(ctx, 0, y + h - 1, W, 1, "rgba(4,31,23,0.25)");
      y += h; band += 0.65; idx++;
    }
    for (let lane = 0; lane < 8; lane++) {
      const nearLeft = lane * 30, nearRight = nearLeft + 30;
      for (let yy = 160; yy < H; yy += 4) {
        const t = (yy - 158) / (H - 158);
        const left = Math.round(120 + (nearLeft - 120) * t);
        const right = Math.round(120 + (nearRight - 120) * t);
        if (lane % 2 === 0) {
          ctx.globalAlpha = 0.12;
          PX.rect(ctx, left, yy, Math.max(1, right - left), 4, "#b0df83");
          ctx.globalAlpha = 1;
        }
      }
    }
    for (let i = -4; i <= 4; i++) {
      const bottomX = 120 + i * 30;
      PX.line(ctx, 120, 158, bottomX, H, "rgba(5,38,27,0.42)");
    }
    PX.rect(ctx, 0, 158, W, 2, "rgba(225,244,215,0.4)");
    PX.rect(ctx, 0, 158, 2, H - 158, "rgba(5,35,25,0.45)");
    PX.rect(ctx, W - 2, 158, 2, H - 158, "rgba(5,35,25,0.45)");
    PX.rect(ctx, 38, 158, 164, 1, "rgba(236,249,230,0.72)");
    PX.line(ctx, 38, 158, 0, 246, "rgba(228,246,224,0.55)");
    PX.line(ctx, 202, 158, 239, 246, "rgba(228,246,224,0.55)");
    PX.rect(ctx, 0, 246, W, 1, "rgba(228,246,224,0.62)");
    PX.line(ctx, 38, 159, 1, 244, "rgba(5,42,29,0.52)");
    PX.line(ctx, 202, 159, 238, 244, "rgba(5,42,29,0.52)");
    for (let a = 0; a <= 36; a++) {
      const ang = Math.PI * 1.08 + a * 0.027;
      const px = Math.round(86 + Math.cos(ang) * 40);
      const py = Math.round(318 + Math.sin(ang) * 17);
      PX.px(ctx, px, py, "rgba(225,245,220,0.52)");
    }
    PX.ellipse(ctx, BALL0.x, BALL0.y + 4, 5, 2, "rgba(225,245,220,0.65)");
    PX.px(ctx, BALL0.x, BALL0.y + 3, "#ecf8df");
    const turf = seeded(1212);
    for (let i = 0; i < 38; i++) {
      const tx = 42 + Math.floor(turf() * 156), ty = 260 + Math.floor(turf() * 145);
      PX.px(ctx, tx, ty, i % 3 ? "rgba(179,220,140,0.32)" : "rgba(7,54,36,0.38)");
    }

    const g = GOAL;
    PX.rect(ctx, g.x - 7, g.y + 5, 7, g.h - 3, "#17263b");
    PX.rect(ctx, g.x + g.w, g.y + 5, 7, g.h - 3, "#111f34");
    PX.rect(ctx, g.x - 7, g.y + g.h + 1, g.w + 14, 4, "#0d192b");
    PX.rect(ctx, g.x, g.y, g.w, g.h, "#15243a");
    PX.rect(ctx, g.x + 3, g.y + 3, g.w - 6, g.h - 7, "#1c2d43");
    PX.rect(ctx, g.x + 3, g.y + 3, g.w - 6, 12, "rgba(147,184,211,0.08)");
    PX.rect(ctx, g.x + 3, g.y + g.h - 10, g.w - 6, 6, "rgba(4,11,22,0.34)");
    for (let x = g.x + 6; x < g.x + g.w - 3; x += 9) {
      PX.line(ctx, x, g.y + 3, x + 2, g.y + g.h - 5, "rgba(197,220,239,0.24)");
      PX.line(ctx, x + 4, g.y + 3, x + 2, g.y + g.h - 5, "rgba(6,14,27,0.25)");
    }
    for (let y = g.y + 8; y < g.y + g.h - 4; y += 8) {
      PX.rect(ctx, g.x + 3, y, g.w - 6, 1, "rgba(211,229,242,0.2)");
      PX.rect(ctx, g.x + 3, y + 1, g.w - 6, 1, "rgba(4,12,24,0.18)");
    }
    drawGoalPosts(ctx);
  }

  function drawJumbotron(ctx, now, M) {
    const x = 78, y = 42, w = 84, h = 23;
    PX.rect(ctx, x - 2, y + 4, 2, 16, "#2c3f5e");
    PX.rect(ctx, x + w, y + 4, 2, 16, "#2c3f5e");
    PX.rect(ctx, x, y, w, h, "#060b18");
    PX.frame(ctx, x, y, w, h, "#456088", 1);
    PX.rect(ctx, x + 2, y + 2, w - 4, h - 4, "#0b152b");

    let msg = "SHOWDOWN";
    let col = C.gold;
    if (M) {
      if ((M.phase === "anim" || M.phase === "result") && M.applied) {
        if (M.shotResult === "goal") {
          msg = Math.floor(now / 120) % 2 ? "G O A L !!" : ">>> GOAL <<<";
          col = C.gold2;
        } else if (M.shotResult === "save") {
          msg = "S A V E D !";
          col = C.cyan;
        } else {
          msg = "NO GOAL";
          col = C.red;
        }
      } else if (M.phase === "a_choose") {
        msg = "SHOOT NOW";
        col = C.gold;
      } else if (M.phase === "k_choose") {
        msg = "GUARD GOAL";
        col = C.cyan;
      } else if (M.mode === "cup") {
        msg = M.cupRound || "CUP MATCH";
        col = C.green;
      } else {
        msg = M.score[0] + "  VS  " + M.score[1];
        col = C.white;
      }
    }
    drawText(ctx, msg, 120, y + 8, 1, col, { align: "center", shadow: false });
    // LED corner dots
    const blink = Math.floor(now / 220) % 2 === 0;
    PX.px(ctx, x + 3, y + 3, blink ? C.gold : C.cyan);
    PX.px(ctx, x + w - 4, y + 3, blink ? C.cyan : C.gold);
  }

  function drawCornerFlags(ctx, now) {
    const wave = Math.round(Math.sin(now / 190) * 1.4);
    [[8, C.gold], [231, C.red]].forEach(function (cf, idx) {
      const fx = cf[0], col = cf[1];
      const dir = idx === 0 ? 1 : -1;
      PX.rect(ctx, fx, 149, 1, 10, "#ffffff");
      PX.rect(ctx, fx + dir, 149, 4, 3, col);
      PX.rect(ctx, fx + dir * 4, 150 + (wave > 0 ? 1 : 0), 2, 2, col);
    });
  }

  function drawReferee(ctx, now, M) {
    const rx = 220, ry = 262;
    const bob = Math.sin(now / 310) * 0.4;
    PX.ellipse(ctx, rx, ry + 1, 6, 2, "rgba(0,0,0,0.4)");
    // legs & black shorts
    PX.rect(ctx, rx - 3, ry - 8, 2, 6, "#141a29");
    PX.rect(ctx, rx + 1, ry - 8, 2, 6, "#141a29");
    PX.rect(ctx, rx - 4, ry - 2, 3, 2, "#090c14");
    PX.rect(ctx, rx + 1, ry - 2, 3, 2, "#090c14");
    PX.rect(ctx, rx - 4, ry - 12, 8, 5, "#101522");
    // black & white vertical striped referee shirt
    for (let col = -4; col < 4; col++) {
      PX.rect(ctx, rx + col, ry - 21 + bob, 1, 9, col % 2 === 0 ? "#f0f4ff" : "#121826");
    }
    // head
    PX.rect(ctx, rx - 3, ry - 27 + bob, 6, 6, "#d69a69");
    PX.rect(ctx, rx - 3, ry - 29 + bob, 6, 2, "#241c24");
    // arm signals: whistle on intro, point to center on goal, wide arms on miss
    const isGoal = M && M.applied && M.shotResult === "goal";
    const isIntro = M && M.phase === "intro";
    if (isGoal) {
      PX.line(ctx, rx - 4, ry - 19 + bob, rx - 11, ry - 22 + bob, "#f0f4ff");
      PX.px(ctx, rx - 12, ry - 22 + bob, "#d69a69");
    } else if (isIntro) {
      PX.rect(ctx, rx - 6, ry - 23 + bob, 3, 4, "#d69a69");
      PX.px(ctx, rx - 4, ry - 24 + bob, C.gold2); // whistle glint
    } else {
      PX.rect(ctx, rx - 6, ry - 20 + bob, 2, 6, "#d69a69");
      PX.rect(ctx, rx + 4, ry - 20 + bob, 2, 6, "#d69a69");
    }
  }

  function drawField(ctx, now, M) {
    if (!fieldCanvas) buildFieldCache();
    ctx.drawImage(fieldCanvas, 0, 0);

    drawJumbotron(ctx, now, M);

    // Synchronized Mexican Wave ("La Ola") + team scarves + camera flashbulbs
    const celebrate = M && M.outcomeAt && (now - M.outcomeAt < 900);
    const scarf0 = M && M.kits && M.kits[0] ? M.kits[0].shirt : C.gold;
    const scarf1 = M && M.kits && M.kits[1] ? M.kits[1].shirt : C.cyan;
    for (let i = 0; i < flashingCrowd.length; i++) {
      const d = flashingCrowd[i];
      const waveVal = Math.sin(now / 260 - d.x * 0.045);
      const lift = waveVal > 0.45 ? -2 : 0;
      const rate = celebrate ? 140 : 360;
      if (lift < 0 || Math.sin(now / rate + d.i * 1.4) > (celebrate ? -0.1 : 0.22)) {
        const col = d.x < 120 ? scarf0 : scarf1;
        PX.rect(ctx, d.x, d.y + lift, d.s + 1, d.s + 1, col);
        if (celebrate && i % 4 === 0 && PX.spark) {
          PX.spark(ctx, d.x, d.y, "#ffffff", 2);
        }
      }
    }

    // Animated LED ad-board pulse strip
    const ledIdx = Math.floor(now / 240) % 8;
    PX.rect(ctx, ledIdx * 30 + 3, 122, 20, 1, C.gold2);

    drawCornerFlags(ctx, now);
    drawReferee(ctx, now, M);

    // Dynamic net ripple & billowing net bulge from the last goal
    if (M && M.goalAt) {
      const dt = (now - M.goalAt) / 1000;
      if (dt >= 0 && dt < 0.9) {
        const cx = ZX[M.shotZone], cy = 120;
        const bulge = Math.sin(Math.min(1, dt * 2.2) * Math.PI) * 6;
        for (let ring = 0; ring < 2; ring++) {
          const r = 6 + (dt * 64) + ring * 8;
          const a = Math.max(0, 0.68 - dt * 0.7 - ring * 0.15);
          ctx.globalAlpha = a;
          for (let ang = 0; ang < 40; ang++) {
            const th = (ang / 40) * Math.PI * 2;
            PX.rect(ctx, cx + Math.cos(th) * r, cy - bulge * 0.4 + Math.sin(th) * r * 0.8, 1, 1, "#ffffff");
          }
          ctx.globalAlpha = 1;
        }
        drawGoalPosts(ctx);
      }
    }
  }

  function drawKeeper(ctx, cx, feetY, dir, t, kit, num, now, playerIndex, tellDir) {
    const p = clamp(t, 0, 1);
    const look = playerLooks[playerIndex % playerLooks.length];
    const skin = look.skin, hair = look.hair, boot = "#182034", glove = "#f2f5f4";

    // Full-stretch horizontal dive when diving left/right past wind-up
    if (dir !== 0 && p > 0.24) {
      const dp = clamp((p - 0.24) / 0.76, 0, 1);
      const lift = Math.sin(dp * Math.PI) * 15 + 6;
      const bodyX = Math.round(cx);
      const bodyY = Math.round(feetY - 14 - lift);
      const s = dir > 0 ? 1 : -1;

      PX.ellipse(ctx, bodyX, feetY + 1, 16, 3, "rgba(0,0,0,0.44)");

      PX.rect(ctx, bodyX - s * 16 - 3, bodyY + 2, 7, 4, kit.sock);
      PX.rect(ctx, bodyX - s * 14 - 3, bodyY - 3, 7, 4, kit.sock);
      PX.rect(ctx, bodyX - s * 20 - 2, bodyY + 2, 4, 4, boot);
      PX.rect(ctx, bodyX - s * 18 - 2, bodyY - 3, 4, 4, boot);
      PX.rect(ctx, bodyX - s * 9 - 3, bodyY - 2, 7, 8, kit.shorts);

      PX.rect(ctx, bodyX - 7, bodyY - 4, 14, 10, kit.shirt);
      PX.rect(ctx, bodyX - 7, bodyY - 4, 14, 2, kit.accent);
      PX.rect(ctx, bodyX - 7, bodyY + 4, 14, 2, kit.trim);
      drawNum(ctx, String(num), bodyX - 2, bodyY - 1, 1, kit.accent);

      const hx = bodyX + s * 9;
      PX.rect(ctx, hx - 4, bodyY - 5, 8, 7, skin);
      PX.rect(ctx, hx - 4, bodyY - 7, 8, 3, hair);
      if (look.band) PX.rect(ctx, hx - 4, bodyY - 5, 8, 1, look.band);

      const gx = bodyX + s * 19;
      PX.rect(ctx, bodyX + s * 11 - 3, bodyY - 6, 7, 3, skin);
      PX.rect(ctx, bodyX + s * 11 - 3, bodyY + 1, 7, 3, skin);
      PX.rect(ctx, gx - 3, bodyY - 8, 5, 5, glove);
      PX.rect(ctx, gx - 3, bodyY - 8, 5, 1, kit.accent);
      PX.rect(ctx, gx - 2, bodyY, 5, 5, glove);
      PX.rect(ctx, gx - 2, bodyY, 5, 1, kit.accent);
      return;
    }

    const sway = p === 0 ? Math.sin(now / 155) * 1.4 : 0;
    const lean = dir * 10 * easeOut(p) + sway;
    const hop = dir === 0 ? Math.abs(Math.cos(now / 155)) * 1.2 : Math.sin(p * Math.PI) * 5;
    const x = cx + lean;
    const y = feetY - hop;
    const bob = p === 0 ? Math.sin(now / 260) * 0.7 : 0;

    PX.ellipse(ctx, cx, feetY + 2, 11, 3, "rgba(0,0,0,0.4)");

    const legOff = dir * p * 5;
    PX.rect(ctx, x - 7 - legOff, y - 14, 4, 9, kit.shorts);
    PX.rect(ctx, x + 3 + legOff, y - 14, 4, 9, kit.shorts);
    PX.rect(ctx, x - 7 - legOff, y - 13, 1, 7, kit.accent);
    PX.rect(ctx, x + 5 + legOff, y - 13, 1, 7, "rgba(0,0,0,0.25)");
    PX.rect(ctx, x - 7 - legOff, y - 6, 3, 4, kit.sock);
    PX.rect(ctx, x + 4 + legOff, y - 6, 3, 4, kit.sock);
    PX.rect(ctx, x - 7 - legOff, y - 6, 3, 1, kit.accent);
    PX.rect(ctx, x + 4 + legOff, y - 6, 3, 1, kit.accent);
    PX.rect(ctx, x - 8 - legOff, y - 3, 5, 3, boot);
    PX.rect(ctx, x + 3 + legOff, y - 3, 5, 3, boot);
    PX.rect(ctx, x - 8 - legOff, y - 1, 5, 1, "#66768d");
    PX.rect(ctx, x + 3 + legOff, y - 1, 5, 1, "#66768d");

    PX.rect(ctx, x - 7, y - 30 + bob, 14, 17, kit.shirt);
    PX.rect(ctx, x - 7, y - 30 + bob, 2, 17, kit.accent);
    PX.rect(ctx, x + 5, y - 29 + bob, 2, 15, "rgba(0,0,0,0.24)");
    PX.rect(ctx, x - 7, y - 30 + bob, 14, 2, kit.trim);
    PX.rect(ctx, x - 5, y - 28 + bob, 2, 1, kit.accent);
    PX.rect(ctx, x + 3, y - 28 + bob, 2, 1, kit.accent);
    PX.rect(ctx, x - 5, y - 17 + bob, 3, 3, kit.trim);
    PX.px(ctx, x - 4, y - 18 + bob, kit.accent);
    drawNum(ctx, String(num), x - (String(num).length > 1 ? 3 : 1), y - 23 + bob, 1, kit.accent);

    PX.rect(ctx, x - 2, y - 33 + bob, 4, 4, look.shade);
    PX.rect(ctx, x - 4, y - 39 + bob, 8, 8, skin);
    PX.rect(ctx, x - 4, y - 39 + bob, 2, 6, look.light);
    PX.rect(ctx, x - 5, y - 38 + bob, 1, 3, look.shade);
    PX.rect(ctx, x + 4, y - 38 + bob, 1, 3, look.shade);
    const eyeShift = tellDir || 0;
    PX.px(ctx, x - 2 + eyeShift, y - 36 + bob, "#101726");
    PX.px(ctx, x + 1 + eyeShift, y - 36 + bob, "#101726");
    PX.rect(ctx, x - 4, y - 41 + bob, 8, 3, hair);
    PX.rect(ctx, x - 3, y - 42 + bob, 5, 1, look.hairLight);
    if (look.band) PX.rect(ctx, x - 4, y - 39 + bob, 8, 1, look.band);

    const wave = Math.sin(now / 200) * 1.4;
    PX.rect(ctx, x - 13, y - 26 + bob + wave, 6, 2, skin);
    PX.rect(ctx, x - 16, y - 27 + bob + wave, 3, 3, glove);
    PX.rect(ctx, x - 16, y - 27 + bob + wave, 1, 3, kit.accent);
    PX.rect(ctx, x + 7, y - 26 + bob - wave, 6, 2, skin);
    PX.rect(ctx, x + 13, y - 27 + bob - wave, 3, 3, glove);
    PX.rect(ctx, x + 15, y - 27 + bob - wave, 1, 3, kit.accent);
  }

  function drawShooter(ctx, x, gy, kit, num, now, phase, playerIndex, strideT, reaction) {
    const look = playerLooks[playerIndex % playerLooks.length];
    const skin = look.skin, hair = look.hair, boot = "#182034", sock = kit.sock;
    const strike = phase === 2;
    const wind = phase === 1;
    const celebrate = reaction === "goal";
    const slump = reaction === "miss";
    const lean = wind ? -2 : strike ? 3 : celebrate ? 1 : slump ? 1 : 0;
    const jumpY = celebrate ? -Math.abs(Math.sin(now / 110)) * 7 : (slump ? 2 : 0);
    const bob = Math.sin(now / 280) * 0.7 + jumpY;
    const stride = phase === 1 ? Math.sin((strideT || 0) * Math.PI * 3) * 4 : 0;

    PX.ellipse(ctx, x + 2, gy + 2, 13, 4, "rgba(0,0,0,0.45)");

    if (strike) {
      PX.rect(ctx, x - 9, gy - 26, 5, 20, sock);
      PX.rect(ctx, x - 9, gy - 25, 1, 16, kit.accent);
      PX.rect(ctx, x - 10, gy - 5, 6, 4, boot);
      PX.rect(ctx, x + 4, gy - 22, 5, 10, sock);
      PX.rect(ctx, x + 7, gy - 18, 9, 4, sock);
      PX.rect(ctx, x + 15, gy - 19, 4, 4, boot);
    } else {
      const lOff = Math.round(stride);
      PX.rect(ctx, x - 9 - (wind ? 1 : 0), gy - 26 - Math.max(0, lOff), 5, 21, sock);
      PX.rect(ctx, x - 9 - (wind ? 1 : 0), gy - 25 - Math.max(0, lOff), 1, 17, kit.accent);
      PX.rect(ctx, x - 10 - (wind ? 1 : 0), gy - 5 - Math.max(0, lOff), 6, 4, boot);
      PX.rect(ctx, x + 4, gy - 26 - Math.max(0, -lOff), 5, 21, sock);
      PX.rect(ctx, x + 7, gy - 25 - Math.max(0, -lOff), 1, 17, "rgba(0,0,0,0.25)");
      PX.rect(ctx, x + 4, gy - 5 - Math.max(0, -lOff), 6, 4, boot);
    }
    PX.rect(ctx, x - 10, gy - 2, 6, 1, "#8290a5");
    PX.rect(ctx, x + 4, gy - 2, 6, 1, "#8290a5");

    PX.rect(ctx, x - 9 + lean, gy - 34 + bob, 18, 9, kit.shorts);
    PX.rect(ctx, x - 9 + lean, gy - 34 + bob, 18, 2, kit.accent);
    PX.rect(ctx, x - 8 + lean, gy - 32 + bob, 2, 6, kit.trim);

    PX.rect(ctx, x - 9 + lean, gy - 58 + bob, 18, 25, kit.shirt);
    PX.rect(ctx, x - 9 + lean, gy - 58 + bob, 18, 2, kit.accent);
    PX.rect(ctx, x - 9 + lean, gy - 58 + bob, 2, 25, kit.accent);
    PX.rect(ctx, x + 7 + lean, gy - 56 + bob, 2, 21, "rgba(0,0,0,0.25)");
    PX.rect(ctx, x - 5 + lean, gy - 55 + bob, 1, 18, "rgba(255,255,255,0.2)");
    PX.rect(ctx, x + 1 + lean, gy - 55 + bob, 1, 18, "rgba(255,255,255,0.16)");
    PX.rect(ctx, x - 7 + lean, gy - 56 + bob, 3, 3, kit.trim);
    PX.px(ctx, x - 6 + lean, gy - 57 + bob, kit.accent);
    drawNum(ctx, String(num), x - 2 - (num > 9 ? 5 : 0) + lean, gy - 50 + bob, 2, kit.accent);

    if (celebrate) {
      PX.rect(ctx, x - 14 + lean, gy - 66 + bob, 4, 14, skin);
      PX.rect(ctx, x + 10 + lean, gy - 66 + bob, 4, 14, skin);
      PX.rect(ctx, x - 14 + lean, gy - 56 + bob, 5, 4, kit.shirt);
      PX.rect(ctx, x + 9 + lean, gy - 56 + bob, 5, 4, kit.shirt);
    } else {
      const swing = strike ? 5 : wind ? -4 : 0;
      PX.rect(ctx, x - 15 + lean, gy - 54 + bob + swing, 6, 4, kit.shirt);
      PX.rect(ctx, x - 16 + lean, gy - 50 + bob + swing, 4, 12, skin);
      PX.rect(ctx, x + 9 + lean, gy - 54 + bob - swing, 6, 4, kit.shirt);
      PX.rect(ctx, x + 12 + lean, gy - 50 + bob - swing, 4, 12, skin);
    }

    const headDrop = slump ? 3 : 0;
    PX.rect(ctx, x - 2 + lean, gy - 61 + bob + headDrop, 4, 5, look.shade);
    PX.rect(ctx, x - 5 + lean, gy - 69 + bob + headDrop, 10, 10, skin);
    PX.rect(ctx, x - 5 + lean, gy - 68 + bob + headDrop, 2, 7, look.light);
    PX.rect(ctx, x + 3 + lean, gy - 67 + bob + headDrop, 2, 7, look.shade);
    PX.rect(ctx, x - 5 + lean, gy - 71 + bob + headDrop, 10, 4, hair);
    PX.rect(ctx, x - 3 + lean, gy - 72 + bob + headDrop, 6, 1, look.hairLight);
    if (look.band) PX.rect(ctx, x - 5 + lean, gy - 68 + bob + headDrop, 10, 1, look.band);
  }

  function ballPos(M, now) {
    const el = now - (M.animStart || now);
    const zone = M.shotZone < 0 ? 1 : M.shotZone;
    let tx = ZX[zone], ty = 120;
    if (M.shotResult === "miss") {
      tx = zone === 0 ? 28 : zone === 2 ? 212 : 120;
      ty = zone === 1 ? 64 : 88;
    } else if (M.shotResult === "save") {
      tx = ZX[zone] + (zone === 0 ? -3 : zone === 2 ? 3 : 0);
      ty = 132;
    }
    let travel = clamp((el - 260) / 300, 0, 1);
    const curve = (zone === 0 ? -1 : zone === 2 ? 1 : 0) * Math.sin(travel * Math.PI) * 7;
    let x = lerp(BALL0.x, tx, travel) + curve;
    const groundY = lerp(BALL0.y + 3, Math.max(158, ty + 28), travel);
    let y = lerp(BALL0.y, ty, travel) - Math.sin(Math.PI * travel) * 36;
    let r = lerp(5, 3, travel);
    if (M.applied) {
      const dt = clamp((el - 560) / 420, 0, 1);
      if (M.shotResult === "save") {
        x += (zone === 0 ? -1 : zone === 2 ? 1 : -0.6) * 20 * dt;
        y += 14 * dt;
      } else if (M.shotResult === "miss") {
        x += (zone === 0 ? -1 : zone === 2 ? 1 : 0) * 18 * dt;
        y -= 10 * dt;
      }
    }
    return { x: x, y: y, groundY: groundY, r: r, travel: travel, tx: tx, ty: ty };
  }

  function drawAimReticles(ctx, now, M) {
    const shooting = M.phase === "a_choose";
    const dive = M.phase === "k_choose";
    if (!shooting && !dive) return;
    const pulse = 0.48 + 0.38 * Math.sin(now / 170);
    const col = shooting ? C.gold : C.cyan;
    for (let z = 0; z < 3; z++) {
      const cx = ZX[z], cy = 122;
      ctx.globalAlpha = pulse;
      PX.rect(ctx, cx - 14, cy - 14, 5, 1, col);
      PX.rect(ctx, cx - 14, cy - 14, 1, 5, col);
      PX.rect(ctx, cx + 10, cy - 14, 5, 1, col);
      PX.rect(ctx, cx + 14, cy - 14, 1, 5, col);
      PX.rect(ctx, cx - 14, cy + 14, 5, 1, col);
      PX.rect(ctx, cx - 14, cy + 10, 1, 5, col);
      PX.rect(ctx, cx + 10, cy + 14, 5, 1, col);
      PX.rect(ctx, cx + 14, cy + 10, 1, 5, col);
      PX.px(ctx, cx, cy, col);
      ctx.globalAlpha = 1;
      (function (zone) {
        SS.hits.push({
          x: cx - 22, y: GOAL.y, w: 44, h: GOAL.h,
          action: function () {
            if (shooting) SS.matchActions.pickA(zone);
            else if (dive) SS.matchActions.pickK(zone);
          }
        });
      })(z);
    }
  }

  function drawShotScene(ctx, now, M) {
    const phase = M.phase;
    const active = phase === "anim" || phase === "result" || phase === "done";
    const el = now - (M.animStart || now);

    drawAimReticles(ctx, now, M);

    let kZone = 1, kT = 0, tellDir = 0;
    if (active) {
      kZone = M.keeperZone < 0 ? 1 : M.keeperZone;
      kT = clamp((el - 150) / 360, 0, 1);
    } else if (M.tell && (phase === "a_choose" || phase === "k_choose" || phase === "intro")) {
      tellDir = M.tell.zone === 0 ? -1 : M.tell.zone === 2 ? 1 : 0;
      if (M.tell.role === "KEEPER") {
        kZone = M.tell.zone;
        kT = 0.18;
      }
    }
    const kx = lerp(120, ZX[kZone], easeOut(kT));
    drawKeeper(ctx, kx, GY, kZone === 1 ? 0 : (kZone === 0 ? -1 : 1), kT, M.kits[1 - M.turn], M.nums[1 - M.turn], now, 1 - M.turn, tellDir);

    let kickPhase = 0;
    let runT = 0;
    let reaction = null;
    if (active) {
      if (el < 220) {
        kickPhase = 1;
        runT = clamp(el / 220, 0, 1);
      } else if (el < 360) {
        kickPhase = 2;
        runT = 1;
      } else {
        kickPhase = 3;
        runT = 1;
      }
      if (M.applied) {
        reaction = M.shotResult === "goal" ? "goal" : "miss";
      }
    }
    const sx = Math.round(lerp(42, 54, runT));
    const sy = Math.round(lerp(334, 322, runT));
    drawShooter(ctx, sx, sy, M.kits[M.turn], M.nums[M.turn], now, kickPhase, M.turn, runT, reaction);

    // Boot contact shockwave ring + turf/chalk divots
    if (active && el >= 250 && el < 620) {
      const pt = (el - 250) / 370;
      if (pt < 0.35) {
        ctx.globalAlpha = 1 - pt / 0.35;
        PX.ellipse(ctx, BALL0.x, BALL0.y + 2, 4 + pt * 26, 2 + pt * 10, "#ffffff");
        ctx.globalAlpha = 1;
      }
      for (let p = 0; p < 12; p++) {
        const ang = -0.25 - (p / 12) * 2.6;
        const speed = 9 + (p % 3) * 7;
        const px = BALL0.x + Math.cos(ang) * speed * pt;
        const py = BALL0.y + 3 + Math.sin(ang) * speed * pt + 18 * pt * pt;
        PX.px(ctx, px, py, p % 3 === 0 ? "#ffffff" : "#8cd468");
      }
    }

    const shootActive = phase === "anim" || phase === "result" || phase === "done";
    let bp;
    if (shootActive) bp = ballPos(M, now);
    else bp = { x: BALL0.x, y: BALL0.y, groundY: BALL0.y + 3, r: 5, travel: 0 };

    // Ground shadow directly beneath the flying ball
    if (bp.travel > 0.02 && bp.travel < 0.99) {
      PX.ellipse(ctx, bp.x, bp.groundY, Math.max(2, Math.round(bp.r * 0.9)), 2, "rgba(0,0,0,0.36)");
    }

    if (bp.travel > 0.05 && bp.travel < 0.99) {
      const trailCol = M.kits[M.turn] ? M.kits[M.turn].shirt : C.gold;
      for (let g = 1; g <= 4; g++) {
        const tr = Math.max(0, bp.travel - g * 0.055);
        const gx = lerp(BALL0.x, bp.x, tr);
        const gy = lerp(BALL0.y, bp.y, tr) - Math.sin(Math.PI * tr) * 36;
        ctx.globalAlpha = 0.24 - g * 0.048;
        PX.circle(ctx, gx, gy, Math.max(1, Math.round(bp.r - g * 0.6)), g === 1 ? C.white : trailCol);
      }
      ctx.globalAlpha = 1;
    }
    const spinAngle = shootActive ? el / 36 : 0;
    drawBall(ctx, bp.x, bp.y, bp.r, spinAngle);

    if (M.shotResult === "goal" && M.applied && phase !== "done") {
      const dt = now - M.goalAt;
      if (dt < 540) {
        const t = dt / 540;
        ctx.globalAlpha = 1 - t;
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2 + t * 0.9;
          const dist = 4 + t * (i % 2 ? 30 : 18);
          const col = i % 3 === 0 ? C.gold : i % 3 === 1 ? C.cyan : C.white;
          PX.rect(ctx, bp.tx + Math.cos(a) * dist, bp.ty + Math.sin(a) * dist, 2, 2, col);
        }
        ctx.globalAlpha = 1;
      }
    }
    if (M.shotResult === "save" && M.applied && el >= 560 && el < 920) {
      const t = (el - 560) / 360;
      const spread = 4 + t * 18;
      ctx.globalAlpha = 1 - t;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        PX.rect(ctx, bp.tx + Math.cos(a) * spread, bp.ty + Math.sin(a) * spread, 2, 2, i % 2 ? C.cyan : C.white);
      }
      ctx.globalAlpha = 1;
    }
    if (M.shotResult === "miss" && M.applied && el >= 560 && el < 860) {
      const t = (el - 560) / 300;
      ctx.globalAlpha = 1 - t;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        PX.rect(ctx, bp.tx + Math.cos(a) * (3 + t * 14), bp.ty + Math.sin(a) * (3 + t * 14), 2, 1, i % 2 ? C.orange : C.gold2);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawScoreboard(ctx, now, M) {
    PX.rect(ctx, 0, 0, W, 38, "rgba(6,10,22,0.96)");
    PX.rect(ctx, 0, 1, W, 10, "rgba(255,255,255,0.035)");
    PX.rect(ctx, 0, 37, W, 1, "rgba(245,196,81,0.55)");
    PX.rect(ctx, 0, 0, W, 1, "rgba(245,196,81,0.75)");

    const active0 = M.turn === 0 ? C.gold : "rgba(255,255,255,0)";
    const active1 = M.turn === 1 ? C.gold : "rgba(255,255,255,0)";
    PX.rect(ctx, 2, 4, 4, 5, M.kits[0].shirt);
    drawText(ctx, M.names[0], 8, 4, 1, M.turn === 0 ? C.white : C.muted, { shadow: false });
    PX.rect(ctx, 234, 4, 4, 5, M.kits[1].shirt);
    drawText(ctx, M.names[1], 231, 4, 1, M.turn === 1 ? C.white : C.muted, { align: "right", shadow: false });

    drawText(ctx, String(M.score[0]), 8, 12, 3, C.white);
    drawText(ctx, String(M.score[1]), 231, 12, 3, C.white, { align: "right" });

    for (let i = 0; i < 6; i++) {
      const x = 34 + i * 8, y = 25;
      if (i < M.res[0].length) {
        const r = M.res[0][i];
        PX.rect(ctx, x, y, 6, 5, r === "goal" ? C.gold : "#8a2b32");
        if (r === "goal") PX.px(ctx, x + 1, y + 1, "#fff2bd");
        else PX.rect(ctx, x + 1, y + 1, 4, 3, "#e5484d");
      } else if (M.res[0].length < M.kicksPerSide && i < M.kicksPerSide) {
        const isCurrent = M.turn === 0 && i === M.res[0].length && M.phase !== "done";
        PX.frame(ctx, x, y, 6, 5, isCurrent ? C.gold : "#33425f", 1);
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = 200 - i * 8, y = 25;
      if (i < M.res[1].length) {
        const r = M.res[1][i];
        PX.rect(ctx, x, y, 6, 5, r === "goal" ? C.gold : "#8a2b32");
        if (r === "goal") PX.px(ctx, x + 1, y + 1, "#fff2bd");
        else PX.rect(ctx, x + 1, y + 1, 4, 3, "#e5484d");
      } else if (M.res[1].length < M.kicksPerSide && i < M.kicksPerSide) {
        const isCurrent = M.turn === 1 && i === M.res[1].length && M.phase !== "done";
        PX.frame(ctx, x, y, 6, 5, isCurrent ? C.gold : "#33425f", 1);
      }
    }

    drawText(ctx, SS.roundLabel(), 120, 4, 1, C.muted, { align: "center", shadow: false });

    PX.rect(ctx, 111, 15, 18, 17, "#0e1730");
    PX.frame(ctx, 111, 15, 18, 17, "#2b3c5e", 1);
    PX.rect(ctx, 117, 19, 2, 9, C.muted);
    PX.rect(ctx, 122, 19, 2, 9, C.muted);
    if (M.phase !== "done" && !M.paused && M.mode !== "online") {
      SS.hits.push({
        x: 109, y: 13, w: 22, h: 21, sound: "click",
        action: function () { SS.matchActions.pause(SS.now()); }
      });
    }
    if (active0 !== "rgba(255,255,255,0)") PX.rect(ctx, 8, 13, 16, 1, C.gold);
    if (active1 !== "rgba(255,255,255,0)") PX.rect(ctx, 216, 13, 16, 1, C.gold);
  }

  function drawTell(ctx, M, y) {
    if (!M.tell) {
      SS.panel(ctx, 12, y, 216, 24, "#2a3a58", "rgba(12,20,38,0.9)");
      const hint = M.mode === "online" ? "NO TELLS ONLINE · PICKS STAY HIDDEN" : "NO TELLS IN LOCAL DUEL";
      drawText(ctx, hint, 120, y + 9, 1, C.muted, { align: "center", shadow: false });
      return;
    }
    const color = M.tell.role === "KEEPER" ? C.cyan : C.gold;
    SS.panel(ctx, 12, y, 216, 24, color, "rgba(12,20,38,0.94)");
    PX.rect(ctx, 12, y, 4, 24, color);
    drawText(ctx, "TELL", 22, y + 9, 1, color, { shadow: false });
    drawText(ctx, M.tell.text, 226, y + 9, 1, C.white, { align: "right", shadow: false });
  }

  function drawPowerButton(ctx, now, M) {
    const idx = M.mode === "online" ? M.onlinePlayer : M.turn;
    const left = (M.powers && M.powers[idx]) || 0;
    const armed = !!M.powerArmed && left > 0;
    const x = 134, y = 300, w = 94, h = 26;
    const col = armed ? C.red : left > 0 ? C.gold : "#33425f";
    const pulse = armed && Math.floor(now / 220) % 2 === 0;
    PX.rect(ctx, x + 2, y + 3, w, h, "rgba(0,0,0,0.5)");
    PX.rect(ctx, x, y, w, h, armed ? (pulse ? "#4a1820" : "#3a1219") : "#12203c");
    PX.frame(ctx, x, y, w, h, col, 1);
    PX.rect(ctx, x, y, w, 2, col);
    const label = left <= 0 ? "NO POWER SHOTS" : armed ? "POWER ON" : "POWER SHOT";
    drawText(ctx, label, x + w / 2, y + 7, 1, left <= 0 ? C.muted : armed ? C.white : C.gold2, { align: "center", shadow: false });
    if (left > 0) {
      for (let i = 0; i < SS.rules.POWER_LIMIT; i++) {
        PX.rect(ctx, x + w / 2 - 7 + i * 9, y + 18, 5, 4, i < left ? col : "#26324d");
      }
    }
    if (armed) {
      drawText(ctx, "SAVE-BEAT 1/3 · SKY 1/5", 228, y - 11, 1, C.red, { align: "right", shadow: false });
    }
    if (left > 0) {
      SS.hits.push({ x: x, y: y - 2, w: w, h: h + 4, sound: false, action: function () { SS.matchActions.togglePower(); } });
    }
  }

  function drawHUD(ctx, now, M) {
    const phase = M.phase;
    const shooting = phase === "a_choose";
    const dive = phase === "k_choose";
    const heading = shooting ? "PICK YOUR SPOT" : dive ? "PICK YOUR DIVE" : "";
    drawText(ctx, heading, 12, 164, 1, C.gold, { shadow: false });

    let remaining = SS.SHOT_TIME;
    if (M.chooseStart) remaining = clamp(SS.SHOT_TIME - (now - M.chooseStart), 0, SS.SHOT_TIME);
    const ratio = remaining / SS.SHOT_TIME;
    const tcol = remaining > 5000 ? C.green : remaining > 2500 ? C.gold : C.red;
    drawText(ctx, (remaining / 1000).toFixed(1) + "S", 228, 164, 1, tcol, { align: "right", shadow: false });
    PX.rect(ctx, 12, 176, 216, 6, "#0a1224");
    PX.frame(ctx, 12, 176, 216, 6, "#2a3a58", 1);
    const barW = Math.round(214 * ratio);
    PX.rect(ctx, 13, 177, barW, 4, tcol);
    if (barW > 2) PX.rect(ctx, 13, 177, barW, 1, "rgba(255,255,255,0.35)");

    drawTell(ctx, M, 188);

    const y = 332, h = 56;
    const labels = shooting ? ["LEFT", "CENTER", "RIGHT"] : ["DIVE L", "STAY", "DIVE R"];
    const glyphs = ["<", "^", ">"];
    const accents = [C.cyan, C.gold, C.purple];
    for (let i = 0; i < 3; i++) {
      const x = 12 + i * 74;
      const w = 68;
      const hot = remaining <= 2500;
      const border = hot && Math.floor(now / 150) % 2 === 0 ? C.red : "#31456b";
      PX.rect(ctx, x + 2, y + 4, w, h, "rgba(0,0,0,0.5)");
      PX.rect(ctx, x, y, w, h, "#12203c");
      PX.rect(ctx, x + 1, y + 1, w - 2, 22, "rgba(255,255,255,0.04)");
      PX.frame(ctx, x, y, w, h, border, 1);
      PX.rect(ctx, x, y, w, 3, accents[i]);
      drawText(ctx, glyphs[i], x + w / 2, y + 11, 2, i === 1 ? C.gold : C.white, { align: "center" });
      drawText(ctx, labels[i], x + w / 2, y + 36, 1, C.ink, { align: "center", shadow: false });
      (function (zone) {
        SS.hits.push({
          x: x, y: y, w: w, h: h,
          action: function () {
            if (shooting) SS.matchActions.pickA(zone);
            else if (dive) SS.matchActions.pickK(zone);
          }
        });
      })(i);
    }

    if (shooting) drawPowerButton(ctx, now, M);

    const foot = shooting ? "TAP GOAL OR BUTTON · OUTSMART KEEPER" : "TAP GOAL OR BUTTON · MATCH THE SHOT";
    drawText(ctx, foot, 120, 398, 1, C.muted, { align: "center", shadow: false });
    drawText(ctx, (M.shotSeconds || SS.prefs.shotSeconds) + " SECOND CLOCK", 120, 410, 1, C.goldDark, { align: "center", shadow: false });
  }

  function drawPass(ctx, now, M) {
    const keeperTurn = M.phase === "pass_keeper";
    const idx = keeperTurn ? 1 - M.turn : M.turn;
    const name = M.names[idx];
    const role = keeperTurn ? "KEEPER" : "SHOOTER";
    const kit = M.kits[idx];

    PX.rect(ctx, 0, 0, W, H, "rgba(4,7,16,0.96)");
    for (let y = 40; y < 310; y += 8) {
      const t = (y - 40) / 270;
      const half = Math.round(t * 80);
      ctx.globalAlpha = 0.09 - t * 0.045;
      PX.rect(ctx, 120 - half, y, half * 2, 8, kit.shirt);
    }
    ctx.globalAlpha = 1;

    drawText(ctx, "LOCAL DUEL", 120, 54, 1, C.muted, { align: "center", shadow: false });
    drawText(ctx, "PASS THE PHONE", 120, 76, 2, C.ink, { align: "center" });

    SS.drawShirt(ctx, 102, 110, kit, M.nums[idx], 3);

    drawText(ctx, name, 120, 176, 3, kit.shirt, { align: "center", outline: "#0b1428" });
    drawText(ctx, role, 120, 208, 2, C.gold, { align: "center" });
    drawText(ctx, keeperTurn ? "GUARD THE GOAL IN SECRET" : "PICK YOUR SPOT IN SECRET", 120, 240, 1, C.muted, { align: "center", shadow: false });

    PX.rect(ctx, 40, 270, 160, 1, "rgba(255,255,255,0.15)");
    drawText(ctx, "NO PEEKING", 120, 282, 1, C.red, { align: "center", shadow: false });

    const pulse = 0.55 + 0.45 * Math.sin(now / 280);
    ctx.globalAlpha = pulse;
    drawText(ctx, "TAP WHEN READY", 120, 338, 2, C.gold2, { align: "center" });
    ctx.globalAlpha = 1;

    PX.rect(ctx, 90, 372, 60, 1, "rgba(255,255,255,0.2)");
    drawText(ctx, "ROUND " + Math.min(M.kicksPerSide, Math.min(M.kicks[0], M.kicks[1]) + 1), 120, 384, 1, C.muted, { align: "center", shadow: false });

    SS.hits.push({
      x: 0, y: 0, w: W, h: H, sound: false,
      action: function () {
        if (keeperTurn) SS.matchActions.leavePassKeeper();
        else SS.matchActions.leavePassShooter();
      }
    });
  }

  function drawIntro(ctx, M) {
    const name = M.names[M.turn];
    SS.panel(ctx, 26, 180, 188, 72, "#3a4c6e", "rgba(8,14,28,0.94)");
    PX.rect(ctx, 26, 180, 188, 3, C.gold);
    const firstKick = M.kicks[0] === 0 && M.kicks[1] === 0;
    const headerLabel = M.mode === "cup" && firstKick
      ? M.cupRound + " · " + SS.roundLabel()
      : M.mode === "daily" && firstKick ? "DAILY CHALLENGE"
      : SS.roundLabel();
    drawText(ctx, headerLabel, 120, 189, 1, C.gold, { align: "center", shadow: false });
    drawText(ctx, name, 120, 204, 2, C.white, { align: "center" });
    const sub = M.mode === "local" ? "SHOOTS" : M.mode === "online"
      ? (M.turn === M.onlinePlayer ? "YOUR SHOT" : "OPPONENT SHOOTS")
      : (M.turn === 0 ? "YOUR SHOT" : "CPU SHOOTS");
    drawText(ctx, sub, 120, 228, 1, C.muted, { align: "center", shadow: false });
    drawText(ctx, "GET READY", 120, 240, 1, C.goldDark, { align: "center", shadow: false });

    if (firstKick && (M.mode === "ai" || M.mode === "cup" || M.mode === "daily")) {
      const P = SS.rules.PERSONALITIES[M.personality];
      if (P) {
        SS.panel(ctx, 26, 258, 188, 30, "#2a3a58", "rgba(8,14,28,0.9)");
        drawText(ctx, "SCOUT: " + P.name, 120, 264, 1, C.cyan, { align: "center", shadow: false });
        drawText(ctx, P.desc, 120, 275, 1, C.muted, { align: "center", shadow: false });
      }
    }

    SS.hits.push({
      x: 0, y: 40, w: W, h: H - 40, sound: false,
      action: function () { SS.matchActions.leaveIntro(); }
    });
  }

  function drawResultBanner(ctx, now, M) {
    const r = M.shotResult;
    const power = !!M.powerShot;
    const text = r === "goal" ? (power ? "POWER GOAL!" : "GOAL!") : r === "save" ? "SAVED!" : "MISS!";
    const color = r === "goal" ? C.gold : r === "save" ? C.blue : C.red;
    const pop = clamp((now - (M.animStart + 560)) / 180, 0, 1);
    const scale = power && r === "goal" ? 2 : pop < 1 ? 2 : 3;
    SS.panel(ctx, 42, 178, 156, 68, color, "rgba(8,14,28,0.95)");
    PX.rect(ctx, 42, 178, 156, 3, color);
    drawText(ctx, text, 120, 195, scale, color, { align: "center", outline: "#0a0f1c" });
    const sub = r === "goal"
      ? (M.beat ? "PAST A DIVING KEEPER!" : "THE NET BULGES!")
      : r === "save" ? "DENIED BY THE KEEPER!"
      : power ? "POWER SHOT SKIED IT!" : "OFF THE WOODWORK!";
    drawText(ctx, sub, 120, 228, 1, C.muted, { align: "center", shadow: false });
  }

  function drawConfetti(ctx, now, M) {
    const elapsed = (now - (M.doneAt || now)) / 1000;
    for (let i = 0; i < confetti.length; i++) {
      const c = confetti[i];
      const y = (c.y + elapsed * c.vy) % (H + 20) - 10;
      const x = c.x + Math.sin(elapsed * 2 + c.p) * 10;
      PX.rect(ctx, x, y, c.w, c.h, c.c);
    }
  }

  function shotSequenceString(M, idx) {
    const glyphs = ["<", "^", ">"];
    const shots = M.shots[idx] || [];
    const out = [];
    for (let i = 0; i < Math.min(6, shots.length); i++) {
      out.push(glyphs[shots[i]] || "?");
    }
    return out.join(" ");
  }

  function drawDone(ctx, now, M) {
    ctx.globalAlpha = 0.65;
    PX.rect(ctx, 0, 0, W, H, "#03050c");
    ctx.globalAlpha = 1;
    SS.hits.push({ x: 0, y: 0, w: W, h: H, sound: false, action: function () { } });

    const win = M.winner === 0;
    const playerWon = M.mode === "online" ? M.winner === M.onlinePlayer : win;
    if (M.mode === "local" || playerWon) drawConfetti(ctx, now, M);

    const isCupChamp = M.mode === "cup" && playerWon && M.cupStage === 2;
    if (isCupChamp && SS.drawTrophy) {
      SS.drawTrophy(ctx, 120, 36, 2);
    }

    SS.panel(ctx, 16, 66, 208, 286, playerWon || M.mode === "local" ? C.gold : C.red, C.panel);
    PX.rect(ctx, 16, 66, 208, 3, playerWon || M.mode === "local" ? C.gold : C.red);

    const headerSub = M.mode === "cup" ? M.cupRound : "FULL TIME";
    drawText(ctx, headerSub, 120, 78, 1, C.muted, { align: "center", shadow: false });

    let title;
    let color;
    if (M.mode === "local") {
      title = M.names[M.winner] + " WINS";
      color = M.kits[M.winner].shirt;
    } else if (isCupChamp) {
      title = "CUP CHAMPION!";
      color = C.gold;
    } else if (playerWon) {
      title = "YOU WIN!";
      color = C.gold;
    } else {
      title = M.mode === "cup" ? "CUP OVER" : "YOU LOSE";
      color = C.red;
    }
    const tw = PIXFONT.textWidth(title, 2);
    drawText(ctx, title, 120, 94, tw > 190 ? 1 : 2, color, { align: "center" });

    drawText(ctx, M.score[0] + " - " + M.score[1], 120, 122, 4, C.white, { align: "center", outline: "#0a0f1c" });
    drawText(ctx, "PENALTIES", 120, 156, 1, C.muted, { align: "center", shadow: false });

    PX.rect(ctx, 30, 172, 180, 1, C.line);
    const st = [
      { k: M.names[0], v: M.score[0] + "G", seq: shotSequenceString(M, 0), c: M.kits[0].shirt },
      { k: M.names[1], v: M.score[1] + "G", seq: shotSequenceString(M, 1), c: M.kits[1].shirt }
    ];
    st.forEach(function (s, i) {
      const y = 180 + i * 26;
      PX.rect(ctx, 30, y + 2, 4, 4, s.c);
      drawText(ctx, s.k, 38, y, 1, C.ink, { shadow: false });
      drawText(ctx, s.v + (s.seq ? " " + s.seq : ""), 210, y, 1, C.muted, { align: "right", shadow: false });
    });

    const cpuMode = M.mode === "ai" || M.mode === "cup" || M.mode === "daily";
    let statLine = cpuMode
      ? "SAVES " + M.saves[0] + " · TRUST " + M.tellsTrusted + "/" + M.tellsTotal + " · FOOLED " + M.tellsFooled
      : M.mode === "online" ? "ROOM " + M.room : "PASS AND PLAY CLASSIC";
    let statColor = C.goldDark;
    if (M.mode === "online" && M.peerOfflineUntil > now) {
      const secs = Math.max(0, Math.ceil((M.peerOfflineUntil - now) / 1000));
      statLine = "OPPONENT RECONNECTING — " + secs + "S";
      statColor = C.gold;
    } else if (M.mode === "online" && M.rematchAsked) {
      statLine = M.opponentRematch ? "STARTING REMATCH..." : "WAITING FOR OPPONENT...";
      statColor = C.gold;
    } else if (M.mode === "online" && M.opponentRematch) {
      statLine = "OPPONENT WANTS A REMATCH";
      statColor = C.cyan;
    }
    drawText(ctx, statLine, 120, 240, 1, statColor, { align: "center", shadow: false });

    if (M.mode === "online") {
      drawEmoteChips(ctx, now, M, 218);
    } else if (M.newAch && M.newAch.length) {
      drawText(ctx, "TROPHY: " + SS.progress.achievementName(M.newAch[0]), 120, 224, 1, C.gold2, { align: "center", shadow: false });
    } else if (M.mode === "daily") {
      const streak = SS.progress.liveDailyStreak(SS.prefs, M.dailyKey);
      const dl = playerWon ? (M.dailyFirst ? "DAILY DONE · STREAK " + streak : "DAILY ALREADY DONE") : "DAILY NOT BEATEN YET";
      drawText(ctx, dl, 120, 224, 1, C.cyan, { align: "center", shadow: false });
    }

    let primaryLabel = M.mode === "daily" ? "TRY AGAIN" : "REMATCH";
    if (M.mode === "online" && M.rematchAsked) primaryLabel = "REMATCH REQUESTED";
    else if (M.mode === "cup") {
      primaryLabel = (playerWon && M.cupStage < 2) ? "NEXT ROUND >" : "CUP BRACKET";
    }

    SS.button(ctx, {
      x: 32, y: 258, w: 176, h: 40,
      label: primaryLabel,
      accent: C.gold, color: C.gold,
      disabled: M.mode === "online" && M.rematchAsked,
      action: function () { SS.matchActions.rematch(); }
    });
    SS.button(ctx, {
      x: 32, y: 304, w: 176, h: 34, label: "MAIN MENU", color: C.muted,
      action: function () { SS.matchActions.quit(); }, sound: "back"
    });
  }

  const EMOTES = ["GG", "NICE", "WOW", "OOPS", "LOL", "CLOSE"];
  SS.EMOTES = EMOTES;

  function drawEmoteChips(ctx, now, M, y) {
    const w = 33, gap = 3, x0 = Math.round((W - (EMOTES.length * w + (EMOTES.length - 1) * gap)) / 2);
    const cool = M.emoteCoolUntil && now < M.emoteCoolUntil;
    for (let i = 0; i < EMOTES.length; i++) {
      const x = x0 + i * (w + gap);
      PX.rect(ctx, x, y, w, 16, "#12203c");
      PX.frame(ctx, x, y, w, 16, cool ? "#26324d" : "#3a4c6e", 1);
      drawText(ctx, EMOTES[i], x + w / 2, y + 5, 1, cool ? C.muted : C.ink, { align: "center", shadow: false });
      (function (id) {
        SS.hits.push({
          x: x, y: y, w: w, h: 16, sound: "click",
          action: function () {
            if (M.emoteCoolUntil && SS.now() < M.emoteCoolUntil) return;
            if (SS.multiplayer.emote(id)) {
              M.myEmote = { id: id, at: SS.now() };
              M.emoteCoolUntil = SS.now() + 1500;
            }
          }
        });
      })(i);
    }
  }

  function drawEmoteBubbles(ctx, now, M) {
    const show = function (e, mine, y) {
      if (!e || now - e.at > 2400) return;
      const text = (mine ? "YOU: " : "OPP: ") + (EMOTES[e.id] || "...");
      const tw = PIXFONT.textWidth(text, 1) + 14;
      const x = mine ? 8 : W - 8 - tw;
      ctx.globalAlpha = clamp(1 - (now - e.at - 1800) / 600, 0, 1);
      SS.panel(ctx, x, y, tw, 16, mine ? C.gold : C.cyan, "rgba(8,14,28,0.95)");
      drawText(ctx, text, x + tw / 2, y + 5, 1, mine ? C.gold2 : C.cyan, { align: "center", shadow: false });
      ctx.globalAlpha = 1;
    };
    show(M.emote, false, 44);
    show(M.myEmote, true, 44);
  }

  function drawNetworkWait(ctx, now, M) {
    ctx.globalAlpha = 0.78; PX.rect(ctx, 0, 0, W, H, "#03050c"); ctx.globalAlpha = 1;
    SS.hits.push({ x: 0, y: 0, w: W, h: H, sound: false, action: function () {} });
    let title = "WAITING FOR OPPONENT";
    let line = "YOUR PICK IS HIDDEN";
    let color = C.cyan;
    if (M.netStage === "choice") {
      title = "PICK LOCKED";
      line = "WAITING FOR THE OTHER PICK...";
    } else if (M.netStage === "next") {
      line = "SYNCING THE NEXT KICK";
    } else if (M.netStage === "reconnecting") {
      title = "RECONNECTING";
      line = "TRYING TO REACH THE RELAY...";
      color = C.gold;
    } else if (M.netStage === "peer_offline") {
      title = "OPPONENT RECONNECTING";
      line = Math.max(0, Math.ceil((M.peerOfflineUntil - SS.now()) / 1000)) + "S LEFT";
      color = C.gold;
    } else if (M.netStage === "peer") {
      title = "OPPONENT DISCONNECTED";
      line = "THE ROOM IS CLOSED. RETURN TO THE MENU.";
      color = C.red;
    } else if (M.netStage === "opponent") {
      line = "OPPONENT IS CHOOSING...";
    }
    SS.panel(ctx, 24, 144, 192, 128, color, C.panel);
    drawText(ctx, title, 120, 164, 1, color, { align: "center" });
    SS.paragraph(ctx, line, 42, 190, 156, C.ink, 1, 12);
    if (M.netStage === "choice" || M.netStage === "reconnecting") {
      const step = Math.floor(now / 180) % 3;
      for (let i = 0; i < 3; i++) {
        PX.rect(ctx, 111 + i * 9, 213, 4, 3, i === step ? color : C.line);
      }
    }
    SS.button(ctx, { x: 44, y: 222, w: 152, h: 34, label: "LEAVE ROOM", color: C.red, action: function () { SS.matchActions.quit(); }, sound: "back" });
    if (M.room) drawText(ctx, "ROOM " + M.room, 120, 260, 1, C.goldDark, { align: "center", shadow: false });
    if (M.netStage !== "peer" && M.netStage !== "reconnecting") drawEmoteChips(ctx, now, M, 280);
  }

  function drawPause(ctx, now, M) {
    ctx.globalAlpha = 0.72;
    PX.rect(ctx, 0, 0, W, H, "#03050c");
    ctx.globalAlpha = 1;
    SS.hits.push({ x: 0, y: 0, w: W, h: H, sound: false, action: function () { } });
    SS.panel(ctx, 28, 128, 184, 172, C.gold, C.panel);
    PX.rect(ctx, 28, 128, 184, 3, C.gold);
    drawText(ctx, "PAUSED", 120, 142, 2, C.gold, { align: "center" });
    drawText(ctx, SS.roundLabel(), 120, 166, 1, C.muted, { align: "center", shadow: false });
    drawText(ctx, M.names[0] + " " + M.score[0] + " - " + M.score[1] + " " + M.names[1], 120, 182, 1, C.ink, { align: "center", shadow: false });
    SS.button(ctx, {
      x: 44, y: 200, w: 152, h: 40, label: "RESUME", accent: C.gold, color: C.gold,
      action: function () { SS.matchActions.resume(SS.now()); }
    });
    SS.button(ctx, {
      x: 44, y: 248, w: 152, h: 36, label: "QUIT MATCH", color: C.red,
      action: function () { SS.matchActions.quit(); }, sound: "back"
    });
    drawText(ctx, "QUITTING DOES NOT COUNT A LOSS", 120, 314, 1, C.goldDark, { align: "center", shadow: false });
  }

  SS.matchDraw = function (ctx, now, M) {
    drawField(ctx, now, M);
    drawShotScene(ctx, now, M);
    drawScoreboard(ctx, now, M);

    if (M.paused && M.phase !== "done") {
      drawPause(ctx, now, M);
      return;
    }

    if (M.phase === "pass_shooter" || M.phase === "pass_keeper") {
      drawPass(ctx, now, M);
      return;
    }
    if (M.phase === "intro") {
      drawIntro(ctx, M);
      return;
    }
    if (M.phase === "a_choose" || M.phase === "k_choose") {
      drawHUD(ctx, now, M);
    }
    if ((M.phase === "anim" || M.phase === "result") && M.applied) {
      drawResultBanner(ctx, now, M);
    }
    if (M.phase === "done") {
      drawDone(ctx, now, M);
    } else if (M.phase === "waiting" && M.mode === "online") {
      drawNetworkWait(ctx, now, M);
    }
    if (M.mode === "online") drawEmoteBubbles(ctx, now, M);
  };
})();
