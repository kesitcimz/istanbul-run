// Shared deterministic simulation. No DOM, clock, network, or random global state.
export const HZ = 60,
  MAX_TICKS = 60 * 60 * 10;
export const ACTIONS = ['left', 'right', 'jump', 'slide', 'action'];
export const MASK = 6 * HZ, RAGE = 3 * HZ, QUAKE_COOLDOWN = 6 * HZ, SLIDE = 24;
const PRESS_RAMP = 9 * HZ, PRESS_CYCLE = PRESS_RAMP + 4 * HZ;
export const SPECIALS = ['Son Dakika Şutu', 'Kütlesel Deprem', 'Ciğersiz Pres',
  'Maskeli Delirme', 'Son Dakika Şutu', '', 'Teknik direktör'];
export function pressure(s, ahead = 0) {
  return s.player === 2 ? Math.min(1, ((s.tick + ahead) % PRESS_CYCLE) / PRESS_RAMP) : 0;
}
export function finisher(s) {
  return s.player === 0 || s.player === 4;
}
export const TEAMS = [
  {
    "name": "Fenerbahçe",
    "short": "FB",
    "primary": "#f5d329",
    "secondary": "#172d68"
  },
  {
    "name": "Galatasaray",
    "short": "GS",
    "primary": "#ef4444",
    "secondary": "#e9ad16"
  },
  {
    "name": "Beşiktaş",
    "short": "BJK",
    "primary": "#f4f4f4",
    "secondary": "#25282c"
  },
  {
    "name": "Trabzonspor",
    "short": "TS",
    "primary": "#862340",
    "secondary": "#65c5eb"
  },
  {
    "name": "Başakşehir",
    "short": "İBFK",
    "primary": "#f87518",
    "secondary": "#122a54"
  },
  {
    "name": "Alanyaspor",
    "short": "ALA",
    "primary": "#ff751a",
    "secondary": "#16965d"
  },
  {
    "name": "Çaykur Rizespor",
    "short": "RİZ",
    "primary": "#136cbe",
    "secondary": "#159057"
  },
  {
    "name": "Çorum FK",
    "short": "ÇOR",
    "primary": "#b71d33",
    "secondary": "#12141b"
  },
  {
    "name": "Erzurumspor",
    "short": "ERZ",
    "primary": "#97cbec",
    "secondary": "#ffffff"
  },
  {
    "name": "Eyüpspor",
    "short": "EYÜ",
    "primary": "#5d2e8e",
    "secondary": "#ffdb35"
  },
  {
    "name": "Gaziantep FK",
    "short": "GFK",
    "primary": "#c92032",
    "secondary": "#191c22"
  },
  {
    "name": "Gençlerbirliği",
    "short": "GB",
    "primary": "#b91635",
    "secondary": "#10151d"
  },
  {
    "name": "Göztepe",
    "short": "GÖZ",
    "primary": "#d92331",
    "secondary": "#ffcc18"
  },
  {
    "name": "Kasımpaşa",
    "short": "KAS",
    "primary": "#1553a5",
    "secondary": "#ebf7ff"
  },
  {
    "name": "Kocaelispor",
    "short": "KOC",
    "primary": "#088059",
    "secondary": "#151a21"
  },
  {
    "name": "Konyaspor",
    "short": "KON",
    "primary": "#02885c",
    "secondary": "#f9ffff"
  },
  {
    "name": "Samsunspor",
    "short": "SAM",
    "primary": "#ce2437",
    "secondary": "#ffffff"
  }
];
export const PLAYERS = [
  { name: 'Asensio', number: 21, team: 0, skin: 0xe8a179, build: 1 },
  { name: 'Lukaku', number: 9, team: 0, skin: 0x8c4c32, build: 1.09 },
  { name: 'Barış Alper Yılmaz', menu: 'BARIŞ ALPER', shirt: 'BARIŞ', number: 53, team: 1, skin: 0xf1ae88, build: 1.04 },
  { name: 'Osimhen', number: 45, team: 1, skin: 0xb86d48, build: 1.02 },
  { name: 'Trossard', number: 19, team: 2, skin: 0xf2b497, build: 0.97 },
  { name: 'Vlahović', number: 9, team: 2, skin: 0xe7a383, build: 1.04 },
  { name: 'Okan Buruk', number: 'TD', team: 1, skin: 0xe8ad86, build: 1.06, coach: true },
  {name:'Arda Güler',shirt:'ARDA',number:15,team:0,skin:0xf2b894,build:.99,face:7},
  {name:'Cristiano Ronaldo',menu:'RONALDO',shirt:'RONALDO',number:7,team:2,skin:0xe7ac85,build:1.03,face:0},
  {name:'Lionel Messi',menu:'MESSI',shirt:'MESSI',number:10,team:1,skin:0xe6a378,build:.98,face:4},
  {name:'Kylian Mbappé',menu:'MBAPPÉ',shirt:'MBAPPÉ',number:9,team:0,skin:0x8c4c32,build:1,face:1},
  {name:'Erling Haaland',menu:'HAALAND',shirt:'HAALAND',number:9,team:3,skin:0xf1ae88,build:1.08,face:2}
];
export const CUP_DISTANCE = 1200,
  CUP_REWARD = 60,
  GOLD_REWARD = 5;
