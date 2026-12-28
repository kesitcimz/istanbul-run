import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun,step,replay,shotPosition,MAX_TICKS,route} from '../src/core.mjs';
import {weekKey,dayKey} from '../src/profile.mjs';
import {createLeague} from '../server/league.mjs';
function run(seed,log=[]){const s=createRun(seed);let i=0;while(!s.ended){const a=[];while(i<log.length&&log[i][0]===s.tick+1)a.push(log[i++][1]);step(s,a);}return s;}
test('seed and recorded inputs exactly reproduce completed run',()=>{const log=[[1,'left'],[100,'right'],[200,'jump']];const a=run(12,log),b=replay(12,log,a.tick);assert.equal(a.score,b.score);assert.equal(a.coins,b.coins);assert.equal(a.reason,'red');});
test('rows always offer a safe lane',()=>{const s=createRun(42);for(let i=0;i<2000&&!s.ended;i++){if(s.yellow)s.shield=true;step(s);const groups=new Map();for(const o of s.rows.filter(o=>o.kind==='defender'))groups.set(o.at,(groups.get(o.at)||0)+1);assert.ok([...groups.values()].every(n=>n<=2));}});
test('first collision yellow, next red; VAR cancels one hit',()=>{const s=createRun(2);s.nextRow=1e6;s.rows=[{kind:'defender',lane:0,at:.1}];s.shield=true;step(s);assert.equal(s.shield,false);assert.equal(s.yellow,0);s.rows=[{kind:'defender',lane:0,at:s.dist+.1}];step(s);assert.equal(s.yellow,1);s.rows=[{kind:'defender',lane:0,at:s.dist+.1}];step(s);assert.equal(s.reason,'red');});
test('precise dribble and shot award bonuses',()=>{const s=createRun(3);s.nextRow=1e6;s.rows=[{kind:'defender',lane:0,at:8}];step(s,['action']);assert.equal(s.dribbles,1);s.goal=76;step(s,['action']);assert.equal(s.goals,1);assert.ok(s.score>=425);});
test('invalid and incomplete replays rejected',()=>{assert.throws(()=>replay(1,[],3));assert.throws(()=>replay(1,[[2,'fake']],3));assert.throws(()=>replay(1,[[3,'left'],[2,'right']],3));assert.throws(()=>replay(1,[],MAX_TICKS+1));});
test('Istanbul Monday week boundary',()=>{assert.equal(dayKey(new Date('2026-12-27T21:01:00Z')),'2026-12-28');assert.equal(weekKey(new Date('2026-12-27T21:01:00Z')),'2026-12-28');assert.equal(weekKey(new Date('2026-12-27T20:59:00Z')),'2026-12-21');});
test('league API validates replay, rejects too-fast and duplicate submissions',async()=>{
 let now=Date.now();const server=createLeague({dbPath:':memory:',clock:()=>now});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port+'/api';
 const post=(url,data)=>fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 try{
  const start=await post('/start',{name:'Test',player:0});assert.equal(start.status,201);const token=await start.json();
  const r=run(token.seed);const quick=await post('/finish',{id:token.id,log:[],finishTick:r.tick,score:999999});assert.equal(quick.status,400);
  assert.equal((await post('/finish',{id:token.id,log:[],finishTick:r.tick})).status,400);
  const leaders=await (await fetch(base+'/leaderboard')).json();assert.deepEqual(leaders.teams,[0,0,0]);
  assert.equal((await post('/start',{name:'',player:10})).status,400);
  const verified=await (await post('/start',{name:'Test',player:0})).json();
  const finished=run(verified.seed);now+=Math.ceil(finished.tick/60*1000)+1000;
  const posted=await post('/finish',{id:verified.id,log:[],finishTick:finished.tick,score:999999});
  assert.equal(posted.status,200);assert.equal((await posted.json()).score,finished.score);
  const board=await (await fetch(base+'/leaderboard')).json();assert.equal(board.teams[0],finished.score);
  assert.equal(board.rows[0].name,'Test');
  assert.equal((await post('/finish',{id:verified.id,log:[],finishTick:finished.tick})).status,400);
  assert.equal((await fetch(base.replace('/api','')+'/league.sqlite')).status,404);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
