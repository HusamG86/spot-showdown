/* Spot Showdown — match rules, AI opponent, tells, kick state machine. */
(function () {
  "use strict";
  const SS = window.SS;
  const W = SS.W;

  const LABELS = ["LEFT", "CENTER", "RIGHT"];
  function shotTime() {
    const sec = (M && M.shotSeconds) || SS.prefs.shotSeconds || 10;
    return sec * 1000;
  }

  const LEVELS = {
    rookie: { keeperRead: 0.20, shotRead: 0.20, miss: 0.12, truth: 0.75, weight: 0.5, anti: 0.02, adapt: 0.25, power: 0.10 },
    pro: { keeperRead: 0.55, shotRead: 0.50, miss: 0.07, truth: 0.50, weight: 1.3, anti: 0.10, adapt: 0.35, power: 0.18 },
    legend: { keeperRead: 0.82, shotRead: 0.75, miss: 0.05, truth: 0.28, weight: 2.3, anti: 0.20, adapt: 0.55, power: 0.25 }
  };

  const HUMAN_MISS = 0.05;

  let M = null;
  let matchCount = 0;

  function buildLevel(diff, personality) {
    const base = LEVELS[diff] || LEVELS.pro;
    const p = SS.rules.PERSONALITIES[personality] || SS.rules.PERSONALITIES.steady;
    const lv = Object.assign({}, base);
    lv.keeperRead = Math.min(0.95, Math.max(0.05, base.keeperRead + p.keeperRead));
    lv.shotRead = Math.min(0.95, Math.max(0.05, base.shotRead + p.shotRead));
    lv.truth = Math.min(0.95, Math.max(0.05, base.truth + p.truth));
    lv.power = Math.min(0.6, Math.max(0, base.power + p.power));
    lv.habit = p.habit;
    return lv;
  }
  function lvl() { return (M && M.lv) || LEVELS[M.diff] || LEVELS.pro; }
  // A CPU "guess" that is not a read: random, nudged toward its habit zone.
  function habitPick() {
    const lv = lvl();
    if (lv.habit == null || lv.habit < 0) return rand3();
    const w = [1, 1, 1];
    w[lv.habit] += SS.rules.HABIT_STRENGTH * 3;
    return weightedPick(w);
  }
  function isHuman(i) { return M.mode === "local" || (M.mode === "online" ? i === M.onlinePlayer : i === 0); }
  function rand3() { return Math.floor(Math.random() * 3); }
  function otherZone(z) { const o = [0, 1, 2].filter(function (v) { return v !== z; }); return o[Math.floor(Math.random() * o.length)]; }

  function weightedPick(p) {
    let total = 0;
    for (let i = 0; i < 3; i++) total += Math.max(0, p[i]);
    if (total <= 0) return rand3();
    let r = Math.random() * total;
    for (let i = 0; i < 3; i++) {
      r -= Math.max(0, p[i]);
      if (r <= 0) return i;
    }
    return 2;
  }

  function predict(history, lv) {
    const p = [1 / 3, 1 / 3, 1 / 3];
    if (!history || !history.length) return p;
    const recent = history.slice(-6);
    const count = [0, 0, 0];
    recent.forEach(function (z) { count[z]++; });
    for (let i = 0; i < 3; i++) {
      p[i] += lv.weight * (count[i] / recent.length - 1 / 3);
    }
    const last = recent[recent.length - 1];
    if (recent.length >= 2) p[last] -= lv.anti;
    for (let i = 0; i < 3; i++) p[i] = Math.max(0.03, p[i]);
    const total = p[0] + p[1] + p[2];
    return [p[0] / total, p[1] / total, p[2] / total];
  }

  function aiKeeper(shooterIdx) {
    const lv = lvl();
    if (Math.random() > lv.keeperRead) return habitPick();
    return weightedPick(predict(M.shots[shooterIdx], lv));
  }

  function aiShot(shooterIdx) {
    const lv = lvl();
    if (Math.random() > lv.shotRead) return habitPick();
    const keeperHist = M.dives[1 - shooterIdx];
    const pk = predict(keeperHist, lv);
    const w = [Math.max(0.05, 1 - pk[0] * 0.95), Math.max(0.05, 1 - pk[1] * 0.95), Math.max(0.05, 1 - pk[2] * 0.95)];
    return weightedPick(w);
  }

  function makeTell(role, actual) {
    const lv = lvl();
    let shown = actual;
    if (Math.random() > SS.rules.effectiveTruth(lv.truth, lv.adapt || 0, M.trust || 0)) {
      shown = otherZone(actual);
    }
    return { role: role, zone: shown, truth: shown === actual, text: role + (role === "KEEPER" ? " LEANS " : " EYES ") + LABELS[shown] };
  }

  function enter(data) {
    const p = SS.prefs;
    matchCount++;
    const mode = data.mode === "online" ? "online" : data.mode === "local" ? "local" : data.mode === "cup" ? "cup" : data.mode === "daily" ? "daily" : "ai";
    const dailyCfg = mode === "daily" ? SS.progress.dailyConfig(SS.progress.dailyKey()) : null;
    const pIds = SS.rules.PERSONALITY_IDS;
    const cupStage = mode === "cup" ? Math.min(2, Math.max(0, Number(data.cupStage) || 0)) : 0;
    const cupInfo = mode === "cup" && SS.CUP_STAGES ? SS.CUP_STAGES[cupStage] : null;
    const diff = cupInfo ? cupInfo.diff : dailyCfg ? dailyCfg.diff : (LEVELS[data.diff] ? data.diff : "pro");
    const personality = mode === "online" || mode === "local" ? "steady"
      : cupInfo && cupInfo.personality ? cupInfo.personality
      : dailyCfg ? dailyCfg.personality
      : (SS.rules.PERSONALITIES[data.personality] ? data.personality : pIds[Math.floor(Math.random() * pIds.length)]);
    M = {
      id: matchCount,
      mode: mode,
      cupStage: cupStage,
      cupRound: cupInfo ? cupInfo.round : "",
      diff: diff,
      personality: personality,
      lv: buildLevel(diff, personality),
      dailyKey: dailyCfg ? dailyCfg.key : "",
      trust: 0,
      powers: data.powers ? data.powers.slice() : [SS.rules.POWER_LIMIT, SS.rules.POWER_LIMIT],
      powerArmed: false,
      power: false,
      powerShot: false,
      beat: false,
      powerGoals: 0,
      newAch: [],
      dailyFirst: false,
      emote: null,
      onlinePlayer: data.playerIndex == null ? 0 : data.playerIndex,
      room: data.room || "",
      kicksPerSide: data.kicksPerSide || (dailyCfg ? dailyCfg.kicksPerSide : 0) || SS.prefs.kicksPerSide || 5,
      shotSeconds: data.shotSeconds || SS.prefs.shotSeconds || 10,
      names: data.names ? data.names.slice() : [p.p1Name, p.p2Name],
      nums: data.nums ? data.nums.slice() : [p.p1Num, p.p2Num],
      kits: data.kits ? data.kits.map(function (k) { return SS.KITS[k] || SS.KITS[0]; }) : [SS.KITS[p.p1Kit], SS.KITS[p.p2Kit]],
      score: [0, 0],
      kicks: [0, 0],
      saves: [0, 0],
      res: [[], []],
      shots: [[], []],
      dives: [[], []],
      tellsTotal: 0,
      tellsTrusted: 0,
      tellsFooled: 0,
      turn: 0,
      phase: "intro",
      phaseStart: SS.now(),
      chooseStart: 0,
      lastTickSec: 0,
      animStart: 0,
      goalAt: 0,
      outcomeAt: 0,
      applied: false,
      soundDone: false,
      winner: -1,
      paused: false,
      pausedAt: 0,
      pausedBy: "",
      statsApplied: false,
      sdAnnounced: false,
      doneAt: 0,
      shotZone: 0,
      keeperZone: 1,
      shotResult: "goal",
      miss: false,
      tell: null,
      netStage: "",
      netWinner: -1,
      peerOfflineUntil: 0,
      prePeerStage: "",
      rematchAsked: false,
      opponentRematch: false
    };
    if (M.mode === "ai") {
      M.names[1] = "CPU " + M.diff.toUpperCase();
      M.nums[1] = 1;
    } else if (M.mode === "daily") {
      M.names[1] = "DAILY " + M.diff.toUpperCase();
      M.nums[1] = 1;
    } else if (M.mode === "cup" && cupInfo) {
      M.names[1] = cupInfo.name;
      M.nums[1] = cupInfo.num;
      const oppKitIdx = cupInfo.kit === p.p1Kit ? (cupInfo.kit + 1) % SS.KITS.length : cupInfo.kit;
      M.kits[1] = SS.KITS[oppKitIdx];
    }
    SS.setKeepScreenOn(true);
    SS.sound("intro");
    prepKick(SS.now(), true);
  }

  function isCpuMode() { return M.mode === "ai" || M.mode === "cup" || M.mode === "daily"; }

  function prepTurn() {
    M.turn = M.kicks[0] <= M.kicks[1] ? 0 : 1;
  }

  function prepKick(now, first) {
    prepTurn();
    M.shotZone = -1;
    M.keeperZone = -1;
    M.shotResult = null;
    M.tell = null;
    M.miss = false;
    M.power = false;
    M.powerShot = false;
    M.beat = false;
    M.powerArmed = false;
    M.applied = false;
    M.soundDone = false;
    M.goalAt = 0;
    M.outcomeAt = 0;
    M.lastTickSec = 0;

    const shooterHuman = isHuman(M.turn);
    const keeperHuman = isHuman(1 - M.turn);

    if (M.mode !== "online") {
      if (!keeperHuman) {
        M.keeperZone = aiKeeper(M.turn);
        M.tell = makeTell("KEEPER", M.keeperZone);
      }
      if (!shooterHuman) {
        M.shotZone = aiShot(M.turn);
        M.miss = SS.prefs.randomMisses !== false && Math.random() < lvl().miss;
        M.power = M.powers[M.turn] > 0 && Math.random() < lvl().power;
        M.tell = makeTell("SHOOTER", M.shotZone);
      }
    }

    M.phaseStart = now;
    M.chooseStart = 0;
    if (M.mode === "local") {
      M.phase = "pass_shooter";
    } else {
      M.phase = first ? "intro" : "intro";
    }
  }

  function leaveIntro(now) {
    if (M.phase !== "intro") return;
    SS.sound("whistle");
    if (isHuman(M.turn)) beginAChoose(now);
    else if (M.mode === "online" && !isHuman(1 - M.turn)) { M.phase = "waiting"; M.netStage = "opponent"; }
    else beginKChoose(now);
  }

  function beginAChoose(now) {
    M.phase = "a_choose";
    M.chooseStart = SS.now();
    M.lastTickSec = 0;
    M.powerArmed = false;
  }

  function setPower(on) {
    if (!M || M.phase !== "a_choose") return;
    const idx = M.mode === "online" ? M.onlinePlayer : M.turn;
    M.powerArmed = !!on && M.powers[idx] > 0;
  }
  function togglePower() {
    if (!M || M.phase !== "a_choose") return;
    SS.sound("click");
    setPower(!M.powerArmed);
  }

  function beginKChoose(now) {
    if (isHuman(1 - M.turn)) {
      M.phase = "k_choose";
      M.chooseStart = SS.now();
      M.lastTickSec = 0;
    } else if (M.mode === "online") {
      M.phase = "waiting";
    } else {
      resolveKick();
    }
  }

  function pickA(zone) {
    if (M.phase !== "a_choose") return;
    M.shotZone = zone;
    const shooterIdx = M.mode === "online" ? M.onlinePlayer : M.turn;
    M.power = !!M.powerArmed && M.powers[shooterIdx] > 0;
    M.powerArmed = false;
    if (M.mode === "local") {
      M.phase = "pass_keeper";
      M.phaseStart = SS.now();
    } else if (M.mode === "online") {
      M.phase = "waiting"; M.netStage = "choice";
      SS.sound("click");
      SS.buzz(12);
      if (!SS.multiplayer.submit("shot", zone, M.power)) M.netStage = "peer";
    } else {
      resolveKick();
    }
  }

  function pickK(zone) {
    if (M.phase !== "k_choose") return;
    M.keeperZone = zone;
    if (M.mode === "online") {
      M.phase = "waiting"; M.netStage = "choice";
      SS.sound("click");
      SS.buzz(12);
      if (!SS.multiplayer.submit("keeper", zone)) M.netStage = "peer";
    } else resolveKick();
  }

  function resolveKick() {
    if (M.shotZone < 0) M.shotZone = rand3();
    if (M.keeperZone < 0) M.keeperZone = rand3();
    if (M.mode === "online") {
      M.miss = false;
      M.shotResult = M.remoteResult || (M.keeperZone === M.shotZone ? "save" : "goal");
      M.powerShot = !!M.remotePower;
      M.beat = !!M.remoteBeat;
      M.remoteResult = null; M.remotePower = false; M.remoteBeat = false;
    } else {
      // CPU shots rolled their random miss in prepKick; human shots roll now.
      let baseMiss = 0;
      if (M.mode !== "local" && !isHuman(M.turn)) baseMiss = M.miss ? 1 : 0;
      else if (SS.prefs.randomMisses !== false) baseMiss = HUMAN_MISS;
      M.power = !!M.power && M.powers[M.turn] > 0;
      const out = SS.rules.resolveShot(M.shotZone, M.keeperZone, M.power, Math.random, baseMiss);
      M.shotResult = out.result;
      M.beat = out.beat;
      M.powerShot = M.power;
      M.miss = out.result === "miss";
    }
    M.phase = "anim";
    M.animStart = SS.now();
    M.phaseStart = M.animStart;
    M.applied = false;
    M.soundDone = false;
    SS.sound("kick");
    SS.buzz(14);
    if (SS.shake) SS.shake(1.5, 110);
  }

  function applyOutcome(now) {
    if (M.applied) return;
    M.applied = true;
    M.outcomeAt = now;
    const turn = M.turn, keeper = 1 - turn;
    if (M.shotResult === "goal") M.score[turn]++;
    M.kicks[turn]++;
    M.res[turn].push(M.shotResult);
    M.shots[turn].push(M.shotZone);
    M.dives[keeper].push(M.keeperZone);
    if (M.shotResult === "save") M.saves[keeper]++;
    if (M.powerShot) {
      if (M.mode !== "online") M.powers[turn] = Math.max(0, M.powers[turn] - 1); // online: server sends remaining powers
      if (M.shotResult === "goal" && (M.mode === "online" ? turn === M.onlinePlayer : isHuman(turn)) && M.mode !== "local") M.powerGoals++;
    }
    if (M.tell && isCpuMode()) {
      // The human acted on the tell the CPU showed. Track whether they trusted it
      // (this also feeds the CPU's adaptive bluffing) and whether it fooled them.
      const role = turn === 0 ? "shooter" : "keeper";
      const zone = turn === 0 ? M.shotZone : M.keeperZone;
      const trusted = SS.rules.trustedTell(role, zone, M.tell.zone);
      M.tellsTotal++;
      if (trusted) {
        M.tellsTrusted++;
        const lost = turn === 0 ? M.shotResult === "save" : M.shotResult === "goal";
        if (!M.tell.truth && lost) M.tellsFooled++;
      }
      M.trust = SS.rules.updateTrust(M.trust, SS.rules.tellEvidence(role, zone, M.tell.zone));
    }
    if (M.shotResult === "goal") {
      M.goalAt = now;
      SS.sound("goal");
      SS.buzz(40);
      if (SS.shake) SS.shake(3.5, 250);
      if (SS.flash) SS.flash("#ffe9a8", 130);
    } else if (M.shotResult === "save") {
      SS.sound("save");
      SS.buzz(25);
      if (SS.shake) SS.shake(2.5, 170);
      if (SS.flash) SS.flash("#2ee6d6", 100);
    } else {
      SS.sound("miss");
      if (SS.shake) SS.shake(2.0, 150);
    }
  }

  function winnerIndex() { return SS.rules.winnerFor(M.score, M.kicks, M.kicksPerSide); }

  function finish(now, w) {
    M.winner = w;
    M.phase = "done";
    M.phaseStart = now;
    M.doneAt = now;
    SS.setKeepScreenOn(false);
    if (!M.statsApplied) {
      M.statsApplied = true;
      const idx = M.mode === "online" ? M.onlinePlayer : 0;
      SS.rules.creditMatch(SS.prefs.stats, {
        mode: M.mode,
        winner: w,
        playerIndex: idx,
        score: M.score,
        saves: M.saves,
        powerGoals: M.powerGoals,
        cupChampion: M.mode === "cup" && M.cupStage === 2 && w === 0
      });
      if (M.mode !== "local") {
        const P = SS.progress;
        if (M.mode === "daily") M.dailyFirst = P.completeDaily(SS.prefs, M.dailyKey, w === 0);
        M.newAch = P.evaluate(SS.prefs.ach, SS.prefs.stats, {
          mode: M.mode, diff: M.diff, won: w === idx,
          conceded: M.score[1 - idx], saves: M.saves[idx], daily: M.mode === "daily"
        });
      }
      SS.savePrefs();
    }
    const humanWon = (M.mode === "ai" || M.mode === "cup" || M.mode === "daily") ? w === 0 : (M.mode === "online" && w === M.onlinePlayer);
    if (humanWon) SS.sound("win");
    else if (isCpuMode() || M.mode === "online") SS.sound("lose");
    if (M.newAch.length) SS.toast("TROPHY: " + SS.progress.achievementName(M.newAch[0]));
  }

  function afterResult(now) {
    if (M.mode === "online") {
      if (M.netWinner >= 0) { finish(now, M.netWinner); return; }
      M.phase = "waiting"; M.netStage = "next";
      SS.multiplayer.readyNext();
      return;
    }
    const w = winnerIndex();
    if (w >= 0) { finish(now, w); return; }
    if (M.kicks[0] >= M.kicksPerSide && M.kicks[1] >= M.kicksPerSide && M.kicks[0] === M.kicks[1] && M.score[0] === M.score[1]) {
      if (!M.sdAnnounced) {
        M.sdAnnounced = true;
        SS.sound("sudden");
        SS.toast("SUDDEN DEATH");
      }
    }
    prepKick(now, false);
  }

  function roundLabel() { return SS.rules.roundLabelFor(M.kicks, M.kicksPerSide); }

  function pause(now) {
    if (M.mode === "online" || M.phase === "done" || M.paused) return;
    M.paused = true;
    M.pausedAt = now;
    M.pausedBy = "button";
    SS.setKeepScreenOn(false);
  }

  function resume(now) {
    if (!M.paused) return;
    const d = now - M.pausedAt;
    M.paused = false;
    M.phaseStart += d;
    if (M.chooseStart) M.chooseStart += d;
    if (M.animStart) M.animStart += d;
    if (M.goalAt) M.goalAt += d;
    if (M.outcomeAt) M.outcomeAt += d;
    SS.setKeepScreenOn(true);
  }

  function rematch() {
    if (M.mode === "online") {
      if (M.rematchAsked) return;
      if (!SS.multiplayer.rematch()) { M.netStage = "peer"; return; }
      M.rematchAsked = true;
      SS.setFade();
      return;
    }
    if (M.mode === "cup") {
      if (M.winner === 0 && M.cupStage < 2) {
        SS.go("match", { mode: "cup", cupStage: M.cupStage + 1 });
      } else {
        SS.go("cup");
      }
      return;
    }
    if (M.mode === "daily") { SS.go("match", { mode: "daily" }); return; }
    SS.go("match", { mode: M.mode, diff: M.diff });
  }

  function quit() {
    SS.setKeepScreenOn(false);
    if (M && M.mode === "online") SS.multiplayer.leave();
    SS.go(M && M.mode === "cup" ? "cup" : "menu");
  }

  function chooseZoneFromKey(code) {
    if (code === "ArrowLeft" || code === "Digit1" || code === "KeyA") return 0;
    if (code === "ArrowUp" || code === "Digit2" || code === "KeyS" || code === "Space") return 1;
    if (code === "ArrowRight" || code === "Digit3" || code === "KeyD") return 2;
    return -1;
  }

  SS.scenes.match = {
    enter: enter,
    exit: function () { SS.setKeepScreenOn(false); },

    update: function (now) {
      if (!M) return;
      if (M.paused) return;

      if (M.phase === "intro" && now - M.phaseStart > 1200) leaveIntro(now);

      if ((M.phase === "a_choose" || M.phase === "k_choose") && M.chooseStart) {
        const elapsed = now - M.chooseStart;
        const rem = shotTime() - elapsed;
        if (rem > 0 && rem <= 3000) {
          const secLeft = Math.ceil(rem / 1000);
          if (secLeft !== M.lastTickSec) {
            M.lastTickSec = secLeft;
            SS.sound("tick", secLeft);
          }
        }
        if (elapsed > shotTime()) {
          if (M.phase === "a_choose") pickA(rand3());
          else pickK(rand3());
        }
      }

      if (M.phase === "anim") {
        if (!M.applied && now - M.animStart > 560) applyOutcome(now);
        if (now - M.animStart > 1550) {
          M.phase = "result";
          M.phaseStart = now;
        }
      } else if (M.phase === "result") {
        if (now - M.phaseStart > 1050) afterResult(now);
      }
    },

    draw: function (ctx, now) {
      if (!M) return;
      if (SS.matchDraw) SS.matchDraw(ctx, now, M);
    },

    key: function (code) {
      if (!M) return false;
      if (M.phase === "done") {
        if (code === "Space" || code === "Enter") { rematch(); return true; }
        if (code === "Escape") { quit(); return true; }
        return false;
      }
      if (M.paused) {
        if (code === "Space" || code === "Enter" || code === "Escape") { resume(SS.now()); return true; }
        return false;
      }
      if (code === "Escape") {
        SS.sound("back");
        if (M.mode === "online") quit(); else pause(SS.now());
        return true;
      }
      if (M.phase === "pass_shooter") {
        if (code === "Space" || code === "Enter") { beginAChoose(SS.now()); return true; }
        return false;
      }
      if (M.phase === "pass_keeper") {
        if (code === "Space" || code === "Enter") { beginKChoose(SS.now()); return true; }
        return false;
      }
      if (M.phase === "intro") {
        if (code === "Space" || code === "Enter") { leaveIntro(SS.now()); return true; }
        return false;
      }
      if (M.phase === "a_choose") {
        if (code === "KeyP") { togglePower(); return true; }
        const z = chooseZoneFromKey(code);
        if (z >= 0) { pickA(z); return true; }
      }
      if (M.phase === "k_choose") {
        const z = chooseZoneFromKey(code);
        if (z >= 0) { pickK(z); return true; }
      }
      return false;
    },

    back: function () {
      if (!M) { SS.go("menu"); return true; }
      if (M.phase === "done") { quit(); return true; }
      if (M.mode === "online") { quit(); return true; }
      if (M.paused) { resume(SS.now()); return true; }
      SS.sound("back");
      pause(SS.now());
      return true;
    }
  };

  SS.getMatch = function () { return M; };
  SS.matchActions = {
    pickA: pickA, pickK: pickK, pause: pause, resume: resume,
    togglePower: togglePower, setPower: setPower,
    rematch: rematch, quit: quit,
    leaveIntro: function () { if (M && M.phase === "intro") leaveIntro(SS.now()); },
    leavePassShooter: function () { if (M && M.phase === "pass_shooter") beginAChoose(SS.now()); },
    leavePassKeeper: function () { if (M && M.phase === "pass_keeper") beginKChoose(SS.now()); }
  };
  SS.matchActions.remoteResolved = function (message) {
    if (!M || M.mode !== "online") return;
    const locked = M.phase === "waiting" && (M.netStage === "choice" || M.netStage === "opponent" || M.netStage === "peer_offline");
    if (!locked && M.phase !== "a_choose" && M.phase !== "k_choose") return;
    M.shotZone = message.shot;
    M.keeperZone = message.keeper;
    M.remoteResult = message.result;
    M.remotePower = !!message.power;
    M.remoteBeat = !!message.beat;
    if (message.powers) M.powers = message.powers.slice();
    M.netWinner = message.winner == null ? -1 : message.winner;
    resolveKick();
  };
  SS.matchActions.onlineKick = function (state) {
    if (!M || M.mode !== "online" || M.phase === "done") return;
    M.score = state.score.slice(); M.kicks = state.kicks.slice(); M.turn = state.turn;
    if (state.shotSeconds) M.shotSeconds = state.shotSeconds;
    if (state.powers) M.powers = state.powers.slice();
    M.phase = "intro"; M.netStage = ""; M.netWinner = -1;
    prepKick(SS.now(), false);
  };
  SS.matchActions.onlineResume = function (message) {
    if (!M || M.mode !== "online") return;
    const st = message.state || {};
    if (message.player != null) M.onlinePlayer = message.player;
    if (st.score) M.score = st.score.slice();
    if (st.kicks) M.kicks = st.kicks.slice();
    if (st.turn != null) M.turn = st.turn;
    if (st.names) M.names = st.names.slice();
    if (st.nums) M.nums = st.nums.slice();
    if (st.kits) M.kits = st.kits.map(function (k) { return SS.KITS[k] || SS.KITS[0]; });
    if (st.kicksPerSide) M.kicksPerSide = st.kicksPerSide;
    if (st.shotSeconds) M.shotSeconds = st.shotSeconds;
    if (st.powers) M.powers = st.powers.slice();
    M.netWinner = -1;
    M.rematchAsked = (message.rematch || []).indexOf(M.onlinePlayer) >= 0;
    M.opponentRematch = (message.rematch || []).some(function (i) { return i !== M.onlinePlayer; });
    M.peerOfflineUntil = 0;
    M.prePeerStage = "";
    M.phase = "waiting"; M.netStage = ""; M.chooseStart = 0;
    if (message.status === "done") {
      const w = message.winner == null ? -1 : message.winner;
      if (w >= 0 && !M.statsApplied) finish(SS.now(), w);
      else { M.winner = w; M.phase = "done"; M.phaseStart = SS.now(); M.doneAt = SS.now(); }
      return;
    }
    if (message.status === "after_result") {
      M.netStage = "next";
      if ((message.ready || []).indexOf(M.onlinePlayer) < 0) SS.multiplayer.readyNext();
      return;
    }
    if (message.status === "play") {
      const role = M.turn === M.onlinePlayer ? "shot" : "keeper";
      if ((message.pending || []).indexOf(role) >= 0) { M.netStage = "choice"; return; }
      if (role === "shot") { M.phase = "a_choose"; M.chooseStart = SS.now(); M.lastTickSec = 0; }
      else { M.phase = "k_choose"; M.chooseStart = SS.now(); M.lastTickSec = 0; }
    }
  };
  SS.matchActions.peerOffline = function (graceSeconds) {
    if (!M || M.mode !== "online") return;
    M.peerOfflineUntil = SS.now() + (graceSeconds || 30) * 1000;
    if (M.phase !== "done") {
      if (M.netStage !== "peer_offline" && M.netStage !== "reconnecting") {
        M.prePeerStage = M.phase === "waiting" ? M.netStage : M.phase;
      }
      M.phase = "waiting";
      M.netStage = "peer_offline";
    }
    SS.setFade();
  };
  SS.matchActions.peerOnline = function () {
    if (!M || M.mode !== "online") return;
    M.peerOfflineUntil = 0;
    if (M.phase !== "done" && M.netStage === "peer_offline") {
      const prev = M.prePeerStage;
      M.prePeerStage = "";
      if (prev === "a_choose" || prev === "k_choose") {
        M.phase = prev;
        M.chooseStart = SS.now();
        M.lastTickSec = 0;
      } else if (prev === "choice" || prev === "next" || prev === "opponent") {
        M.phase = "waiting";
        M.netStage = prev;
      } else {
        const role = M.turn === M.onlinePlayer ? "shot" : "keeper";
        M.phase = role === "shot" ? "a_choose" : "k_choose";
        M.chooseStart = SS.now();
        M.lastTickSec = 0;
      }
    }
    SS.setFade();
  };
  SS.matchActions.setReconnecting = function () {
    if (!M || M.mode !== "online") return;
    if (M.phase !== "done") {
      if (M.netStage !== "reconnecting" && M.netStage !== "peer_offline") {
        M.prePeerStage = M.phase === "waiting" ? M.netStage : M.phase;
      }
      M.phase = "waiting";
      M.netStage = "reconnecting";
      SS.setFade();
    }
  };
  SS.matchActions.emote = function (id) {
    if (!M || M.mode !== "online") return;
    M.emote = { id: id, at: SS.now() };
  };
  SS.matchActions.opponentRematch = function () {
    if (!M || M.mode !== "online") return;
    M.opponentRematch = true;
    SS.setFade();
  };
  SS.matchActions.peerLeft = function () {
    if (!M || M.mode !== "online") return;
    M.peerOfflineUntil = 0;
    M.phase = "waiting";
    M.netStage = "peer";
    SS.setFade();
  };
  SS.LABELS = LABELS;
  Object.defineProperty(SS, "SHOT_TIME", { get: shotTime });
  SS.roundLabel = roundLabel;
})();
