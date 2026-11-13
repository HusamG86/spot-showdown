"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const rules = require("../web/rules.js");
const P = require("../web/progress.js");

const ROOT = path.join(__dirname, "..");

// ---------- power shots ----------
test("power shot beats a correct save only on a lucky roll", () => {
  assert.deepEqual(rules.resolveShot(1, 1, true, () => 0.0, 0), { result: "goal", beat: true });
  assert.deepEqual(rules.resolveShot(1, 1, true, () => 0.99, 0), { result: "save", beat: false });
});

test("power shot can be skied when the keeper guessed wrong", () => {
  assert.deepEqual(rules.resolveShot(0, 2, true, () => 0.0, 0), { result: "miss", beat: false });
  assert.deepEqual(rules.resolveShot(0, 2, true, () => 0.99, 0), { result: "goal", beat: false });
});

test("normal shots keep the ordinary miss roll", () => {
  assert.equal(rules.resolveShot(0, 2, false, () => 0.0, 0.05).result, "miss");
  assert.equal(rules.resolveShot(0, 2, false, () => 0.5, 0.05).result, "goal");
  assert.equal(rules.resolveShot(1, 1, false, () => 0.5, 0.05).result, "save");
});

test("a power shot is worth about the same as a normal shot against a random keeper", () => {
  const power = rules.POWER_BEAT / 3 + (1 - rules.POWER_MISS) * 2 / 3;
  assert.ok(Math.abs(power - 0.95 * 2 / 3) < 0.02, "offline");
  assert.ok(Math.abs(power - 2 / 3) < 0.02, "online");
});

// ---------- adaptive tells ----------
test("tell evidence is zero-mean for uniformly random play", () => {
  for (const role of ["shooter", "keeper"]) {
    let mean = 0;
    for (let zone = 0; zone < 3; zone++) mean += rules.tellEvidence(role, zone, 1) / 3;
    assert.ok(Math.abs(mean) < 1e-9, role);
  }
});

test("a player who always trusts tells gets lied to more", () => {
  let trust = 0;
  for (let i = 0; i < 10; i++) trust = rules.updateTrust(trust, rules.tellEvidence("keeper", 1, 1));
  assert.ok(trust > 0.8);
  assert.ok(rules.effectiveTruth(0.5, 0.35, trust) < 0.25);
});

test("a contrarian gets told the truth more, and truth stays in range", () => {
  let trust = 0;
  for (let i = 0; i < 10; i++) trust = rules.updateTrust(trust, rules.tellEvidence("keeper", 0, 1));
  assert.ok(trust < -0.4);
  assert.ok(rules.effectiveTruth(0.28, 0.55, trust) > 0.45);
  assert.ok(rules.effectiveTruth(0.99, 0.5, -1) <= 0.95);
  assert.ok(rules.effectiveTruth(0.01, 0.5, 1) >= 0.05);
});

test("trustedTell reads the role correctly", () => {
  assert.equal(rules.trustedTell("shooter", 0, 1), true);   // avoided the zone the keeper leans to
  assert.equal(rules.trustedTell("shooter", 1, 1), false);
  assert.equal(rules.trustedTell("keeper", 1, 1), true);    // dived where the shooter looked
  assert.equal(rules.trustedTell("keeper", 0, 1), false);
});

test("every personality is well formed", () => {
  for (const id of rules.PERSONALITY_IDS) {
    const p = rules.PERSONALITIES[id];
    assert.ok(p.name && p.desc, id);
    assert.ok(p.habit === -1 || (p.habit >= 0 && p.habit <= 2), id);
  }
});

// ---------- stats ----------
test("creditMatch tracks power goals and clean sheets", () => {
  const stats = { games: 0, wins: 0, losses: 0, goals: 0, saves: 0, streak: 0, best: 0, powerGoals: 0, cleanSheets: 0 };
  rules.creditMatch(stats, { mode: "ai", winner: 0, score: [3, 0], saves: [2, 0], powerGoals: 2 });
  assert.equal(stats.powerGoals, 2);
  assert.equal(stats.cleanSheets, 1);
  rules.creditMatch(stats, { mode: "ai", winner: 0, score: [3, 1], saves: [1, 0], powerGoals: 0 });
  assert.equal(stats.cleanSheets, 1);
});

// ---------- trophies ----------
test("trophies unlock once and report only new ones", () => {
  const ach = {};
  const stats = { games: 1, wins: 1, streak: 1, powerGoals: 0, cupsWon: 0 };
  const first = P.evaluate(ach, stats, { mode: "ai", diff: "pro", won: true, conceded: 0, saves: 3 });
  assert.deepEqual(first.sort(), ["clean_sheet", "first_win", "wall"].sort());
  assert.deepEqual(P.evaluate(ach, stats, { mode: "ai", diff: "pro", won: true, conceded: 0, saves: 3 }), []);
});

