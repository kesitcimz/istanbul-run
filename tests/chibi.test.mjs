import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { PLAYERS, createRun } from '../src/core.mjs?v=700';
import { buildModels } from '../src/players.mjs';
import { challengeUrl, readChallenge, scoreSnapshot, fillScoreCard, prepareShare } from '../src/score-card.mjs';

test('each chibi slot keeps its team and selects matching avatar and recap', () => {
  assert.deepEqual(PLAYERS.map(p => p.team), [0, 0, 1, 1, 2, 2, 1, 0, 2, 1, 0, 3]);
  const s = Object.assign(createRun(1), { dist: 2231.85, score: 21402, goals: 7, coins: 68, reason: 'red' });
  for (const [id, pl] of PLAYERS.entries()) {
    const result = scoreSnapshot(s, 'gemini-test', id);
    assert.equal(result.player, pl);
    assert.equal(result.fields.distance, '2.231 m');
    assert.equal(result.score, 21402);
    assert.equal(result.fields.route, 'GECE ARENASI • FİNAL');
    assert.equal(result.fields.red, true);
  }
});

test('9:16 card draws the last run inside safe margins, including the correct atlas cell', () => {
  let written = [], cell;
  const g = new Proxy({
    fillText: (text, x, y) => {
      assert.ok(y >= 250 && y <= 1620);
      written.push(text);
    },
    drawImage: (_, x, y) => { cell = [x, y]; },
    createRadialGradient: () => ({ addColorStop() {} })
  }, { get: (o, key) => o[key] ?? (() => {}) });
  const canvas = { getContext: () => g };
  const s = Object.assign(createRun(1), { score: 21402, reason: 'red', dist: 2231.3 });
  const snapshot = scoreSnapshot(s, '', 3);
  s.score = 0;
  fillScoreCard(canvas, snapshot, { width: 1536 });
  assert.deepEqual([canvas.width, canvas.height], [1080, 1920]);
  assert.deepEqual(cell, [0, 512]);
  for (const text of ['21.402', '2.231 m', 'TEST KOŞUSU', 'Misafir', 'VAR / KIRMIZI KART'])
    assert.ok(written.includes(text));
  s.reason = 'time';
  written = [];
  fillScoreCard(canvas, scoreSnapshot(s, 'Derbici', 5), { width: 1536 });
  assert.ok(written.includes('MAÇ SONU'));
  assert.ok(!written.includes('TEST KOŞUSU'));
  assert.deepEqual(cell, [1024, 512]);
});

test('only guest and test nicknames get a test badge', () => {
  const s = createRun(2);
  for (const name of ['  ', 'gemini-test', 'GEMİNİ-TEST', 'MİSAFİR', 'Misafir', 'guest'])
    assert.ok(scoreSnapshot(s, name, 2).fields.test);
  assert.ok(!scoreSnapshot(s, 'Misafir123', 2).fields.test);
});

test('challenge links replace previous targets and never include account data', () => {
  const base = 'https://example.org/game/?challenge=420&key=old#discard';
  const run = scoreSnapshot({ ...createRun(1), score: 1357 }, 'nickname', 3);
  const { url, text } = prepareShare(run, base);
  assert.equal(url, 'https://example.org/game/?v=6.5&challenge=1357');
  assert.equal(url, challengeUrl(base, 1357));
  assert.equal(readChallenge(new URL(url).search), 1357);
  assert.match(text, /Osimhen.*1\.357/);
  assert.ok(!text.includes('nickname'));
  for (const input of ['0', '-1', '1.3', '1e3', '1000001', 'foo', ''])
    assert.equal(readChallenge('?challenge=' + input), 0);
});

test('same articulated model supports seated preview, run, jump, all kits and distance changes', () => {
  const T = runInNewContext(readFileSync(new URL('../assets/three.js', import.meta.url), 'utf8') + ';THREE');
  T.TextureLoader.prototype.load = () => new T.Texture({ width: 1536, height: 1024 });
  const gradient = { addColorStop() {} };
  const context = new Proxy({}, { get: () => () => gradient });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    for (const soft of [false, true]) {
      const model = buildModels(T, soft);
      const avatar = model.human(new T.Scene());
      assert.ok(model.ready());
      for (const player of PLAYERS) {
        for (const outfit of ['classic', 'away', 'gold', 'night', 'cup', 'bosporus']) {
          avatar.dress(player, outfit);
          avatar.idle(1, 0.1);
          assert.ok(player.coach ? avatar.body.position.y === 0 : avatar.body.position.y < 0);
          avatar.pose(Math.PI / 2);
          assert.ok(avatar.spine.rotation.z > 0 && avatar.body.position.y > 0);
          avatar.pose(-Math.PI / 2);
          assert.ok(avatar.spine.rotation.z < 0);
          avatar.pose(1, 1.02);
          assert.equal(avatar.body.position.y, 1.02);
          for (const distance of [40, 2]) {
            avatar.detail(distance);
            if (outfit === "classic") avatar.head.traverseVisible(o => {
              if (!o.isMesh) return;
              assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),player.name);
              assert.ok(o.geometry.attributes.uv.array.every(Number.isFinite),player.name);
              assert.ok(o.geometry.index?.count > 0,player.name);
            });
            avatar.root.updateMatrixWorld();
            avatar.root.traverseVisible(o => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
          }
        }
      }
    }
  } finally {
    delete globalThis.document;
  }
});

test('coach outfit preserves adult proportions, enlarged shoes and restores old rigs',()=>{
  const T=runInNewContext(readFileSync(new URL('../assets/three.js',import.meta.url),'utf8')+';THREE');
  T.TextureLoader.prototype.load=()=>new T.Texture({width:1536,height:1024});
  const gradient={addColorStop(){}};
  const context=new Proxy({},{get:()=>()=>gradient});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  try{
    for(const soft of [false,true]){
      const avatar=buildModels(T,soft).human(new T.Scene());
      const visibleBounds=(group)=>{
        const box=new T.Box3();group.updateWorldMatrix(true,true);
        group.traverseVisible(o=>{if(o.isMesh){
          o.geometry.computeBoundingBox();
          box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
        }});
        return box.getSize(new T.Vector3());
      };
      avatar.dress(PLAYERS[0]);avatar.pose(0,0,false,true);
      const oldShoe=visibleBounds(avatar.legs[0].foot);
      const oldHead=visibleBounds(avatar.head);
      avatar.dress(PLAYERS[6]);avatar.pose(0,0,false,true);
      const newShoe=visibleBounds(avatar.legs[0].foot);
      const newHead=visibleBounds(avatar.head);
      assert.ok(newShoe.z>oldShoe.z*1.65,'coach has an extra long loafer');
      assert.ok(newShoe.x>oldShoe.x*1.45,'coach has an extra wide loafer');
      assert.ok(newHead.y<oldHead.y*.65,'coach has adult rather than baby-like proportions');
      assert.equal(avatar.spine.position.y,1.03);
      assert.equal(avatar.legs[0].shin.position.y,-.49);
      for (const phase of [0,1,2,3]){
        avatar.pose(phase,.0,false,false);
        avatar.root.updateMatrixWorld();
        avatar.root.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
      }
      avatar.dress(PLAYERS[0]);avatar.pose(0,0,false,true);
      const restored=visibleBounds(avatar.legs[0].foot);
      assert.ok(restored.distanceTo(oldShoe)<1e-7);
      assert.ok(visibleBounds(avatar.head).distanceTo(oldHead)<1e-7);
      assert.equal(avatar.spine.position.y,.725);
    }
  }finally{delete globalThis.document;}
});
