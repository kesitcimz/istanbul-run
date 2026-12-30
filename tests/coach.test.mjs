import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, replay, PLAYERS, HZ } from '../src/core.mjs';
import { createLeague } from '../server/league.mjs';
import { scoreCardData } from '../src/score-card.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';

test('Okan has his own match ending and never emits a red-card event', () => {
  const player = PLAYERS.findIndex(p => p.coach);
  assert.equal(player, 6);
  const s = createRun(123, {player});
  while (!s.ended) step(s);
  assert.equal(s.reason, 'push');
  assert.equal(s.events.some(e => e.type === 'red'), false);
  assert.equal(s.events.some(e => e.type === 'push'), true);
  assert.equal(replay(123, [], s.tick, {player}).score, s.score);
  assert.equal(scoreCardData(s, 'Tester', 1).card, 'HAKEM MÜDAHALESİ');
  assert.equal(scoreCardData(s, 'Tester', 1).red, false);
  const other = createRun(123, {player: 5});
  while (!other.ended) step(other);
  assert.equal(other.reason, 'red');
});

test('score service returns more than 50 ranked records, validates coach runs and names', async () => {
  const dir = await mkdtemp(tmpdir() + '/run65-');
  const dbPath = dir + '/score.sqlite';
  let now = Date.now();
  const server = createLeague({dbPath, clock: () => now});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const post = (path, body) => fetch(base + path, {method:'POST', body:JSON.stringify(body)});
  try {
    const sql = new DatabaseSync(dbPath);
    const insert = sql.prepare("INSERT INTO records VALUES ('all',?,1,?,?,0)");
    for (let i=0;i<78;i++) insert.run('test-' + i, 'Oyuncu ' + i, i);
    sql.close();
    const table = await (await fetch(base + '/leaderboard?period=all')).json();
    assert.equal(table.rows.length, 78);
    assert.equal(table.rows[0].score, 77);
    assert.equal(table.rows.at(-1).score, 0);
    for (const name of ['', '  ', 'MİSAFİR', 'MISAFIR', 'Guest']) {
      assert.equal((await post('/start', {name, player:6, rules:64})).status, 400);
    }
    const key = 'a'.repeat(32);
    const ticket = await post('/start', {name:'Okan-test',player:6,rules:64,key});
    assert.equal(ticket.status,201);
    const {id,seed} = await ticket.json();
    const s = createRun(seed,{player:6,rules:64});
    while (!s.ended) step(s);
    now += Math.ceil(s.tick/HZ*1000) + 1000;
    const res = await post('/finish',{id,key,log:[],finishTick:s.tick});
    assert.equal(res.status,200);
    assert.equal((await res.json()).score,s.score);
    assert.equal((await (await fetch(base+'/leaderboard?period=all')).json()).rows.length,79);
  } finally {
    await new Promise(resolve=>server.close(resolve));
    await rm(dir,{recursive:true,force:true});
  }
});
