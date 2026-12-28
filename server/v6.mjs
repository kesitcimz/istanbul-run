// Frozen rules for sessions opened by clients 6.0 through 6.3.
// Shared deterministic simulation. No DOM, clock, network, or random global state.
export const HZ = 60,
  MAX_TICKS = 60 * 60 * 10;
export const ACTIONS = ['left', 'right', 'jump', 'action'];
export const TEAMS = [
  { name: 'Fenerbahçe', primary: '#f5d329', secondary: '#172d68' },
  { name: 'Galatasaray', primary: '#ef4444', secondary: '#e9ad16' },
  { name: 'Beşiktaş', primary: '#f4f4f4', secondary: '#25282c' }
];
export const PLAYERS = [
  { name: 'Asensio', number: 21, team: 0, skin: 0xe8a179, build: 1 },
  { name: 'Lukaku', number: 9, team: 0, skin: 0x8c4c32, build: 1.09 },
  { name: 'Barış Alper Yılmaz', menu: 'BARIŞ ALPER', shirt: 'BARIŞ', number: 53, team: 1, skin: 0xf1ae88, build: 1.04 },
  { name: 'Osimhen', number: 45, team: 1, skin: 0xb86d48, build: 1.02 },
  { name: 'Trossard', number: 19, team: 2, skin: 0xf2b497, build: 0.97 },
  { name: 'Vlahović', number: 9, team: 2, skin: 0xe7a383, build: 1.04 }
];
export const CUP_DISTANCE = 1200,
  CUP_REWARD = 60,
  GOLD_REWARD = 5;
