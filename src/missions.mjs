// Date keys are Istanbul calendar dates. Once normalized they can be compared as UTC days.
const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
});
export const dayKey = (date = new Date()) => calendar.format(date);
const dayNumber = (key) => Date.parse(key + 'T00:00:00Z') / 86400000;
export function weekKey(date = new Date()) {
  const monday = new Date(dayKey(date) + 'T00:00:00Z');
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

const task = (key, label, target, reward, icon) => ({ key, label, target, reward, icon });
const daily = [
  task('runs', '3 maç tamamla', 3, 20, 'gamepad-2'),
  task('coins', '30 top topla', 30, 50, 'target'),
  task('goals', '2 gol at', 2, 70, 'goal')
];
const technique = [
  task('dribbles', '3 başarılı çalım at', 3, 35, 'arrow-right'),
  task('goldBalls', '2 altın top topla', 2, 35, 'medal'),
  task('powers', '2 güçlendirme al', 2, 35, 'shield'),
  task('magnetic', 'Mıknatısla 5 top çek', 5, 45, 'target')
];
const training = [
  task('meters', 'Toplam 350 m koş', 350, 25, 'arrow-up'),
  task('bestCombo', '8’li seri yap', 8, 30, 'trophy'),
  task('points', 'Toplam 1.000 puan kazan', 1000, 30, 'medal')
];
const weekly = [
  task('teams', '3 farklı takımla maç bitir', 3, 75, 'shirt'),
  task('goldBalls', '12 altın top topla', 12, 100, 'medal'),
  task('meters', 'Toplam 3.000 m koş', 3000, 120, 'arrow-up')
];

function period(profile, key, day) {
  let stats = profile[key];
  if (stats?.day !== day) stats = profile[key] = { day };
  if (!Array.isArray(stats.claimed)) stats.claimed = [];
  if (!Array.isArray(stats.teams)) stats.teams = [];
  return stats;
}
const count = (n) => Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;

// Use the same calculation in the live tracker and after the final whistle.
// Matches and team appearances are only counted at full time.
export function progress(stats, key, run, team) {
  const base = count(stats[key]);
  if (key === 'runs') return base + Number(!!run?.ended);
  if (key === 'teams')
    return stats.teams.length + Number(!!run?.ended && !stats.teams.includes(team));
  if (key === 'bestCombo') return Math.max(base, count(run?.bestCombo));
  if (key === 'meters') return base + count(run?.dist);
  if (key === 'points') return base + count(run?.score);
  return base + count(run?.[key]);
}

export function recordMissions(profile, run, team, now = new Date()) {
  const d = period(profile, 'daily', dayKey(now));
  const w = period(profile, 'weekTasks', weekKey(now));
  for (const stats of [d, w]) {
    for (const key of ['coins', 'goals', 'dribbles', 'goldBalls', 'powers', 'magnetic', 'meters', 'points', 'bestCombo'])
      stats[key] = progress(stats, key, run, team);
    stats.runs = count(stats.runs) + 1;
    if (!stats.teams.includes(team)) stats.teams.push(team);
  }
}

function section(scope, stats, tasks, bonus) {
  const rows = tasks.map(m => {
    const taken = stats.claimed.includes(m.key);
    const value = taken ? m.target : Math.min(m.target, progress(stats, m.key));
    return { ...m, id: scope + '-' + m.key, value, taken, done: value === m.target };
  });
  const done = rows.filter(r => r.done).length;
  const ready = rows.filter(r => r.done && !r.taken);
  const bonusReady = done >= 3 && !stats.paid;
  const payout = ready.reduce((sum, r) => sum + r.reward, bonusReady ? bonus : 0);
  return { scope, stats, rows, done, ready, bonus, bonusReady, payout };
}

export function missionBoard(profile, now = new Date()) {
  const key = dayKey(now), n = dayNumber(key);
  const d = period(profile, 'daily', key);
  const w = period(profile, 'weekTasks', weekKey(now));
  const last = profile.streak;
  const previous = last && dayNumber(last.day) === n - 1 ? count(last.days) : 0;
  const streak = last?.day === key ? count(last.days) : previous;
  const next = d.paid ? streak : previous + 1;
  const tasks = [...daily, training[n % training.length], technique[n % technique.length]];
  return {
    daily: section('daily', d, tasks, 50 + Math.min(6, Math.max(0, next - 1)) * 5),
    weekly: section('weekly', w, weekly, 150),
    streak,
    day: key
  };
}

// Re-read the period at claim time. A tab left open overnight cannot spend yesterday's rewards.
export function collectMissions(profile, scope, now = new Date()) {
  const board = missionBoard(profile, now);
  const result = { balls: 0, kit: false, bonus: 0 };
  for (const key of ['daily', 'weekly']) {
    if (scope !== 'all' && scope !== key) continue;
    const group = board[key];
    if (!group.payout) continue;
    group.stats.claimed.push(...group.ready.map(r => r.key));
    result.balls += group.payout;
    if (!group.bonusReady) continue;
    result.bonus += group.bonus;
    group.stats.paid = true;
    if (key === 'daily') profile.streak = { day: board.day, days: board.streak + 1 };
    else if (!profile.unlocked.includes('bosporus')) {
      profile.unlocked.push('bosporus');
      result.kit = true;
    }
  }
  profile.wallet += result.balls;
  return result;
}

export function focusTask(board, pinned) {
  const pending = [...board.daily.rows, ...board.weekly.rows].filter(r => !r.done);
  return pending.find(r => r.id === pinned)
    || pending.find(r => r.key === 'coins')
    || pending.find(r => r.key !== 'runs' && r.key !== 'teams')
    || pending[0];
}
