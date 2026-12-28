import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, GOLD_REWARD } from '../src/core.mjs';
import { loadProfile, complete, equip } from '../src/profile.mjs';
import {
  collectMissions, missionBoard, recordMissions, progress, focusTask, dayKey
} from '../src/missions.mjs';

const monday = new Date('2026-12-27T21:00:00.000Z');
const day = n => new Date(+monday + 86400000 * n);
const player = () => ({ wallet: 0, unlocked: ['classic'] });
const run = (extra = {}) => ({ ...createRun(3), ended: true, ...extra });
const winDay = (p, date) => {
  for (let i = 0; i < 3; i++)
    recordMissions(p, run({ coins: 10, goals: 1 }), 0, date);
  return collectMissions(p, 'daily', date);
};

test('three fixed and two rotating daily tasks, and an independent weekly board', () => {
  const p = player();
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    const b = missionBoard(p, day(i));
    assert.equal(b.daily.rows.length, 5);
    assert.equal(b.weekly.rows.length, 3);
    assert.deepEqual(b.daily.rows.slice(0, 3).map(r => r.key), ['runs', 'coins', 'goals']);
    const pair = b.daily.rows.slice(3).map(r => r.key);
    assert.deepEqual(missionBoard(p, day(i)).daily.rows.slice(3).map(r => r.key), pair);
    seen.add(pair.join('/'));
  }
  assert.equal(seen.size, 12);
});

test('V6.2 progress and prior claims survive, the first bonus can be collected just once', () => {
  const p = player();
  p.daily = { day: dayKey(monday), runs: 3, coins: 29, goals: 2, claimed: ['runs'] };
  assert.equal(missionBoard(p, monday).daily.payout, 70);
  assert.equal(collectMissions(p, 'daily', monday).balls, 70);
  recordMissions(p, run({ coins: 1 }), 0, monday);
  assert.equal(collectMissions(p, 'daily', monday).balls, 100);
  const restored = JSON.parse(JSON.stringify(p));
  assert.equal(collectMissions(restored, 'all', monday).balls, 0);
  assert.equal(restored.wallet, 170);
  assert.equal(restored.streak.days, 1);
});

test('daily streak adds five per consecutive claim day, caps at 80, and restarts after a gap', () => {
  const p = player();
  for (let i = 0; i < 9; i++) {
    const won = winDay(p, day(i));
    assert.equal(won.bonus, Math.min(80, 50 + i * 5));
    assert.equal(collectMissions(p, 'daily', day(i)).balls, 0);
    assert.equal(missionBoard(p, day(i)).streak, i + 1);
  }
  assert.equal(missionBoard(p, day(10)).streak, 0);
  assert.equal(winDay(p, day(10)).bonus, 50);
});

test('Istanbul midnight expires old rewards, only Monday resets weekly progress', () => {
  const p = player(), late = new Date(+day(1) - 1);
  recordMissions(p, run({ coins: 33, dist: 280.9 }), 0, late);
  assert.ok(missionBoard(p, late).daily.payout);
  assert.equal(collectMissions(p, 'daily', day(1)).balls, 0);
  assert.equal(missionBoard(p, day(1)).weekly.stats.meters, 280);
  assert.equal(missionBoard(p, day(6)).weekly.stats.meters, 280);
  assert.ok(missionBoard(p, day(7)).weekly.rows.every(r => r.value === 0));
});

test('three different clubs unlock the permanent jersey only with enough distance and gold', () => {
  const p = player();
  p.wallet = 9000;
  assert.equal(equip(p, 'bosporus'), false);
  for (const i of [0, 7]) {
    for (const team of [0, 1, 1]) recordMissions(p, run({ goldBalls: 4, dist: 1000 }), team, day(i));
    assert.equal(missionBoard(p, day(i)).weekly.done, 2);
    const first = collectMissions(p, 'weekly', day(i));
    assert.deepEqual(first, { balls: 220, bonus: 0, kit: false });
    recordMissions(p, run(), 2, day(i));
    const won = collectMissions(p, 'weekly', day(i));
    assert.deepEqual(won, { balls: 225, bonus: 150, kit: i === 0 });
    assert.equal(collectMissions(p, 'weekly', day(i)).balls, 0);
    assert.equal(equip(p, 'bosporus'), true);
    assert.equal(p.outfit, 'bosporus');
  }
  assert.equal(p.wallet, 9890);
  assert.equal(p.unlocked.filter(k => k === 'bosporus').length, 1);
});

test('live predictions do not commit a quit and best combos are not summed across runs', () => {
  const p = player();
  recordMissions(p, run({ bestCombo: 7, coins: 6, dist: 48.9 }), 0, monday);
  const b = missionBoard(p, monday);
  assert.equal(focusTask(b, 'weekly-meters').target, 3000);
  const stats = b.weekly.stats;
  const live = run({ ended: false, bestCombo: 5, coins: 4, dist: 3.99 });
  const copy = JSON.stringify(p);
  assert.equal(progress(stats, 'meters', live, 2), 51);
  assert.equal(progress(stats, 'coins', live, 2), 10);
  assert.equal(progress(stats, 'teams', live, 2), 1);
  assert.equal(progress(stats, 'bestCombo', live, 2), 7);
  assert.equal(JSON.stringify(p), copy);
  recordMissions(p, run({ dist: 3000, bestCombo: 5 }), 1, monday);
  assert.equal(missionBoard(p, monday).daily.stats.bestCombo, 7);
  assert.equal(focusTask(missionBoard(p, monday), 'weekly-meters').key, 'coins');
});

test('gold is magnetic, counts as one ball, and only adds its extra value to the wallet', () => {
  const s = createRun(9);
  s.nextRow = Infinity;
  s.rows = [{ kind: 'magnet', at: 0.2, lane: 0 }, { kind: 'ball', at: 0.45, lane: 1, golden: true }];
  step(s);
  assert.equal(s.powers, 1);
  step(s);
  assert.equal(s.events[0].golden, true);
  assert.equal(s.events[0].magnetic, true);
  assert.equal(s.coins, 1);
  assert.equal(s.magnetic, 1);
  assert.equal(s.goldBalls, 1);
  assert.equal(s.bonus, 10);
  const p = loadProfile(), score = s.score, balance = p.wallet;
  complete(p, s, 'test', 0);
  assert.equal(p.wallet - balance, 1 + GOLD_REWARD);
  assert.equal(p.ranks[0].score, score);
  assert.equal(p.weekTasks.goldBalls, 1);
  assert.equal(p.daily.coins, 1);
  assert.equal(p.daily.magnetic, 1);
});

test('the opening golden ball is on a safe lane and cannot be collected from another lane unaided', () => {
  for (let i = 1; i <= 20; i++) {
    const s = step(createRun(i));
    for (let tick = 0; tick < 80 && !s.rows.some(r => r.golden); tick++) step(s);
    const ball = s.rows.find(r => r.golden);
    assert.ok(ball && ball.at < 100);
    assert.ok(!s.rows.some(r => r.kind === 'defender' && r.at === ball.at + 8 && r.lane === ball.lane));
    s.lane = ball.lane ? 0 : 1;
    s.dist = ball.at - 0.05;
    step(s);
    assert.equal(s.goldBalls, 0);
  }
});
