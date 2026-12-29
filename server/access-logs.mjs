// Optional connection metadata; never accept an IP or location from request JSON.
export const ACCESS_WINDOW = 14 * 86400000;
export const ACCESS_SCHEMA = `CREATE TABLE IF NOT EXISTS access_logs(
  id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, name TEXT NOT NULL,
  player INTEGER NOT NULL, started INTEGER NOT NULL, consent INTEGER NOT NULL,
  ip TEXT, device TEXT, browser TEXT, os TEXT, city TEXT, country TEXT, network TEXT
); CREATE INDEX IF NOT EXISTS access_started ON access_logs(started);
CREATE INDEX IF NOT EXISTS access_owner ON access_logs(owner);`;

function clean(v, max=100) {
  return typeof v === 'string' ? v.replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,max) || null : null;
}
function ipOf(v) {
  if (!v) return null;
  const s = v.trim().replace(/^::ffff:/i,'');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) {
    const a=s.split('.').map(Number);
    if (a.some(x=>x>255) || a[0]===0 || a[0]===10 || a[0]===127 || a[0]>=224 ||
        (a[0]===169 && a[1]===254) || (a[0]===172 && a[1]>=16 && a[1]<=31) ||
        (a[0]===192 && a[1]===168) || (a[0]===100 && a[1]>=64 && a[1]<=127)) return null;
    return s;
  }
  if (s.includes(':') && /^[0-9a-f:]+$/i.test(s) &&
      !/^(::|f[cefd]|ff)/i.test(s)) {
    try { new URL('http://['+s+']/'); return s; } catch {}
  }
  return null;
}
// Keep only a coarse network prefix for routine security logging. Do not
// retain the host portion unless the player separately permits full details.
export function maskNetwork(value) {
  const ip=ipOf(value);
  if(!ip)return null;
  if(ip.includes('.'))return ip.split('.').slice(0,3).map(Number).join('.')+'.0/24';
  try{
    const normalized=new URL('http://['+ip+']/').hostname.slice(1,-1);
    const halves=normalized.split('::');
    const left=halves[0]?halves[0].split(':'):[];
    const right=halves.length===2&&halves[1]?halves[1].split(':'):[];
    const parts=halves.length===2?[...left,...Array(8-left.length-right.length).fill('0'),...right]:left;
    if(parts.length!==8)return null;
    return parts.slice(0,3).map(x=>parseInt(x,16).toString(16)).join(':')+'::/48';
  }catch{return null;}
}
export function accessDetails(req, consent, address) {
  if (!consent) return [null,null,null,null,null,null];
  const ua = req.headers.get('user-agent') || '';
  const tablet = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua);
  const device = !ua ? null : tablet ? 'Tablet' : /Mobile|iPhone|Android/i.test(ua) ? 'Telefon' :
    /Windows|Macintosh|Linux|CrOS/i.test(ua) ? 'Bilgisayar' : 'Diğer';
  const browser = /Edg/i.test(ua) ? 'Edge' : /OPR|Opera/i.test(ua) ? 'Opera' :
    /SamsungBrowser/i.test(ua) ? 'Samsung Internet' : /Chrome|CriOS/i.test(ua) ? 'Chrome' :
    /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /Safari/i.test(ua) ? 'Safari' : null;
  const os = /iPhone|iPad|iPod/i.test(ua) ? 'iOS / iPadOS' :
    /Android/i.test(ua) ? 'Android' : /Windows/i.test(ua) ? 'Windows' :
    /CrOS/i.test(ua) ? 'ChromeOS' : /Macintosh|Mac OS/i.test(ua) ? 'macOS' :
    /Linux/i.test(ua) ? 'Linux' : null;
  const geo = req.cf || {};
  return [ipOf(address || req.headers.get('cf-connecting-ip')),device,browser,os,clean(geo.city),clean(geo.country,2)];
}
export function accessInsert(db, req, data, id, principal, name, now, address) {
  const consent = data.telemetry === true;
  const network=maskNetwork(address || req.headers.get('cf-connecting-ip'));
  return db.prepare(`INSERT INTO access_logs(id,owner,name,player,started,consent,ip,device,browser,os,city,country,network)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,principal,name,data.player,now,Number(consent),...accessDetails(req,consent,address),network);
}
export function accessPurge(db,now) {
  return db.prepare('DELETE FROM access_logs WHERE started<?').bind(now-ACCESS_WINDOW);
}
const json = (data,status=200) => new Response(JSON.stringify(data),{
  status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
});
async function authorized(req, token) {
  if (typeof token !== 'string' || token.length<32) return false;
  const provided=req.headers.get('authorization') || '';
  if (!provided.startsWith('Bearer ') || provided.length>512) return false;
  const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  const [a,b]=await Promise.all([hash(provided.slice(7)),hash(token)]);
  let mismatch=0;
  for(let i=0;i<a.length;i++) mismatch|=a[i]^b[i];
  return mismatch===0;
}
export async function adminOverview(req,db,token,now=Date.now()) {
  if (!await authorized(req,token)) return json({error:'Yetkisiz erişim'},401);
  return readOverview(req,db,now);
}
async function readOverview(req,db,now){
  if(req.method!=='GET') return json({error:'Geçersiz yöntem'},405);
  if(!db) return json({error:'Veritabanına erişilemiyor'},503);
  const p=new URL(req.url).searchParams;
  const days=[1,7,14].includes(Number(p.get('days'))) ? Number(p.get('days')) : 14;
  const page=Math.max(1,Math.min(100000,Math.floor(Number(p.get('page'))||1)));
  const q=(p.get('q')||'').trim().slice(0,100).toLowerCase().replace(/[\\%_]/g,s=>'\\'+s);
  if(p.get('view')==='history') return historicalPlayers(db,now,page,q);
  const since=now-days*86400000;
  const term='%'+q+'%';
  try {
    const where=`started>=? AND (lower(name) LIKE ? ESCAPE '\\' OR lower(COALESCE(ip,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(network,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(device,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(os,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(city,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(country,'')) LIKE ? ESCAPE '\\')`;
    const args=[since,...Array(7).fill(term)];
    const [,stats,count,rows] = await db.batch([
      accessPurge(db,now),
      db.prepare('SELECT COUNT(*) AS visits, COUNT(DISTINCT owner) AS players, COALESCE(SUM(consent),0) AS consented, COALESCE(SUM(CASE WHEN started>=? THEN 1 ELSE 0 END),0) AS last24 FROM access_logs WHERE started>=?').bind(now-86400000,since),
      db.prepare('SELECT COUNT(*) AS total FROM access_logs WHERE '+where).bind(...args),
      db.prepare('SELECT id,name,player,started,consent,ip,device,browser,os,city,country,network FROM access_logs WHERE '+where+' ORDER BY started DESC,id DESC LIMIT 50 OFFSET ?').bind(...args,(page-1)*50)
    ]);
    return json({stats:stats.results[0],total:count.results[0].total,page,pageSize:50,rows:rows.results.map(r=>({...r,network:r.network||maskNetwork(r.ip)}))});
  } catch { return json({error:'Giriş kayıtlarına ulaşılamıyor'},503); }
}

// Older data is limited to genuine saved profiles and score/session timestamps.
// Do not infer IP, device or location for these historical users.
async function historicalPlayers(db,now,page,q){
  const cte = `WITH available AS (
    SELECT owner,name,started,player,NULL AS team,'Giriş' AS source,3 AS priority FROM access_logs WHERE started>=?
    UNION ALL SELECT owner,name,started,CASE WHEN seed>=8589934592 THEN CAST(seed/4294967296 AS INTEGER)-2 ELSE NULL END,team,'Koşu' AS source,2 AS priority FROM sessions
    UNION ALL SELECT owner,name,saved,NULL,team,'Skor' AS source,1 AS priority FROM records WHERE period='all'
  ), latest AS (
    SELECT name,started,player,team,source,ROW_NUMBER() OVER (PARTITION BY owner ORDER BY started DESC,priority DESC,name,team) AS rank FROM available
  )`;
  const term='%'+q+'%';
  try{
    const [,count,rows]=await db.batch([
      accessPurge(db,now),
      db.prepare(cte+" SELECT COUNT(*) AS total FROM latest WHERE rank=1 AND lower(name) LIKE ? ESCAPE '\\'").bind(now-ACCESS_WINDOW,term),
      db.prepare(cte+" SELECT name,started,player,team,source FROM latest WHERE rank=1 AND lower(name) LIKE ? ESCAPE '\\' ORDER BY started DESC,name LIMIT 50 OFFSET ?").bind(now-ACCESS_WINDOW,term,(page-1)*50)
    ]);
    return json({view:'history',total:count.results[0].total,page,pageSize:50,rows:rows.results});
  }catch{return json({error:'Geçmiş oyuncu kayıtlarına ulaşılamıyor'},503);}
}

// An in-game grant is minted only by the owner-authenticated private admin Site.
// Short-lived, read-only, held in memory by the game; never reuse the server secret in a browser.
export const GAME_ADMIN_ORIGIN='https://kesitcimz.github.io';
const GAME_GRANT_MS=15*60000;
const toHex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
async function gameSignature(secret,body){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return toHex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('istanbul-game-admin-read-v1:'+body)));
}
export async function issueGameGrant(req,secret,now=Date.now()){
  if(!await authorized(req,secret))return json({error:'Yetkisiz erişim'},401);
  if(req.method!=='POST')return json({error:'Geçersiz yöntem'},405);
  const expires=now+GAME_GRANT_MS;
  const body=String(expires)+'.'+toHex(crypto.getRandomValues(new Uint8Array(16)));
  return json({grant:body+'.'+await gameSignature(secret,body),expires});
}
export async function gameAdminOverview(req,db,secret,now=Date.now()){
  // CORS only for the game's exact published origin; no cookie access.
  const origin=req.headers.get('origin');
  if(origin!==GAME_ADMIN_ORIGIN)return json({error:'Kaynak izinli değil'},403);
  const headers={'Access-Control-Allow-Origin':GAME_ADMIN_ORIGIN,'Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Authorization','Vary':'Origin','Cache-Control':'private, no-store'};
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  const grant=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
  let valid=false;
  if(typeof secret==='string' && secret.length>=32 && /^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(grant)){
    const [expires,nonce,signature]=grant.split('.');
    if(Number(expires)>now && Number(expires)<=now+GAME_GRANT_MS){
      const expected=await gameSignature(secret,expires+'.'+nonce);
      let mismatch=0;for(let i=0;i<expected.length;i++)mismatch|=expected.charCodeAt(i)^signature.charCodeAt(i);
      valid=mismatch===0;
    }
  }
  const result=valid?await readOverview(req,db,now):json({error:'Yönetici oturumun sona erdi. Yeniden giriş yap.'},401);
  for(const [k,v] of Object.entries(headers))result.headers.set(k,v);
  return result;
}
