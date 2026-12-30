import { recordMissions, weekKey } from './missions.mjs?v=700';
export { dayKey, weekKey } from './missions.mjs?v=700';
import { PLAYERS, TEAMS, CUP_REWARD, GOLD_REWARD } from './core.mjs?v=700';
const KEY = 'istanbulRunV5';
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
export const OUTFITS = [
  { id: 'classic', name: 'Klasik forma', cost: 0 },
  { id: 'away', name: 'Deplasman forması', cost: 80 },
  { id: 'gold', name: 'Altın krampon', cost: 140 },
  { id: 'night', name: 'Gece serisi', cost: 220 },
  { id: 'cup', name: 'Şampiyon forması', cup: true },
  { id: 'bosporus', name: 'Boğaz Işığı', weekly: true }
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
    settings: { telemetry: false, quality: 'medium', music: true, sound: true, commentary: true, map: 0 },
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
  p.selected = Math.max(0, Math.min(PLAYERS.length - 1, Math.floor(Number(p.selected) || 0)));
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
export function weekly(p) {
  const key = weekKey();
  p.weeks[key] = TEAMS.map((_,i)=>Number(p.weeks[key]?.[i])||0);
  for (const k of Object.keys(p.weeks)) if (k !== key) delete p.weeks[k];
  return p.weeks[key];
}
export function complete(p, s, name, team) {
  p.wallet += s.coins + (s.cups || 0) * CUP_REWARD + (s.goldBalls || 0) * GOLD_REWARD;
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
  recordMissions(p, s, team);
  return persist(p);
}
export function equip(p, id) {
  const o = OUTFITS.find((o) => o.id === id);
  if (!o) return false;
  if (!p.unlocked.includes(id)) {
    if (o.cup || o.weekly || p.wallet < o.cost) return false;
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
