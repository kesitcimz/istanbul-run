import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun,step,replay,FLIGHT,BOARD,HZ,altitude} from '../src/core.mjs';
const isolated=()=>Object.assign(createRun(22),{nextRow:Infinity,nextGoal:Infinity});
function touch(s,kind,style,actions=[]){
  s.rows=[{kind,style,lane:s.lane,at:s.dist+.01}];
  step(s,actions);
}
test('15 seconds of threefold travel ignore every hazard, land safely and resume',()=>{
  const s=isolated();s.dist=1500;s.yellow=1;
  touch(s,'jet');const start=s.dist;
  assert.equal(s.jet,15*HZ);
  for(let i=0;i<FLIGHT;i++){
    touch(s,'defender',['gate','wall','press','bus','barrier'][i%5],['jump','slide']);
    assert.equal(s.speed,114);
    assert.ok(!s.ended && !s.jump && !s.slide);
    if(i===300)assert.ok(altitude(s)>6);
  }
  assert.ok(Math.abs(s.dist-start-15*38*3)<1e-6);
  assert.equal(s.jet,0);assert.equal(altitude(s),0);
  touch(s,'defender','bus');assert.equal(s.speed,38);assert.ok(!s.ended);
  for(let i=1;i<HZ;i++)step(s);
  touch(s,'defender','bus');assert.ok(s.ended);
});
test('board protects exactly one impact, expires after 20 s and pauses in flight',()=>{
  const s=isolated(); touch(s,'board');assert.equal(s.board,20*HZ);
  touch(s,'jet');const remaining=s.board;
  for(let i=0;i<FLIGHT+HZ;i++)step(s);
  assert.equal(s.board,remaining-HZ);
  touch(s,'defender','bus');assert.ok(!s.yellow&&!s.board);
  touch(s,'defender','wall');assert.equal(s.yellow,1);
  touch(s,'board');for(let i=0;i<BOARD;i++)step(s);
  assert.equal(s.board,0);
});
test('duck gate accepts a slide only, bus needs an open lane',()=>{
  for(const style of ['gate','bus']){
    for(const action of ['jump','slide','action','right']){
      const s=isolated();
      if(action==='jump')s.jump=1;
      touch(s,'defender',style,[action]);
      assert.equal(s.yellow,Number(action!=='right' && !(style==='gate'&&action==='slide')));
    }
  }
});
test('exactly four single-lane buses per km including during flight, all lanes reachable',()=>{
  for(let seed=1;seed<=12;seed++){
    const s=createRun(seed),seen=new Set(),counts=Array(5).fill(0);
    let last=0,gate=0;
    while(s.nextRow<5000){
      s.shield=true;step(s);
      for(const o of s.rows){
        if(o.kind!=='defender'||seen.has(o.at)||o.at>=5000)continue;
        seen.add(o.at);
        const bad=s.rows.filter(x=>x.kind==='defender'&&x.at===o.at);
        assert.ok(bad.length<=2);
        if(o.style==='bus'){
          assert.equal(bad.length,1);counts[Math.floor(o.at/1000)]++;
          if(last)assert.ok(o.at-last>200);
          last=o.at;
        }
        if(o.style==='gate')gate++;
      }
    }
    assert.deepEqual(counts,[4,4,4,4,4]);assert.ok(gate>=20);
  }
});
test('live lane inputs collect the board and jet and reproduce the run on replay',()=>{
  const s=createRun(99),log=[],items=new Set();
  while(!s.ended){
    const input=[];
    if(!items.has('jet')){
      const next=s.rows.filter(o=>o.at>s.dist&&o.at-s.dist<12);
      const bonus=next.find(o=>o.kind==='jet'||o.kind==='board');
      const avoid=next.filter(o=>o.kind==='defender').map(o=>o.lane);
      const lane=bonus?.lane??[s.lane,0,-1,1].find(l=>!avoid.includes(l));
      if(lane!==s.lane)input.push(lane>s.lane?'right':'left');
    }
    for(const move of input)log.push([s.tick+1,move]);
    step(s,input);
    for(const event of s.events)if(event.power)items.add(event.power);
  }
  assert.ok(items.has('board')&&items.has('jet'));
  assert.equal(replay(99,log,s.tick).score,s.score);
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {buildModels} from '../src/players.mjs';
import {roadside,rider,rideModel} from '../src/ride.mjs';
import {TEAMS} from '../src/core.mjs';
test('3D bus can reuse each team livery and board swaps for a jet in mid-run',()=>{
  const T=runInNewContext(readFileSync(new URL('../assets/three.js', import.meta.url),'utf8')+';THREE');
  T.TextureLoader.prototype.load=()=>new T.Texture({width:1536,height:1024});
  const ctx=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{
    const model=buildModels(T,true),road=roadside(T,model),scene=new T.Scene();
    const paint=road.bus(scene);
    for(let i=0;i<TEAMS.length;i++)paint(i);
    road.gate(scene);
    for(const kind of ['board','jet'])rideModel(T,model,scene,kind);
    const hero=model.human(scene), animate=rider(T,model,hero),s=isolated();
    touch(s,'board');assert.equal(animate(s,0,false),0);
    touch(s,'jet');for(let i=0;i<60;i++)step(s);
    assert.ok(animate(s,0,false)>6);
    scene.updateMatrixWorld();
    scene.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  }finally{delete globalThis.document}
});
