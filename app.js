(function () {
  'use strict';

  const Engine = window.PairsEngine;
  const AudioFX = window.PairsAudio;
  const STORAGE_KEY = 'retro-pairs-best-v1';

  const playCol = document.getElementById('playCol');
  const cardGrid = document.getElementById('cardGrid');
  const hudScore = document.getElementById('hudScore');
  const hudMoves = document.getElementById('hudMoves');
  const hudCombo = document.getElementById('hudCombo');
  const hudTime = document.getElementById('hudTime');
  const resultOverlay = document.getElementById('resultOverlay');
  const resTitle = document.getElementById('resTitle');
  const resSub = document.getElementById('resSub');
  const playAgainBtn = document.getElementById('playAgainBtn');
  const shareResBtn = document.getElementById('shareResBtn');
  const modePicker = document.getElementById('modePicker');
  const restartBtn = document.getElementById('restartBtn');
  const themeBtn = document.getElementById('themeBtn');
  const muteBtn = document.getElementById('muteBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const fsExitBtn = document.getElementById('fsExitBtn');
  const shareBtn = document.getElementById('shareBtn');
  const langSelect = document.getElementById('lang');
  const helpBtn = document.getElementById('helpBtn');
  const helpDialog = document.getElementById('helpDialog');
  const closeHelp = document.getElementById('closeHelp');
  const toastEl = document.getElementById('toast');

  let lang = '';
  let lcdTheme = false;
  let selectedMode = 1;
  let state = Engine.createGame({ modeIdx: selectedMode });
  let lastTs = 0;
  let toastTimer = null;

  try {
    const saved = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
    if (saved > 0) state.bestScore = saved;
  } catch (_) {}

  function t(key) {
    const dict = (window.messages && window.messages[lang]) || (window.messages && window.messages.en) || {};
    return dict[key] || (window.messages && window.messages.en && window.messages.en[key]) || key;
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    try {
      if (toastEl.matches(':popover-open')) toastEl.hidePopover();
      toastEl.showPopover();
    } catch (_) {
      toastEl.style.display = 'block';
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      try { toastEl.hidePopover(); } catch (_) { toastEl.style.display = 'none'; }
    }, 2200);
  }

  function formatTime(sec) {
    const s = Math.floor(sec);
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return mm + ':' + ss;
  }

  function populateLangs() {
    if (!langSelect || !window.messages) return;
    langSelect.innerHTML = '';
    Object.keys(window.messages).forEach(function (code) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = window.messages[code].name || code;
      langSelect.appendChild(opt);
    });
    const params = new URLSearchParams(window.location.search);
    const qLang = params.get('lang');
    const detected = (typeof window.detectLanguage === 'function')
      ? window.detectLanguage(navigator.languages, navigator.language)
      : 'zh-TW';
    lang = (qLang && window.messages[qLang]) ? qLang : (window.messages[detected] ? detected : 'en');
    langSelect.value = lang;
  }

  function applyTexts() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('title');
    document.querySelectorAll('[data-text]').forEach(function (el) {
      const k = el.getAttribute('data-text');
      if (k) el.textContent = t(k);
    });
    updateOverlay();
    updateHud();
  }

  function updateHud() {
    hudScore.textContent = String(state.score);
    hudMoves.textContent = String(state.moves);
    hudCombo.textContent = String(state.combo);
    hudTime.textContent = formatTime(state.elapsed);
  }

  function updateOverlay() {
    if (state.phase !== 'won') {
      resultOverlay.hidden = true;
      return;
    }
    resultOverlay.hidden = false;
    resTitle.textContent = t('winTitle');
    resSub.textContent = t('winSummary')
      .replace('{score}', String(state.score))
      .replace('{moves}', String(state.moves))
      .replace('{time}', formatTime(state.elapsed));
  }

  function buildGridDOM() {
    cardGrid.className = 'card-grid cols-' + state.cols + ' rows-' + state.rows;
    cardGrid.innerHTML = '';
    state.cards.forEach(function (c, idx) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mem-card';
      btn.dataset.index = String(idx);
      btn.setAttribute('aria-label', 'Card ' + (idx + 1));
      const sym = Engine.SYMBOLS[c.symbolId] || Engine.SYMBOLS[0];
      const span = document.createElement('span');
      span.className = 'card-icon';
      span.textContent = sym.icon;
      btn.appendChild(span);
      cardGrid.appendChild(btn);
    });
    syncCardsDOM();
  }

  function syncCardsDOM() {
    const nodes = cardGrid.children;
    for (let i = 0; i < state.cards.length; i++) {
      const c = state.cards[i];
      const el = nodes[i];
      if (!el) continue;
      el.classList.toggle('flipped', c.flipped);
      el.classList.toggle('matched', c.matched);
      el.classList.toggle('cursor', i === state.cursor);
    }
  }

  function handleFlip(index) {
    AudioFX.unlock();
    const ok = Engine.flipCard(state, index);
    if (!ok) return;
    for (let i = 0; i < state.events.length; i++) {
      const ev = state.events[i];
      if (ev.type === 'flip') AudioFX.playFlip();
      else if (ev.type === 'match') AudioFX.playMatch(ev.data.combo);
      else if (ev.type === 'mismatch') AudioFX.playMismatch();
      else if (ev.type === 'win') {
        AudioFX.playWin();
        try { localStorage.setItem(STORAGE_KEY, String(state.bestScore)); } catch (_) {}
      }
    }
    syncCardsDOM();
    updateHud();
    updateOverlay();
  }

  function startNewGame(modeIdx) {
    selectedMode = typeof modeIdx === 'number' ? modeIdx : selectedMode;
    modePicker.querySelectorAll('.mode-btn').forEach(function (b) {
      b.classList.toggle('active', Number(b.dataset.mode) === selectedMode);
    });
    Engine.startGame(state, selectedMode);
    buildGridDOM();
    updateHud();
    updateOverlay();
  }

  function toggleFullscreen() {
    if (!document.fullscreenEnabled) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    else playCol.requestFullscreen().catch(function () {});
  }

  function syncFullscreenUI() {
    if (fsExitBtn) fsExitBtn.hidden = !document.fullscreenElement;
  }

  function doShare() {
    const txt = t('shareText')
      .replace('{score}', String(state.score))
      .replace('{moves}', String(state.moves))
      .replace('{time}', formatTime(state.elapsed));
    if (navigator.share) {
      navigator.share({ title: t('title'), text: txt }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        showToast(t('copiedToast'));
      }).catch(function () { fallbackCopy(txt); });
    } else {
      fallbackCopy(txt);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(t('copiedToast')); } catch (_) {}
    document.body.removeChild(ta);
  }

  function handleKeyDown(e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (helpDialog && helpDialog.open) return;

    const k = e.key.toLowerCase();
    if (k === 'f') { e.preventDefault(); toggleFullscreen(); return; }
    if (k === 'm') {
      e.preventDefault();
      AudioFX.unlock();
      AudioFX.setMuted(!AudioFX.isMuted());
      muteBtn.textContent = AudioFX.isMuted() ? '🔇' : '🔊';
      return;
    }
    if (k === 'r') { e.preventDefault(); startNewGame(selectedMode); return; }

    if (k === 'arrowleft' || k === 'a') { e.preventDefault(); Engine.moveCursor(state, -1, 0); syncCardsDOM(); }
    else if (k === 'arrowright' || k === 'd') { e.preventDefault(); Engine.moveCursor(state, 1, 0); syncCardsDOM(); }
    else if (k === 'arrowup' || k === 'w') { e.preventDefault(); Engine.moveCursor(state, 0, -1); syncCardsDOM(); }
    else if (k === 'arrowdown' || k === 's') { e.preventDefault(); Engine.moveCursor(state, 0, 1); syncCardsDOM(); }
    else if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (state.phase === 'won') startNewGame(selectedMode);
      else handleFlip(state.cursor);
    }
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;

    if (!document.hidden && (!helpDialog || !helpDialog.open)) {
      const prevSec = Math.floor(state.elapsed);
      Engine.step(state, dt);
      if (state.events.length > 0) syncCardsDOM();
      if (Math.floor(state.elapsed) !== prevSec) updateHud();
    }
    requestAnimationFrame(loop);
  }

  populateLangs();
  applyTexts();
  buildGridDOM();

  if (!document.fullscreenEnabled && fullscreenBtn) fullscreenBtn.hidden = true;

  cardGrid.addEventListener('click', function (e) {
    const btn = e.target.closest('.mem-card');
    if (!btn) return;
    handleFlip(Number(btn.dataset.index));
  });

  modePicker.addEventListener('click', function (e) {
    const btn = e.target.closest('.mode-btn');
    if (!btn) return;
    AudioFX.unlock();
    startNewGame(Number(btn.dataset.mode));
  });

  restartBtn.addEventListener('click', function () { AudioFX.unlock(); startNewGame(selectedMode); });
  playAgainBtn.addEventListener('click', function () { AudioFX.unlock(); startNewGame(selectedMode); });

  langSelect.addEventListener('change', function () { lang = langSelect.value; applyTexts(); });
  themeBtn.addEventListener('click', function () {
    lcdTheme = !lcdTheme;
    document.body.classList.toggle('theme-lcd', lcdTheme);
  });
  muteBtn.addEventListener('click', function () {
    AudioFX.unlock();
    AudioFX.setMuted(!AudioFX.isMuted());
    muteBtn.textContent = AudioFX.isMuted() ? '🔇' : '🔊';
  });

  if (fullscreenBtn) fullscreenBtn.addEventListener('click', toggleFullscreen);
  if (fsExitBtn) fsExitBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenUI);
  if (shareBtn) shareBtn.addEventListener('click', doShare);
  if (shareResBtn) shareResBtn.addEventListener('click', doShare);

  helpBtn.addEventListener('click', function () {
    AudioFX.suspend();
    if (helpDialog && typeof helpDialog.showModal === 'function') helpDialog.showModal();
  });
  closeHelp.addEventListener('click', function () { if (helpDialog) helpDialog.close(); });
  if (helpDialog) helpDialog.addEventListener('close', function () { AudioFX.resume(); });

  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) AudioFX.suspend();
    else AudioFX.resume();
  });
  window.addEventListener('pagehide', function () { AudioFX.release(); });

  requestAnimationFrame(loop);
})();

