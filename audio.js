(function (root) {
  'use strict';

  let ctx = null;
  let muted = false;
  let unlocked = false;

  function ensureContext() {
    if (muted || !unlocked) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    return ctx;
  }

  function unlock() {
    unlocked = true;
    ensureContext();
  }

  function setMuted(val) {
    muted = !!val;
    if (muted && ctx && ctx.state === 'running') ctx.suspend().catch(function () {});
    else if (!muted && unlocked && ctx && ctx.state === 'suspended') ctx.resume().catch(function () {});
  }

  function isMuted() { return muted; }
  function suspend() { if (ctx && ctx.state === 'running') ctx.suspend().catch(function () {}); }
  function resume() { if (!muted && unlocked && ctx && ctx.state === 'suspended') ctx.resume().catch(function () {}); }
  function release() { if (ctx) { ctx.close().catch(function () {}); ctx = null; } }

  function playFlip() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.05);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  function playMatch(combo) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const base = 440 * Math.pow(1.06, Math.min(8, (combo || 1) - 1));
    [base, base * 1.25, base * 1.5].forEach(function (f, i) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      g.gain.setValueAtTime(0.16, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.15);
    });
  }

  function playMismatch() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(150, now + 0.14);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function playWin() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      g.gain.setValueAtTime(0.11, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
  }

  root.PairsAudio = {
    unlock: unlock,
    setMuted: setMuted,
    isMuted: isMuted,
    suspend: suspend,
    resume: resume,
    release: release,
    playFlip: playFlip,
    playMatch: playMatch,
    playMismatch: playMismatch,
    playWin: playWin,
  };
})(typeof self !== 'undefined' ? self : this);
