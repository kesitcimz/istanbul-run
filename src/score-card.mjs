import { PLAYERS, TEAMS, MAPS, route, objective } from './core.mjs?v=700';

const fmt = (n) => Math.floor(n).toLocaleString('tr-TR');
// Snapshot the finished run. The wallet, personal best and online team total are separate values.
export function scoreCardData(run, name, team) {
  const player = name?.trim() || 'Misafir';
  const key = player.normalize('NFC').replace(/^@/, '').toLowerCase().replace(/i\u0307/g, 'i');
  const red = run.reason === 'red';
  return {
    player,
    test: key === 'gemini-test' || key === 'misafir' || key === 'guest',
    team: TEAMS[team]?.short,
    route: MAPS[route(run)] + ' • ' + objective(run).round,
    score: fmt(run.score),
    distance: fmt(run.dist) + ' m',
    goals: fmt(run.goals),
    balls: fmt(run.coins),
    red,
    reason: run.reason === 'push' ? 'Hakem itti' : red ? 'İkinci çarpışma' : 'Süre doldu',
    card: run.reason === 'push' ? 'HAKEM MÜDAHALESİ' : red ? 'VAR / KIRMIZI KART' : 'MAÇ SONU',
    hook: 'Bu skoru geçebilecek misin?'
  };
}

export function scoreSnapshot(s, username, selected, club=PLAYERS[selected].team) {
  const player = PLAYERS[selected];
  return {
    fields: scoreCardData(s, username, club),
    player, selected, team: TEAMS[club],
    score: s.score, dribbles: s.dribbles, cups: s.cups
  };
}

export function challengeUrl(base, score) {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set('v', '6.5');
  url.searchParams.set('challenge', String(score));
  return url.href;
}

export function readChallenge(query) {
  const score = new URLSearchParams(query).get('challenge');
  return /^\d{1,7}$/.test(score) && Number(score) <= 1000000 ? Number(score) : 0;
}

// Keep all text and the portrait inside the 264px / 288px story safe margins.
export function fillScoreCard(canvas, run, faces, coachPortrait) {
  const fields = run.fields;
  canvas.width = 1080;
  canvas.height = 1920;
  const g = canvas.getContext('2d');
  const white = '#f6f9ff', muted = '#b8cbe0', cyan = '#4fe2f1', gold = '#ffc535';
  const label = (str, x, y, size, color = white, width = 914, weight = 800, align = 'center') => {
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.font = weight + ' ' + size + 'px system-ui, Arial, sans-serif';
    g.fillText(str, x, y, width);
  };
  function box(x, y, w, h, r, fill, edge = '#ffffff28') {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = edge;
    g.stroke();
  }
  function glow(x, y, r, color) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#00000000');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1080, 1920);
  }
  g.fillStyle = '#080f19';
  g.fillRect(0, 0, 1080, 1920);
  glow(510, 350, 940, '#184456');
  glow(918, 1515, 607, run.team.primary + '24');
  g.fillStyle = '#ffffff0e';
  for (let i = 0; i < 1920; i += 88) {
    g.fillRect(i, 0, 2, 1920);
    g.fillRect(0, i, 1080, 2);
  }
  // Suspension bridge and hangers.
  g.strokeStyle = '#4db2bf6e';
  g.fillStyle = g.strokeStyle;
  g.fillRect(0, 738, 1080, 10);
  for (const x of [159, 913]) g.fillRect(x, 575, 8, 191);
  g.beginPath();
  for (let x = 0; x <= 1080; x++) {
    const dx = Math.abs(x - 540);
    const y = dx < 377 ? 721 - 132 * (dx / 377) ** 2 : 589 + 97 * Math.sin((dx - 377) / 105);
    g.lineTo(x, y);
    if (x % 42 === 0) g.fillRect(x, y, 2, 738 - y);
  }
  g.lineWidth = 4;
  g.stroke();
  box(76, 267, 268, 65, 34, '#ffffff0e');
  label('KESITCIMZ', 210, 300, 29, white, 237);
  if (fields.test) {
    box(389, 267, 302, 65, 34, '#ffc53518', '#ffc53599');
    label('TEST KOŞUSU', 540, 300, 28, gold, 270);
  }
  label('V6.5', 1003, 300, 29, muted, 135, 800, 'right');
  label(fields.route, 540, 402, 29, cyan);
  label('ISTANBUL RUN', 540, 492, 93, white, 925, 950);
  box(165, 574, 750, 151, 77, '#101c2b', run.team.primary + 'ac');
  if (run.player.coach && coachPortrait?.width) {
    const w = coachPortrait.width;
    g.drawImage(coachPortrait, w * .375, 0, w * .235, w * .235, 167, 555, 167, 167);
  } else if (run.selected>=7 && document.getElementById('star-'+run.selected)?.naturalWidth){
    const src=document.getElementById('star-'+run.selected);
    g.save();g.beginPath();g.arc(250,636,76,0,Math.PI*2);g.clip();g.drawImage(src,167,555,167,167);g.restore();
  } else if (!run.player.coach && faces?.width) {
    const size = faces.width / 3;
    g.drawImage(faces, run.selected % 3 * size, Math.floor(run.selected / 3) * size, size, size,
      167, 555, 167, 167);
  }
  label(fields.player, 608, 624, 45, white, 518);
  label(run.player.name + '  •  ' + run.team.name, 608, 677, 29, muted, 518, 600);
  box(76, 793, 928, 639, 52, '#101b2af5');
  label('T O P L A M   S K O R', 540, 859, 26, muted, 790, 600);
  label(fields.score, 540, 968, 157, gold, 804, 900);
  const metrics = [['MESAFE', fields.distance], ['GOL', fields.goals], ['TOP', fields.balls]];
  metrics.forEach(([key, value], i) => {
    const x = 128 + i * 283;
    box(x, 1062, 258, 135, 28, '#ffffff09');
    label(key, x + 129, 1103, 24, muted);
    label(value, x + 129, 1155, 42, white, 231);
  });
  label(fmt(run.dribbles) + ' çalım     •     ' + fmt(run.cups) + ' kupa', 540, 1244, 30, muted);
  box(128, 1291, 824, 90, 27, fields.red ? '#ff53541c' : '#47ffe012', fields.red ? '#ff979776' : '#47ffe057');
  label(fields.reason, 159, 1336, 28, white, 330, 700, 'left');
  label(fields.card, 921, 1336, 28, fields.red ? '#ffaaaa' : cyan, 380, 800, 'right');
  label(fields.hook, 540, 1525, 38);
  label('kesitcimz.github.io/istanbul-run', 540, 1591, 28, muted, 904, 500);
  return canvas;
}

export function prepareShare(run, base, png) {
  const score = fmt(run.score);
  const data = {
    title: 'ISTANBUL RUN • KESITCIMZ',
    text: run.player.name + ' ile ' + score + ' puan yaptım. Bu skoru geçebilir misin?',
    url: challengeUrl(base, run.score)
  };
  if (png && typeof File === 'function') {
    const file = new File([png], 'istanbul-run-skor.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file], ...data })) data.files = [file];
  }
  return data;
}
