import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, objective, defenderLane, pursuit, shotWindow, HZ } from '../src/core.mjs';
import { complete, loadProfile, equip } from '../src/profile.mjs';
import { createLeague } from '../server/league.mjs';
import * as old from '../server/v51.mjs';

function hit(s, kind = 'defender', style = 'press', actions = []) {
  s.rows = [{ kind, style, lane: 0, at: s.dist + 0.1 }];
  s.nextRow = 1e8;
  step(s, actions);
}
test('yellow triggers a 5 second chase, rewards smoothly cut it to 3 seconds', () => {
  for (const n of [0, 2, 8]) {
    const s = createRun(1);
    hit(s);
    const start = s.tick;
    let last = 0;
    while (pursuit(s)) {
      const p = pursuit(s);
      assert.ok(p.progress >= last && p.progress - last < 0.025);
      last = p.progress;
      if (s.tick - start < n) hit(s, 'ball');
      else step(s);
    }
    assert.equal(s.tick - start, Math.max(3 * HZ, 5 * HZ - n * 17));
    hit(s);
    assert.equal(s.reason, 'red');
  }
});
test('barriers require a jump, walls require a dribble or lane change, VAR still protects', () => {
  const s = createRun(4);
  s.jump = 1.3;
  hit(s, 'defender', 'barrier');
  assert.equal(s.yellow, 0);
  hit(s, 'defender', 'wall');
  assert.equal(s.yellow, 1);
  const v = createRun(1);
  v.shield = true;
  hit(v);
  assert.equal(pursuit(v), null);
  const b = createRun(1);
  hit(b, 'defender', 'barrier', ['action']);
  assert.equal(b.yellow, 1);
  const w = createRun(2);
  hit(w, 'defender', 'wall', ['action']);
  assert.equal(w.yellow, 0);
  assert.equal(defenderLane({ at: 100, lane: 1, from: 0 }, 60), 0);
  assert.equal(defenderLane({ at: 100, lane: 1, from: 0 }, 88), 1);
});
test('difficulty shortens reaction time while a connected safe route remains', () => {
  for (let seed = 1; seed < 20; seed++) {
    const s = createRun(seed),
      gaps = [],
      seen = new Set();
    let last = 0,
      reachable = [0];
    const window = shotWindow(s);
    while (s.dist < 2400) {
      s.shield = true;
      step(s);
      assert.equal(s.ended, false);
      for (const o of s.rows.filter((x) => x.kind === 'defender')) {
        if (seen.has(o.at)) continue;
        seen.add(o.at);
        const bad = s.rows.filter((x) => x.kind === 'defender' && x.at === o.at).map((x) => x.lane);
        reachable = [-1, 0, 1].filter(
          (l) => !bad.includes(l) && reachable.some((prev) => Math.abs(l - prev) <= 1)
        );
        assert.ok(reachable.length);
        gaps.push((o.at - last) / s.speed);
        last = o.at;
      }
    }
    assert.ok(gaps.at(-1) < 0.8 && gaps[1] > 0.9);
    assert.ok(shotWindow(s) < window);
  }
});
test('cup target resets each 1200 m, grants wallet and champion kit only on success', () => {
  const p = loadProfile();
  p.wallet = 1200;
  assert.equal(equip(p, 'cup'), false);
  const s = createRun(3);
  s.dist = 1199.9;
  s.nextRow = 1e7;
  s.goals = 1;
  s.stage = 2;
  step(s);
  assert.equal(s.cups, 1);
  assert.equal(objective(s).needed, 2);
  assert.equal(objective(s).goals, 0);
  s.dist = 2399.9;
  s.goals = 2;
  step(s);
  assert.equal(s.cups, 1);
  complete(p, s, 'Kaptan', 0);
  assert.equal(p.wallet, 1260);
  assert.equal(equip(p, 'cup'), true);
});
test('V5.1 pending uploads remain valid on the upgraded league', async () => {
  let now = Date.now();
  const server = createLeague({ dbPath: ':memory:', clock: () => now });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const post = (path, body) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: 'POST',
      body: JSON.stringify(body)
    });
  try {
    const { id, seed } = await (await post('start', { name: 'V5', player: 0 })).json();
    const s = old.createRun(seed);
    while (!s.ended) old.step(s);
    now += s.tick * 17 + 100;
    const r = await post('finish', { id, finishTick: s.tick, log: [] });
    assert.equal((await r.json()).score, s.score);
  } finally {
    await new Promise((ok) => server.close(ok));
  }
});
