import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Engine = require('../engine.js');

test('retro-pairs matching, combo streak, mismatch auto-unflip, and win state', () => {
  const g = Engine.createGame({ modeIdx: 0, seed: 2027 }); // 4x3 = 12 cards (6 pairs)
  Engine.startGame(g, 0, 2027);
  assert.equal(g.cards.length, 12);

  // Find a mismatching pair
  const idxA = 0;
  const idxDiff = g.cards.findIndex((c, i) => i !== idxA && c.symbolId !== g.cards[idxA].symbolId);
  assert.equal(Engine.flipCard(g, idxA), true);
  assert.equal(Engine.flipCard(g, idxDiff), true);
  assert.equal(g.moves, 1);
  assert.ok(g.mismatchTimer > 0);

  // Advance time past mismatchTimer -> both flip back
  for (let i = 0; i < 16; i++) Engine.step(g, 0.05);
  assert.equal(g.cards[idxA].flipped, false);
  assert.equal(g.cards[idxDiff].flipped, false);

  // Instant 3rd-card snap-close during active mismatchTimer
  const idxThird = g.cards.findIndex((c, i) => i !== idxA && i !== idxDiff);
  assert.equal(Engine.flipCard(g, idxA), true);
  assert.equal(Engine.flipCard(g, idxDiff), true);
  assert.ok(g.mismatchTimer > 0);
  assert.equal(Engine.flipCard(g, idxThird), true);
  assert.equal(g.cards[idxA].flipped, false, '3rd card tap should snap-close prior mismatch');
  assert.equal(g.cards[idxDiff].flipped, false);
  assert.equal(g.cards[idxThird].flipped, true);
  // Reset cleanly for full clear test
  Engine.startGame(g, 0, 2027);

  // Match all 6 pairs consecutively
  for (let sym = 0; sym < 6; sym++) {
    const pair = g.cards.filter((c) => c.symbolId === sym);
    assert.equal(Engine.flipCard(g, pair[0].index), true);
    assert.equal(Engine.flipCard(g, pair[1].index), true);
  }
  assert.equal(g.phase, 'won');
  assert.equal(g.maxCombo, 6);
  assert.ok(g.score >= 2100);
});
