/* Spot Showdown — core engine: prefs, scenes, hover/shutter UI kit, screen shake, shared visuals. */
(function () {
  "use strict";

  const W = 240, H = 426;
  const SS = (window.SS = window.SS || {});
  SS.W = W; SS.H = H;
  SS.scenes = {};
  SS.hits = [];
  SS.time = 0;
  SS.textEditing = false;

  const DEF = {
    sound: true,
    haptics: true,
    scanlines: false,
    randomMisses: true,
    shotSeconds: 10,
    kicksPerSide: 5,
    multiplayerUrl: "",
    reduceMotion: false,
    reduceMotionSet: false,
    ach: {},
    daily: { key: "", won: false },
    dailyStreak: 0,
    hostPublic: true,
    firstRun: true,
    p1Name: "PLAYER 1",
    p2Name: "PLAYER 2",
    p1Num: 10,
    p2Num: 9,
    p1Kit: 0,
    p2Kit: 2,
    stats: {
      games: 0, wins: 0, losses: 0, goals: 0, saves: 0, streak: 0, best: 0,
      onlineGames: 0, onlineWins: 0, onlineLosses: 0, localGames: 0, cupsWon: 0,
      powerGoals: 0, cleanSheets: 0
    }
  };

  SS.KITS = [
    { name: "GOLD", shirt: "#f5c451", trim: "#7a5208", shorts: "#1a1f33", sock: "#f5c451", accent: "#ffe9a8", pattern: "stripes" },
    { name: "CRIMSON", shirt: "#e5484d", trim: "#7a1418", shorts: "#2a1118", sock: "#e5484d", accent: "#ffb0b2", pattern: "sash" },
    { name: "COBALT", shirt: "#4c9aff", trim: "#1c3c78", shorts: "#12203c", sock: "#4c9aff", accent: "#bcd8ff", pattern: "hoop" },
    { name: "EMERALD", shirt: "#37c46b", trim: "#12552c", shorts: "#0f2a1c", sock: "#37c46b", accent: "#b8f3cf", pattern: "stripes" },
    { name: "VIOLET", shirt: "#a66bff", trim: "#4b2380", shorts: "#1e123a", sock: "#a66bff", accent: "#ddc7ff", pattern: "sash" },
    { name: "INK", shirt: "#eef2ff", trim: "#5b6479", shorts: "#12172a", sock: "#c9d2e8", accent: "#ffffff", pattern: "hoop" },
    { name: "NEON", shirt: "#2ee6d6", trim: "#0b5f58", shorts: "#0a1a2a", sock: "#ff4fd8", accent: "#c8fff9", pattern: "stripes" },
    { name: "MAGMA", shirt: "#ff7a2e", trim: "#7a2a05", shorts: "#2a0f08", sock: "#ffcf5a", accent: "#ffd9b8", pattern: "sash" },
    { name: "GLACIER", shirt: "#bfeaff", trim: "#3a7ea0", shorts: "#14304a", sock: "#ffffff", accent: "#ffffff", pattern: "hoop" },
    { name: "SHADOW", shirt: "#2b2f45", trim: "#0d0f1c", shorts: "#07080f", sock: "#a66bff", accent: "#8f98c4", pattern: "stripes" }
  ];

  function sanitizeName(name, fallback) {
    let s = String(name == null ? "" : name).toUpperCase().replace(/[^A-Z0-9 .\-]/g, "").trim();
    s = s.slice(0, 10).trim();
    return s || fallback;
  }
  SS.sanitizeName = sanitizeName;

  function mergeStats(base, extra) {
    const out = Object.assign({}, base);
    if (extra && typeof extra === "object") {
      Object.keys(base).forEach(function (k) {
        const v = extra[k];
        if (typeof base[k] === "number" && typeof v === "number" && isFinite(v)) out[k] = Math.max(0, Math.floor(v));
      });
    }
    return out;
  }

  function cleanPrefsExtras(p) {
    const P = SS.progress;
    p.ach = P ? P.cleanAch(p.ach) : {};
    p.daily = P ? P.cleanDaily(p.daily) : { key: "", won: false };
    p.dailyStreak = Math.max(0, Math.min(9999, Math.floor(Number(p.dailyStreak)) || 0));
    p.hostPublic = p.hostPublic !== false;
    p.reduceMotion = p.reduceMotion === true;
    p.reduceMotionSet = p.reduceMotionSet === true;
    if (!p.reduceMotionSet) {
      try {
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) p.reduceMotion = true;
      } catch (e) { /* ignore */ }
    }
    ["p1Kit", "p2Kit"].forEach(function (k) {
      if (P && !P.kitUnlocked(p.ach, p[k])) p[k] = 0;
    });
    return p;
  }

  function loadPrefs() {
    let raw = null;
    try {
      if (window.Android && typeof window.Android.loadPrefs === "function") raw = window.Android.loadPrefs();
    } catch (e) { raw = null; }
    if (!raw) {
      try { raw = window.localStorage.getItem("spotshowdown.v1"); } catch (e) { raw = null; }
    }
    const p = Object.assign({}, DEF, { stats: Object.assign({}, DEF.stats), ach: {}, daily: { key: "", won: false } });
    if (raw) {
      try {
        const o = JSON.parse(raw);
        if (o && typeof o === "object") {
          Object.keys(DEF).forEach(function (k) {
            if (k === "stats") return;
            if (typeof o[k] === typeof DEF[k]) p[k] = o[k];
          });
          p.stats = mergeStats(DEF.stats, o.stats);
        }
      } catch (e) { /* corrupted prefs fall back to defaults */ }
    }
    p.p1Name = sanitizeName(p.p1Name, "PLAYER 1");
    p.p2Name = sanitizeName(p.p2Name, "PLAYER 2");
    p.p1Num = Math.min(99, Math.max(1, Math.floor(p.p1Num) || 10));
    p.p2Num = Math.min(99, Math.max(1, Math.floor(p.p2Num) || 9));
    p.randomMisses = p.randomMisses !== false;
    p.shotSeconds = [5, 10, 15].indexOf(p.shotSeconds) >= 0 ? p.shotSeconds : 10;
    p.kicksPerSide = [3, 5].indexOf(p.kicksPerSide) >= 0 ? p.kicksPerSide : 5;
    p.p1Kit = Math.min(SS.KITS.length - 1, Math.max(0, Math.floor(p.p1Kit) || 0));
    p.p2Kit = Math.min(SS.KITS.length - 1, Math.max(0, Math.floor(p.p2Kit) || 0));
    return cleanPrefsExtras(p);
  }

  function savePrefs() {
    const raw = JSON.stringify(SS.prefs);
    let ok = false;
    try {
      if (window.Android && typeof window.Android.savePrefs === "function") {
        window.Android.savePrefs(raw); ok = true;
      }
    } catch (e) { ok = false; }
    try { window.localStorage.setItem("spotshowdown.v1", raw); ok = true; } catch (e) { /* ignore */ }
    return ok;
  }

  SS.prefs = loadPrefs();
  SS.savePrefs = savePrefs;
  SS.resetStats = function () {
    SS.prefs.stats = Object.assign({}, DEF.stats);
    savePrefs();
  };
  SS.exportBackup = function () {
    const payload = JSON.stringify({ format: "spot-showdown-backup", version: 1, data: SS.prefs }, null, 2);
    try {
      if (window.Android && typeof window.Android.saveBackup === "function") {
        window.Android.saveBackup(payload);
        return;
      }
      if (window.Android && typeof window.Android.shareBackup === "function") {
        window.Android.shareBackup(payload);
        return;
      }
    } catch (e) { /* fall back to a browser download */ }
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "spot-showdown-backup.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };
  SS.importBackup = function (raw) {
    try {
      const parsed = JSON.parse(raw);
      const source = parsed && parsed.format === "spot-showdown-backup" ? parsed.data : parsed;
      if (!source || typeof source !== "object" || !source.stats || typeof source.stats !== "object") return false;
      const safe = Object.assign({}, DEF, source, { stats: mergeStats(DEF.stats, source.stats) });
      ["sound", "haptics", "scanlines", "randomMisses", "firstRun", "reduceMotion", "reduceMotionSet", "hostPublic"].forEach(function (key) {
        safe[key] = typeof source[key] === "boolean" ? source[key] : DEF[key];
      });
      safe.p1Name = sanitizeName(safe.p1Name, "PLAYER 1");
      safe.p2Name = sanitizeName(safe.p2Name, "PLAYER 2");
      safe.p1Kit = Math.min(SS.KITS.length - 1, Math.max(0, Math.floor(Number(safe.p1Kit) || 0)));
      safe.p2Kit = Math.min(SS.KITS.length - 1, Math.max(0, Math.floor(Number(safe.p2Kit) || 0)));
      safe.p1Num = Math.min(99, Math.max(1, Math.floor(Number(safe.p1Num) || 10)));
      safe.p2Num = Math.min(99, Math.max(1, Math.floor(Number(safe.p2Num) || 9)));
      safe.shotSeconds = [5, 10, 15].indexOf(Number(safe.shotSeconds)) >= 0 ? Number(safe.shotSeconds) : 10;
      safe.kicksPerSide = [3, 5].indexOf(Number(safe.kicksPerSide)) >= 0 ? Number(safe.kicksPerSide) : 5;
      Object.keys(safe).forEach(function (k) { if (!(k in DEF)) delete safe[k]; });
      SS.prefs = cleanPrefsExtras(safe);
      savePrefs();
      return true;
    } catch (e) { return false; }
  };

  SS.setKeepScreenOn = function (on) {
    try {
      if (window.Android && typeof window.Android.setKeepScreenOn === "function") {
        window.Android.setKeepScreenOn(!!on);
      }
    } catch (e) { /* ignore */ }
  };

  SS.buzz = function (ms) {
    if (!SS.prefs.haptics) return;
    try {
      if (window.Android && typeof window.Android.vibrate === "function") window.Android.vibrate(ms || 15);
      else if (navigator.vibrate) navigator.vibrate(ms || 15);
    } catch (e) { /* ignore */ }
  };

  SS.sound = function (name, arg) {
    if (!SS.prefs.sound) return;
    try { if (window.SFX) SFX.play(name, arg); } catch (e) { /* ignore */ }
  };

  SS._clockOffset = 0;
  SS.now = function () { return performance.now() + SS._clockOffset; };

  let sceneName = null;
  let sceneObj = null;
  let sceneData = {};
  let fadeAt = -9999;
  let shutterAt = -9999;
  let toastMsg = null, toastAt = 0;
  let shakeMag = 0, shakeUntil = 0, shakeStart = 0;
  let flashColor = null, flashUntil = 0, flashDur = 1;
  let lastPress = null;
  let hoverPt = { x: -999, y: -999 };

  SS.shake = function (mag, ms) {
    if (SS.prefs && SS.prefs.reduceMotion) return;
    const now = SS.now();
    shakeMag = Math.max(shakeMag, mag || 2);
    shakeStart = now;
    shakeUntil = now + (ms || 180);
  };

  SS.flash = function (color, ms) {
    if (SS.prefs && SS.prefs.reduceMotion) return;
    const now = SS.now();
    flashColor = color || "#ffffff";
    flashDur = Math.max(40, ms || 140);
    flashUntil = now + flashDur;
  };

  SS.hover = function (x, y) {
    hoverPt.x = x;
    hoverPt.y = y;
  };

  SS.current = function () { return sceneName; };
  SS.data = function () { return sceneData; };

  SS.go = function (name, data) {
    const next = SS.scenes[name];
    if (!next) return;
    if (sceneObj && sceneObj.exit) sceneObj.exit();
    sceneName = name;
    sceneObj = next;
    sceneData = data || {};
    SS.hits.length = 0;
    fadeAt = SS.now();
    shutterAt = fadeAt;
    if (next.enter) next.enter(sceneData);
  };

  SS.toast = function (msg) {
    toastMsg = String(msg || "");
    toastAt = SS.now();
  };

  SS.setFade = function () { fadeAt = SS.now(); };
  SS.hideBoot = function () {
    const el = document.getElementById("boot");
    if (el) el.classList.add("hide");
  };

  // ---------- input ----------

  SS.pointer = function (x, y) {
    if (SS.textEditing) return false;
    if (window.SFX) SFX.init();
    hoverPt.x = x;
    hoverPt.y = y;
    for (let i = SS.hits.length - 1; i >= 0; i--) {
      const h = SS.hits[i];
      if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) {
        lastPress = { x: h.x, y: h.y, w: h.w, h: h.h, at: SS.now() };
        if (h.action) {
          if (h.sound !== false) SS.sound(h.sound || "click");
          h.action(x - h.x, y - h.y);
        }
        return true;
      }
    }
    return false;
  };

  SS.key = function (code) {
    if (SS.textEditing) return;
    if (sceneObj && sceneObj.key && sceneObj.key(code)) return;
    if (code === "Escape" || code === "Backspace") SS.backPressed();
  };

  SS.backPressed = function () {
    if (SS.textEditing) { SS.closeTextInput(); return true; }
    if (sceneObj && sceneObj.back && sceneObj.back()) return true;
    if (sceneName && sceneName !== "title" && sceneName !== "menu") {
      SS.go("menu");
      return true;
    }
    if (sceneName === "menu") { SS.go("title"); return true; }
    return false;
  };

  // ---------- update / draw loop ----------

  SS.update = function (now, dt) {
    SS.time = now;
    SS.hits.length = 0;
    if (sceneObj && sceneObj.update) sceneObj.update(now, dt);
    if (toastMsg && now - toastAt > 1500) toastMsg = null;
    if (now >= shakeUntil) shakeMag = 0;
  };

  SS.draw = function (ctx, now) {
    ctx.imageSmoothingEnabled = false;
    let shaking = false;
    if (now < shakeUntil && shakeMag > 0) {
      const decay = Math.max(0, (shakeUntil - now) / Math.max(1, shakeUntil - shakeStart));
      const amp = shakeMag * decay;
      const ox = Math.round(Math.sin(now * 0.09) * amp);
      const oy = Math.round(Math.cos(now * 0.13) * amp);
      if (ox !== 0 || oy !== 0) {
        ctx.save();
        ctx.translate(ox, oy);
        shaking = true;
      }
    }

    if (sceneObj && sceneObj.draw) sceneObj.draw(ctx, now);

    if (shaking) ctx.restore();

    if (now < flashUntil && flashColor) {
      const a = Math.max(0, (flashUntil - now) / flashDur) * 0.28;
      ctx.globalAlpha = a;
      PX.rect(ctx, 0, 0, W, H, flashColor);
      ctx.globalAlpha = 1;
    }

    if (toastMsg) {
      const a = Math.min(1, (now - toastAt) / 120);
      const w = Math.min(W - 20, PIXFONT.textWidth(toastMsg, 1) + 22);
      const tx = Math.round((W - w) / 2);
      ctx.globalAlpha = a;
      PX.rect(ctx, tx + 2, 390, w, 20, "rgba(0,0,0,0.58)");
      PX.rect(ctx, tx, 388, w, 20, "rgba(8,14,30,0.96)");
      PX.frame(ctx, tx, 388, w, 20, C.gold, 1);
      PX.rect(ctx, tx + 2, 389, w - 4, 1, "rgba(255,233,168,0.35)");
      drawText(ctx, toastMsg, W / 2, 395, 1, C.gold2, { align: "center", shadow: false });
      ctx.globalAlpha = 1;
    }

    if (SS.prefs.scanlines) {
      ctx.fillStyle = "rgba(0,0,0,0.06)";
      for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
    }

    // Crisp stadium shutter + fade transition on scene switch
    const shutterElapsed = now - shutterAt;
    if (shutterElapsed >= 0 && shutterElapsed < 200) {
      const p = 1 - shutterElapsed / 200;
      const barH = Math.ceil(16 * p);
      if (barH > 0) {
        ctx.fillStyle = "#050914";
        for (let sy = 0; sy < H; sy += 16) {
          ctx.fillRect(0, sy, W, barH);
        }
      }
    } else {
      const fade = 1 - (now - fadeAt) / 180;
      if (fade > 0) {
        ctx.fillStyle = "rgba(3,5,12," + Math.min(1, fade * 0.55).toFixed(3) + ")";
        ctx.fillRect(0, 0, W, H);
      }
    }
  };

  // ---------- text / UI helpers ----------

  SS.txt = function (ctx, str, x, y, color, scale, align, style) {
    const st = Object.assign({}, style || {});
    if (align) st.align = align;
    return drawText(ctx, str, x, y, scale || 1, color || C.ink, st);
  };

  SS.panel = function (ctx, x, y, w, h, border, fill) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    fill = fill || C.panel;
    const bcol = border || C.line;
    PX.rect(ctx, x + 2, y + 4, w, h, "rgba(0,0,0,0.55)");
    PX.rect(ctx, x, y, w, h, fill);
    PX.rect(ctx, x + 1, y + 1, w - 2, Math.min(12, Math.floor(h * 0.25)), "rgba(255,255,255,0.038)");
    PX.frame(ctx, x, y, w, h, bcol, 1);
    PX.rect(ctx, x + 3, y + 1, w - 6, 1, "rgba(255,255,255,0.18)");
    PX.rect(ctx, x + 1, y + 2, 1, h - 4, "rgba(255,255,255,0.08)");
    PX.rect(ctx, x + 2, y + h - 2, w - 4, 1, "rgba(0,0,0,0.38)");
    // Corner pixel notches + metallic corner rivets
    PX.rect(ctx, x, y, 2, 1, fill); PX.rect(ctx, x + w - 2, y, 2, 1, fill);
    PX.rect(ctx, x, y + h - 1, 2, 1, fill); PX.rect(ctx, x + w - 2, y + h - 1, 2, 1, fill);
    PX.px(ctx, x + 2, y + 2, "rgba(255,255,255,0.28)");
    PX.px(ctx, x + w - 3, y + 2, "rgba(255,255,255,0.28)");
    PX.px(ctx, x + 2, y + h - 3, "rgba(255,255,255,0.14)");
    PX.px(ctx, x + w - 3, y + h - 3, "rgba(255,255,255,0.14)");
  };

  SS.button = function (ctx, o) {
    const x = Math.round(o.x), y = Math.round(o.y), w = Math.round(o.w), h = Math.round(o.h);
    const disabled = !!o.disabled;
    const hovered = !disabled && hoverPt.x >= x && hoverPt.x < x + w && hoverPt.y >= y && hoverPt.y < y + h;
    const pressed = !disabled && lastPress && (SS.time - lastPress.at < 110) &&
      lastPress.x === x && lastPress.y === y && lastPress.w === w;
    const py = pressed ? y + 1 : y;
    const bg = disabled ? "#0b1222" : (hovered ? (C.panel3 || "#243d66") : (o.bg || C.panel2));
    const border = disabled ? "#1b2740" : (pressed ? C.gold2 : hovered ? (o.accent || C.gold) : (o.border || C.line));
    PX.rect(ctx, x + 2, y + 4, w, h, "rgba(0,0,0,0.55)");
    PX.rect(ctx, x, py, w, h, bg);
    if (!disabled) {
      PX.rect(ctx, x + 1, py + 1, w - 2, Math.floor(h * 0.44), hovered ? "rgba(255,255,255,0.075)" : "rgba(255,255,255,0.042)");
    }
    PX.frame(ctx, x, py, w, h, border, 1);
    PX.rect(ctx, x + 4, py + 1, w - 8, 1, disabled ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.22)");
    PX.rect(ctx, x + 1, py + h - 2, w - 2, 1, "rgba(0,0,0,0.38)");
    PX.rect(ctx, x, py, 2, 1, bg); PX.rect(ctx, x + w - 2, py, 2, 1, bg);
    PX.rect(ctx, x, py + h - 1, 2, 1, bg); PX.rect(ctx, x + w - 2, py + h - 1, 2, 1, bg);
    if (o.accent && !disabled) {
      PX.rect(ctx, x + 1, py + 1, 3, h - 2, o.accent);
      PX.rect(ctx, x + 4, py + 2, 1, h - 4, "rgba(255,255,255,0.22)");
    }
    if (hovered) {
      // Corner highlight pips on hovered button
      PX.px(ctx, x + 2, py + 2, C.gold2);
      PX.px(ctx, x + w - 3, py + 2, C.gold2);
    }

    const main = disabled ? "#44506b" : (o.color || C.ink);
    let tx = x + w / 2;
    if (o.icon) {
      drawIcon(ctx, o.icon, x + 9, py + (o.sub ? h / 2 - 14 : h / 2 - 7), disabled ? "#44506b" : (o.iconColor || C.gold), 2);
      tx = x + 30 + (w - 38) / 2;
    }
    if (o.sub) {
      drawText(ctx, o.label, tx, py + 10, o.scale || 1, main, { align: "center" });
      drawText(ctx, o.sub, tx, py + 24, 1, disabled ? "#3a4560" : C.muted, { align: "center", shadow: false });
    } else {
      drawText(ctx, o.label, tx, py + h / 2 - 3, o.scale || 1, main, { align: "center", outline: o.outline || null });
    }
    if (o.right) drawText(ctx, o.right, x + w - 9, py + h / 2 - 3, 1, disabled ? "#44506b" : (o.rightColor || C.gold), { align: "right" });
    if (o.chevron) drawText(ctx, ">", x + w - 12, py + h / 2 - 3, 1, C.muted, { align: "right", shadow: false });

    if (!disabled && o.action) {
      SS.hits.push({ x: x, y: y, w: w, h: h, action: o.action, sound: o.sound });
    }
    return { x: x, y: y, w: w, h: h };
  };

  SS.iconButton = function (ctx, o) {
    const s = o.size || 24;
    const x = Math.round(o.x), y = Math.round(o.y);
    const hovered = hoverPt.x >= x && hoverPt.x < x + s && hoverPt.y >= y && hoverPt.y < y + s;
    PX.rect(ctx, x + 1, y + 2, s, s, "rgba(0,0,0,0.48)");
    PX.rect(ctx, x, y, s, s, hovered ? (C.panel3 || "#243d66") : (o.bg || C.panel));
    PX.rect(ctx, x + 1, y + 1, s - 2, Math.floor(s * 0.4), "rgba(255,255,255,0.06)");
    PX.frame(ctx, x, y, s, s, hovered ? C.gold : (o.border || C.line), 1);
    const sc = s >= 18 ? 2 : 1;
    const pad = Math.floor((s - 7 * sc) / 2);
    drawIcon(ctx, o.icon || "back", x + pad, y + pad, hovered ? C.gold2 : (o.color || C.muted), sc);
    if (o.action) SS.hits.push({ x: x, y: y, w: s, h: s, action: o.action, sound: o.sound });
  };

  SS.header = function (ctx, title, opts) {
    opts = opts || {};
    PX.rect(ctx, 0, 0, W, 30, C.night2);
    PX.rect(ctx, 0, 1, W, 10, "rgba(255,255,255,0.035)");
    PX.rect(ctx, 0, 29, W, 1, C.line);
    PX.rect(ctx, 0, 0, W, 1, C.gold);
    if (opts.back !== false) {
      SS.iconButton(ctx, {
        x: 5, y: 4, size: 22, icon: "back", color: C.gold,
        action: opts.onBack || function () { SS.go("menu"); }, sound: "back"
      });
    }
    SS.txt(ctx, title, W / 2 + 4, 8, C.ink, 2, "center");
    if (opts.right) opts.right(ctx);
  };

  SS.tag = function (ctx, text, x, y, color) {
    const w = PIXFONT.textWidth(text, 1) + 10;
    PX.rect(ctx, x, y, w, 13, "rgba(0,0,0,0.45)");
    PX.frame(ctx, x, y, w, 13, color || C.line, 1);
    drawText(ctx, text, x + w / 2, y + 4, 1, color || C.muted, { align: "center", shadow: false });
    return w;
  };

  // ---------- shared visuals ----------

  const crowd = (function () {
    const rnd = seeded(20260101);
    const palette = ["#1b2742", "#243354", "#2f4066", "#3c2f4f", "#513b30", "#22304d", "#463553"];
    const out = [];
    for (let i = 0; i < 560; i++) {
      out.push({
        x: Math.floor(rnd() * W),
        y: 142 + Math.floor(rnd() * 146),
        c: palette[Math.floor(rnd() * palette.length)],
        h: rnd() < 0.18 ? 2 : 1,
        p: rnd() < 0.09
      });
    }
    return out;
  })();

  let bgCanvas = null;
  const bgStars = [];
  const bgCrowd = [];

  function buildBgCache() {
    bgCanvas = document.createElement("canvas");
    bgCanvas.width = W;
    bgCanvas.height = H;
    const ctx = bgCanvas.getContext("2d", { alpha: false });
    ctx.imageSmoothingEnabled = false;

    const skyBands = ["#060d1a", "#081326", "#0b1930", "#0f213c"];
    skyBands.forEach(function (color, i) {
      PX.rect(ctx, 0, i * 24, W, 24, color);
      if (i > 0) PX.dither(ctx, 0, i * 24 - 2, W, 4, skyBands[i - 1], 2);
    });
    const rnd = seeded(99);
    for (let i = 0; i < 42; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * 88);
      if (i % 7 === 0) {
        bgStars.push({ x: x, y: y, i: i });
      } else {
        PX.rect(ctx, x, y, 1, 1, "#7086ad");
      }
    }

    PX.rect(ctx, 0, 120, W, 10, "#091326");
    for (let x = 0; x < W; x += 16) {
      PX.rect(ctx, x, 117 + (x % 32 ? 1 : 0), 12, 4, "#0d1a33");
    }

    [[17, 1], [223, -1]].forEach(function (tower) {
      const baseX = tower[0], sign = tower[1];
      for (let row = 0; row < 15; row++) {
        const y = 34 + row * 8;
        const spread = 4 + row * 4;
        const center = baseX + sign * row * 1.2;
        ctx.globalAlpha = 0.08 - row * 0.002;
        PX.rect(ctx, center - spread, y, spread * 2, 8, "#dce9ff");
      }
      ctx.globalAlpha = 1;
      PX.rect(ctx, baseX - 1, 31, 3, 96, "#293c5b");
      PX.rect(ctx, baseX - 7, 23, 15, 8, "#344a6b");
      PX.rect(ctx, baseX - 5, 25, 11, 4, "#fff0b4");
      PX.rect(ctx, baseX - 3, 25, 2, 2, "#ffffff");
      PX.rect(ctx, baseX - 4, 127, 9, 3, "#263b5a");
    });
    ctx.globalAlpha = 1;

    PX.rect(ctx, 0, 128, W, 170, "#0d1830");
    for (let tier = 0; tier < 5; tier++) {
      const y = 137 + tier * 30;
      PX.rect(ctx, 0, y, W, 2, tier % 2 ? "#243656" : "#1c2e4c");
      PX.rect(ctx, 0, y + 3, W, 1, "#080f20");
      for (let x = 7 + (tier % 2) * 5; x < W - 5; x += 22) {
        PX.rect(ctx, x, y + 5, 1, 22, "#101d35");
      }
    }
    for (let i = 0; i < crowd.length; i++) {
      const c = crowd[i];
      const rowY = 140 + Math.floor((c.y - 142) / 30) * 30;
      if (Math.abs(c.y - rowY) < 3) continue;
      if (c.p) {
        bgCrowd.push({ x: c.x, y: c.y, c: c.c, h: c.h, i: i });
      } else {
        PX.rect(ctx, c.x, c.y, c.h > 1 ? 2 : 1, c.h, c.c);
      }
    }
    PX.rect(ctx, 0, 290, W, 5, "#263958");
    PX.rect(ctx, 0, 296, W, 13, "#101b31");
    const boards = ["#284b72", "#8b3439", "#28704b", "#514276", "#a56c2d", "#28627a"];
    for (let i = 0; i < 8; i++) {
      const x = i * 30;
      PX.rect(ctx, x + 1, 298, 28, 9, boards[i % boards.length]);
      PX.rect(ctx, x + 4, 300, 19, 1, "rgba(255,255,255,0.55)");
      PX.rect(ctx, x + 7, 303, 13, 1, "rgba(5,10,18,0.65)");
    }
    PX.rect(ctx, 0, 309, W, 4, "#344965");

    PX.rect(ctx, 0, 313, W, H - 313, "#145536");
    for (let row = 0; row < 8; row++) {
      const y = 313 + row * 14;
      PX.rect(ctx, 0, y, W, 7, row % 2 ? "#1a6840" : "#1e7245");
      PX.rect(ctx, 0, y + 7, W, 1, "rgba(5,29,22,0.28)");
    }
    for (let x = 9; x < W; x += 24) {
      ctx.globalAlpha = x % 48 ? 0.045 : 0.075;
      PX.rect(ctx, x, 314, 1, 112, "#b4e58a");
    }
    ctx.globalAlpha = 1;
    PX.rect(ctx, 0, 313, W, 2, "#a8db86");
    PX.rect(ctx, 0, 423, W, 3, "#0b3c2a");
    PX.rect(ctx, 25, 337, 190, 1, "rgba(220,245,220,0.28)");
    PX.line(ctx, 25, 337, 4, 388, "rgba(220,245,220,0.25)");
    PX.line(ctx, 215, 337, 236, 388, "rgba(220,245,220,0.25)");
    PX.rect(ctx, 120, 339, 1, 76, "rgba(220,245,220,0.25)");
    PX.rect(ctx, 91, 367, 58, 1, "rgba(220,245,220,0.22)");
    PX.rect(ctx, 91, 367, 1, 49, "rgba(220,245,220,0.22)");
    PX.rect(ctx, 148, 367, 1, 49, "rgba(220,245,220,0.22)");
    PX.ellipse(ctx, 120, 376, 1, 1, "#d1ebc0");
    const grassRnd = seeded(127);
    for (let i = 0; i < 74; i++) {
      const x = Math.floor(grassRnd() * W), y = 318 + Math.floor(grassRnd() * 103);
      if (i % 2 === 0) PX.px(ctx, x, y, "rgba(180,226,145,0.24)");
    }
  }

  SS.bg = function (ctx, now) {
    if (!bgCanvas) buildBgCache();
    ctx.drawImage(bgCanvas, 0, 0);
    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      const bright = Math.sin(now / 700 + s.i) > -0.1;
      PX.rect(ctx, s.x, s.y, bright ? 2 : 1, 1, bright ? "#fff0b4" : "#7086ad");
    }
    for (let i = 0; i < bgCrowd.length; i++) {
      const c = bgCrowd[i];
      const wave = Math.sin(now / 320 - c.x * 0.04) > 0.55 ? -1 : 0;
      if (Math.sin(now / 410 + c.i * 1.7) > 0.15) {
        PX.rect(ctx, c.x, c.y + wave, c.h > 1 ? 2 : 1, c.h, c.i % 3 ? "#f4c45f" : "#fff0b4");
      }
    }
  };

  SS.logo = function (ctx, cx, y, small) {
    const s1 = small ? 4 : 6;
    const s2 = small ? 3 : 4;
    drawText(ctx, "SPOT", cx, y, s1, C.gold, {
      align: "center", shadow: true, shadowOffset: 2, shadowColor: "#3b2706", outline: "#5a3b08"
    });
    PX.rect(ctx, cx - (small ? 32 : 48), y + 2, small ? 64 : 96, 2, "rgba(255,250,210,0.45)");
    const y2 = y + (small ? 28 : 42);
    drawText(ctx, "SHOWDOWN", cx, y2, s2, C.white, {
      align: "center", shadow: true, shadowOffset: 2, shadowColor: "#000", outline: "#23406e"
    });
    drawText(ctx, "ONE SPOT. ONE SHOT. ONE WINNER.", cx, y2 + (small ? 24 : 34), 1, C.cyan, {
      align: "center", shadow: false
    });
  };

  SS.drawTrophy = function (ctx, cx, y, scale) {
    const u = scale || 2;
    const x = Math.round(cx - 6 * u);
    const rows = [
      "..GGGGGGGG..",
      ".GHHHHHHHHG.",
      "GGHGGGGGGHGG",
      "G.GGGGGGGG.G",
      "G.GGGGGGGG.G",
      ".GGDDDDDDGG.",
      "..GGGGGGGG..",
      "...GGGGGG...",
      "....GGGG....",
      "....DDDD....",
      "...GGGGGG...",
      "..DDDDDDDD..",
      ".BBBBBBBBBB."
    ];
    const map = { G: C.gold, H: "#fff2bd", D: C.goldDark, B: "#283652" };
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const col = map[rows[r][c]];
        if (col) PX.rect(ctx, x + c * u, y + r * u, u, u, col);
      }
    }
  };

  const SHIRT = [
    "..SSSSSSSS..",
    ".SSSSSSSSSS.",
    "SSSTTTTTTSSS",
    "SSSSTTTTSSSS",
    "SSSSSSSSSSSS",
    "SSSSSSSSSSSS",
    "SSSSSSSSSSSS",
    "SSSSSSSSSSSS",
    "SSSSSSSSSSSS",
    ".SSSSSSSSSS.",
    ".SSSSSSSSSS."
  ];

  SS.drawShirt = function (ctx, x, y, kit, num, u) {
    u = u || 3;
    PX.rect(ctx, x + 2 * u + 2, y + u + 3, 8 * u, 11 * u, "rgba(0,0,0,0.38)");
    const map = { S: kit.shirt, T: kit.trim };
    for (let r = 0; r < SHIRT.length; r++) {
      for (let c = 0; c < SHIRT[r].length; c++) {
        const ch = SHIRT[r][c];
        if (map[ch]) PX.rect(ctx, x + c * u, y + r * u, u, u, map[ch]);
      }
    }
    // Kit pattern details (stripes, sash, or chest hoop)
    ctx.globalAlpha = 0.28;
    if (kit.pattern === "sash") {
      for (let s = 0; s < 6; s++) {
        PX.rect(ctx, x + (3 + s) * u, y + (3 + s) * u, u * 2, u, kit.trim);
      }
    } else if (kit.pattern === "hoop") {
      PX.rect(ctx, x + 2 * u, y + 5 * u, 8 * u, 2 * u, kit.trim);
      PX.rect(ctx, x + 2 * u, y + 4 * u, 8 * u, 1, kit.accent);
    } else {
      PX.rect(ctx, x + 4 * u, y + 4 * u, u, 5 * u, kit.accent);
      PX.rect(ctx, x + 7 * u, y + 4 * u, u, 5 * u, kit.accent);
    }
    ctx.globalAlpha = 1;
    PX.rect(ctx, x + 5 * u, y + u, 2 * u, u, kit.accent);
    PX.rect(ctx, x + 2 * u, y + 3 * u, 2 * u, u, kit.accent);
    PX.rect(ctx, x + 8 * u, y + 3 * u, 2 * u, u, kit.accent);
    PX.rect(ctx, x + u, y + 2 * u, u, u, C.gold2);
    PX.rect(ctx, x + 3 * u, y + 9 * u, 6 * u, u, kit.trim);
    PX.rect(ctx, x + 2 * u, y + 10 * u, 2 * u, u, kit.accent);
    PX.rect(ctx, x + 8 * u, y + 10 * u, 2 * u, u, kit.accent);
    const s = String(num);
    const nw = PIXFONT.numWidth(s, 1) * Math.max(1, u - 1);
    drawNum(ctx, s, x + 6 * u - nw / 2 + 1, y + 5 * u + 1, Math.max(1, u - 1), "rgba(0,0,0,0.5)");
    drawNum(ctx, s, x + 6 * u - nw / 2, y + 5 * u, Math.max(1, u - 1), kit.accent);
    PX.rect(ctx, x + 2 * u, y + SHIRT.length * u, 8 * u, u, kit.shorts);
    PX.rect(ctx, x + 2 * u, y + SHIRT.length * u, 8 * u, 1, kit.accent);
  };

  SS.paragraph = function (ctx, text, x, y, maxWidth, color, scale, lineGap) {
    scale = scale || 1;
    lineGap = lineGap == null ? 10 : lineGap;
    const cpl = Math.max(6, Math.floor((maxWidth + 1) / (6 * scale)));
    const words = String(text).toUpperCase().split(/\s+/);
    let line = "", cy = y;
    const lines = [];
    words.forEach(function (w) {
      if (!line.length) line = w;
      else if ((line + " " + w).length <= cpl) line += " " + w;
      else { lines.push(line); line = w; }
    });
    if (line.length) lines.push(line);
    lines.forEach(function (l) { drawText(ctx, l, x, cy, scale, color || C.ink, { shadow: false }); cy += lineGap; });
    return cy - y;
  };

  SS.openTextInput = function (opts) {
    SS.closeTextInput();
    const canvas = document.getElementById("game");
    if (!canvas) return;
    const vv = window.visualViewport || null;
    let rafId = 0;
    let focusTimer = 0;
    let cleaned = false;
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = opts.maxLength || 10;
    input.value = opts.value || "";
    input.setAttribute("autocomplete", "off");
    input.setAttribute("autocapitalize", opts.uppercase === false ? "off" : "characters");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("inputmode", opts.inputmode || "text");
    input.setAttribute("spellcheck", "false");
    input.id = "nameEdit";
    input.style.position = "fixed";
    input.style.zIndex = "50";
    input.style.background = "#0b1428";
    input.style.color = "#f5c451";
    input.style.border = "2px solid #f5c451";
    input.style.borderRadius = "0";
    input.style.fontFamily = "monospace";
    input.style.fontWeight = "bold";
    input.style.textAlign = "center";
    input.style.textTransform = opts.uppercase === false ? "none" : "uppercase";
    input.style.outline = "none";
    input.style.padding = "0";

    function positionInput() {
      const rect = canvas.getBoundingClientRect();
      const sx = rect.width / W, sy = rect.height / H;
      input.style.left = Math.round(rect.left + opts.x * sx) + "px";
      input.style.top = Math.round(rect.top + opts.y * sy) + "px";
      input.style.width = Math.round(opts.w * sx) + "px";
      input.style.height = Math.round(opts.h * sy) + "px";
      input.style.fontSize = Math.max(16, Math.round(opts.h * sy * 0.5)) + "px";
    }

    function schedulePosition() {
      if (cleaned || rafId) return;
      rafId = requestAnimationFrame(function () {
        rafId = 0;
        if (!cleaned) positionInput();
      });
    }

    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      window.removeEventListener("resize", schedulePosition);
      if (vv) {
        vv.removeEventListener("resize", schedulePosition);
        vv.removeEventListener("scroll", schedulePosition);
      }
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      if (focusTimer) { clearTimeout(focusTimer); focusTimer = 0; }
      if (SS._textInputCleanup === cleanup) SS._textInputCleanup = null;
    }

    positionInput();
    document.body.appendChild(input);
    SS.textEditing = true;
    SS._textInputCleanup = cleanup;
    SS._textInputDone = function (save) {
      if (SS._textInputDone === null) return;
      const v = input.value;
      SS._textInputDone = null;
      cleanup();
      if (save) {
        const nextName = opts.sanitize === false ? v.trim() : sanitizeName(v, opts.fallback || "PLAYER");
        if (opts.onSave) opts.onSave(nextName);
      }
      input.remove();
      SS.textEditing = false;
      if (opts.onDone) opts.onDone();
    };
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); if (SS._textInputDone) SS._textInputDone(true); }
      else if (e.key === "Escape") { e.preventDefault(); if (SS._textInputDone) SS._textInputDone(false); }
      e.stopPropagation();
    });
    input.addEventListener("blur", function () {
      if (SS._textInputDone) SS._textInputDone(true);
    });
    window.addEventListener("resize", schedulePosition);
    if (vv) {
      vv.addEventListener("resize", schedulePosition);
      vv.addEventListener("scroll", schedulePosition);
    }
    focusTimer = setTimeout(function () {
      focusTimer = 0;
      if (cleaned) return;
      try { input.focus(); } catch (e) { /* ignore */ }
      try { input.scrollIntoView({ block: "center" }); } catch (e) { /* ignore */ }
      schedulePosition();
    }, 30);
  };

  SS.closeTextInput = function () {
    if (SS._textInputDone) SS._textInputDone(false);
    if (SS._textInputCleanup) SS._textInputCleanup();
    const el = document.getElementById("nameEdit");
    if (el) el.remove();
    SS.textEditing = false;
  };

  SS.copyText = function (text) {
    const value = String(text == null ? "" : text);
    try {
      if (window.Android && typeof window.Android.copyText === "function") {
        window.Android.copyText(value);
        return true;
      }
    } catch (e) { /* fall through to the browser APIs */ }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(value);
        return true;
      }
    } catch (e) { /* fall through to execCommand */ }
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch (e) { return false; }
  };

  SS.miniPitch = function (ctx, x, y, w, h) {
    PX.rect(ctx, x, y, w, h, "#123c25");
    for (let i = 0; i < Math.floor(h / 10); i++) {
      if (i % 2 === 0) PX.rect(ctx, x, y + i * 10, w, 10, "#175031");
    }
    PX.frame(ctx, x, y, w, h, "rgba(255,255,255,0.5)", 1);
    PX.rect(ctx, x + w / 2 - 10, y + 2, 20, 7, "rgba(255,255,255,0.35)");
  };
})();
