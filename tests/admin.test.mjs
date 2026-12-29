import test from 'node:test';
import assert from 'node:assert/strict';
import { createLeague } from '../server/league.mjs';
import { accessDetails, accessInsert, maskNetwork, ACCESS_WINDOW } from '../server/access-logs.mjs';
test('admin credentials, access consent, search, retention and player deletion', async () => {
  let now=Date.now();
  const token='a'.repeat(64), key='b'.repeat(32);
  const server=createLeague({dbPath:':memory:',adminToken:token,clock:()=>now});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port+'/api';
  const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile Safari/604.1';
  const start=(name,telemetry)=>fetch(base+'/start',{method:'POST',headers:{'User-Agent':ua,'CF-Connecting-IP':'203.0.113.5'},body:JSON.stringify({key,name,player:6,rules:64,telemetry})});
  const overview=(query='',auth=token)=>fetch(base+'/admin/overview'+query,{headers:{Authorization:'Bearer '+auth}});
  try{
    assert.equal((await overview('','incorrect')).status,401);
    assert.equal((await start('No consent',false)).status,201);
    now+=100;
    assert.equal((await start('With consent',true)).status,201);
    const res=await overview(); assert.equal(res.status,200);
    const result=await res.json();
    const historical=await (await overview('?view=history')).json();assert.equal(historical.total,1);assert.equal(historical.rows[0].name,'With consent');assert.equal(historical.rows[0].ip,undefined);
    assert.equal((await fetch(base+'/admin/game-grant',{method:'POST'})).status,401);
    const grantRes=await fetch(base+'/admin/game-grant',{method:'POST',headers:{Authorization:'Bearer '+token}});assert.equal(grantRes.status,200);const {grant}=await grantRes.json();
    const game=(g,origin='https://kesitcimz.github.io')=>fetch(base+'/admin/game-overview?view=history',{headers:{Authorization:'Bearer '+g,Origin:origin}});
    assert.equal((await game(grant)).status,200);assert.equal((await game(grant,'https://example.test')).status,403);assert.equal((await game(grant.slice(0,-1)+(grant.endsWith('0')?'1':'0'))).status,401);
    assert.equal(result.total,2);assert.equal(result.stats.consented,1);assert.equal(result.stats.players,1);
    assert.equal(result.rows[0].device,'Telefon');assert.equal(result.rows[0].ip,null); // local socket; ignore spoofed IP
    assert.equal(result.rows[1].device,null);assert.equal(result.rows[1].network,null); // Local socket ignores spoofed forwarded address
    assert.equal((await (await overview("?q=203.0.113")).json()).total,0);
    const search=await (await overview('?q=with')).json();assert.equal(search.total,1);
    const deletion=await fetch(base+'/forget',{method:'POST',body:JSON.stringify({key,confirm:'delete'})});assert.equal(deletion.status,200);
    assert.equal((await (await overview()).json()).total,0);
    assert.equal((await start('Old visit',true)).status,201);
    now+=ACCESS_WINDOW+1;
    assert.equal((await (await overview()).json()).total,0);
    assert.equal((await game(grant)).status,401);
    assert.equal((await (await overview('?view=history')).json()).total,1);
    const publicRes=await (await fetch(base+'/leaderboard')).json();assert.ok(!JSON.stringify(publicRes).includes('ip'));
  }finally{await new Promise(r=>server.close(r));}
});
test('metadata uses connection header and host approximate geo only after opt-in',()=>{
 const req=new Request('https://demo.test/api/start',{headers:{'CF-Connecting-IP':'203.0.113.5','User-Agent':'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0'}});
 Object.defineProperty(req,'cf',{value:{city:'Istanbul',country:'TR'}});
 assert.deepEqual(accessDetails(req,true,''),['203.0.113.5','Bilgisayar','Chrome','Windows','Istanbul','TR']);
 assert.deepEqual(accessDetails(req,false,''),Array(6).fill(null));
});

test('coarse network prefix is recorded without opt-in, but no full IP or other details',()=>{
 const req=new Request('https://demo.test/api/start',{headers:{'CF-Connecting-IP':'203.0.113.79','User-Agent':'Mozilla/5.0'}});
 Object.defineProperty(req,'cf',{value:{city:'Example',country:'TR'}});
 const db={prepare:sql=>({bind:(...args)=>({sql,args})})};
 const result=accessInsert(db,req,{player:6,telemetry:false},'run','player','Example',123,'');
 assert.deepEqual(result.args.slice(6),[null,null,null,null,null,null,'203.0.113.0/24']);
 assert.equal(maskNetwork('2001:db8:abcd:1234::4567'),'2001:db8:abcd::/48');
 assert.equal(maskNetwork('2001:db8::34'),'2001:db8:0::/48');
 assert.equal(maskNetwork('::ffff:203.0.113.9'),'203.0.113.0/24');
 assert.equal(maskNetwork('192.168.1.4'),null);
 assert.equal(maskNetwork('127.0.0.1'),null);
 assert.equal(maskNetwork('not an ip'),null);
 const local=accessInsert(db,req,{player:6,telemetry:false},'run','player','Example',123,'127.0.0.1');
 assert.equal(local.args.at(-1),null); // do not trust a spoofed client header on local server
});
