/* Spot Showdown — trophies, unlockable kits and the daily challenge (pure logic). */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) { root.SS = root.SS || {}; root.SS.progress = api; }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  const ACHIEVEMENTS = [
    { id: "first_win", name: "FIRST WIN", desc: "WIN ANY MATCH" },
    { id: "hat_trick", name: "HAT-TRICK", desc: "WIN 3 MATCHES IN A ROW" },
    { id: "clean_sheet", name: "CLEAN SHEET", desc: "WIN WITHOUT CONCEDING" },
    { id: "wall", name: "THE WALL", desc: "SAVE 3 SHOTS IN ONE MATCH" },
    { id: "power_play", name: "POWER PLAY", desc: "SCORE 3 POWER SHOTS IN TOTAL" },
    { id: "cup_winner", name: "CUP WINNER", desc: "WIN THE SHOWDOWN CUP" },
    { id: "legend_slayer", name: "LEGEND SLAYER", desc: "BEAT LEGEND LEVEL" },
    { id: "online_debut", name: "ONLINE DEBUT", desc: "WIN AN ONLINE MATCH" },
    { id: "daily_done", name: "DAILY GRIND", desc: "BEAT A DAILY CHALLENGE" },
    { id: "veteran", name: "VETERAN", desc: "PLAY 25 MATCHES" }
  ];
  const ACH_IDS = ACHIEVEMENTS.map(function (a) { return a.id; });

  // Kit indexes 0-5 are free. Later kits unlock with trophies.
  const KIT_UNLOCKS = { 6: "hat_trick", 7: "cup_winner", 8: "legend_slayer", 9: "veteran" };

  function kitUnlocked(ach, kitIndex) {
    const need = KIT_UNLOCKS[kitIndex];
    return !need || !!(ach && ach[need]);
  }

  function kitRequirement(kitIndex) {
    const need = KIT_UNLOCKS[kitIndex];
    if (!need) return null;
    const a = ACHIEVEMENTS.filter(function (x) { return x.id === need; })[0];
    return a ? a.name : null;
  }

  function cleanAch(source) {
    const out = {};
    if (source && typeof source === "object") {
      ACH_IDS.forEach(function (id) { if (source[id] === true) out[id] = true; });
    }
    return out;
  }

  // summary: { mode, diff, won, conceded, saves, daily }; stats already credited.
  // Mutates ach and returns the ids that unlocked just now.
  function evaluate(ach, stats, summary) {
    const s = summary || {};
    const won = !!s.won;
    const vsCpu = s.mode === "ai" || s.mode === "cup" || s.mode === "daily";
    const checks = {
      first_win: won && (vsCpu || s.mode === "online"),
      hat_trick: (stats.streak || 0) >= 3,
      clean_sheet: won && s.conceded === 0,
      wall: (s.saves || 0) >= 3,
      power_play: (stats.powerGoals || 0) >= 3,
      cup_winner: (stats.cupsWon || 0) >= 1,
      legend_slayer: won && vsCpu && s.diff === "legend",
      online_debut: won && s.mode === "online",
      daily_done: won && s.mode === "daily",
      veteran: (stats.games || 0) >= 25
    };
    const fresh = [];
    ACH_IDS.forEach(function (id) {
      if (checks[id] && !ach[id]) { ach[id] = true; fresh.push(id); }
    });
    return fresh;
  }

  function achievementName(id) {
    const a = ACHIEVEMENTS.filter(function (x) { return x.id === id; })[0];
    return a ? a.name : id;
  }

  // ---- daily challenge ------------------------------------------------------

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function dailyKey(date) {
    const d = date || new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function previousKey(key) {
    const p = String(key).split("-").map(Number);
    const d = new Date(p[0], (p[1] || 1) - 1, (p[2] || 1) - 1);
    return dailyKey(d);
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const DAILY_DIFFS = ["pro", "pro", "legend", "rookie", "pro", "legend", "legend"];
  const DAILY_PERSONALITIES = ["lefty", "righty", "wall", "sniper", "gambler", "steady"];

  // Same day, same challenge, on every device.
  function dailyConfig(key) {
    const rnd = mulberry32(hashString("spot-showdown:" + key));
    const diff = DAILY_DIFFS[Math.floor(rnd() * DAILY_DIFFS.length)];
    const personality = DAILY_PERSONALITIES[Math.floor(rnd() * DAILY_PERSONALITIES.length)];
    const kicksPerSide = rnd() < 0.5 ? 3 : 5;
    return { key: key, diff: diff, personality: personality, kicksPerSide: kicksPerSide };
  }

  function cleanDaily(source) {
    const ok = source && typeof source === "object" && /^\d{4}-\d{2}-\d{2}$/.test(String(source.key || ""));
    return ok ? { key: String(source.key), won: source.won === true } : { key: "", won: false };
  }

  // Records a finished daily. Returns true if this win is the day's first.
  function completeDaily(prefs, key, won) {
    const d = cleanDaily(prefs.daily);
    const already = d.key === key && d.won;
    if (won && !already) {
      const continued = d.won && d.key === previousKey(key);
      prefs.dailyStreak = continued ? (prefs.dailyStreak || 0) + 1 : 1;
      prefs.daily = { key: key, won: true };
      return true;
    }
    if (!already) prefs.daily = { key: key, won: false };
    return false;
  }

  // The streak only counts while yesterday or today was won.
  function liveDailyStreak(prefs, key) {
    const d = cleanDaily(prefs.daily);
    if (!d.won) return 0;
    if (d.key === key || d.key === previousKey(key)) return prefs.dailyStreak || 0;
    return 0;
  }

  return {
    ACHIEVEMENTS: ACHIEVEMENTS,
    KIT_UNLOCKS: KIT_UNLOCKS,
    kitUnlocked: kitUnlocked,
    kitRequirement: kitRequirement,
    cleanAch: cleanAch,
    evaluate: evaluate,
    achievementName: achievementName,
    dailyKey: dailyKey,
    previousKey: previousKey,
    dailyConfig: dailyConfig,
    cleanDaily: cleanDaily,
    completeDaily: completeDaily,
    liveDailyStreak: liveDailyStreak
  };
});
