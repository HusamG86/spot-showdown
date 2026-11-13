/* Spot Showdown — arcade multi-voice Web Audio synth (airhorn, echo, referee whistle, heartbeat, stingers). */
(function () {
  "use strict";

  let ctx = null;
  let master = null;
  let enabled = true;
  let noiseBuf = null;
  let lastTick = 0;

  function init() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(function () {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.38 : 0;
      master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 1.8);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      let seed = 1234567;
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = (seed / 2147483648 - 1);
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        d[i] = (b0 + b1 + b2 + white * 0.55) * 0.65;
      }
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function setEnabled(on) {
    enabled = !!on;
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(enabled ? 0.38 : 0, ctx.currentTime, 0.02);
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay, detuneCents) {
    if (!ctx || !enabled) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, t0);
    if (detuneCents) o.detune.setValueAtTime(detuneCents, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol || 0.12), t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.025);
  }

  function whistleTrill(baseFreq, dur, vol, delay) {
    if (!ctx || !enabled) return;
    const t0 = ctx.currentTime + (delay || 0);
    const carrier = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const g = ctx.createGain();
    const g2 = ctx.createGain();
    carrier.type = "triangle";
    carrier.frequency.setValueAtTime(baseFreq, t0);
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(baseFreq * 2, t0);
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(36, t0);
    lfoGain.gain.setValueAtTime(125, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);
    lfoGain.connect(overtone.frequency);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.10, t0 + 0.01);
    g.gain.setValueAtTime(vol || 0.10, t0 + Math.max(0.02, dur - 0.035));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    g2.gain.setValueAtTime((vol || 0.10) * 0.25, t0);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    carrier.connect(g);
    overtone.connect(g2);
    g.connect(master);
    g2.connect(master);
    carrier.start(t0);
    overtone.start(t0);
    lfo.start(t0);
    carrier.stop(t0 + dur + 0.02);
    overtone.stop(t0 + dur + 0.02);
    lfo.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterHz, delay, filterType, endHz, attack) {
    if (!ctx || !enabled || !noiseBuf) return;
    const t0 = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filterType || "lowpass";
    f.frequency.setValueAtTime(filterHz || 1800, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(90, endHz || (filterHz || 1800) * 0.45), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol || 0.15), t0 + (attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.025);
  }

  function chord(freqs, dur, type, vol, delay) {
    freqs.forEach(function (f) {
      tone(f, dur, type, vol, null, delay, -6);
      tone(f, dur, type, vol * 0.65, null, delay, 7);
    });
  }

  const SFX = {
    init: init,
    setEnabled: setEnabled,
    play: function (name, arg) {
      if (!ctx) init();
      if (!ctx || !enabled) return;
      switch (name) {
        case "click":
          tone(760, 0.035, "square", 0.065, 980);
          tone(1520, 0.022, "triangle", 0.04, null, 0.008);
          break;
        case "hover":
          tone(540, 0.018, "triangle", 0.025, 620);
          break;
        case "back":
          tone(480, 0.055, "square", 0.06, 280);
          tone(240, 0.055, "triangle", 0.045, 160);
          break;
        case "whistle":
          whistleTrill(2820, 0.13, 0.09, 0.00);
          whistleTrill(2960, 0.25, 0.11, 0.15);
          // Stadium slapback echo on the whistle
          whistleTrill(2960, 0.14, 0.032, 0.42);
          noise(0.16, 0.04, 3400, 0.15, "bandpass", 2400, 0.008);
          break;
        case "intro":
          // Upbeat 4-note stadium walkout stinger
          [261.63, 329.63, 392.00, 523.25].forEach(function (f, i) {
            tone(f, 0.08, "square", 0.055, null, i * 0.065, -4);
            tone(f * 0.5, 0.09, "triangle", 0.06, null, i * 0.065);
          });
          break;
        case "kick":
          // Deep sub-bass boot thump + mid punch + leather snap
          tone(185, 0.14, "sine", 0.36, 38);
          tone(120, 0.095, "triangle", 0.22, 36);
          noise(0.075, 0.26, 1750, 0, "bandpass", 520, 0.003);
          break;
        case "goal":
          // Net cord snap + stadium airhorn + dual-band crowd roar + 4-chord arcade fanfare + bassline
          noise(0.14, 0.19, 3500, 0.0, "bandpass", 1700, 0.005);
          // Brassy stadium airhorn blast
          chord([349.23, 440.0, 523.25], 0.28, "sawtooth", 0.045, 0.02);
          noise(1.10, 0.24, 2000, 0.05, "lowpass", 1150, 0.07);
          noise(0.95, 0.15, 920, 0.09, "bandpass", 680, 0.11);
          chord([523.25, 659.25], 0.11, "square", 0.075, 0.00);
          chord([659.25, 783.99], 0.11, "square", 0.075, 0.09);
          chord([783.99, 987.77], 0.11, "square", 0.080, 0.18);
          chord([1046.5, 1318.5, 783.99], 0.40, "square", 0.085, 0.27);
          // Octave bassline punch
          [130.81, 164.81, 196.00, 261.63].forEach(function (bf, bi) {
            tone(bf, bi === 3 ? 0.36 : 0.09, "triangle", 0.14, null, bi * 0.09);
          });
          break;
        case "save":
          // Crisp latex glove smack + crowd gasp/applause + heroic synth arpeggio
          noise(0.085, 0.26, 2300, 0, "bandpass", 920, 0.003);
          tone(350, 0.09, "sawtooth", 0.11, 210);
          tone(587.33, 0.11, "square", 0.085, 659.25, 0.06);
          tone(880, 0.14, "square", 0.085, 880, 0.14);
          tone(1174.66, 0.22, "triangle", 0.09, 1174.66, 0.22);
          noise(0.55, 0.15, 1600, 0.07, "lowpass", 820, 0.04);
          break;
        case "miss":
          // Metallic crossbar/post clang + low thud + crowd "oooh" downward sigh
          tone(845, 0.20, "square", 0.075, 825);
          tone(1315, 0.16, "triangle", 0.065, 1290);
          tone(1980, 0.11, "sine", 0.045, 1940);
          tone(250, 0.18, "triangle", 0.10, 110, 0.04);
          tone(145, 0.26, "sine", 0.095, 72, 0.12);
          noise(0.48, 0.12, 1150, 0.05, "bandpass", 310, 0.04);
          break;
        case "tick": {
          if (ctx.currentTime - lastTick < 0.055) return;
          lastTick = ctx.currentTime;
          // Escalate pitch + add low stadium heartbeat lub-dub on 3 -> 2 -> 1
          const pitch = arg === 1 ? 1318.5 : arg === 2 ? 1046.5 : 880;
          tone(pitch, 0.035, "square", 0.06);
          tone(pitch * 1.5, 0.020, "triangle", 0.03);
          tone(72, 0.07, "sine", 0.16, 44, 0.0);
          tone(64, 0.08, "sine", 0.12, 40, 0.11);
          break;
        }
        case "win":
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach(function (f, i) {
            tone(f, 0.17, "square", 0.085, f, i * 0.09, -6);
            tone(f, 0.17, "sawtooth", 0.045, f, i * 0.09, 6);
            tone(f * 0.5, 0.17, "triangle", 0.08, f * 0.5, i * 0.09);
          });
          chord([523.25, 659.25, 783.99, 1046.5], 0.55, "square", 0.065, 0.54);
          noise(1.25, 0.20, 2700, 0.20, "lowpass", 1200, 0.08);
          break;
        case "lose":
          [392, 349.23, 311.13, 261.63].forEach(function (f, i) {
            tone(f, 0.22, "sawtooth", 0.075, f * 0.96, i * 0.14);
            tone(f * 0.5, 0.22, "triangle", 0.075, f * 0.48, i * 0.14);
          });
          break;
        case "sudden":
          tone(440, 0.10, "square", 0.085);
          tone(659.25, 0.10, "square", 0.085, 659.25, 0.11);
          chord([880, 1108.73, 1318.5], 0.28, "square", 0.08, 0.22);
          break;
        default:
          break;
      }
    }
  };

  window.SFX = SFX;
})();