export const ROUNDS = ['ÇEYREK FİNAL', 'YARI FİNAL', 'FİNAL'];
export function difficulty(meters) {
  return Math.min(1, Math.max(0, meters) / 1300);
}
export function shotWindow(s) {
  return 0.095 - 0.047 * difficulty(s.dist);
}
export function objective(s) {
  const meters = s.dist % CUP_DISTANCE;
  return {
    round: ROUNDS[Math.floor(meters / 400)],
    meters,
    remaining: Math.ceil(CUP_DISTANCE - meters),
    goals: s.goals - s.startGoals,
    needed: s.dist >= CUP_DISTANCE ? 2 : 1
  };
}
// A tackle starts one lane away and arrives on the marked lane before contact.
export function defenderLane(o, dist) {
  if (o.from === undefined) return o.lane;
  const t = clamp((35 - (o.at - dist)) / 22, 0, 1);
  return o.from + (o.lane - o.from) * t * t * (3 - 2 * t);
}
export function pursuit(s) {
  if (s.whistle < 0 || s.ended) return null;
  const age = (s.tick - s.whistle) / HZ;
  const duration = 5 - s.escape / HZ;
  if (age >= duration) return null;
  return { age, duration, progress: age / duration, rewards: s.rewards };
}
export const MAPS = ['BOĞAZ SAHİLİ', 'KÖPRÜ GEÇİŞİ', 'GECE ARENASI'];
export const POWER_NAMES = { shield: 'VAR Hakkı', magnet: 'Top mıknatısı', turbo: 'Turbo sprint' };
export function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function createRun(seed, { map = 0 } = {}) {
  return {
    seed: seed >>> 0,
    random: rng(seed),
    tick: 0,
    dist: 0,
    lane: 0,
    jump: 0,
    vy: 0,
    speed: 17,
    rows: [],
    nextRow: 45,
    coins: 0,
    goldBalls: 0,
    powers: 0,
    magnetic: 0,
    dribbles: 0,
    goals: 0,
    combo: 0,
    bestCombo: 0,
    bonus: 0,
    whistle: -1,
    escape: 0,
    rewards: 0,
    cups: 0,
    startGoals: 0,
    stage: 0,
    lastSafe: 0,
    rowIndex: 0,
    yellow: 0,
    shield: false,
    magnet: 0,
    turbo: 0,
    skill: 0,
    cooldown: 0,
    goal: 0,
    nextGoal: 280,
    nextPower: 130,
    lastGoalTick: -1000,
    ended: false,
    reason: '',
    map,
    events: [],
    score: 0
  };
}
function event(s, type, text, details) {
  s.events.push({ type, text, ...details });
}
function reward(s) {
  if (pursuit(s)) s.rewards++;
}
function combo(s) {
  reward(s);
  s.combo++;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
}
export function multiplier(s) {
  return Math.min(5, 1 + Math.floor(s.combo / 5));
}
export function route(s) {
  return (s.map + Math.floor(s.dist / 400)) % 3;
}
export function shotPosition(s) {
  return clamp((150 - s.goal) / 150, 0, 1);
}
function spawn(s) {
  const rand = s.random,
    row = s.nextRow,
    d = difficulty(row),
    n = s.rowIndex++;
  // The highlighted route stays reachable even on the fastest double blocks.
  const lanes = [-1, 0, 1];
  const possible = lanes.filter((l) => Math.abs(l - s.lastSafe) <= 1);
  const choices = n && rand() < 0.74 ? possible.filter((l) => l !== s.lastSafe) : possible;
  const safe = n ? choices[Math.floor(rand() * choices.length)] : rand() < 0.5 ? -1 : 1;
  const rest = lanes.filter((l) => l !== safe);
  const first = n ? rest[Math.floor(rand() * 2)] : 0;
  const blocks = [first];
  if (row > 105 && rand() < 0.25 + d * 0.67) blocks.push(rest.find((l) => l !== first));
  for (const lane of blocks) {
    const r = rand();
    const style =
      row < 80
        ? 'press'
        : r < 0.18
          ? 'barrier'
          : r < 0.39 && row > 190
            ? 'wall'
            : r < 0.66
              ? 'slide'
              : 'press';
    const actor = { kind: 'defender', lane, at: row, style };
    if (style === 'slide' && row > 240 && blocks.length === 1) actor.from = lane === 0 ? -safe : 0;
    s.rows.push(actor);
  }
  // Collectible runs cease to reveal every safe lane at higher difficulty.
  if (n < 3 || rand() > 0.12 + d * 0.55) {
    const count = 2 + Number(rand() > 0.38);
    // Decorate an existing ball without consuming RNG or changing the score replay.
    for (let j = 0; j < count; j++)
      s.rows.push({ kind: 'ball', lane: safe, at: row - 8 + j * 4, golden: n % 4 === 2 && j === 0 });
  }
  if (row >= s.nextPower) {
    const powers = ['shield', 'magnet', 'turbo'];
    s.rows.push({ kind: powers[Math.floor(rand() * 3)], lane: safe, at: row + 5 });
    s.nextPower = row + 140 + d * 110 + rand() * 75;
  }
  s.lastSafe = safe;
  const speed = 18 + 20 * d;
  s.nextRow += speed * (1.18 - 0.6 * d + rand() * 0.13);
}
function action(s, a) {
  if (a === 'left') s.lane = clamp(s.lane - 1, -1, 1);
  else if (a === 'right') s.lane = clamp(s.lane + 1, -1, 1);
  else if (a === 'jump' && s.jump === 0) {
    s.vy = 8.4;
    event(s, 'jump', '');
  } else if (a === 'action') {
    if (s.goal > 0) {
      const p = shotPosition(s);
      s.goal = 0;
      if (Math.abs(p - 0.5) <= shotWindow(s)) {
        s.goals++;
        s.lastGoalTick = s.tick;
        s.bonus += 350 * multiplier(s);
        combo(s);
        event(s, 'goal', 'GOOOL! +350 × kombo');
      } else {
        event(s, 'miss', 'Şut auta gitti!');
      }
    } else if (s.cooldown === 0) {
      s.cooldown = 70 + Math.round(difficulty(s.dist) * 22);
      const target = s.rows.find(
        (o) =>
          !o.hit &&
          o.kind === 'defender' &&
          o.style !== 'barrier' &&
          o.lane === s.lane &&
          o.at - s.dist >= 0 &&
          o.at - s.dist <= 11
      );
      if (target) {
        target.hit = true;
        s.dribbles++;
        s.bonus += 75 * multiplier(s);
        combo(s);
        s.skill = 22;
        event(s, 'dribble', 'MÜKEMMEL ÇALIM!');
      } else {
        event(s, 'miss', 'Çalım için rakibe yaklaş!');
      }
    }
  }
}
function meet(s, o) {
  if (o.kind === 'ball') {
    if (o.lane === s.lane || s.magnet > 0) {
      s.coins++;
      s.bonus += 10 * multiplier(s);
      combo(s);
      if (s.magnet) {
        s.lastPullTick = s.tick;
        s.magnetic++;
      }
      if (o.golden) s.goldBalls++;
      event(s, 'ball', o.golden ? 'Altın top! +' + GOLD_REWARD + ' top' : '', {
        magnetic: s.magnet > 0, combo: s.combo, golden: !!o.golden
      });
    }
  } else if (o.kind === 'defender' && o.lane === s.lane) {
    if (
      (s.jump > (o.style === 'slide' ? 0.48 : 0.82) && o.style !== 'wall') ||
      (s.skill > 0 && o.style !== 'barrier') ||
      s.turbo > 0
    ) {
      s.bonus += 25 * multiplier(s);
      combo(s);
      event(s, 'avoid', 'Rakibi geçtin!');
    } else if (s.shield) {
      s.shield = false;
      s.combo = 0;
      event(s, 'shield', 'VAR! Çarpışma iptal.');
    } else if (s.yellow === 0) {
      s.yellow = 1;
      s.whistle = s.tick;
      s.combo = 0;
      event(s, 'yellow', 'Sarı kart! Hakem peşinde.');
    } else {
      s.ended = true;
      s.reason = 'red';
      event(s, 'red', 'Hakem kırmızı kart gösterdi!');
    }
  } else if (o.lane === s.lane && POWER_NAMES[o.kind]) {
    if (o.kind === 'shield') s.shield = true;
    if (o.kind === 'magnet') s.magnet = 60 * 7;
    if (o.kind === 'turbo') s.turbo = 60 * 3;
    s.powers++;
    reward(s);
    event(s, 'power', POWER_NAMES[o.kind] + ' AKTİF!', { power: o.kind });
  }
}
function runningSpeed(dist, turbo) {
  return 18 + 20 * difficulty(dist) + (turbo > 0 ? 7 : 0);
}
// Predict the next 0.8 s without changing the run. Timers expire BEFORE collisions,
// so the last tick cannot draw in a ball that the simulation would leave behind.
export function magnetReach(s) {
  let end = s.dist;
  for (let i = 1; i <= 0.8 * HZ && i < s.magnet; i++)
    end += runningSpeed(end, s.turbo - i) / HZ;
  return end;
}
export function step(s, inputs = []) {
  if (s.ended) return s;
  s.events = [];
  s.tick++;
  for (const k of ['magnet', 'turbo', 'skill', 'cooldown']) s[k] = Math.max(0, s[k] - 1);
  if (s.whistle >= 0 && s.escape < Math.min(2 * HZ, s.rewards * 17)) s.escape++;
  if (s.goal > 0 && --s.goal === 0) event(s, 'miss', 'Gol fırsatı kaçtı.');
  for (const a of inputs) if (ACTIONS.includes(a)) action(s, a);
  if (s.jump > 0 || s.vy > 0) {
    s.jump = Math.max(0, s.jump + s.vy / HZ);
    s.vy -= 23 / HZ;
    if (s.jump === 0) s.vy = 0;
  }
  s.speed = runningSpeed(s.dist, s.turbo);
  const old = s.dist;
  s.dist += s.speed / HZ;
  while (s.nextRow < s.dist + 90) spawn(s);
  if (s.dist >= s.nextGoal) {
    s.goal = 150;
    s.nextGoal += 300;
    event(s, 'chance', '90+4! Şut zamanlamanı yakala.');
  }
  for (const o of s.rows) {
    if (o.hit) continue;
    if (o.at >= old && o.at <= s.dist) {
      o.hit = true;
      meet(s, o);
      if (s.ended) break;
    }
  }
  s.rows = s.rows.filter((o) => !o.hit && o.at > s.dist - 8);
  const stage = Math.floor(s.dist / 400);
  if (stage > s.stage && !s.ended) {
    s.stage = stage;
    if (stage % 3 === 0) {
      const won = s.goals - s.startGoals >= (stage === 3 ? 1 : 2);
      if (won) {
        s.cups++;
        s.bonus += 2000;
        reward(s);
        event(s, 'cup', 'İstanbul Kupası! +2.000 puan');
      } else event(s, 'miss', 'Kupa kaçtı. Yeni tur başladı!');
      s.startGoals = s.goals;
    } else event(s, 'round', ROUNDS[stage % 3] + ' • Tempo artıyor!');
  }
  s.score = Math.floor(s.dist * 2) + s.bonus;
  if (s.tick >= MAX_TICKS && !s.ended) {
    s.ended = true;
    s.reason = 'time';
    event(s, 'time', 'Süre doldu.');
  }
  return s;
}
// Rebuild a completed run from the server's own seed and an ordered input log.
export function replay(seed, log, finishTick, { map = 0 } = {}) {
  if (
    !Number.isInteger(finishTick) ||
    finishTick < 1 ||
    finishTick > MAX_TICKS ||
    !Array.isArray(log) ||
    log.length > MAX_TICKS * 2
  )
    throw Error('Geçersiz koşu');
  let prev = 0,
    perTick = 0;
  for (const entry of log) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      !Number.isInteger(entry[0]) ||
      entry[0] < 1 ||
      entry[0] > finishTick ||
      entry[0] < prev ||
      !ACTIONS.includes(entry[1])
    )
      throw Error('Geçersiz girdi');
    perTick = entry[0] === prev ? perTick + 1 : 1;
    if (perTick > 2) throw Error('Fazla girdi');
    prev = entry[0];
  }
  const state = createRun(seed, { map });
  let i = 0;
  while (state.tick < finishTick && !state.ended) {
    const inputs = [];
    while (i < log.length && log[i][0] === state.tick + 1) inputs.push(log[i++][1]);
    step(state, inputs);
  }
  if (!state.ended || state.tick !== finishTick || i !== log.length) throw Error('Koşu tamamlanmadı');
  return state;
}
