/* Spot Showdown — customize, how to play and settings scenes. */
(function () {
  "use strict";
  const SS = window.SS;
  const W = SS.W, H = SS.H;

  // ---------------- CUSTOMIZE ----------------

  function kitOf(prefs, which) { return SS.KITS[which === 1 ? prefs.p1Kit : prefs.p2Kit]; }

  function symButton(ctx, x, y, label, color, action) {
    PX.rect(ctx, x, y, 20, 20, C.panel2);
    PX.frame(ctx, x, y, 20, 20, C.line, 1);
    drawText(ctx, label, x + 10, y + 7, 1, color || C.gold, { align: "center", shadow: false });
    if (action) SS.hits.push({ x: x, y: y, w: 20, h: 20, action: action });
  }

  function drawPlayerCard(ctx, idx, y) {
    const p = SS.prefs;
    const kitIdx = idx === 0 ? p.p1Kit : p.p2Kit;
    const kit = SS.KITS[kitIdx];
    const name = idx === 0 ? p.p1Name : p.p2Name;
    const num = idx === 0 ? p.p1Num : p.p2Num;
    const x = 10, w = 220, h = 142;
    const accent = kit.shirt;

    SS.panel(ctx, x, y, w, h, C.line, C.panel);
    PX.rect(ctx, x, y, 4, h, accent);
    SS.tag(ctx, idx === 0 ? "P1" : "P2", x + 12, y + 14, accent);

    // jersey preview
    SS.drawShirt(ctx, x + 14, y + 44, kit, num, 3);
    drawText(ctx, "KIT " + (kitIdx + 1), x + 31, y + 126, 1, C.muted, { align: "center", shadow: false });

    const rx = x + 62;

    // name
    SS.button(ctx, {
      x: rx, y: y + 8, w: 148, h: 30,
      label: name, sub: "TAP TO EDIT", scale: 1,
      bg: C.panel2, border: C.line,
      action: function () {
        SS.openTextInput({
          x: rx, y: y + 8, w: 148, h: 30,
          value: name, maxLength: 10,
          fallback: idx === 0 ? "PLAYER 1" : "PLAYER 2",
          onSave: function (v) {
            if (idx === 0) SS.prefs.p1Name = v; else SS.prefs.p2Name = v;
            SS.savePrefs();
            SS.setFade();
          }
        });
      }
    });

    // kit arrows
    drawText(ctx, "KIT", rx, y + 50, 1, C.muted, { shadow: false });
    SS.iconButton(ctx, {
      x: rx + 26, y: y + 45, size: 20, icon: "back", color: C.muted,
      action: function () { cycleKit(idx, -1); }, sound: "click"
    });
    drawText(ctx, kit.name, rx + 90, y + 51, 1, kit.shirt, { align: "center", shadow: false });
    SS.iconButton(ctx, {
      x: rx + 132, y: y + 45, size: 20, icon: "next", color: C.muted,
      action: function () { cycleKit(idx, 1); }
    });

    // number
    drawText(ctx, "NO.", rx, y + 76, 1, C.muted, { shadow: false });
    symButton(ctx, rx + 26, y + 72, "-", C.gold, function () { cycleNum(idx, -1); });
    drawNum(ctx, String(num), rx + 90 - 2, y + 80, 2, C.gold);
    symButton(ctx, rx + 132, y + 72, "+", C.gold, function () { cycleNum(idx, 1); });

    drawText(ctx, "TAP THE NAME OR USE THE ARROWS", x + w / 2, y + 112, 1, C.muted, { align: "center", shadow: false });
  }

  function cycleKit(idx, dir) {
    const key = idx === 0 ? "p1Kit" : "p2Kit";
    let k = SS.prefs[key];
    for (let n = 0; n < SS.KITS.length; n++) {
      k = (k + dir + SS.KITS.length) % SS.KITS.length;
      if (SS.progress.kitUnlocked(SS.prefs.ach, k)) break;
    }
    SS.prefs[key] = k;
    SS.savePrefs();
    SS.setFade();
  }

  function cycleNum(idx, dir) {
    const key = idx === 0 ? "p1Num" : "p2Num";
    let v = SS.prefs[key] + dir;
    if (v > 99) v = 1;
    if (v < 1) v = 99;
    SS.prefs[key] = v;
    SS.savePrefs();
    SS.setFade();
  }

  SS.scenes.customize = {
    enter: function () { SS.closeTextInput(); },
    draw: function (ctx, now) {
      SS.bg(ctx, now);
      ctx.globalAlpha = 0.9;
      PX.rect(ctx, 0, 0, W, H, "#050914");
      ctx.globalAlpha = 1;
      SS.header(ctx, "CUSTOMIZE", {
        onBack: function () { SS.closeTextInput(); SS.go("menu"); },
        right: function (c) {
          SS.iconButton(c, {
            x: W - 32, y: 3, size: 24, icon: "duel", color: C.muted,
            action: function () {
              // swap sides for fun
              const p = SS.prefs;
              const t = [p.p1Name, p.p1Num, p.p1Kit];
              p.p1Name = p.p2Name; p.p1Num = p.p2Num; p.p1Kit = p.p2Kit;
              p.p2Name = t[0]; p.p2Num = t[1]; p.p2Kit = t[2];
              SS.savePrefs(); SS.setFade(); SS.toast("SIDES SWAPPED");
            }
          });
        }
      });
      drawText(ctx, "SWAP", W - 20, 36, 1, C.muted, { align: "center", shadow: false });

      drawPlayerCard(ctx, 0, 38);
      drawPlayerCard(ctx, 1, 184);

      SS.button(ctx, {
        x: 10, y: 336, w: 220, h: 42, label: "BACK TO MENU", accent: C.gold,
        action: function () { SS.go("menu"); }, sound: "back"
      });

      drawText(ctx, "NAMES SAVE AUTOMATICALLY", W / 2, 388, 1, C.muted, { align: "center", shadow: false });
      drawText(ctx, "KITS " + SS.KITS.filter(function (k, i) { return SS.progress.kitUnlocked(SS.prefs.ach, i); }).length + "/" + SS.KITS.length + " · TROPHIES UNLOCK MORE", W / 2, 402, 1, C.goldDark, { align: "center", shadow: false });
    }
  };

  // ---------------- HOW TO PLAY ----------------

  const PAGES = [
    {
      title: "THE SHOOTOUT",
      icon: "ball",
      lines: [
        "Players alternate between shooter and keeper.",
        "Choose three or five kicks in Settings. Most goals wins.",
        "All square? Sudden death decides it.",
        "If a lead becomes impossible to catch, the match ends early."
      ],
      art: "match"
    },
    {
      title: "SHOOTING",
      icon: "duel",
      lines: [
        "Pick LEFT, CENTER or RIGHT. The keeper dives at the same time.",
        "Before you pick, a TELL shows where the keeper is leaning.",
        "A tell can be true or a lie. Run out of clock and the game picks for you.",
        "Turn random misses off in Settings for direct input."
      ],
      art: "shoot"
    },
    {
      title: "KEEPING",
      icon: "lock",
      lines: [
        "Pick DIVE LEFT, STAY CENTER or DIVE RIGHT.",
        "Match the shooter's zone and you make the save.",
        "Strikers have tells too. Watch their eyes.",
        "Reading habits is the real game. Mix up your own choices."
      ],
      art: "keep"
    },
    {
      title: "POWER & BLUFFS",
      icon: "flame",
      lines: [
        "Tap POWER SHOT (or press P) before you pick. You get 2 per match.",
        "It beats a correct save about 1 time in 3, but is skied 1 time in 5 if the keeper guessed wrong.",
        "The CPU watches how you treat tells. Always trust them and it starts to lie. Always doubt them and it turns honest.",
        "Every CPU has habits. Read the SCOUT note before kickoff."
      ],
      art: "shoot"
    },
    {
      title: "MODES & ONLINE",
      icon: "trophy",
      lines: [
        "DAILY: one new opponent every day. Beat it to build a streak.",
        "CUP: Rookie, Pro and Legend in a knockout run.",
        "ONLINE: host a public game anyone can join, hit Quick Match, or share a private code.",
        "Win trophies to unlock new kits in CUSTOMIZE."
      ],
      art: "duel"
    }
  ];

  let page = 0;

  function drawArt(ctx, kind, x, y, w, h) {
    SS.miniPitch(ctx, x, y, w, h);
    const cy = y + h / 2;
    if (kind === "shoot") {
      drawText(ctx, "<", x + 18, cy - 3, 2, C.gold, { align: "center" });
      drawText(ctx, "^", x + w / 2, y + 6, 2, C.cyan, { align: "center" });
      drawText(ctx, ">", x + w - 18, cy - 3, 2, C.gold, { align: "center" });
      drawBall(ctx, x + w / 2, cy + 6, 6);
    } else if (kind === "keep") {
      drawText(ctx, "[ ]", x + 38, cy - 6, 2, C.blue, { align: "center" });
      drawText(ctx, "|", x + w / 2, cy - 6, 2, C.blue, { align: "center" });
      drawText(ctx, "[ ]", x + w - 38, cy - 6, 2, C.blue, { align: "center" });
      drawText(ctx, "DIVE · STAY · DIVE", x + w / 2, y + h - 12, 1, C.white, { align: "center", shadow: false });
    } else if (kind === "duel") {
      SS.drawShirt(ctx, x + w / 2 - 52, cy - 24, SS.KITS[0], 10, 2);
      SS.drawShirt(ctx, x + w / 2 + 20, cy - 24, SS.KITS[2], 9, 2);
      drawText(ctx, "VS", x + w / 2, cy - 4, 1, C.gold, { align: "center" });
    } else {
      // mini goal + pips
      const gx = x + w / 2 - 46, gy = y + 6;
      PX.rect(ctx, gx, gy, 92, 30, "rgba(0,0,0,0.35)");
      PX.frame(ctx, gx, gy, 92, 30, "#dfe8ff", 1);
      for (let i = 1; i < 6; i++) PX.rect(ctx, gx + i * 15, gy + 1, 1, 28, "rgba(255,255,255,0.16)");
      for (let i = 0; i < 5; i++) {
        PX.rect(ctx, x + 22 + i * 20, y + h - 16, 10, 6, i < 3 ? C.gold : "#ffffff");
        if (i >= 3) PX.frame(ctx, x + 22 + i * 20, y + h - 16, 10, 6, C.muted, 1);
      }
      drawBall(ctx, gx + 88, gy + 44, 5);
    }
  }

  SS.scenes.how = {
    enter: function () { page = 0; },
    draw: function (ctx, now) {
      SS.bg(ctx, now);
      ctx.globalAlpha = 0.9;
      PX.rect(ctx, 0, 0, W, H, "#050914");
      ctx.globalAlpha = 1;
      SS.header(ctx, "HOW TO PLAY", { onBack: function () { SS.go("menu"); } });

      const p = PAGES[page];
      SS.panel(ctx, 12, 40, 216, 296, C.line, C.panel);
      PX.rect(ctx, 12, 40, 216, 3, C.gold);

      drawText(ctx, p.title, 24, 54, 2, C.ink);
      drawIcon(ctx, p.icon, 200, 54, C.gold, 2);

      drawArt(ctx, p.art, 24, 80, 192, 66);

      let ty = 160;
      p.lines.forEach(function (line) {
        ty += SS.paragraph(ctx, line, 24, ty, 190, C.muted, 1, 11) + 5;
      });

      // page dots
      for (let i = 0; i < PAGES.length; i++) {
        PX.rect(ctx, 106 + i * 9, 344, 6, 6, i === page ? C.gold : "#24365c");
      }

      SS.button(ctx, {
        x: 12, y: 360, w: 70, h: 40, label: "< BACK", disabled: page === 0,
        action: function () { page = Math.max(0, page - 1); SS.setFade(); }, sound: "back"
      });
      const last = page === PAGES.length - 1;
      SS.button(ctx, {
        x: 90, y: 360, w: 138, h: 40,
        label: last ? "LET'S PLAY >" : "NEXT >",
        accent: C.gold, color: C.gold,
        action: function () {
          if (last) SS.go("diff");
          else { page++; SS.setFade(); }
        }
      });

      drawText(ctx, (page + 1) + " / " + PAGES.length, 120, 408, 1, C.muted, { align: "center", shadow: false });
    },
    key: function (code) {
      if (code === "ArrowRight" || code === "Space" || code === "Enter") {
        if (page === PAGES.length - 1) SS.go("diff"); else page++;
        return true;
      }
      if (code === "ArrowLeft") { page = Math.max(0, page - 1); return true; }
      return false;
    }
  };

  // ---------------- SETTINGS ----------------

  let confirmReset = false;

  function toggleRow(ctx, y, label, desc, on, action) {
    SS.button(ctx, {
      x: 12, y: y, w: 216, h: 34,
      label: label, sub: desc,
      bg: C.panel, border: C.line,
      action: action,
      right: on ? "ON" : "OFF",
      rightColor: on ? C.green : C.muted
    });
  }

  SS.scenes.settings = {
    enter: function () { confirmReset = false; },
    draw: function (ctx, now) {
      SS.bg(ctx, now);
      ctx.globalAlpha = 0.9;
      PX.rect(ctx, 0, 0, W, H, "#050914");
      ctx.globalAlpha = 1;
      SS.header(ctx, "SETTINGS", {
        onBack: function () { SS.go("menu"); },
        right: function (c) {
          const v = (window.SS_VERSION && window.SS_VERSION.name) || "DEV";
          drawText(c, v === "DEV" ? "DEV" : "V" + v, W - 8, 11, 1, C.muted, { align: "right", shadow: false });
        }
      });

      const p = SS.prefs;
      toggleRow(ctx, 36, "SOUND", "RETRO SYNTH SFX", p.sound, function () {
        p.sound = !p.sound; SS.savePrefs();
        if (p.sound) SS.sound("click");
        SS.setFade();
      });
      toggleRow(ctx, 72, "HAPTICS", "VIBRATION ON KICKS", p.haptics, function () {
        p.haptics = !p.haptics; SS.savePrefs();
        SS.buzz(20); SS.setFade();
      });
      toggleRow(ctx, 108, "SCANLINES", "SUBTLE CRT SCREEN FILTER", p.scanlines, function () {
        p.scanlines = !p.scanlines; SS.savePrefs(); SS.setFade();
      });
      toggleRow(ctx, 144, "RANDOM MISSES", "OFF = SHOTS ALWAYS FOLLOW INPUT", p.randomMisses, function () {
        p.randomMisses = !p.randomMisses; SS.savePrefs(); SS.setFade();
      });
      toggleRow(ctx, 180, "REDUCE MOTION", "NO SCREEN SHAKE OR FLASHES", p.reduceMotion, function () {
        p.reduceMotion = !p.reduceMotion; p.reduceMotionSet = true; SS.savePrefs(); SS.setFade();
      });

      SS.button(ctx, {
        x: 12, y: 218, w: 104, h: 34, label: "KICKS: " + p.kicksPerSide,
        sub: "PER PLAYER", bg: C.panel, border: C.line,
        action: function () { p.kicksPerSide = p.kicksPerSide === 5 ? 3 : 5; SS.savePrefs(); SS.setFade(); }
      });
      SS.button(ctx, {
        x: 124, y: 218, w: 104, h: 34, label: "CLOCK: " + p.shotSeconds + "S",
        sub: "SHOT TIMER", bg: C.panel, border: C.line,
        action: function () { p.shotSeconds = p.shotSeconds === 5 ? 10 : p.shotSeconds === 10 ? 15 : 5; SS.savePrefs(); SS.setFade(); }
      });

      // career stats (3x3 grid including LOSSES, ONLINE W-L, and LOCAL games)
      SS.panel(ctx, 12, 256, 216, 66, C.line, C.panel);
      drawText(ctx, "CAREER STATS", 22, 262, 1, C.gold, { shadow: false });
      if (p.stats.cupsWon > 0) {
        drawText(ctx, "CUPS: " + p.stats.cupsWon, 218, 262, 1, C.cyan, { align: "right", shadow: false });
      }
      PX.rect(ctx, 22, 273, 196, 1, C.line);
      const st = p.stats;
      const cells = [
        ["GAMES", st.games], ["WINS", st.wins], ["LOSSES", st.losses],
        ["GOALS", st.goals], ["SAVES", st.saves], ["STREAK", st.streak],
        ["BEST", st.best], ["ONLINE", (st.onlineWins || 0) + "-" + (st.onlineLosses || 0)], ["LOCAL", st.localGames || 0]
      ];
      const rowYs = [277, 291, 305];
      cells.forEach(function (c, i) {
        const cx = 22 + (i % 3) * 65;
        const cy = rowYs[Math.floor(i / 3)];
        drawText(ctx, String(c[1]), cx + 27, cy, 1, C.ink, { align: "center", shadow: false });
        drawText(ctx, c[0], cx + 27, cy + 7, 1, C.muted, { align: "center", shadow: false });
      });

      SS.button(ctx, {
        x: 12, y: 328, w: 104, h: 32, label: "CLEAR STATS",
        color: C.red, border: "#4a2028",
        action: function () { confirmReset = true; }, sound: "back"
      });
      SS.button(ctx, {
        x: 124, y: 328, w: 104, h: 32, label: "EXPORT DATA",
        action: function () { SS.exportBackup(); SS.toast("BACKUP EXPORTED"); }
      });
      SS.button(ctx, {
        x: 12, y: 366, w: 216, h: 28, label: "IMPORT BACKUP FILE",
        action: function () {
          const input = document.createElement("input"); input.type = "file"; input.accept = ".json,application/json,text/plain";
          input.onchange = function () {
            if (!input.files || !input.files[0]) return;
            const reader = new FileReader();
            reader.onload = function () {
              if (SS.importBackup(String(reader.result || ""))) SS.toast("BACKUP IMPORTED");
              else SS.toast("INVALID BACKUP FILE");
            };
            reader.readAsText(input.files[0]);
          };
          input.click();
        }
      });

      if (confirmReset) {
        PX.rect(ctx, 0, 0, W, H, "rgba(3,5,12,0.82)");
        SS.hits.push({ x: 0, y: 0, w: W, h: H, sound: false, action: function () { } });
        SS.panel(ctx, 26, 140, 188, 130, C.red, C.panel);
        drawText(ctx, "CLEAR STATS?", W / 2, 156, 2, C.red, { align: "center" });
        drawText(ctx, "WINS, STREAK AND TOTALS", W / 2, 184, 1, C.muted, { align: "center", shadow: false });
        drawText(ctx, "WILL BE WIPED.", W / 2, 198, 1, C.muted, { align: "center", shadow: false });
        SS.button(ctx, {
          x: 38, y: 218, w: 76, h: 36, label: "CANCEL",
          action: function () { confirmReset = false; }, sound: "back"
        });
        SS.button(ctx, {
          x: 126, y: 218, w: 76, h: 36, label: "CLEAR", color: C.red,
          action: function () {
            SS.resetStats(); confirmReset = false; SS.setFade(); SS.toast("STATS CLEARED");
          }, sound: false
        });
      }
    },
    back: function () {
      if (confirmReset) { confirmReset = false; return true; }
      return false;
    }
  };

  // ---------------- TROPHIES ----------------

  SS.scenes.trophies = {
    draw: function (ctx, now) {
      SS.bg(ctx, now);
      ctx.globalAlpha = 0.9;
      PX.rect(ctx, 0, 0, W, H, "#050914");
      ctx.globalAlpha = 1;
      SS.header(ctx, "TROPHIES", { onBack: function () { SS.go("menu"); } });

      const P = SS.progress, ach = SS.prefs.ach || {};
      const kitFor = {};
      Object.keys(P.KIT_UNLOCKS).forEach(function (k) { kitFor[P.KIT_UNLOCKS[k]] = SS.KITS[k].name; });
      P.ACHIEVEMENTS.forEach(function (a, i) {
        const y = 40 + i * 30, on = !!ach[a.id];
        SS.panel(ctx, 12, y, 216, 27, on ? C.gold : C.line, on ? C.panel2 : C.panel);
        drawIcon(ctx, on ? "star" : "lock", 20, y + 9, on ? C.gold2 : "#33425f", 1);
        drawText(ctx, a.name, 36, y + 5, 1, on ? C.white : "#8d9abd", { shadow: false });
        if (kitFor[a.id]) drawText(ctx, "KIT: " + kitFor[a.id], 222, y + 5, 1, on ? C.cyan : "#33425f", { align: "right", shadow: false });
        drawText(ctx, a.desc, 36, y + 16, 1, on ? C.muted : "#6b7a9c", { shadow: false });
      });

      const total = P.ACHIEVEMENTS.length, got = Object.keys(ach).length;
      drawText(ctx, got + " OF " + total + " TROPHIES", W / 2, 346, 1, C.gold, { align: "center", shadow: false });
      const s = SS.prefs.stats;
      drawText(ctx, "POWER GOALS " + (s.powerGoals || 0) + " · CLEAN SHEETS " + (s.cleanSheets || 0), W / 2, 360, 1, C.muted, { align: "center", shadow: false });
      SS.button(ctx, {
        x: 12, y: 378, w: 216, h: 36, label: "BACK TO MENU", accent: C.gold,
        action: function () { SS.go("menu"); }, sound: "back"
      });
    }
  };
})();
