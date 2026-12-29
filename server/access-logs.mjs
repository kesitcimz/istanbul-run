// Optional connection metadata; never accept an IP or location from request JSON.
export const ACCESS_WINDOW = 14 * 86400000;
export const ACCESS_SCHEMA = `CREATE TABLE IF NOT EXISTS access_logs(
  id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, name TEXT NOT NULL,
  player INTEGER NOT NULL, started INTEGER NOT NULL, consent INTEGER NOT NULL,
  ip TEXT, device TEXT, browser TEXT, os TEXT, city TEXT, country TEXT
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
  return db.prepare(`INSERT INTO access_logs(id,owner,name,player,started,consent,ip,device,browser,os,city,country)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,principal,name,data.player,now,Number(consent),...accessDetails(req,consent,address));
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
  if(req.method!=='GET') return json({error:'Geçersiz yöntem'},405);
  if(!db) return json({error:'Veritabanına erişilemiyor'},503);
  const p=new URL(req.url).searchParams;
  const days=[1,7,14].includes(Number(p.get('days'))) ? Number(p.get('days')) : 14;
  const page=Math.max(1,Math.min(100000,Math.floor(Number(p.get('page'))||1)));
  const q=(p.get('q')||'').trim().slice(0,100).toLowerCase().replace(/[\\%_]/g,s=>'\\'+s);
  const since=now-days*86400000;
  const term='%'+q+'%';
  try {
    const where=`started>=? AND (lower(name) LIKE ? ESCAPE '\\' OR lower(COALESCE(ip,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(device,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(os,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(city,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(country,'')) LIKE ? ESCAPE '\\')`;
    const args=[since,...Array(6).fill(term)];
    const [,stats,count,rows] = await db.batch([
      accessPurge(db,now),
      db.prepare('SELECT COUNT(*) AS visits, COUNT(DISTINCT owner) AS players, COALESCE(SUM(consent),0) AS consented, COALESCE(SUM(CASE WHEN started>=? THEN 1 ELSE 0 END),0) AS last24 FROM access_logs WHERE started>=?').bind(now-86400000,since),
      db.prepare('SELECT COUNT(*) AS total FROM access_logs WHERE '+where).bind(...args),
      db.prepare('SELECT id,name,player,started,consent,ip,device,browser,os,city,country FROM access_logs WHERE '+where+' ORDER BY started DESC,id DESC LIMIT 50 OFFSET ?').bind(...args,(page-1)*50)
    ]);
    return json({stats:stats.results[0],total:count.results[0].total,page,pageSize:50,rows:rows.results});
  } catch { return json({error:'Giriş kayıtlarına ulaşılamıyor'},503); }
}
