/* Spot Showdown — boot, canvas scaling, input, hover tracking, Android bridge, debug hooks. */
(function () {
  "use strict";
  const SS = window.SS;
  const W = SS.W, H = SS.H;

  let canvas = null;
  let ctx = null;
  let lastFrame = 0;

  function resize() {
    if (!canvas) return;
    const vw = window.innerWidth || document.documentElement.clientWidth || W;
    const vh = window.innerHeight || document.documentElement.clientHeight || H;
    const scale = Math.min(vw / W, vh / H);
    canvas.style.width = Math.max(1, Math.floor(W * scale)) + "px";
    canvas.style.height = Math.max(1, Math.floor(H * scale)) + "px";
  }

  function canvasCoords(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      x: (clientX - r.left) * (W / r.width),
      y: (clientY - r.top) * (H / r.height)
    };
  }

  function pointerAt(clientX, clientY) {
    const pt = canvasCoords(clientX, clientY);
    if (pt) SS.pointer(pt.x, pt.y);
  }

  function boot() {
    canvas = document.getElementById("game");
    if (!canvas) return;
    ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      const bootEl = document.getElementById("boot");
      if (bootEl) bootEl.textContent = "CANVAS NOT SUPPORTED";
      return;
    }
    ctx.imageSmoothingEnabled = false;

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", function () { setTimeout(resize, 150); });
    if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);

    canvas.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      if (window.SFX) SFX.init();
      pointerAt(e.clientX, e.clientY);
    }, { passive: false });
    canvas.addEventListener("pointermove", function (e) {
      const pt = canvasCoords(e.clientX, e.clientY);
      if (pt && SS.hover) SS.hover(pt.x, pt.y);
    }, { passive: true });
    canvas.addEventListener("pointerleave", function () {
      if (SS.hover) SS.hover(-999, -999);
    }, { passive: true });
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    canvas.addEventListener("touchstart", function (e) {
      if (e.target === canvas) e.preventDefault();
    }, { passive: false });

    window.addEventListener("keydown", function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Enter", "Backspace"].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
      if (e.repeat) return;
      SS.key(e.code);
    });

    document.addEventListener("visibilitychange", function () {
      const M = SS.getMatch();
      if (document.hidden) {
        if (M && SS.current() === "match" && M.phase !== "done" && !M.paused) {
          SS.matchActions.pause(performance.now());
        }
      } else {
        lastFrame = SS.now();
        if (SS.multiplayer && SS.multiplayer.retryNow) SS.multiplayer.retryNow();
      }
    });

    if ("serviceWorker" in navigator && /^https?:$/i.test(window.location.protocol)) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }

    SS.go("title");
    SS.hideBoot();

    lastFrame = SS.now();
    function frame(rafNow) {
      const now = SS.now();
      const dt = Math.min(60, now - lastFrame);
      if (!document.hidden) {
        SS.update(now, dt);
        if (ctx) SS.draw(ctx, now);
      }
      lastFrame = now;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  SS.androidBack = function () {
    try { return SS.backPressed(); } catch (e) { return false; }
  };

  // ---------- automation / debug hooks ----------
  SS.tap = function (x, y) { return SS.pointer(x, y); };
  SS.start = function (mode, diff, extra) {
    SS.go("match", Object.assign({ mode: mode || "ai", diff: diff || "pro" }, extra || {}));
  };
  SS.choose = function (zone, power) {
    const M = SS.getMatch();
    if (!M) return false;
    if (M.phase === "a_choose") {
      if (power && SS.matchActions.setPower) SS.matchActions.setPower(true);
      SS.matchActions.pickA(zone);
      return true;
    }
    if (M.phase === "k_choose") { SS.matchActions.pickK(zone); return true; }
    return false;
  };
  SS.advance = function () {
    const M = SS.getMatch();
    if (!M) return false;
    if (M.phase === "pass_shooter") { SS.matchActions.leavePassShooter(); return true; }
    if (M.phase === "pass_keeper") { SS.matchActions.leavePassKeeper(); return true; }
    if (M.phase === "intro") { SS.matchActions.leaveIntro(); return true; }
    if (M.phase === "done") { SS.matchActions.rematch(); return true; }
    return false;
  };
  SS.state = function () {
    const M = SS.getMatch();
    return {
      scene: SS.current(),
      phase: M ? M.phase : null,
      score: M ? M.score.slice() : null,
      kicks: M ? M.kicks.slice() : null,
      turn: M ? M.turn : null,
      winner: M ? M.winner : null,
      tell: M && M.tell ? M.tell.text : null,
      powers: M && M.powers ? M.powers.slice() : null,
      personality: M ? M.personality : null,
      trust: M ? M.trust : null,
      paused: M ? M.paused : null,
      prefs: JSON.parse(JSON.stringify(SS.prefs))
    };
  };
  // Advances the game clock itself (SS.now) so every timer in the game stays
  // consistent with the updates fed to it.
  SS.fastForward = function (ms) {
    for (let t = 0; t < ms; t += 50) {
      SS._clockOffset += 50;
      SS.update(SS.now(), 50);
    }
    return SS.state();
  };
  SS.debug = {
    scene: function () { return SS.current(); },
    state: SS.state,
    tap: SS.tap,
    start: SS.start,
    choose: SS.choose,
    advance: SS.advance,
    fastForward: SS.fastForward
  };
})();
