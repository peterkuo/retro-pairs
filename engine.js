(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PairsEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MODES = [
    { id: 0, cols: 4, rows: 3, pairs: 6, labelKey: 'mode0' },
    { id: 1, cols: 4, rows: 4, pairs: 8, labelKey: 'mode1' },
    { id: 2, cols: 6, rows: 4, pairs: 12, labelKey: 'mode2' },
  ];

  // 12 original retro icons (glyph + vibrant color)
  const SYMBOLS = [
    { id: 0, icon: '🕹️', color: '#ff5252' },
    { id: 1, icon: '📼', color: '#ffa726' },
    { id: 2, icon: '💾', color: '#42a5f5' },
    { id: 3, icon: '📺', color: '#ab47bc' },
    { id: 4, icon: '🪙', color: '#ffca28' },
    { id: 5, icon: '❤️', color: '#ec407a' },
    { id: 6, icon: '🚀', color: '#26c6da' },
    { id: 7, icon: '⚡', color: '#ffee58' },
    { id: 8, icon: '👑', color: '#ffd54f' },
    { id: 9, icon: '💎', color: '#29b6f6' },
    { id: 10, icon: '⭐', color: '#9ccc65' },
    { id: 11, icon: '🎵', color: '#7e57c2' },
  ];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createGame(opts) {
    const modeIdx = (opts && typeof opts.modeIdx === 'number') ? opts.modeIdx : 1;
    const mode = MODES[modeIdx] || MODES[1];
    const seed = (opts && typeof opts.seed === 'number') ? opts.seed : ((Date.now() ^ 0x51a7) >>> 0);
    const rng = mulberry32(seed);

    const deck = [];
    for (let i = 0; i < mode.pairs; i++) {
      deck.push(i, i);
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }

    const cards = deck.map(function (symId, idx) {
      return {
        index: idx,
        symbolId: symId,
        flipped: false,
        matched: false,
      };
    });

    return {
      phase: 'ready', // 'ready' | 'playing' | 'won'
      modeIdx: mode.id,
      cols: mode.cols,
      rows: mode.rows,
      totalPairs: mode.pairs,
      matchedPairs: 0,
      cards: cards,
      openIndices: [],
      mismatchTimer: 0,
      moves: 0,
      combo: 0,
      maxCombo: 0,
      score: 0,
      bestScore: 0,
      elapsed: 0,
      cursor: 0,
      events: [],
    };
  }

  function pushEvent(state, type, data) {
    state.events.push({ type: type, data: data || {} });
  }

  function startGame(state, modeIdx, seed) {
    const idx = typeof modeIdx === 'number' ? modeIdx : state.modeIdx;
    const prevBest = state.bestScore || 0;
    const fresh = createGame({ modeIdx: idx, seed: seed });
    Object.assign(state, fresh);
    state.bestScore = prevBest;
    state.phase = 'playing';
    pushEvent(state, 'start', { modeIdx: idx });
  }

  function resolvePendingMismatch(state) {
    if (state.mismatchTimer > 0 && state.openIndices.length === 2) {
      const a = state.cards[state.openIndices[0]];
      const b = state.cards[state.openIndices[1]];
      if (a && !a.matched) a.flipped = false;
      if (b && !b.matched) b.flipped = false;
      state.openIndices = [];
      state.mismatchTimer = 0;
    }
  }

  function flipCard(state, index) {
    state.events = [];
    if (state.phase === 'won') return false;
    if (state.phase === 'ready') state.phase = 'playing';

    // Snappy FC feel: tapping a 3rd card immediately closes the previous mismatch pair
    resolvePendingMismatch(state);

    const card = state.cards[index];
    if (!card || card.flipped || card.matched) return false;

    card.flipped = true;
    state.cursor = index;
    state.openIndices.push(index);
    pushEvent(state, 'flip', { index: index });

    if (state.openIndices.length === 2) {
      state.moves += 1;
      const first = state.cards[state.openIndices[0]];
      const second = state.cards[state.openIndices[1]];
      if (first.symbolId === second.symbolId) {
        first.matched = true;
        second.matched = true;
        state.matchedPairs += 1;
        state.combo += 1;
        if (state.combo > state.maxCombo) state.maxCombo = state.combo;
        state.score += 100 * state.combo;
        if (state.score > state.bestScore) state.bestScore = state.score;
        state.openIndices = [];
        pushEvent(state, 'match', { combo: state.combo });

        if (state.matchedPairs >= state.totalPairs) {
          // Time & efficiency bonus
          const parMoves = state.totalPairs * 2;
          const effBonus = Math.max(0, (parMoves - state.moves) * 50);
          state.score += 250 + effBonus;
          if (state.score > state.bestScore) state.bestScore = state.score;
          state.phase = 'won';
          pushEvent(state, 'win', { score: state.score });
        }
      } else {
        state.combo = 0;
        state.mismatchTimer = 0.6;
        pushEvent(state, 'mismatch', {});
      }
    }
    return true;
  }

  function moveCursor(state, dCol, dRow) {
    const col = state.cursor % state.cols;
    const row = Math.floor(state.cursor / state.cols);
    const nc = (col + dCol + state.cols) % state.cols;
    const nr = (row + dRow + state.rows) % state.rows;
    state.cursor = nr * state.cols + nc;
  }

  function step(state, dt) {
    state.events = [];
    const delta = Math.min(0.05, Math.max(0, dt || 0));
    if (state.phase !== 'playing') return;

    state.elapsed += delta;
    if (state.mismatchTimer > 0) {
      state.mismatchTimer = Math.max(0, state.mismatchTimer - delta);
      if (state.mismatchTimer === 0) {
        const a = state.cards[state.openIndices[0]];
        const b = state.cards[state.openIndices[1]];
        if (a && !a.matched) a.flipped = false;
        if (b && !b.matched) b.flipped = false;
        state.openIndices = [];
        pushEvent(state, 'unflip', {});
      }
    }
  }

  return {
    MODES: MODES,
    SYMBOLS: SYMBOLS,
    createGame: createGame,
    startGame: startGame,
    flipCard: flipCard,
    moveCursor: moveCursor,
    step: step,
  };
});
