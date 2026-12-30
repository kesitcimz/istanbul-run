import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, pressure, multiplier, shotWindow, magnetReach, replay, HZ,
  MASK, RAGE, QUAKE_COOLDOWN } from '../src/core.mjs';
import { createLeague } from '../server/league.mjs';
import * as v6 from '../server/v6.mjs';
import { MatchAudio } from '../src/audio.mjs';

const solo = player => Object.assign(createRun(18, { player }), { nextRow: Infinity, nextGoal: Infinity });
function block(s, distance = 0.05, style = 'wall') {
  s.rows.push({ kind: 'defender', lane: s.lane, at: s.dist + distance, style });
}
function skip(s, frames) {
  for (let i = 0; i < frames; i++) step(s);
}
test('mask expiry maximizes speed and grants x4 with delayed steering and a finite recharge', () => {
  const s = solo(3);
  skip(s, MASK - 1);
  assert.equal(s.mask, 1);
  step(s, ['left']);
  assert.equal(s.rage, RAGE);
  assert.equal(s.speed, 45);
  assert.equal(multiplier(s), 4);
  assert.equal(s.events[0].type, 'crack');
  skip(s, 4);
  assert.equal(s.lane, 0);
  step(s);
  assert.equal(s.lane, -1);
  assert.equal(s.events[0].type, 'lane');
  skip(s, RAGE - 5);
  assert.equal(s.rage, 0);
  assert.equal(multiplier(s), 1);
  assert.ok(s.speed < 45);
  skip(s, 12 * HZ);
  assert.equal(s.mask, MASK);
  assert.equal(s.events[0].type, 'mask');
});
test('the mask absorbs one collision without using VAR and rage does not protect', () => {
  const s = solo(3);
  s.shield = true;
  block(s); step(s);
  assert.ok(s.rage && s.shield);
  block(s); step(s);
  assert.ok(!s.shield && s.yellow === 0);
  assert.equal(s.lastReview, s.tick);
  block(s); step(s);
  assert.equal(s.yellow, 1);
});
test('quake moves real bonuses, fills lanes, and never duplicates gold or bypasses its cooldown', () => {
  const s = solo(1);
  block(s);
  const gold = { lane: 0, kind: 'ball', golden: true, at: 4 };
  const turbo = { lane: 0, kind: 'turbo', at: 7 };
  const far = { lane: 1, kind: 'magnet', at: 30 };
  s.rows.push(gold, turbo, far);
  step(s);
  assert.equal(s.events.at(-1).type, 'quake');
  assert.equal(s.reload, QUAKE_COOLDOWN);
  assert.equal(s.yellow, 0);
  assert.deepEqual(s.rows.filter(o => o.scatter).map(o => o.lane).sort(), [-1, 0, 1]);
  assert.equal(s.rows.filter(o => o === gold).length, 1);
  assert.ok(s.rows.includes(turbo) && turbo.lane !== 0);
  assert.deepEqual(far, { lane: 1, kind: 'magnet', at: 30 });
  block(s); step(s);
  assert.equal(s.yellow, 1);
  s.turbo = 60;
  block(s); step(s);
  assert.equal(s.events.at(-1).type, 'quake');
  assert.equal(s.ended, false);
});
test('pressure narrows the jump, shot and dribble windows, then recovers', () => {
  const s = solo(2);
  skip(s, 270);
  assert.equal(pressure(s), 0.5);
  assert.equal(multiplier(s), 2);
  skip(s, 270);
  assert.equal(s.events.at(-1).type, 'press');
  assert.equal(multiplier(s), 4);
  assert.ok(shotWindow(s) < shotWindow({ ...s, player: 0 }));
  const normal = solo(0);
  for (const r of [s, normal]) {
    r.jump = 1; block(r, 0.1, 'barrier');
    step(r);
    block(r, 10, 'press');
    step(r, ['action']);
  }
  assert.equal(s.yellow, 1);
  assert.equal(s.dribbles, 0);
  assert.equal(normal.yellow, 0);
  assert.equal(normal.dribbles, 1);
  s.rows = [];
  skip(s, 238);
  assert.equal(pressure(s), 0);
  assert.equal(multiplier(s), 1);
});
test('jump then slide is lane- and time-sensitive for both finishers and counts a goal only on DOKSAN', () => {
  for (const player of [0, 4]) {
    for (const [distance, points, goals] of [[2,350,1], [5,125,0], [7,0,0]]) {
      const s = solo(player);
      step(s, ['jump']); skip(s, 9); block(s, distance);
      step(s, ['slide']);
      assert.equal(s.goals, goals);
      assert.equal(s.bonus, points);
      assert.equal(s.events.find(e => e.type === 'strike')?.text,
        points ? (goals ? 'DOKSAN!' : 'DİREKTEN DÖNDÜ!') : undefined);
      skip(s, 32);
      assert.equal(s.goals, goals);
      assert.equal(s.yellow, Number(!points));
    }
    const s = solo(player);
    step(s, ['jump']); skip(s, 30); block(s, 1);
    step(s, ['slide']);
    assert.equal(s.goals, 0);
    const w = solo(player);
    step(w, ['jump']); block(w, 1);
    step(w, ['left', 'slide']);
    assert.equal(w.goals, 0);
  }
});
test('ordinary slides beat press but cannot pass a wall, trigger a shot or stack jumps', () => {
  const s = solo(5);
  block(s, 0.1, 'press');
  step(s, ['slide', 'jump']);
  assert.equal(s.jump, 0);
  assert.equal(s.yellow, 0);
  block(s);
  step(s, ['jump', 'slide']);
  assert.equal(s.yellow, 1);
  assert.equal(s.goals, 0);
});
test('magnet contact prediction stays exact across pressure and mask transitions', () => {
  for (const [player, tick] of [[3, MASK - 11], [3, MASK + RAGE - 8], [2, 524], [2, 763]]) {
    const s = solo(player);
    skip(s, tick);
    s.magnet = 47;
    const end = magnetReach(s);
    s.rows = [{at: end, kind: 'ball', lane: 1}];
    skip(s, 46);
    assert.equal(s.dist, end);
    assert.equal(s.coins, 1);
  }
});
test('pickup pitch rises past five, ten triggers one bell, and a card resets pitch', () => {
  const s = solo(5);
  const a = new MatchAudio({sound: true});
  const rates = [];
  a.cue = (_, pitch) => rates.push(pitch);
  let bells = 0;
  for (let i = 0; i < 11; i++) {
    s.rows = [{kind:'ball', lane:0, at:s.dist+0.05}];
    step(s);
    for (const e of s.events) {
      if (e.type === 'streak') bells++;
      a.event(e);
    }
  }
  assert.equal(bells, 1);
  assert.ok(rates.every((v, i) => !i || rates[i-1] < v));
  block(s); step(s);
  assert.equal(s.pickups, 0);
});

