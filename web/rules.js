/* Spot Showdown — pure match rules shared by the browser game and Node tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) { root.SS = root.SS || {}; root.SS.rules = api; }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  // ---- shootout rules -------------------------------------------------------

  function winnerFor(score, kicks, kicksPerSide) {
    const a = score[0], b = score[1], ka = kicks[0], kb = kicks[1];
    // In sudden death a round has to be completed before anyone can win, so the
    // early-clinch maths may only run while both players are still in regulation.
    if (ka >= kicksPerSide && kb >= kicksPerSide) {
      if (ka === kb && a !== b) return a > b ? 0 : 1;
      return -1;
    }
    if (a > b + (kicksPerSide - kb)) return 0;
    if (b > a + (kicksPerSide - ka)) return 1;
    return -1;
  }

  function roundLabelFor(kicks, kicksPerSide) {
    const ka = kicks[0], kb = kicks[1];
    if (ka >= kicksPerSide && kb >= kicksPerSide) {
      const n = Math.max(1, Math.min(ka, kb) - kicksPerSide + 1);
      return "SUDDEN DEATH " + n;
    }
    if (ka < kicksPerSide && kb < kicksPerSide) {
      const r = Math.min(kicksPerSide, Math.floor(Math.min(ka, kb)) + 1);
      return "ROUND " + r;
    }
    return "FINAL ROUND";
  }

  // ---- power shots ----------------------------------------------------------
  // A power shot is a declared gamble. Against a keeper who guessed right it
  // still scores POWER_BEAT of the time; against a keeper who guessed wrong it
  // is skied POWER_MISS of the time. Against a random keeper it is worth exactly
  // as much as a normal shot (0.35/3 + 0.80*2/3 = 0.650; a normal shot is 0.633 offline, 0.667 online), so it only
  // pays when you can read how the keeper will guess.
  const POWER_LIMIT = 2;
  const POWER_BEAT = 0.35;
  const POWER_MISS = 0.20;

  // rand() must return a float in [0,1). baseMiss is the ordinary random-miss
  // chance for a normal shot (power shots replace it with POWER_MISS).
  function resolveShot(shotZone, keeperZone, power, rand, baseMiss) {
    const roll = rand || Math.random;
    if (power) {
      if (shotZone === keeperZone) {
        return roll() < POWER_BEAT ? { result: "goal", beat: true } : { result: "save", beat: false };
      }
      return roll() < POWER_MISS ? { result: "miss", beat: false } : { result: "goal", beat: false };
    }
    if (baseMiss > 0 && roll() < baseMiss) return { result: "miss", beat: false };
    return { result: shotZone === keeperZone ? "save" : "goal", beat: false };
  }

  // ---- adaptive tells -------------------------------------------------------
  // The CPU watches whether you act on its tells. `trust` is a running score in
  // roughly [-1, 1]: positive = you treat tells as honest, negative = you do
  // the opposite. Evidence is zero-mean for uniformly random play, so only a
  // real habit moves it. The CPU then lies more to a truster and tells the
  // truth more to a contrarian, so no fixed tell-reading rule stays profitable.
  function tellEvidence(humanRole, humanZone, tellZone) {
    if (humanRole === "shooter") return humanZone !== tellZone ? 0.5 : -1;
    return humanZone === tellZone ? 1 : -0.5;
  }

  function updateTrust(trust, evidence) {
    return Math.max(-1, Math.min(1, trust * 0.65 + evidence * 0.35));
  }

  function effectiveTruth(base, adapt, trust) {
    return Math.max(0.05, Math.min(0.95, base - adapt * trust));
  }

  // Did the human act as though the tell were honest?
  function trustedTell(humanRole, humanZone, tellZone) {
    return humanRole === "shooter" ? humanZone !== tellZone : humanZone === tellZone;
  }

  // ---- CPU personalities ----------------------------------------------------
  // habit: favoured zone (or -1). Deltas are added to the difficulty level.
  const PERSONALITIES = {
    steady: { name: "STEADY", desc: "NO OBVIOUS HABITS", habit: -1, keeperRead: 0, shotRead: 0, truth: 0, power: 0 },
    lefty: { name: "LEFTY", desc: "FAVORS THE LEFT", habit: 0, keeperRead: 0, shotRead: 0, truth: 0, power: 0 },
    righty: { name: "RIGHTY", desc: "FAVORS THE RIGHT", habit: 2, keeperRead: 0, shotRead: 0, truth: 0, power: 0 },
    wall: { name: "WALL", desc: "GREAT KEEPER, WEAK SHOTS", habit: -1, keeperRead: 0.12, shotRead: -0.10, truth: 0, power: 0 },
    sniper: { name: "SNIPER", desc: "DEADLY SHOTS, SLOW KEEPER", habit: -1, keeperRead: -0.10, shotRead: 0.12, truth: 0, power: 0 },
    gambler: { name: "GAMBLER", desc: "BLUFFS AND POWER SHOTS", habit: -1, keeperRead: 0, shotRead: 0, truth: -0.10, power: 0.25 }
  };
  const PERSONALITY_IDS = Object.keys(PERSONALITIES);
  const HABIT_STRENGTH = 0.30;

  // ---- stats ----------------------------------------------------------------

  function creditMatch(stats, r) {
    stats.games++;
    if (r.mode === "local") {
      stats.localGames = (stats.localGames || 0) + 1;
      return;
    }
    const idx = r.mode === "online" ? (r.playerIndex || 0) : 0;
    if (r.mode === "online") stats.onlineGames = (stats.onlineGames || 0) + 1;
    const won = r.winner === idx;
    if (won) {
      stats.wins++;
      stats.streak++;
      if (stats.streak > stats.best) stats.best = stats.streak;
      if (r.cupChampion && typeof stats.cupsWon === "number") stats.cupsWon++;
    } else {
      stats.losses++;
      stats.streak = 0;
    }
    if (r.mode === "online") {
      if (won) stats.onlineWins = (stats.onlineWins || 0) + 1;
      else stats.onlineLosses = (stats.onlineLosses || 0) + 1;
    }
    stats.goals += (r.score && r.score[idx]) || 0;
    stats.saves += (r.saves && r.saves[idx]) || 0;
    if (r.powerGoals) stats.powerGoals = (stats.powerGoals || 0) + r.powerGoals;
    if (won && r.score && (r.score[1 - idx] || 0) === 0) stats.cleanSheets = (stats.cleanSheets || 0) + 1;
  }

  return {
    winnerFor: winnerFor,
    roundLabelFor: roundLabelFor,
    creditMatch: creditMatch,
    POWER_LIMIT: POWER_LIMIT,
    POWER_BEAT: POWER_BEAT,
    POWER_MISS: POWER_MISS,
    resolveShot: resolveShot,
    tellEvidence: tellEvidence,
    updateTrust: updateTrust,
    effectiveTruth: effectiveTruth,
    trustedTell: trustedTell,
    PERSONALITIES: PERSONALITIES,
    PERSONALITY_IDS: PERSONALITY_IDS,
    HABIT_STRENGTH: HABIT_STRENGTH
  };
});