/* Retro Encyclopedia Fullscreen Max-Fill Fit v2 */
;(function () {
  function fitFsCanvas() {
    const fsEl = document.fullscreenElement;
    const all = document.querySelectorAll('canvas:not(#contactSheet)');
    if (!fsEl) {
      all.forEach(function (cv) {
        cv.style.removeProperty('width');
        cv.style.removeProperty('height');
      });
      return;
    }
    const cv = fsEl.querySelector('canvas:not(#contactSheet)');
    if (!cv) return;
    const wrap = cv.parentElement || fsEl;
    const availW = Math.max(100, wrap.clientWidth);
    const availH = Math.max(100, wrap.clientHeight);
    const cw = cv.width || 480;
    const ch = cv.height || 320;
    const scale = Math.min(availW / cw, availH / ch);
    cv.style.setProperty('width', Math.floor(cw * scale) + 'px', 'important');
    cv.style.setProperty('height', Math.floor(ch * scale) + 'px', 'important');
  }
  function scheduleFit() {
    fitFsCanvas();
    requestAnimationFrame(fitFsCanvas);
    setTimeout(fitFsCanvas, 120);
  }
  document.addEventListener('fullscreenchange', scheduleFit);
  window.addEventListener('resize', function () {
    if (document.fullscreenElement) fitFsCanvas();
  });
})();
