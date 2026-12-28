import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, MAX_TICKS, step } from '../src/core.mjs';
import { scoreCardData } from '../src/score-card.mjs';

test('a red card uses the final score, actual route and round, and only balls from this run', () => {
  const run = createRun(1, { map: 1 });
  Object.assign(run, {
    dist: 1640,
    nextRow: Infinity,
    rows: [{ kind: 'defender', lane: 0, at: 1640.1 }],
    yellow: 1,
    bonus: 15170,
    goals: 3,
    coins: 42,
    cups: 1
  });
  step(run);
  assert.equal(run.reason, 'red');
  const card = scoreCardData(run, 'gemini-test', 1);
  assert.equal(card.player, 'gemini-test');
  assert.equal(card.team, 'GS');
  assert.equal(card.route, 'GECE ARENASI • YARI FİNAL');
  assert.equal(card.score, '18.451');
  assert.equal(card.distance, '1.640 m');
  assert.equal(card.goals, '3');
  assert.equal(card.balls, '42');
  assert.equal(card.card, 'VAR / KIRMIZI KART');
  assert.equal(card.reason, 'İkinci çarpışma');
  assert.equal(card.test, true);
});

test('full time shows no red card and keeps zero values', () => {
  const run = createRun(3);
  run.tick = MAX_TICKS - 1;
  step(run);
  assert.equal(run.reason, 'time');
  const card = scoreCardData(run, 'Deniz', 2);
  assert.equal(card.team, 'BJK');
  assert.equal(card.red, false);
  assert.equal(card.card, 'MAÇ SONU');
  assert.equal(card.reason, 'Süre doldu');
  assert.equal(card.test, false);
  for (const key of ['score', 'goals', 'balls']) assert.equal(card[key], '0');
});

test('guest and test nicknames are matched as whole names, including Turkish uppercase', () => {
  const run = createRun(4);
  while (!run.ended) step(run);
  const card = (name) => scoreCardData(run, name, 0);
  assert.equal(card('').player, 'Misafir');
  assert.equal(card('').team, 'FB');
  for (const name of [undefined, '', '  ', 'Misafir', 'MİSAFİR', 'MISAFIR', ' Gemini-Test ', 'GEMİNİ-TEST'])
    assert.equal(card(name).test, true, name);
  for (const name of ['Misafir10', 'gemini-test-2', 'Ada']) assert.equal(card(name).test, false, name);
});
