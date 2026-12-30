import test from 'node:test';
import assert from 'node:assert/strict';
import {createLeague} from '../server/league.mjs';
import {strike,series} from '../src/strike.mjs';
import {createRun,step} from '../src/core.mjs';
test('swipe and strike model',()=>{
 const types=[ [.25,0],[.72,0],[.75,.5],[.7,-.6] ].map(([p,b])=>strike([1,1,p,b],123,1).type);
 assert.deepEqual(types,['Panenka','Düz vuruş','Falsolu','Trivela']);
 assert.throws(()=>series([],5));assert.throws(()=>strike([1,1,1,10],1,1));
 assert.equal(strike([6,.5,.7,0],999,2).outcome,'miss');
});
test('team, character board, verified kick results and two-person challenge',async()=>{
 let time=Date.now();
 const srv=createLeague({dbPath:':memory:',clock:()=>time});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const api=async(path,d)=>{const res=await fetch('http://127.0.0.1:'+srv.address().port+'/api/'+path,d?{method:'POST',body:JSON.stringify(d)}:{});return res.json()};
 try{
 const user={key:'a'.repeat(32),name:'Yerel',player:7,team:3,rules:71};
 const start=await api('start',user),s=createRun(start.seed,{player:7});while(!s.ended)step(s,[]);
 time+=600000;
 assert.equal((await api('finish',{key:user.key,id:start.id,finishTick:s.tick,log:[]})).score,s.score);
 assert.equal((await api('leaderboard?period=all&limit=40')).teams[3],s.score);
 assert.equal((await api('leaderboard?period=player&slot=7')).rows[0].score,s.score);
 const p=await api('penalty',user),shots=Array(5).fill([3.28,2,.8,.15]);time+=16000;
 const res=await api('series',{key:user.key,id:p.id,shots,score:8});assert.equal(res.goals,series(shots,p.seed));
 const other=await api('penalty',{...user,key:'b'.repeat(32),rival:p.id});
 assert.equal(other.seed,p.seed);assert.equal(other.opponent.goals,res.goals);
 assert.equal((await api('leaderboard?period=penalty')).rows[0].team,3);
 assert.ok((await api('start',{...user,team:17})).error);
 } finally {srv.close()}
});
