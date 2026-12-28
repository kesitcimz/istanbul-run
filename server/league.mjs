import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,extname} from 'node:path';
import {replay,HZ,PLAYERS,MAX_TICKS} from '../src/core.mjs';
import {weekKey} from '../src/profile.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const limit=500_000, ttl=20*60_000;
export function createLeague({dbPath=process.env.LEAGUE_DB||resolve(root,'league.sqlite'),allowedOrigin=process.env.ALLOWED_ORIGIN||'',clock=()=>Date.now()}={}){
 const db=new DatabaseSync(dbPath);
 db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS scores (week TEXT NOT NULL, nickname TEXT NOT NULL, name TEXT NOT NULL, team INTEGER NOT NULL, score INTEGER NOT NULL, PRIMARY KEY(week,nickname,team));');
 const upsert=db.prepare('INSERT INTO scores(week,nickname,name,team,score) VALUES(?,?,?,?,?) ON CONFLICT(week,nickname,team) DO UPDATE SET name=excluded.name,score=MAX(scores.score,excluded.score)');
 const list=db.prepare('SELECT name,team,score FROM scores WHERE week=? ORDER BY score DESC,name ASC LIMIT 50');
 const sums=db.prepare('SELECT team,SUM(score) AS score FROM scores WHERE week=? GROUP BY team');
 const sessions=new Map(),rates=new Map();
 function cleanup(now){for(const [id,v] of sessions)if(now-v.started>ttl)sessions.delete(id);for(const [ip,v] of rates)if(now-v.at>60_000)rates.delete(ip);}
 function rate(ip,now){const r=rates.get(ip)||{at:now,count:0};if(now-r.at>=60_000){r.at=now;r.count=0;}r.count++;rates.set(ip,r);return r.count<=60;}
 async function body(req){const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>limit)throw Error('İstek çok büyük');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),path=url.pathname,now=clock(),origin=req.headers.origin;
  const headers={'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'};
  const send=(status,data)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  if(path.startsWith('/api/')){
   // CORS opt-in for the exact Pages origin; same-origin hosting works by default.
   if(allowedOrigin&&origin===allowedOrigin)Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'});
   if(req.method==='OPTIONS'){res.writeHead(204,headers);res.end();return;}
   cleanup(now);if(!rate(req.socket.remoteAddress||'unknown',now)){send(429,{error:'Çok fazla istek'});return;}
   try{
    if(path==='/api/leaderboard'&&req.method==='GET'){const week=weekKey(),teams=[0,0,0];for(const r of sums.all(week))teams[r.team]=r.score;send(200,{week,teams,rows:list.all(week)});return;}
    if(path==='/api/start'&&req.method==='POST'){
     const data=await body(req),name=typeof data.name==='string'?data.name.trim():'';
     if(!name||Array.from(name).length>20||/[\x00-\x1f\x7f]/.test(name)||!Number.isInteger(data.player)||!PLAYERS[data.player]){send(400,{error:'Geçersiz oyuncu'});return;}
     if(sessions.size>=2000){send(503,{error:'Lig dolu'});return;}
     const id=randomBytes(24).toString('hex'),seed=randomBytes(4).readUInt32LE();
     sessions.set(id,{seed,started:clock(),name,team:PLAYERS[data.player].team});send(201,{id,seed});return;
    }
    if(path==='/api/finish'&&req.method==='POST'){
     const data=await body(req),session=typeof data.id==='string'?sessions.get(data.id):null;
     if(!session||clock()-session.started>ttl){send(400,{error:'Koşu geçersiz veya süresi doldu'});return;}
     // A session is single use. Never accept a client-provided score.
     sessions.delete(data.id);
     if(!Number.isInteger(data.finishTick)||data.finishTick<1||data.finishTick>MAX_TICKS||clock()-session.started+1000<data.finishTick/HZ*1000){send(400,{error:'Geçersiz koşu süresi'});return;}
     const r=replay(session.seed,data.log,data.finishTick);
     upsert.run(weekKey(),session.name.toLocaleLowerCase('tr'),session.name,session.team,r.score);
     send(200,{score:r.score,coins:r.coins,goals:r.goals});return;
    }
    send(404,{error:'Bilinmeyen işlem'});
   }catch{send(400,{error:'Geçersiz istek veya koşu'});}
   return;
  }
  // Serve only the published frontend, never SQLite, source tests or environment files.
  const file=path==='/'?'index.html':path.slice(1);
  if(req.method!=='GET'||!(/^(index\.html|src\/[a-z]+\.(mjs|css))$/.test(file))){send(404,{error:'Bulunamadı'});return;}
  try{const bytes=await readFile(resolve(root,file));const type={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'}[extname(file)];res.writeHead(200,{...headers,'Content-Type':type});res.end(bytes);}catch{send(404,{error:'Bulunamadı'});}
 });
 server.on('close',()=>db.close());return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT)||8080;createLeague().listen(port,process.env.HOST||'127.0.0.1',()=>console.log('ISTANBUL RUN League at port '+port));
}