test("legend, online and daily trophies need the right mode", () => {
  const ach = {};
  const stats = { games: 1, wins: 1, streak: 1 };
  assert.ok(P.evaluate(ach, stats, { mode: "ai", diff: "legend", won: true, conceded: 2, saves: 0 }).includes("legend_slayer"));
  assert.ok(!P.evaluate({}, stats, { mode: "local", diff: "legend", won: true, conceded: 2, saves: 0 }).includes("legend_slayer"));
  assert.ok(P.evaluate({}, stats, { mode: "online", won: true, conceded: 1, saves: 0 }).includes("online_debut"));
  assert.ok(P.evaluate({}, stats, { mode: "daily", diff: "pro", won: true, conceded: 1, saves: 0 }).includes("daily_done"));
});

test("kits unlock with their trophy and stay locked otherwise", () => {
  assert.equal(P.kitUnlocked({}, 3), true);
  assert.equal(P.kitUnlocked({}, 6), false);
  assert.equal(P.kitUnlocked({ hat_trick: true }, 6), true);
  assert.equal(P.kitRequirement(9), "VETERAN");
});

test("cleanAch drops unknown and non-true entries from imported backups", () => {
  assert.deepEqual(P.cleanAch({ first_win: true, hacked: true, veteran: "yes", wall: false }), { first_win: true });
  assert.deepEqual(P.cleanAch(null), {});
});

// ---------- daily challenge ----------
test("the daily challenge is stable for a day and varies between days", () => {
  const a = P.dailyConfig("2026-11-12"), b = P.dailyConfig("2026-11-12");
  assert.deepEqual(a, b);
  const seen = new Set();
  for (let d = 1; d <= 28; d++) {
    const c = P.dailyConfig("2026-11-" + (d < 10 ? "0" : "") + d);
    assert.ok(["rookie", "pro", "legend"].includes(c.diff));
    assert.ok(c.kicksPerSide === 3 || c.kicksPerSide === 5);
    assert.ok(rules.PERSONALITIES[c.personality]);
    seen.add(c.diff + c.personality + c.kicksPerSide);
  }
  assert.ok(seen.size > 5, "should vary day to day");
});

test("daily streak continues across consecutive days and resets after a gap", () => {
  const prefs = { daily: { key: "", won: false }, dailyStreak: 0 };
  assert.equal(P.completeDaily(prefs, "2026-11-10", true), true);
  assert.equal(prefs.dailyStreak, 1);
  assert.equal(P.completeDaily(prefs, "2026-11-10", true), false, "second win same day does not count");
  assert.equal(prefs.dailyStreak, 1);
  P.completeDaily(prefs, "2026-11-11", true);
  assert.equal(prefs.dailyStreak, 2);
  P.completeDaily(prefs, "2026-11-14", true);
  assert.equal(prefs.dailyStreak, 1, "a missed day resets the streak");
  assert.equal(P.liveDailyStreak(prefs, "2026-11-15"), 1);
  assert.equal(P.liveDailyStreak(prefs, "2026-11-20"), 0, "a stale streak shows as 0");
});

test("previousKey handles month and year boundaries", () => {
  assert.equal(P.previousKey("2026-03-01"), "2026-02-28");
  assert.equal(P.previousKey("2027-01-01"), "2026-12-31");
});

// ---------- release hygiene ----------
test("service worker cache name matches the Android versionName", () => {
  const manifest = fs.readFileSync(path.join(ROOT, "android", "AndroidManifest.xml"), "utf8");
  const version = /android:versionName="([^"]+)"/.exec(manifest)[1];
  const sw = fs.readFileSync(path.join(ROOT, "web", "sw.js"), "utf8");
  assert.match(sw, new RegExp('CACHE_NAME = "spot-showdown-v' + version.replace(/\./g, "\\.") + '"'));
});

test("every service worker asset exists and every script in index.html is precached", () => {
  const sw = fs.readFileSync(path.join(ROOT, "web", "sw.js"), "utf8");
  const assets = [...sw.matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]).filter(Boolean);
  for (const a of assets) assert.ok(fs.existsSync(path.join(ROOT, "web", a)), "missing " + a);
  const html = fs.readFileSync(path.join(ROOT, "web", "index.html"), "utf8");
  for (const m of html.matchAll(/<script src="([^"]+)"/g)) assert.ok(assets.includes(m[1]), m[1] + " not precached");
});

test("the web manifest is installable (icons present and real)", () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, "web", "manifest.webmanifest"), "utf8"));
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"));
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(ROOT, "web", i.src)), i.src);
});

test(".gitignore keeps signing keys out of version control", () => {
  const gi = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  assert.match(gi, /^keystore\/$/m);
  assert.match(gi, /^\*\.jks$/m);
});
