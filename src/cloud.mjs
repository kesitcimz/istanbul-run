import { API_BASE } from './config.mjs?v=60';

const storageKey = 'istanbulRunner51';
const prefix = 'istanbulUpload51:';
const ttl = 86400000;
const stash = new Map();
const isKey = (s) => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s);
function store(key, value) {
  try {
    localStorage.setItem(key, value);
    stash.delete(key);
    return true;
  } catch {
    stash.set(key, value);
    return false;
  }
}
function load(key) {
  try {
    return stash.get(key) ?? localStorage.getItem(key);
  } catch {
    return stash.get(key);
  }
}
export function restoreKey(key) {
  if (!isKey(key)) throw Error('Geçersiz kod');
  store(storageKey, key);
}
function getKey() {
  let key = load(storageKey);
  if (!isKey(key)) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
      ''
    );
    restoreKey(key);
  }
  return key;
}
export function getCode() {
  return getKey();
}
export async function request(path, body, timeout = 8000) {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), timeout);
  try {
    const res = await fetch(API_BASE + path, {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: control.signal,
      body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) {
      const error = Error('Skor isteği reddedildi');
      error.status = res.status;
      throw error;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
export async function join(name, player, telemetry = false, team) {
  const key = getKey();
  const { id, seed } = await request('/start', { key, name, player, team, rules: 64, telemetry: telemetry === true }, 5200);
  if (!isKey(id) || !Number.isInteger(seed)) throw Error('Koşu başlatılamadı');
  return { id, seed, key, started: Date.now() };
}
export function table(period,offset=0,slot='') {
  return request('/leaderboard?period=' + period+'&offset='+offset+'&limit=40&slot='+slot);
}
export function profile(key = getKey()) {
  if (!isKey(key)) throw Error('Geçersiz kod');
  return request('/profile', { key });
}
export function remember(ticket, log, finishTick) {
  const item = { key: ticket.key, id: ticket.id, started: ticket.started, log, finishTick };
  store(prefix + item.id, JSON.stringify(item));
  return item;
}
function clear(id) {
  try {
    localStorage.removeItem(prefix + id);
  } catch {}
  stash.delete(prefix + id);
}
const inflight = new Map();
export function upload(item) {
  const { id } = item;
  if (inflight.has(id)) return inflight.get(id);
  const send = (async () => {
    try {
      if (Date.now() - item.started >= ttl) {
        clear(id);
        return { expired: true };
      }
      const receipt = await request('/finish', item, 12000);
      if (!Number.isFinite(receipt.score)) throw Error('Kayıt bekliyor');
      clear(id);
      return receipt;
    } catch (e) {
      if ([400, 403, 410, 413].includes(e.status)) {
        clear(id);
        return { rejected: true };
      }
      return { pending: true };
    }
  })().finally(() => inflight.delete(id));
  inflight.set(id, send);
  return send;
}
export async function retryUploads(onResult) {
  const keys = new Set(stash.keys());
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) keys.add(k);
  } catch {}
  for (const key of keys) {
    if (!key.startsWith(prefix)) continue;
    let item;
    try {
      item = JSON.parse(load(key));
    } catch {}
    if (!item || !isKey(item.id) || key !== prefix + item.id) continue;
    const result = await upload(item);
    onResult(item.id, result);
    if (result.pending) break;
  }
}
