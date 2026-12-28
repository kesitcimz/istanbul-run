import { TEAMS, CUP_REWARD } from './core.mjs?v=62';
const KEY = 'istanbulRunV5';
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
export const dayKey = (d = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
export function weekKey(d = new Date()) {
  const date = new Date(dayKey(d) + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}
export const MISSION_DATA = [
  { key: 'runs', label: '3 maç tamamla', target: 3, reward: 20 },
  { key: 'coins', label: '30 futbol topu topla', target: 30, reward: 50 },
  { key: 'goals', label: '2 gol at', target: 2, reward: 70 }
];
export const OUTFITS = [
  { id: 'classic', name: 'Klasik forma', cost: 0 },
  { id: 'away', name: 'Deplasman forması', cost: 80 },
  { id: 'gold', name: 'Altın krampon', cost: 140 },
  { id: 'night', name: 'Gece serisi', cost: 220 },
  { id: 'cup', name: 'Şampiyon forması', cup: true }
];
const oldRanks = () => {
  const r = read('istanbulRanksV3', []);
  return Array.isArray(r)
    ? r
        .filter((x) => x && typeof x.name === 'string' && Number.isFinite(x.score))
        .map((x) => ({ name: x.name.slice(0, 20), score: x.score, team: null, legacy: true }))
    : [];
};
export function loadProfile() {
  const defaults = {
    wallet: 0,
    cups: 0,
    unlocked: ['classic'],
    outfit: 'classic',
    settings: { quality: 'medium', music: true, sound: true, commentary: true, map: 0 },
    name: '',
    selected: 0,
    ranks: oldRanks(),
    weeks: {},
    daily: {},
    best: Number(read('istanbulBest', 0)) || 0
  };
  const data = read(KEY, {});
  const p = {
    ...defaults,
    ...(data && typeof data === 'object' ? data : {}),
    settings: { ...defaults.settings, ...data?.settings }
  };
  p.settings.crowd ??= p.settings.sound;
  if (!Array.isArray(p.ranks)) p.ranks = oldRanks();
  if (!Array.isArray(p.unlocked)) p.unlocked = ['classic'];
  if (!p.weeks || typeof p.weeks !== 'object') p.weeks = {};
  if (!p.daily || typeof p.daily !== 'object') p.daily = {};
  p.wallet = Math.max(0, Number(p.wallet) || 0);
  p.selected = Math.max(0, Math.min(5, Number(p.selected) || 0));
  return p;
}
export function persist(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
export function today(p) {
  const day = dayKey();
  if (p.daily.day !== day) p.daily = { day, runs: 0, coins: 0, goals: 0, claimed: [] };
  return p.daily;
}
export function weekly(p) {
  const key = weekKey();
  if (!p.weeks[key]) p.weeks[key] = [0, 0, 0];
  for (const k of Object.keys(p.weeks)) if (k !== key) delete p.weeks[k];
  return p.weeks[key];
}
export function complete(p, s, name, team) {
  p.wallet += s.coins + (s.cups || 0) * CUP_REWARD;
  if (s.cups) {
    p.cups += s.cups;
    if (!p.unlocked.includes('cup')) p.unlocked.push('cup');
  }
  p.best = Math.max(p.best, s.score);
  const key = name.toLocaleLowerCase('tr');
  const existing = p.ranks.find((r) => r.name.toLocaleLowerCase('tr') === key && r.team === team);
  if (existing) existing.score = Math.max(existing.score, s.score);
  else p.ranks.push({ name, score: s.score, team });
  p.ranks.sort((a, b) => b.score - a.score);
  p.ranks = p.ranks.slice(0, 30);
  weekly(p)[team] += s.score;
  const d = today(p);
  d.runs++;
  d.coins += s.coins;
  d.goals += s.goals;
  return persist(p);
}
export function claim(p, id) {
  const m = MISSION_DATA.find((m) => m.key === id),
    d = today(p);
  if (!m || d[id] < m.target || d.claimed.includes(id)) return false;
  d.claimed.push(id);
  p.wallet += m.reward;
  persist(p);
  return true;
}
export function equip(p, id) {
  const o = OUTFITS.find((o) => o.id === id);
  if (!o) return false;
  if (!p.unlocked.includes(id)) {
    if (o.cup || p.wallet < o.cost) return false;
    p.wallet -= o.cost;
    p.unlocked.push(id);
  }
  p.outfit = id;
  persist(p);
  return true;
}
export function teamName(team) {
  return TEAMS[team]?.name || 'V4.2';
}
