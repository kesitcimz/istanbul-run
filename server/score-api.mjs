import {series} from '../src/strike.mjs';
// One implementation for the hosted D1 worker and the local SQLite server.
import { HZ, MAX_TICKS, TEAMS, PLAYERS, replay } from '../src/core.mjs';
import { replay as legacyReplay } from './v51.mjs';
import { replay as v6Replay } from './v6.mjs';
// Keep previous 32-bit seeds replayable, including uploads queued before deployment.
// SQLite and D1 both store this version tag exactly in the same INTEGER column.
const VERSION_BIT = 2 ** 32;
import { accessPurge, accessInsert } from './access-logs.mjs';
import { weekKey } from '../src/profile.mjs';

const day = 86400000;
const keyPattern = /^[a-f0-9]{32}$/;
const hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
const newKey = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const digest = async (value) =>
  hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));

async function parseBody(request, limit) {
  if (!request.body || Number(request.headers.get('content-length')) > limit) return null;
  const reader = request.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    raw = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      raw += decoder.decode(value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } catch {
    return null;
  }
}

export async function leaderboard(db,period,offset=0,limit=-1){
  const [ranking,totals]=await db.batch([
    db.prepare("SELECT name,team,score,EXISTS(SELECT 1 FROM verified_players v WHERE v.owner=records.owner) AS verified FROM records WHERE period=? ORDER BY score DESC,saved,name,owner,team LIMIT ? OFFSET ?").bind(period,limit,offset),
    db.prepare('SELECT team,SUM(score) AS total,COUNT(*) AS n FROM records WHERE period=? GROUP BY team').bind(period)
  ]);
  const teams=TEAMS.map(()=>0);
  for(const r of totals.results) teams[r.team]=r.total;
  return {period,teams,total:totals.results.reduce((a,b)=>a+b.n,0),rows:ranking.results.map(({verified,...row})=>verified?{...row,verified:true}:row)};
}
export function scoreAPI({ clock = Date.now, allowedOrigin = 'https://kesitcimz.github.io' } = {}) {
  const counters = new Map();
  let initialized=false;
  return async function handle(req, db, address = '') {
    const url = new URL(req.url),
      path = url.pathname,
      now = clock(),
      origin = req.headers.get('origin');
    const headers = {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin'
    };
    const send = (code, data) => new Response(JSON.stringify(data), { status: code, headers });
    const error = (code, message) => send(code, { error: message });
    if (origin && origin !== allowedOrigin && origin !== url.origin) return error(403, 'Kaynak izinli değil');
    if (origin)
      Object.assign(headers, {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '600'
      });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (!db) return error(503, 'Sıralamaya şu anda ulaşılamıyor');
    const ip = address || req.headers.get('cf-connecting-ip') || 'anon';
    if (counters.size > 4096) counters.clear();
    let rate = counters.get(ip);
    if (!rate || rate.reset < now) {
      rate = { reset: now + 60000, n: 0 };
      counters.set(ip, rate);
    }
    if (++rate.n > 120) return error(429, 'Daha sonra tekrar dene');
    const week = weekKey(new Date(now));
    try {
      if(!initialized){
        await db.prepare("INSERT OR IGNORE INTO verified_players(id,owner) SELECT 'historic-admin',CASE WHEN COUNT(*)=1 THEN MIN(owner) ELSE '-' END FROM records WHERE period='all' AND name='Admin' AND team=1 AND score=49772").run();
        initialized=true;
      }
      if (path === '/api/leaderboard' && req.method === 'GET') {
        const q=url.searchParams,slot=q.get('slot');
        const period=q.get('period')==='penalty'?'p:'+week:q.get('period')==='player'&&/^\d+$/.test(slot)&&PLAYERS[slot]?'s:'+slot:q.get('period')==='all'?'all':week;
        const limit=q.has('limit')?Math.max(1,Math.min(100,Number(q.get('limit'))|0)):-1;
        const offset=Math.max(0,Number(q.get('offset'))|0);
        return send(200,{week,...await leaderboard(db,period,offset,limit)});
      }
      if (
        req.method !== 'POST' ||
        !['/api/start', '/api/finish', '/api/profile', '/api/forget','/api/penalty','/api/series'].includes(path)
      )
        return error(404, 'İşlem bulunamadı');
      const data = await parseBody(req, path === '/api/finish' ? 1500000 : 1024);
      if (
        !data ||
        typeof data !== 'object' ||
        (data.key != null && (typeof data.key !== 'string' || !keyPattern.test(data.key)))
      )
        return error(400, 'Geçersiz istek');
      const owner = data.key ? await digest(data.key) : null;
      if(path==='/api/series'){
        if(!owner||!keyPattern.test(data.id))return error(400,'Seri bulunamadı');
        const match=await db.prepare('SELECT * FROM shootouts WHERE id=? AND owner=?').bind(data.id,owner).first();
        if(!match||now-match.started<4500||now-match.started>day)return error(400,'Seri süresi');
        let result;
        try{result=series(data.shots,match.seed)}catch{return error(400,'Vuruşlar geçersiz')}
        const [, , receipt]=await db.batch([
          db.prepare('UPDATE shootouts SET result=? WHERE id=? AND owner=? AND result IS NULL').bind(result,data.id,owner),
          db.prepare(`INSERT INTO records(period,owner,team,name,score,saved)
           SELECT ?,owner,team,name,result,started FROM shootouts WHERE id=? AND owner=? AND result IS NOT NULL
           ON CONFLICT(period,owner,team) DO UPDATE SET name=excluded.name,score=excluded.score,saved=excluded.saved WHERE excluded.score>records.score`).bind('p:'+weekKey(new Date(match.started)),data.id,owner),
          db.prepare('SELECT result FROM shootouts WHERE id=?').bind(data.id)
        ]);
        return send(200,{goals:receipt.results[0].result});
      }
      if (path === '/api/start'||path==='/api/penalty') {
        if(data.team!==undefined&&(!Number.isInteger(data.team)||!TEAMS[data.team]))return error(400,'Takım geçersiz');
        const name = typeof data.name === 'string' ? data.name.normalize('NFC').trim() : '';
        if (
          !name ||
          /^(misafir|guest)$/.test(name.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i')) ||
          Array.from(name).length > 20 ||
          /[\p{Cc}\p{Cf}]/u.test(name) ||
          !Number.isInteger(data.player) ||
          !PLAYERS[data.player]
        )
          return error(400, 'Geçersiz oyuncu');
        if (data.rules !== undefined && ![6, 64, 71].includes(data.rules)) return error(400, 'Geçersiz oyun sürümü');
        // The high word belongs to the server. 0 = 5.1, 1 = 6.0–6.3, 2–13 = v6.4–7.0, 32+ = v7.1.
        const tag = data.rules === 71 ? 32 + data.player : data.rules === 64 ? 2 + data.player : data.rules === 6 ? 1 : 0;
        const id = newKey(),
          seed = crypto.getRandomValues(new Uint32Array(1))[0];
        // Old local clients can use their own one-off guest session.
        const principal = owner || 'guest-' + id;
        const team=data.team??PLAYERS[data.player].team;
        if(path==='/api/penalty'){
          if(!owner)return error(400,'Oyuncu kodu');
          const opponent=typeof data.rival==='string'&&keyPattern.test(data.rival)?await db.prepare('SELECT name,seed,result FROM shootouts WHERE id=? AND owner<>? AND started>? AND result IS NOT NULL').bind(data.rival,owner,now-7*day).first():null;
          if(data.rival&&!opponent)return error(404,'Düello bulunamadı');
          const draw=opponent?.seed??seed;
          await db.batch([db.prepare('DELETE FROM shootouts WHERE id IN (SELECT id FROM shootouts WHERE started<? LIMIT 40)').bind(now-7*day),
            db.prepare('INSERT INTO shootouts(id,owner,name,team,seed,started,opponent) VALUES (?,?,?,?,?,?,?)').bind(id,owner,name,team,draw,now,opponent?data.rival:null)]);
          return send(201,{id,seed:draw,opponent:opponent?{name:opponent.name,goals:opponent.result}:null});
        }
        const recent = await db
          .prepare('SELECT count(*) AS n FROM sessions WHERE owner=? AND started>?')
          .bind(principal, now - 60000)
          .first();
        if (recent.n >= 25) return error(429, 'Biraz bekle');
        await db.batch([
          accessPurge(db, now),
          accessInsert(db, req, data, id, principal, name, now, address),
          db
            .prepare(
              'DELETE FROM sessions WHERE id IN (SELECT id FROM sessions WHERE started<? AND result IS NULL LIMIT 32)'
            )
            .bind(now - day),
          db
            .prepare('INSERT INTO sessions(id,owner,name,team,seed,started) VALUES (?,?,?,?,?,?)')
            .bind(
              id,
              principal,
              name,
              team,
              seed + tag * VERSION_BIT,
              now
            )
        ]);
        return send(201, { id, seed });
      }
      if (path === '/api/profile' || path === '/api/forget') {
        if (!owner) return error(400, 'Oyuncu kodu gerekli');
        if (path === '/api/forget') {
          if (data.confirm !== 'delete') return error(400, 'Onay gerekli');
          await db.batch([
            db.prepare('DELETE FROM shootouts WHERE owner=?').bind(owner),db.prepare("UPDATE verified_players SET owner='-' WHERE owner=?").bind(owner),db.prepare('DELETE FROM access_logs WHERE owner=?').bind(owner),
            db.prepare('DELETE FROM records WHERE owner=?').bind(owner),
            db.prepare('DELETE FROM sessions WHERE owner=?').bind(owner)
          ]);
          return send(200, { deleted: true });
        }
        const [recent, best] = await db.batch([
          db
            .prepare(
              'SELECT name,team,result AS score,started FROM sessions WHERE owner=? AND result IS NOT NULL ORDER BY started DESC LIMIT 10'
            )
            .bind(owner),
          db
            .prepare("SELECT COALESCE(MAX(score),0) AS high FROM records WHERE owner=? AND period='all'")
            .bind(owner)
        ]);
        return send(200, { recent: recent.results, best: best.results[0].high });
      }
      if (typeof data.id !== 'string' || !keyPattern.test(data.id)) return error(400, 'Koşu bulunamadı');
      const who = owner || 'guest-' + data.id;
      const session = await db
        .prepare('SELECT * FROM sessions WHERE id=? AND owner=?')
        .bind(data.id, who)
        .first();
      if (!session || now - session.started > day) return error(400, 'Koşu süresi doldu');
      // Safe retries for an authenticated device after a dropped acknowledgement.
      if (session.result !== null)
        return owner
          ? send(200, { score: session.result, alreadySaved: true })
          : error(400, 'Koşu zaten kaydedildi');
      const tick = data.finishTick;
      let state;
      try {
        if (
          !Number.isInteger(tick) ||
          tick < 1 ||
          tick > MAX_TICKS ||
          now - session.started + 900 < (tick / HZ) * 1000
        )
          throw Error();
        const tag = Math.floor(session.seed / VERSION_BIT);
        const simulate = tag === 0 ? legacyReplay : tag === 1 ? v6Replay : replay;
        state = simulate(session.seed >>> 0, data.log, tick, { player: tag - (tag >= 32 ? 32 : 2), rules: tag >= 32 ? 71 : 64 });
      } catch {
        await db.prepare('DELETE FROM sessions WHERE id=? AND result IS NULL').bind(data.id).run();
        return error(400, 'Koşu doğrulanamadı');
      }
      // All statements see the same accepted result, including concurrent retries.
      const record = db.prepare(`INSERT INTO records(period,owner,team,name,score,saved)
        SELECT ?,owner,team,name,result,started FROM sessions WHERE id=? AND owner=? AND result IS NOT NULL
        ON CONFLICT(period,owner,team) DO UPDATE SET name=excluded.name,score=excluded.score,saved=excluded.saved
        WHERE excluded.score>records.score`);
      const version=Math.floor(session.seed/VERSION_BIT);
      const slot=version-(version>=32?32:2);
      const [, , , check] = await db.batch([
        db
          .prepare('UPDATE sessions SET result=? WHERE id=? AND owner=? AND result IS NULL')
          .bind(state.score, data.id, who),
        record.bind(weekKey(new Date(session.started)), data.id, who),
        record.bind('all', data.id, who),
        db.prepare('SELECT result FROM sessions WHERE id=? AND owner=?').bind(data.id, who),
        ...(slot>=0?[record.bind('s:'+slot,data.id,who)]:[])
      ]);
      const score = check.results[0]?.result;
      return score == null ? error(400, 'Koşu bulunamadı') : send(200, { score });
    } catch {
      return error(503, 'Skor servisi geçici olarak kullanılamıyor');
    }
  };
}