test('the league replays every new slot from the start ticket and still accepts V6 logs', async () => {
  let now = Date.now();
  const server = createLeague({ dbPath: ':memory:', clock: () => now });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const post = (route, body) => fetch('http://127.0.0.1:' + server.address().port + '/api/' + route,
    {method:'POST', body: JSON.stringify(body)});
  try {
    for (const slot of [0, 1, 2, 3, 4, 5, -1]) {
      const old = slot < 0, player = old ? 3 : slot;
      const ticket = await post('start', {rules:old ? 6 : 64, player, name:'Test'});
      assert.equal(ticket.status, 201);
      const {id, seed} = await ticket.json();
      const s = old ? v6.createRun(seed) : createRun(seed, {player,rules:64});
      const log = [];
      while (!s.ended) {
        const moves = s.tick === 119 ? ['jump'] : s.tick === 139 && !old ? ['slide'] : [];
        for (const m of moves) log.push([s.tick + 1, m]);
        (old ? v6.step : step)(s, moves);
      }
      now += Math.ceil(s.tick * 1000 / HZ) + 1000;
      if (!old) assert.equal(replay(seed, log, s.tick, {player,rules:64}).score, s.score);
      const res = await post('finish', {id, player:(player+1)%6, rules:5, log, finishTick:s.tick, score:12345678});
      assert.equal(res.status, 200);
      assert.equal((await res.json()).score, s.score);
    }
    assert.equal((await post('start', {rules:65, player:2, name:'Test'})).status,400);
  } finally {
    await new Promise(done => server.close(done));
  }
});
