/* Spot Showdown — title, main menu, difficulty, and cup scenes. */
(function () {
  "use strict";
  const SS = window.SS;
  const W = SS.W, H = SS.H;

  function soundButton(ctx, x, y) {
    SS.iconButton(ctx, {
      x: x, y: y, size: 24,
      icon: SS.prefs.sound ? "soundOn" : "soundOff",
      color: SS.prefs.sound ? C.gold : C.muted,
      action: function () {
        SS.prefs.sound = !SS.prefs.sound;
        SS.savePrefs();
        if (SS.prefs.sound) SS.sound("click");
        SS.setFade();
      }
    });
  }

  // ---------------- TITLE ----------------

  SS.scenes.title = {
    enter: function () {
      SS.hideBoot();
      if (SS.prefs.sound) SS.sound("whistle");
    },
    draw: function (ctx, now) {
      SS.bg(ctx, now);
      // dark vignette panel behind the logo
      ctx.globalAlpha = 0.58;
      PX.rect(ctx, 0, 28, W, 214, "#050914");
      ctx.globalAlpha = 1;

      // dual crisscrossing stadium spotlights built from stepped pixel bands
      const sweep1 = (now / 26) % 360;
      const sweep2 = ((now / 34) + 180) % 360;
      const sx1 = 120 + Math.sin(sweep1 * Math.PI / 180) * 125;
      const sx2 = 120 + Math.sin(sweep2 * Math.PI / 180) * 115;
      for (let y = 36; y < 246; y += 8) {
        const t = (y - 36) / 210;
        const c1 = Math.round(sx1 * (1 - t) + 120 * t);
        const c2 = Math.round(sx2 * (1 - t) + 120 * t);
        const half = Math.round(5 + t * 72);
        ctx.globalAlpha = 0.055 - t * 0.022;
        PX.rect(ctx, c1 - half, y, half * 2, 8, "#ffe9a8");
        ctx.globalAlpha = 0.04 - t * 0.018;
        PX.rect(ctx, c2 - half, y, half * 2, 8, "#9be8ff");
      }
      ctx.globalAlpha = 1;

      // floating dust motes in the floodlights
      for (let m = 0; m < 10; m++) {
        const mx = Math.round(30 + ((m * 37 + now * 0.012) % 180));
        const my = Math.round(48 + ((m * 29 - now * 0.009 + 400) % 140));
        if (Math.sin(now / 240 + m) > 0.2) {
          PX.px(ctx, mx, my, m % 2 ? "#fff0b4" : C.cyan);
        }
      }

      // bouncing & spinning 3D ball above the logo
      const phase = (now / 560) * Math.PI;
      const bounce = Math.abs(Math.sin(phase));
      const by = 68 - bounce * 24;
      const shadowW = Math.round(26 - bounce * 10);
      PX.rect(ctx, Math.round(120 - shadowW / 2), 88, shadowW, 2, "rgba(0,0,0,0.42)");
      drawBall(ctx, 120, by, 8, now / 220);
      if (bounce < 0.12) {
        // tiny turf impact sparks when ball hits ground
        PX.px(ctx, 110, 87, C.gold2);
        PX.px(ctx, 130, 87, C.gold2);
      }

      SS.logo(ctx, 120, 102, false);

      // glowing arcade CTA pill around TAP TO PLAY
      const pulse = 0.55 + 0.45 * Math.sin(now / 280);
      SS.panel(ctx, 36, 292, 168, 34, C.gold, "rgba(14,24,46,0.92)");
      ctx.globalAlpha = pulse;
      drawText(ctx, "TAP TO PLAY", 120, 302, 2, C.gold2, { align: "center" });
      ctx.globalAlpha = 1;
      drawText(ctx, "OR PRESS SPACE", 120, 333, 1, C.muted, { align: "center", shadow: false });

      PX.rect(ctx, 20, 348, W - 40, 1, "rgba(245,196,81,0.35)");
      drawText(ctx, "PIXEL PENALTY DUELS", 120, 358, 1, C.cyan, { align: "center", shadow: false });
      const versionName = (window.SS_VERSION && window.SS_VERSION.name) || "DEV";
      const versionLabel = versionName === "DEV" ? "DEV BUILD" : "V" + versionName;
      drawText(ctx, versionLabel + " · PLAY OFFLINE OR ONLINE", 120, 374, 1, C.muted, { align: "center", shadow: false });

      soundButton(ctx, W - 32, 8);
      SS.hits.push({
        x: 0, y: 0, w: W, h: H, sound: false,
        action: function () { SS.go("menu"); }
      });
    },
    key: function (code) {
      if (code === "Space" || code === "Enter" || code === "ArrowUp") {
        SS.go("menu");
        return true;
      }
      return false;
    },
    back: function () { return false; }
  };

  // ---------------- MAIN MENU ----------------

  SS.scenes.menu = {
    draw: function (ctx, now) {
      SS.bg(ctx, now);
      ctx.globalAlpha = 0.82;
      PX.rect(ctx, 0, 0, W, H, "#050914");
      ctx.globalAlpha = 1;

      SS.header(ctx, "SPOT SHOWDOWN", {
        onBack: function () { SS.go("title"); },
        right: function (c) { soundButton(c, W - 32, 3); }
      });

      const stats = SS.prefs.stats;
      SS.button(ctx, {
        x: 12, y: 44, w: 104, h: 46, icon: "ball", label: "QUICK MATCH",
        sub: "PLAY CPU", scale: 1, accent: C.gold, iconColor: C.gold,
        action: function () { SS.go("diff"); }
      });
      SS.button(ctx, {
        x: 124, y: 44, w: 104, h: 46, icon: "trophy", label: "CUP MODE",
        sub: "3 ROUNDS", scale: 1, accent: C.green, iconColor: C.gold2,
        action: function () { SS.go("cup"); }
      });
      SS.button(ctx, {
        x: 12, y: 96, w: 104, h: 46, icon: "duel", label: "LOCAL DUEL",
        sub: "PASS PLAY", iconColor: C.cyan, accent: C.cyan,
        action: function () {
          SS.go("match", { mode: "local", diff: "pro" });
        }
      });
      SS.button(ctx, {
        x: 124, y: 96, w: 104, h: 46, icon: "lock", label: "ONLINE",
        sub: "HOST OR JOIN", iconColor: C.gold, accent: C.gold,
        action: function () { SS.go("multiplayer"); }
      });
      const dKey = SS.progress.dailyKey();
      const dState = SS.progress.cleanDaily(SS.prefs.daily);
      const dDone = dState.key === dKey && dState.won;
      const dStreak = SS.progress.liveDailyStreak(SS.prefs, dKey);
      SS.button(ctx, {
        x: 12, y: 148, w: 104, h: 46, icon: "flame", label: "DAILY",
        sub: dDone ? "DONE · " + dStreak + " DAY" : "NEW CHALLENGE", scale: 1,
        iconColor: dDone ? C.green : C.red, accent: dDone ? C.green : C.red,
        action: function () { SS.go("match", { mode: "daily" }); }
      });
      const trophyCount = Object.keys(SS.prefs.ach || {}).length;
      SS.button(ctx, {
        x: 124, y: 148, w: 104, h: 46, icon: "star", label: "TROPHIES",
        sub: trophyCount + " OF " + SS.progress.ACHIEVEMENTS.length, scale: 1,
        iconColor: C.gold2, accent: C.gold2,
        action: function () { SS.go("trophies"); }
      });
      SS.button(ctx, {
        x: 12, y: 200, w: 104, h: 46, icon: "shirt", label: "CUSTOMIZE",
        sub: "NAMES · KITS", iconColor: C.purple, accent: C.purple,
        action: function () { SS.go("customize"); }
      });
      SS.button(ctx, {
        x: 124, y: 200, w: 104, h: 46, icon: "question", label: "HOW TO PLAY",
        sub: "RULES", iconColor: C.blue, accent: C.blue,
        action: function () { SS.go("how"); }
      });
      SS.button(ctx, {
        x: 12, y: 252, w: 216, h: 46, icon: "gear", label: "SETTINGS",
        sub: "SOUND · HAPTICS · DATA", iconColor: C.muted, accent: C.muted,
        action: function () { SS.go("settings"); }
      });

      // stats strip with top accent bars
      const boxes = [
        { label: "WINS", value: stats.wins, color: C.gold },
        { label: "STREAK", value: stats.streak, color: C.cyan },
        { label: "BEST", value: stats.best, color: C.purple }
      ];
      boxes.forEach(function (b, i) {
        const x = 12 + i * 73, y = 312;
        SS.panel(ctx, x, y, 68, 52, C.line, C.panel);
        PX.rect(ctx, x + 2, y + 1, 64, 2, b.color);
        drawText(ctx, String(b.value), x + 34, y + 10, 3, b.color, { align: "center" });
        drawText(ctx, b.label, x + 34, y + 39, 1, C.muted, { align: "center", shadow: false });
      });

      const line = stats.games === 0
        ? "YOUR FIRST MATCH IS WAITING"
        : "GAMES " + stats.games + " · GOALS " + stats.goals + " · SAVES " + stats.saves;
      drawText(ctx, line, W / 2, 376, 1, C.muted, { align: "center", shadow: false });

      PX.rect(ctx, 70, 390, 100, 1, "rgba(255,255,255,0.12)");
      drawText(ctx, "CHOOSE YOUR MATCH", W / 2, 400, 1, C.gold, { align: "center", shadow: false });
    },
    key: function (code) {
      if (code === "Space" || code === "Enter") { SS.go("diff"); return true; }
      return false;
    }
  };

  // ---------------- DIFFICULTY ----------------

  const DIFFS = [
    { id: "rookie", name: "ROOKIE", color: C.green, desc: "SLOW READS · HONEST TELLS", stars: 1, kit: 3 },
    { id: "pro", name: "PRO", color: C.gold, desc: "MIXES IT UP · SHARP TELLS", stars: 2, kit: 2 },
    { id: "legend", name: "LEGEND", color: C.red, desc: "READS HABITS · LIES OFTEN", stars: 3, kit: 1 }
  ];

  SS.scenes.diff = {
    draw: function (ctx, now) {
      SS.bg(ctx, now);
      ctx.globalAlpha = 0.85;
      PX.rect(ctx, 0, 0, W, H, "#050914");
      ctx.globalAlpha = 1;

      SS.header(ctx, "QUICK MATCH", {
        onBack: function () { SS.go("menu"); },
        right: function (c) { soundButton(c, W - 32, 3); }
      });

      drawText(ctx, "CHOOSE YOUR OPPONENT", W / 2, 44, 1, C.muted, { align: "center", shadow: false });

      DIFFS.forEach(function (d, i) {
        const x = 14, y = 62 + i * 78, w = 212, h = 68;
        const glow = 0.05 + 0.03 * Math.sin(now / 500 + i);
        SS.panel(ctx, x, y, w, h, C.line, C.panel2);
        PX.rect(ctx, x, y, 4, h, d.color);
        ctx.globalAlpha = glow;
        PX.rect(ctx, x + 4, y, w - 4, h, d.color);
        ctx.globalAlpha = 1;

        drawText(ctx, d.name, x + 16, y + 12, 2, d.color);
        drawText(ctx, d.desc, x + 16, y + 34, 1, C.muted, { shadow: false });
        for (let s = 0; s < 3; s++) {
          drawIcon(ctx, "star", x + w - 54 + s * 13, y + 14, s < d.stars ? d.color : "#2a3550", 1);
        }
        drawText(ctx, "PLAY >", x + w - 14, y + h - 18, 1, d.color, { align: "right" });

        // spinning ball icon bottom-left of the card
        drawBall(ctx, x + 22, y + h - 17, 5, now / 400 + i);

        SS.hits.push({
          x: x, y: y, w: w, h: h,
          action: function () {
            SS.go("match", { mode: "ai", diff: d.id });
          }
        });
      });

      SS.panel(ctx, 14, 302, 212, 52, C.line, C.panel);
      drawText(ctx, "KICKS + CLOCK IN SETTINGS", W / 2, 312, 1, C.ink, { align: "center", shadow: false });
      drawText(ctx, "3 OR 5 KICKS · 5/10/15 SEC", W / 2, 328, 1, C.muted, { align: "center", shadow: false });
      drawText(ctx, "ROOKIE IS BEST FOR A FIRST RUN", W / 2, 344, 1, C.goldDark, { align: "center", shadow: false });

      drawText(ctx, "TAP A CARD TO KICK OFF", W / 2, 378, 1, C.muted, { align: "center", shadow: false });
    },
    key: function (code) {
      if (code === "Digit1") { SS.go("match", { mode: "ai", diff: "rookie" }); return true; }
      if (code === "Digit2") { SS.go("match", { mode: "ai", diff: "pro" }); return true; }
      if (code === "Digit3") { SS.go("match", { mode: "ai", diff: "legend" }); return true; }
      return false;
    }
  };

  // ---------------- CUP MODE (3-ROUND KNOCKOUT) ----------------

  const CUP_STAGES = [
    { stage: 0, round: "QUARTERFINAL", name: "ROOKIE XI", diff: "rookie", kit: 3, num: 1, color: C.green, personality: "lefty", desc: "HONEST TELLS · FAVORS LEFT" },
    { stage: 1, round: "SEMIFINAL", name: "PRO UNITED", diff: "pro", kit: 2, num: 1, color: C.gold, personality: "wall", desc: "SHARP READS · GREAT KEEPER" },
    { stage: 2, round: "CUP FINAL", name: "LEGEND FC", diff: "legend", kit: 1, num: 1, color: C.red, personality: "gambler", desc: "HEAVY BLUFFS · POWER SHOTS" }
  ];
  SS.CUP_STAGES = CUP_STAGES;

  SS.scenes.cup = {
    draw: function (ctx, now) {
      SS.bg(ctx, now);
      ctx.globalAlpha = 0.88;
      PX.rect(ctx, 0, 0, W, H, "#050914");
      ctx.globalAlpha = 1;

      SS.header(ctx, "SHOWDOWN CUP", {
        onBack: function () { SS.go("menu"); },
        right: function (c) { soundButton(c, W - 32, 3); }
      });

      const cupsWon = (SS.prefs.stats && SS.prefs.stats.cupsWon) || 0;
      drawText(ctx, "WIN 3 KNOCKOUT ROUNDS FOR THE TROPHY", W / 2, 42, 1, C.muted, { align: "center", shadow: false });

      CUP_STAGES.forEach(function (st, i) {
        const x = 14, y = 58 + i * 74, w = 212, h = 64;
        SS.panel(ctx, x, y, w, h, C.line, C.panel2);
        PX.rect(ctx, x, y, 4, h, st.color);
        drawText(ctx, "ROUND " + (i + 1) + " · " + st.round, x + 12, y + 8, 1, st.color, { shadow: false });
        drawText(ctx, st.name, x + 12, y + 22, 2, C.white);
        drawText(ctx, st.desc, x + 12, y + 44, 1, C.muted, { shadow: false });
        SS.drawShirt(ctx, x + w - 42, y + 14, SS.KITS[st.kit], st.num, 2);
      });

      SS.panel(ctx, 14, 284, 212, 44, C.gold, C.panel);
      if (SS.drawTrophy) SS.drawTrophy(ctx, 32, 293, 2);
      else drawIcon(ctx, "trophy", 26, 299, C.gold, 2);
      drawText(ctx, "CUPS WON: " + cupsWon, 52, 294, 2, C.gold);
      drawText(ctx, "ONE LOSS ELIMINATES YOUR RUN", 52, 314, 1, C.muted, { shadow: false });

      SS.button(ctx, {
        x: 14, y: 338, w: 212, h: 38,
        icon: "trophy", iconColor: C.gold, accent: C.gold,
        label: "START CUP RUN", scale: 2,
        action: function () {
          SS.go("match", { mode: "cup", cupStage: 0, diff: "rookie" });
        }
      });
      drawText(ctx, "QUARTERFINAL VS ROOKIE XI", W / 2, 383, 1, C.muted, { align: "center", shadow: false });

      drawText(ctx, "PRESS SPACE OR TAP TO ENTER THE CUP", W / 2, 404, 1, C.muted, { align: "center", shadow: false });
    },
    key: function (code) {
      if (code === "Space" || code === "Enter") {
        SS.go("match", { mode: "cup", cupStage: 0, diff: "rookie" });
        return true;
      }
      return false;
    }
  };
})();
