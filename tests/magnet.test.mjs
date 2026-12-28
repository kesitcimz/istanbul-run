import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { HZ, createRun, magnetReach, step } from '../src/core.mjs';
import { magneticField, pullPoint } from '../src/magnet.mjs';
import { MatchAudio } from '../src/audio.mjs';
import { loadProfile } from '../src/profile.mjs';

function setup() {
  return Object.assign(createRun(42), { nextRow: Infinity, nextGoal: Infinity });
}

test('a magnet collects other lanes once, on contact only, and tags sounds by power', () => {
  const s = setup();
  for (const kind of ['shield', 'turbo', 'magnet']) {
    s.rows.push({ at: s.dist + 0.1, kind, lane: 0 });
    step(s);
    assert.deepEqual(s.events.map(e => [e.type, e.power]), [['power', kind]]);
  }
  assert.equal(s.magnet, 7 * HZ);
  s.rows = [-1, 0, 1].map((lane, i) => ({ at: s.dist + 8 + 4 * i, kind: 'ball', lane }));
  assert.ok(magnetReach(s) >= s.rows[2].at);
  const collected = [];
  for (let i = 0; i < HZ; i++) {
    step(s, i === 0 ? ['jump'] : []);
    if (i < 15) assert.equal(s.coins, 0);
    collected.push(...s.events.filter(e => e.type === 'ball' && e.magnetic));
  }
  assert.deepEqual(collected.map(e => e.combo), [1, 2, 3]);
  assert.equal(s.coins, 3);
  assert.equal(s.bonus, 30);
});

test('the pull ends exactly before magnet expiry, also when turbo runs out mid-flight', () => {
  for (const dist of [0, 1296, 2800]) {
    for (const turbo of [0, 5, 150]) {
      const s = Object.assign(setup(), { magnet: 20, dist, turbo });
      const end = magnetReach(s);
      s.rows = [end, end + 0.001].map(at => ({ at, kind: 'ball', lane: -1 }));
      for (let i = 0; i < 19; i++) {
        assert.equal(magnetReach(s), end);
        step(s);
      }
      assert.equal(s.dist, end);
      assert.equal(s.coins, 1);
      step(s);
      assert.equal(s.magnet, 0);
      assert.equal(s.coins, 1);
      assert.equal(s.rows.length, 0);
    }
  }
});

test('the path starts at the spawn lane, arcs up and homes in on a jumping runner', () => {
  for (const side of [-1, 1]) {
    const at = (t, target) => pullPoint({}, t, 3 * side, target, 0.54, 1.2, 15, side);
    const start = at(0, 0), mid = at(0.5, 0), end = at(1, -3 * side);
    assert.deepEqual(start, { x: 3 * side, y: 0.54, z: -15 });
    assert.ok(mid.y > end.y && Math.abs(mid.x) > 0.1);
    assert.ok(start.z < mid.z && mid.z < end.z);
    assert.ok(Math.abs(end.x + 3 * side) < 1e-6 && Math.abs(end.y - 2.25) < 1e-6);
  }
});

test('a reused 3D pickup resets its trail, scale and shadow without changing the row', () => {
  const T = runInNewContext(readFileSync(new URL('../assets/three.js', import.meta.url), 'utf8') + ';THREE');
  const scene = new T.Scene();
  const f = magneticField(T, scene, true);
  const it = { g: new T.Group(), pickup: new T.Group(), shade: new T.Group() };
  const row = Object.freeze({ kind: 'ball', lane: 1, at: 10 });
  const s = Object.assign(setup(), { magnet: 200 });
  for (const dist of [10, 6, 2]) {
    s.dist = 10 - dist;
    it.pickup.position.y = 0.55;
    f.update(s, -3);
    f.attract(it, row, s, 3, -3, dist, magnetReach(s));
  }
  assert.ok(it.trail.visible && it.dots.some(dot => dot.visible) && !it.shade.visible);
  assert.ok(it.g.position.x < 0);
  s.magnet = 0;
  f.update(s, -3);
  f.attract(it, row, s, 3, -3, 2, magnetReach(s));
  assert.equal(it.trail.visible, false);
  assert.equal(it.pickup.scale.x, 1);
  assert.equal(it.range, 0);
  assert.equal(it.shade.visible, true);
  assert.equal(scene.children[0].visible, false);
});

test('existing profiles keep silence and new profiles enable crowd by default', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    for (const [settings, expected] of [[{}, true], [{ sound: false }, false], [{ sound: false, crowd: true }, true]]) {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: k => k === 'istanbulRunV5' ? JSON.stringify({ settings }) : null
      } });
      assert.equal(loadProfile().settings.crowd, expected);
    }
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else delete globalThis.localStorage;
  }
});

test('each pickup selects its own clip, magnetic balls get an extra sparkle and mute stops all', () => {
  const a = new MatchAudio({ sound: true });
  const samples = [];
  a.ctx = {
    currentTime: 1,
    createGain: () => ({ gain: {}, connect() {} }),
    createBufferSource: () => ({
      playbackRate: {}, connect() {}, start(_, offset, duration) { samples.push({ offset, duration }); },
      stop() { this.stopped = true; }
    })
  };
  a.buffers.set('oduller', {});
  for (const power of ['magnet', 'turbo', 'shield']) a.event({ type: 'power', power });
  a.event({ type: 'ball', combo: 1 });
  a.event({ type: 'reward' });
  assert.equal(new Set(samples.map(s => s.offset)).size, 5);
  a.event({ type: 'ball', combo: 2, magnetic: true });
  assert.equal(samples.length, 7);
  a.settings.sound = false;
  a.event({ type: 'cup' });
  assert.equal(samples.length, 7);
  const sources = [...a.effects];
  a.cancel();
  assert.ok(sources.every(src => src.stopped));
  assert.equal(a.effects.size, 0);
});

test('late crowd loading respects pause, team changes and independent crowd controls', () => {
  const a = new MatchAudio({ sound: false, crowd: true });
  const starts = [], stops = [];
  a.ctx = { currentTime: 1 };
  a.loop = (name, volume, offset, mix) => {
    starts.push({ name, mix });
    return { src: { stop: () => stops.push(name) }, gain: { gain: {
      cancelScheduledValues() {}, setTargetAtTime() {}
    } } };
  };
  a.start(0);
  a.stop();
  a.buffers.set('tribun', {});
  a.playLoops();
  assert.equal(starts.length, 0);
  for (const team of [0, 2, 1]) {
    a.start(team);
    a.playLoops();
  }
  assert.equal(starts.length, 3);
  assert.equal(new Set(starts.map(s => s.mix.rate)).size, 3);
  assert.equal(new Set(starts.map(s => s.mix.band)).size, 3);
  a.settings.crowd = false;
  a.start(0);
  assert.equal(stops.length, 3);
  assert.equal(a.crowd, null);
});
