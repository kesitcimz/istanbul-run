import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, extname } from 'node:path';
import { ACCESS_SCHEMA, adminOverview, issueGameGrant, gameAdminOverview } from './access-logs.mjs';
import { scoreAPI } from './score-api.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function sqliteAdapter(sql) {
  const wrap = (statement, args = []) => ({
    bind: (...values) => wrap(statement, values),
    first: () => statement.get(...args),
    run: () => statement.run(...args),
    execute: () => ({ results: statement.all(...args) })
  });
  return {
    prepare: (query) => wrap(sql.prepare(query)),
    batch(stmts) {
      sql.exec('BEGIN IMMEDIATE');
      try {
        const results = stmts.map((q) => q.execute());
        sql.exec('COMMIT');
        return results;
      } catch (err) {
        sql.exec('ROLLBACK');
        throw err;
      }
    }
  };
}
export function createLeague({
  dbPath = process.env.LEAGUE_DB || resolve(root, 'league.sqlite'),
  allowedOrigin = process.env.ALLOWED_ORIGIN,
  clock = Date.now,
  adminToken = process.env.ADMIN_REPORT_TOKEN
} = {}) {
  const sql = new DatabaseSync(dbPath);
  sql.exec('PRAGMA journal_mode=WAL;');
  if (!sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='records'").get()) {
    sql.exec(readFileSync(new URL('./records.sql', import.meta.url), 'utf8'));
    if (sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='scores'").get()) {
      sql.exec(`INSERT OR IGNORE INTO records SELECT week,'legacy-'||nickname,team,name,score,0 FROM scores;
        INSERT OR IGNORE INTO records SELECT 'all','legacy-'||nickname,team,name,MAX(score),0 FROM scores GROUP BY nickname,team`);
    }
  }
  sql.exec(ACCESS_SCHEMA);
  sql.exec(readFileSync(new URL('./shootouts.sql',import.meta.url),'utf8').replaceAll('CREATE TABLE ','CREATE TABLE IF NOT EXISTS ').replaceAll('CREATE INDEX ','CREATE INDEX IF NOT EXISTS '));
  if (!sql.prepare("PRAGMA table_info(access_logs)").all().some(col=>col.name==="network")) sql.exec("ALTER TABLE access_logs ADD COLUMN network TEXT");
  const db = sqliteAdapter(sql),
    handle = scoreAPI({ allowedOrigin, clock });
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://' + req.headers.host);
      if (url.pathname.startsWith('/api/')) {
        const init = { method: req.method, headers: req.headers };
        if (req.method === 'POST') {
          init.body = req;
          init.duplex = 'half';
        }
        const request = new Request(url, init);
        const reply = url.pathname === "/api/admin/overview"
          ? await adminOverview(request, db, adminToken, clock())
          : url.pathname === "/api/admin/game-grant" ? await issueGameGrant(request,adminToken,clock())
          : url.pathname === "/api/admin/game-overview" ? await gameAdminOverview(request,db,adminToken,clock())
          : await handle(request, db, req.socket.remoteAddress);
        res.writeHead(reply.status, Object.fromEntries(reply.headers));
        res.end(Buffer.from(await reply.arrayBuffer()));
        return;
      }
      const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (
        req.method === 'GET' &&
        /^(index\.html|src\/[a-z-]+\.(mjs|css)|assets\/[a-z0-9-]+\.(woff2?|webp|mp3|js))$/.test(file)
      ) {
        const bytes = await readFile(resolve(root, file));
        const type = {
          '.html': 'text/html; charset=utf-8',
          '.mjs': 'text/javascript; charset=utf-8',
          '.js': 'text/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.woff2': 'font/woff2',
          '.woff': 'font/woff',
          '.mp3': 'audio/mpeg',
          '.webp': 'image/webp'
        }[extname(file)];
        res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
        res.end(bytes);
        return;
      }
    } catch {}
    res.writeHead(404);
    res.end();
  });
  server.on('close', () => sql.close());
  return server;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  createLeague().listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log('ISTANBUL RUN League at port ' + port)
  );
}