export const ROUNDS = ['ÇEYREK FİNAL', 'YARI FİNAL', 'FİNAL'];
export function difficulty(meters) {
  return Math.min(1, Math.max(0, meters) / 1300);
}
export function shotWindow(s) {
  return (0.095 - 0.047 * difficulty(s.dist)) * (1 - 0.24 * pressure(s));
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
export const FLIGHT = 15 * HZ, BOARD = 20 * HZ;
export function altitude(s) {
  const t = Math.min(1, (FLIGHT - s.jet) / 44, s.jet / 60);
  return 6.8 * t * t * (3 - 2 * t);
}
const solid = o => o.style === 'bus' || o.style === 'gate';
export const POWER_NAMES = { jet: 'Jetpack ×3', board: 'Kaykay', shield: 'VAR Hakkı', magnet: 'Top mıknatısı', turbo: 'Turbo sprint' };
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
export function createRun(seed, { map = 0, player = 5, rules = 71 } = {}) {
  if (!Number.isInteger(player) || !PLAYERS[player]) throw Error('Geçersiz oyuncu');
  return {
    player, rules,
    jet: 0, board: 0, landing: 0, nextBus: 110, nextGate: 86,
    nextJet: 165, nextBoard: 62,
    mask: player === 3 ? MASK : 0,
    rage: 0,
    reload: 0,
    pendingTurns: [],
    lastTurn: -1000, turnDir: 0,
    lastJump: -1000, lastLand: -1000, slide: 0,
    lastImpact: -1000, lastQuake: -1000, quakeLane: 0,
    lastStrike: -1000, topCorner: false,
    lastReview: -1000,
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
    combo: 0, pickups: 0,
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
  if (s.combo % 10 === 0) event(s, 'streak', '', { combo: s.combo });
}
function boost(s) {
  const intensity = pressure(s);
  return s.rage || intensity === 1 ? 4 : intensity >= 0.5 ? 2 : 1;
}
export function multiplier(s) {
  return Math.min(5, 1 + Math.floor(s.combo / 5)) * boost(s);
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
  // Replace a row, never add traffic to one. The next row is at most 36 m away.
  let fixture = '';
  if (s.rules === 71) {
    if (row >= s.nextBus) {
      s.nextBus += 250;
      fixture = 'bus';
    } else if (row >= s.nextGate) {
      s.nextGate = row + 130 + (n % 4) * 17;
      fixture = 'gate';
    }
    if (fixture) blocks.length = 1;
  }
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
    const actor = { kind: 'defender', lane, at: row, style: fixture || style };
    if (fixture === 'bus') actor.club = ((s.seed % TEAMS.length) + Math.floor(row / 250)) % TEAMS.length;
    if (!fixture && style === 'slide' && row > 240 && blocks.length === 1) actor.from = lane === 0 ? -safe : 0;
    s.rows.push(actor);
  }
  // Collectible runs cease to reveal every safe lane at higher difficulty.
  if (n < 3 || rand() > 0.12 + d * 0.55) {
    const count = 2 + Number(rand() > 0.38);
    // Decorate an existing ball without consuming RNG or changing the score replay.
    for (let j = 0; j < count; j++)
      s.rows.push({ kind: 'ball', lane: safe, at: row - 8 + j * 4, golden: n % 4 === 2 && j === 0 });
  }
  if (s.rules === 71 && !s.jet && row >= s.nextJet) {
    s.rows.push({ kind:'jet', lane:safe, at:row + 5 });
    s.nextJet = row + 650;
  } else if (s.rules === 71 && !s.jet && row >= s.nextBoard) {
    s.rows.push({ kind:'board', lane:safe, at:row + 5 });
    s.nextBoard = row + 485;
  } else if (row >= s.nextPower && !s.jet) {
    const powers = ['shield', 'magnet', 'turbo'];
    s.rows.push({ kind: powers[Math.floor(rand() * 3)], lane: safe, at: row + 5 });
    s.nextPower = row + 140 + d * 110 + rand() * 75;
  }
  s.lastSafe = safe;
  const speed = 18 + 20 * d;
  s.nextRow += speed * (1.18 - 0.6 * d + rand() * 0.13);
}
function changeLane(s, dir) {
  const next = clamp(s.lane + dir, -1, 1);
  if (next === s.lane) return;
  s.lane = next;
  s.lastTurn = s.tick;
  s.turnDir = dir;
  event(s, 'lane', '');
}
function crack(s) {
  s.mask = 0;
  s.rage = RAGE;
  s.reload = RAGE + 12 * HZ;
  event(s, 'crack', 'MASKE ÇATLADI!  ×4');
}
function powers(s) {
  if (s.reload && --s.reload === 0 && s.player === 3) {
    s.mask = MASK;
    event(s, 'mask', 'Maske kalkanı açıldı!');
  } else if (s.mask && --s.mask === 0) crack(s);
  if (s.player === 2 && pressure(s) === 1 && pressure(s, -1) < 1)
    event(s, 'press', 'CİĞERSİZ PRES!  ×4');
  while (s.pendingTurns[0]?.tick <= s.tick) changeLane(s, s.pendingTurns.shift().dir);
}
function quake(s, target) {
  s.lastQuake = s.tick;
  s.quakeLane = target.lane;
  s.reload = QUAKE_COOLDOWN;
  const near = s.rows.filter(o => !o.hit && o.kind !== 'defender' && o.at >= target.at &&
    o.at <= target.at + 15).sort((a, b) => a.at - b.at);
  // Scatter actual pickups, keeping each golden ball or power unique. Fill empty lanes
  // with ordinary balls so even a solitary barrier releases a visible shock wave.
  while (near.length < 3) {
    const ball = { kind: 'ball', lane: target.lane };
    s.rows.push(ball);
    near.push(ball);
  }
  near.forEach((o, i) => {
    o.scatter = s.tick;
    o.origin = target.lane;
    o.lane = (i + target.lane + 1) % 3 - 1;
    o.at = target.at + 9 + i * 4;
  });
  s.bonus += 90 * multiplier(s);
  combo(s);
  event(s, 'quake', 'KÜTLESEL DEPREM!');
}
function slide(s) {
  if (s.slide) return;
  s.slide = SLIDE;
  const air = s.jump > 0;
  if (air) s.vy = -13;
  event(s, 'slide', '');
  if (!air || !finisher(s) || s.tick - s.lastJump > 30) return;
  const target = s.rows.find(o => !o.hit && o.kind === 'defender' && !solid(o) && o.lane === s.lane &&
    o.at >= s.dist && o.at - s.dist <= s.speed * 0.30);
  if (!target) return;
  target.hit = true;
  s.lastStrike = s.tick;
  s.topCorner = target.at - s.dist <= s.speed * 0.14;
  const points = (s.topCorner ? 350 : 125) * multiplier(s);
  if (s.topCorner) {
    s.goals++;
    s.lastGoalTick = s.tick;
    s.goal = 0;
  }
  s.bonus += points;
  combo(s);
  event(s, 'strike', s.topCorner ? 'DOKSAN!' : 'DİREKTEN DÖNDÜ!', { goal: s.topCorner, points });
}
function action(s, a) {
  if (s.jet && (a === 'jump' || a === 'slide' || (a === 'action' && !s.goal))) return;
  if (a === 'left' || a === 'right') {
    const dir = a === 'left' ? -1 : 1;
    if (s.rage || s.pendingTurns.length) {
      // Steering lag is part of the replay. Never randomly move the runner.
      s.pendingTurns.push({ tick: s.rage ? s.tick + 5 : s.pendingTurns.at(-1).tick, dir });
    } else changeLane(s, dir);
  } else if (a === 'slide') slide(s);
  else if (a === 'jump' && s.jump === 0 && !s.vy && !s.slide) {
    s.lastJump = s.tick;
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
          !solid(o) && o.style !== 'barrier' &&
          o.lane === s.lane &&
          o.at - s.dist >= 0 &&
          o.at - s.dist <= 11 - 3 * pressure(s)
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
        magnetic: s.magnet > 0, combo: s.combo, pickups: ++s.pickups, golden: !!o.golden
      });
    }
  } else if (o.kind === 'defender' && o.lane === s.lane) {
    if (s.jet || s.landing) return;
    if (o.style === 'gate' && s.slide && !s.jump) {
      s.slide = Math.max(s.slide, 14);
      s.bonus += 25 * multiplier(s);
      combo(s);
      event(s, 'avoid', 'Bariyerin altından geçtin!');
    } else if (!solid(o) && s.player === 1 && (!s.reload || s.turbo)) {
      quake(s, o);
    } else if (
      (!solid(o) && ((s.jump > (o.style === 'slide' ? 0.48 : 0.82) + 0.32 * pressure(s) && o.style !== 'wall') ||
      (s.slide > 0 && o.style === 'press') ||
      (s.skill > 0 && o.style !== 'barrier'))) ||
      s.turbo > 0
    ) {
      s.bonus += 25 * multiplier(s);
      combo(s);
      event(s, 'avoid', solid(o) ? 'Engeli geçtin!' : 'Rakibi geçtin!');
    } else if (s.board) {
      s.board = 0;
      event(s, 'shield', 'Kaykay kırıldı, oyundasın!');
    } else if (s.mask) {
      crack(s);
    } else if (s.shield) {
      s.lastReview = s.tick;
      s.shield = false;
      s.pickups = s.combo = 0;
      event(s, 'shield', 'VAR İNCELEMESİ • Kart iptal!');
    } else if (s.yellow === 0) {
      s.yellow = 1;
      s.whistle = s.tick;
      s.lastImpact = s.tick;
      s.pickups = s.combo = 0;
      event(s, 'yellow', 'Sarı kart! Hakem peşinde.');
    } else {
      s.ended = true;
      s.lastImpact = s.tick;
      s.reason = PLAYERS[s.player].coach ? 'push' : 'red';
      event(s, s.reason, s.reason === 'push' ? 'Hakem Okan Buruk’u itti!' : 'Hakem kırmızı kart gösterdi!');
    }
  } else if (o.lane === s.lane && POWER_NAMES[o.kind]) {
    if (s.jet) return;
    if (o.kind === 'board') s.board = BOARD;
    if (o.kind === 'jet') {
      s.jet = FLIGHT;
      s.jump = s.vy = s.slide = s.skill = 0;
      s.lastJump = -1000;
    }
    if (o.kind === 'shield') s.shield = true;
    if (o.kind === 'magnet') s.magnet = 60 * 7;
    if (o.kind === 'turbo') s.turbo = 60 * 3;
    s.powers++;
    reward(s);
    event(s, 'power', POWER_NAMES[o.kind] + ' AKTİF!', {
      power: o.kind, player: s.player, combo: s.combo, pickups: ++s.pickups
    });
  }
}
function runningSpeed(s, dist, ahead = 0) {
  if (s.rage > ahead || (s.mask && ahead >= s.mask)) return 45;
  return Math.min(45, 18 + 20 * difficulty(dist) + (s.turbo > ahead ? 7 : 0) + 7 * pressure(s, ahead));
}
// Predict the next 0.8 s without changing the run. Timers expire BEFORE collisions,
// so the last tick cannot draw in a ball that the simulation would leave behind.
export function magnetReach(s) {
  let end = s.dist;
  for (let i = 1; i <= 0.8 * HZ && i < s.magnet; i++)
    end += runningSpeed(s, end, i) * (s.jet >= i ? 3 : 1) / HZ;
  return end;
}
export function step(s, inputs = []) {
  if (s.ended) return s;
  s.events = [];
  s.tick++;
  for (const k of ['magnet', 'turbo', 'skill', 'cooldown', 'slide', 'rage']) s[k] = Math.max(0, s[k] - 1);
  if (!s.jet && s.board) s.board--;
  if (s.landing) s.landing--;
  powers(s);
  if (s.whistle >= 0 && s.escape < Math.min(2 * HZ, s.rewards * 17)) s.escape++;
  if (s.goal > 0 && --s.goal === 0) event(s, 'miss', 'Gol fırsatı kaçtı.');
  for (const a of inputs) if (ACTIONS.includes(a)) action(s, a);
  if (s.jump > 0 || s.vy > 0) {
    s.jump = Math.max(0, s.jump + s.vy / HZ);
    s.vy -= 23 / HZ;
    if (s.jump === 0) {
      s.vy = 0;
      s.lastLand = s.tick;
    }
  }
  const flying = s.jet > 0;
  s.speed = runningSpeed(s, s.dist) * (flying ? 3 : 1);
  const old = s.dist;
  s.dist += s.speed / HZ;
  if (boost(s) > 1) s.bonus += (Math.floor(s.dist * 2) - Math.floor(old * 2)) * (boost(s) - 1);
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
  if (flying && --s.jet === 0) {
    s.lastLand = s.tick;
    s.landing = HZ;
    s.nextJet = s.dist + 690;
    s.nextBoard = Math.max(s.nextBoard, s.dist + 105);
    event(s, 'land', 'İniş tamam • 1 sn koruma');
  }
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
export function replay(seed, log, finishTick, { map = 0, player = 5, rules = 71 } = {}) {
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
  const state = createRun(seed, { map, player, rules });
  let i = 0;
  while (state.tick < finishTick && !state.ended) {
    const inputs = [];
    while (i < log.length && log[i][0] === state.tick + 1) inputs.push(log[i++][1]);
    step(state, inputs);
  }
  if (!state.ended || state.tick !== finishTick || i !== log.length) throw Error('Koşu tamamlanmadı');
  return state;
}
