import {
  createRun,
  step,
  PLAYERS,
  TEAMS,
  MAPS,
  route,
  shotPosition,
  multiplier,
  HZ,
  shotWindow,
  objective,
  pursuit,
  CUP_DISTANCE
} from './core.mjs?v=60';
import {
  loadProfile,
  persist,
  complete,
  weekly,
  today,
  claim,
  equip,
  MISSION_DATA,
  OUTFITS,
  teamName
} from './profile.mjs?v=60';
import { createView } from './render.mjs?v=60';
import { MatchAudio } from './audio.mjs?v=60';
import * as cloud from './cloud.mjs?v=60';

const $ = (id) => document.getElementById(id);
const p = loadProfile(),
  audio = new MatchAudio(p.settings);
p.settings.cloud ??= true;
let selected = p.selected,
  s = null,
  state = 'menu',
  acc = 0,
  last = performance.now(),
  runLog = [],
  queue = [],
  cinemaStart = 0,
  toastUntil = 0,
  activeRun = null,
  starting = false,
  finishedId = null;
let view,
  period = 'all',
  readNumber = 0,
  onlineAvailable = null;
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const display = (id, visible) => ($(id).hidden = !visible);
const number = (n) => Math.floor(n).toLocaleString('tr-TR');
const node = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
PLAYERS.forEach((pl, i) => {
  const btn = node('button', undefined, 'head');
  const t = TEAMS[pl.team];
  btn.setAttribute('aria-label', pl.name);
  btn.title = pl.name;
  btn.append(node('span', pl.number, 'kit-number'));
  btn.setAttribute('data-team', pl.team);
  btn.style.setProperty('--kit', t.primary);
  btn.style.setProperty('--trim', t.secondary);
  btn.onclick = () => choose(i - selected);
  $('squad').append(btn);
});
function theme() {
  const pl = PLAYERS[selected],
    t = TEAMS[pl.team],
    css = document.documentElement.style;
  css.setProperty('--team', pl.team === 1 ? '#ff5543' : t.primary);
  css.setProperty('--team2', t.secondary);
  css.setProperty('--button-ink', '#080e1e');
  $('player-name').textContent = pl.name;
  $('team-name').textContent = t.name;
  $('player-number').textContent = pl.number;

  $('portrait').setAttribute('aria-label', pl.name + ' temsili futbolcu portresi');
  [...$('squad').children].forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === selected)));
  p.selected = selected;
  persist(p);
}
function choose(d) {
  if (starting) return;
  selected = (selected + d + PLAYERS.length) % PLAYERS.length;
  theme();
}
function rankRow(parent, name, score, sub) {
  const r = node('div', undefined, 'rank-row'),
    a = node('div'),
    b = node('b', number(score));
  a.append(node('span', name));
  if (sub) a.append(node('div', sub, 'hint'));
  r.append(a, b);
  parent.append(r);
}
function teamRows(el, values) {
  el.replaceChildren();
  const max = Math.max(1, ...values);
  TEAMS.forEach((t, i) => {
    const row = node('div', undefined, 'team-row'),
      bar = node('div', undefined, 'bar'),
      fill = node('div', undefined, 'fill');
    fill.style.width = (100 * values[i]) / max + '%';
    fill.style.background = t.primary;
    bar.append(fill);
    row.append(node('span', t.name), bar, node('b', number(values[i])));
    el.append(row);
  });
}
function showVoice() {
  const muted = !p.settings.sound && !p.settings.commentary && !p.settings.music;
  $('mute').firstElementChild.className = muted ? 'icon-volume-x' : 'icon-volume-2';
  $('mute').setAttribute('aria-label', muted ? 'Sesi aç' : 'Sesi kapat');
}
function connection(status = onlineAvailable) {
  onlineAvailable = status;
  const on = p.settings.cloud;
  $('network').textContent = on
    ? status === null
      ? 'Bağlanıyor…'
      : status
        ? 'Çevrimiçi'
        : 'Bağlantı yok'
    : 'Yerel';
  $('online').dataset.off = String(!on || status === false);
  $('online').firstElementChild.className = on && status !== false ? 'icon-globe' : 'icon-cloud-off';
  $('privacy').textContent = on
    ? 'Adın, takımın ve skorun herkese açık.'
    : 'Skor yalnızca bu cihazda tutulur.';
}
function menuData() {
  $('cup-count').textContent = number(p.cups) + ' kupa';
  $('cup-total').textContent = 'Kazandığın kupa sayısı · ' + number(p.cups);
  $('best').textContent = number(p.best);
  $('wallet').textContent = number(p.wallet);
  const d = today(p);
  $('mission-list').replaceChildren();
  display(
    'reward-dot',
    MISSION_DATA.some((m) => d[m.key] >= m.target && !d.claimed.includes(m.key))
  );
  for (const m of MISSION_DATA) {
    const row = node('div', undefined, 'item-row'),
      info = node('div'),
      button = node('button', d.claimed.includes(m.key) ? 'Alındı' : '+' + m.reward + ' ⚽');
    info.append(node('strong', m.label), node('small', Math.min(m.target, d[m.key]) + ' / ' + m.target));
    button.disabled = d[m.key] < m.target || d.claimed.includes(m.key);
    button.onclick = () => {
      claim(p, m.key);
      menuData();
    };
    row.append(info, button);
    $('mission-list').append(row);
  }
  $('shop-wallet').textContent = 'Bakiye: ' + number(p.wallet) + ' futbol topu';
  $('shop-list').replaceChildren();
  for (const o of OUTFITS) {
    const row = node('div', undefined, 'item-row'),
      info = node('div'),
      unlocked = p.unlocked.includes(o.id),
      button = node(
        'button',
        p.outfit === o.id ? 'Seçili' : unlocked ? 'Giy' : o.cup ? 'Kupa kazan' : o.cost + ' ⚽'
      );
    info.append(
      node('strong', o.name),
      node('small', unlocked ? 'Açık' : o.cup ? 'İstanbul Kupası ödülü' : 'Toplarla aç')
    );
    button.disabled = p.outfit === o.id || (!unlocked && (o.cup || p.wallet < o.cost));
    button.onclick = () => {
      equip(p, o.id);
      menuData();
      theme();
    };
    row.append(info, button);
    $('shop-list').append(row);
  }
  $('renderer-info').textContent =
    (view?.mode || '3D otomatik') + ' · Spiker sesi cihazın Türkçe seslerine bağlıdır.';
  showVoice();
  connection();
}
function drawRows(rows, personal = false) {
  $('ranks').replaceChildren();
  if (!rows.length) $('ranks').append(node('p', 'Henüz kayıtlı skor yok. İlk koşunu tamamla!', 'hint'));
  rows.forEach((r, i) => {
    const text = personal
      ? teamName(r.team) + ' · ' + new Date(r.started).toLocaleDateString('tr-TR')
      : teamName(r.team);
    rankRow($('ranks'), personal ? r.name : i + 1 + '. ' + r.name, r.score, text);
  });
}
async function scores(probe = false) {
  const id = ++readNumber;
  const label = $('league-label');
  if (!probe) {
    for (const el of document.querySelectorAll('[data-period]'))
      el.setAttribute('aria-pressed', String(period === el.dataset.period));
    $('ranks').replaceChildren();
    $('teams').replaceChildren();
    if (period === 'local') {
      label.textContent = 'Bu cihazdaki rekorlar ve haftalık takım puanları';
      teamRows($('teams'), weekly(p));
      drawRows(p.ranks);
      return;
    }
    label.textContent = 'Skorlar yükleniyor…';
  }
  try {
    const mine = !probe && period === 'mine';
    const data = mine ? await cloud.profile() : await cloud.table(probe ? 'all' : period);
    if (id !== readNumber) return;
    connection(true);
    if (probe) return;
    if (mine) {
      if (data.best > p.best) {
        p.best = data.best;
        persist(p);
        $('best').textContent = number(p.best);
      }
      label.textContent = 'Çevrimiçi rekorun ' + number(data.best) + ' · Son 10 koşu';
      drawRows(data.recent, true);
    } else {
      label.textContent =
        period === 'all'
          ? 'Her takımdaki en iyi koşular'
          : 'Hafta başlangıcı ' + data.week.split('-').reverse().join('.');
      teamRows($('teams'), data.teams);
      drawRows(data.rows);
    }
  } catch {
    if (id !== readNumber) return;
    connection(false);
    if (!probe) label.textContent = 'Sunucuya ulaşılamadı. Tekrar dene veya Cihaz sekmesini aç.';
  }
}
function openPanel(tab) {
  if (starting) return;
  for (const panel of document.querySelectorAll('.panel')) panel.hidden = panel.id !== tab;
  $('drawer').showModal();
  $('drawer').scrollTop = 0;
  if (tab === 'league') {
    if (!p.settings.cloud) period = 'local';
    scores();
  }
}
for (const btn of document.querySelectorAll('[data-tab]')) btn.onclick = () => openPanel(btn.dataset.tab);
$('close').onclick = () => $('drawer').close();
$('drawer').addEventListener('click', (e) => {
  if (e.target === $('drawer')) $('drawer').close();
});
$('drawer').addEventListener('close', () => {
  $('restore-key').type = 'password';
  $('restore-key').value = '';
  $('restore-info').textContent = '';
});
for (const btn of document.querySelectorAll('[data-period]'))
  btn.onclick = () => {
    period = btn.dataset.period;
    scores();
  };
$('refresh').onclick = () => scores();
$('copy-key').onclick = async () => {
  try {
    await navigator.clipboard.writeText(cloud.getCode());
    $('restore-info').textContent = 'Oyuncu kodun kopyalandı.';
  } catch {
    $('restore-key').type = 'text';
    $('restore-key').value = cloud.getCode();
    $('restore-key').select();
    $('restore-info').textContent = 'Seçili kodu kopyala ve gizli tut.';
  }
};
$('restore').onclick = async () => {
  const value = $('restore-key').value.trim();
  $('restore-info').textContent = 'Skorlar kontrol ediliyor…';
  try {
    const data = await cloud.profile(value);
    if (!data.recent.length) throw Error();
    if (
      cloud.getCode() !== value &&
      !confirm('Bu cihazda diğer oyuncu koduna geçilsin mi? Önceki koda dönmek için o kodun kopyası gerekir.')
    ) {
      $('restore-info').textContent = 'Aktarım iptal edildi.';
      return;
    }
    cloud.restoreKey(value);
    p.name = data.recent[0].name;
    $('username').value = p.name;
    p.best = Math.max(p.best, data.best);
    p.settings.cloud = true;
    $('cloud').checked = true;
    persist(p);
    connection(true);
    menuData();
    $('restore-key').value = '';
    $('restore-info').textContent = 'Kayıtlar bağlandı. Çevrimiçi rekorun ' + number(data.best) + '.';
  } catch {
    $('restore-info').textContent = 'Kayıt bulunamadı. Kodu ve bağlantını kontrol et.';
  }
};
$('username').value = p.name;
$('username').addEventListener('change', () => {
  p.name = $('username').value.trim().slice(0, 20);
  persist(p);
});
$('prev').onclick = () => choose(-1);
$('next').onclick = () => choose(1);
let portraitX = null;
$('stage').addEventListener('pointerdown', (e) => {
  if (!e.target.closest('button')) {
    portraitX = e.clientX;
    $('stage').setPointerCapture(e.pointerId);
  }
});
$('stage').addEventListener('pointercancel', () => (portraitX = null));
$('stage').addEventListener('pointerup', (e) => {
  if (portraitX !== null && Math.abs(e.clientX - portraitX) > 25) choose(e.clientX < portraitX ? 1 : -1);
  portraitX = null;
});
for (const key of ['quality', 'music', 'sound', 'commentary', 'map', 'cloud']) {
  const el = $(key);
  if (el.type === 'checkbox') el.checked = p.settings[key];
  else el.value = p.settings[key];
  el.onchange = () => {
    p.settings[key] = el.type === 'checkbox' ? el.checked : key === 'map' ? Number(el.value) : el.value;
    if (key === 'quality') view?.quality(el.value);
    if (key === 'cloud' && el.checked) {
      period = 'all';
      sync();
      scores(true);
    }
    persist(p);
    menuData();
  };
}
$('mute').onclick = () => {
  const on = !p.settings.sound && !p.settings.commentary && !p.settings.music;
  p.settings.sound = p.settings.commentary = p.settings.music = on;
  $('sound').checked = $('commentary').checked = $('music').checked = on;
  audio.cancel();
  showVoice();
  persist(p);
};
const target = Number(new URLSearchParams(location.search).get('challenge'));
const challengeTarget = Number.isFinite(target) && target > 0 && target <= 1000000 ? Math.floor(target) : 0;
if (challengeTarget) {
  display('challenge-target', true);
  $('challenge-target').textContent = 'Arkadaşının hedefi ' + number(challengeTarget) + ' puan';
}
let passed = false;
async function start() {
  if (starting || !['menu', 'over'].includes(state) || $('drawer').open) return;
  starting = true;
  audio.unlock();
  p.name = $('username')
    .value.trim()
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .slice(0, 20);
  persist(p);
  $('username').value = p.name;
  $('start-label').textContent = 'HAZIRLANIYOR…';
  $('entry').setAttribute('aria-busy', 'true');
  for (const el of document.querySelectorAll('#menu button, #username, #over button')) el.disabled = true;
  if (state === 'over') $('submit-status').textContent = 'Yeni koşu hazırlanıyor…';
  activeRun = null;
  finishedId = null;
  passed = false;
  const init = p.settings.cloud ? cloud.join(p.name || 'Misafir', selected).catch(() => null) : null;
  view.init();
  activeRun = await init;
  if (p.settings.cloud) connection(Boolean(activeRun));
  $('start-label').textContent = 'KOŞUYA BAŞLA';
  $('entry').removeAttribute('aria-busy');
  for (const el of document.querySelectorAll('#menu button, #username, #over button')) el.disabled = false;
  menuData();
  s = createRun(activeRun?.seed ?? seed(), { map: p.settings.map });
  runLog = [];
  queue = [];
  acc = 0;
  state = 'run';
  starting = false;
  last = performance.now();
  display('menu', false);
  display('over', false);
  display('red', false);
  display('paused', false);
  display('hud', true);
  $('submit-status').textContent = '';
  $('toast').textContent = !activeRun && p.settings.cloud ? 'Bağlantı yok · Yerel koşu' : '';
  toastUntil = performance.now() + 2400;
  audio.start(PLAYERS[selected].team);
  audio.speak('Maç başladı!', true);
  updateHUD();
  if (document.hidden) pause();
}
function input(a) {
  if (state !== 'run') return;
  if (queue.length < 2) queue.push(a);
}
function updateHUD() {
  $('score').textContent = number(s.score);
  $('distance').textContent = number(s.dist) + ' m';
  $('coins').textContent = number(s.coins);

  const chase = pursuit(s),
    cup = objective(s);
  $('cards').textContent = chase
    ? 'Takip · ' + Math.ceil(chase.duration - chase.age) + ' sn'
    : s.yellow
      ? 'Sarı kart'
      : 'Kart yok';
  $('cards').classList.toggle('caution', !!s.yellow);
  $('current-round').textContent = cup.round;
  $('cup-target').textContent = cup.remaining + ' m kaldı  ·  ' + cup.goals + '/' + cup.needed + ' gol';
  $('meters').style.transform = 'scaleX(' + cup.meters / CUP_DISTANCE + ')';
  const margin = shotWindow(s) * 100;
  $('zone').style.width = 2 * margin + '%';
  $('zone').style.left = 50 - margin + '%';
  $('combo').textContent = 'x' + multiplier(s) + ' • ' + s.combo;
  $('power').textContent = [
    s.shield ? 'VAR' : '',
    s.magnet ? '🧲 ' + Math.ceil(s.magnet / HZ) + 's' : '',
    s.turbo ? '⚡ ' + Math.ceil(s.turbo / HZ) + 's' : ''
  ]
    .filter(Boolean)
    .join(' · ');
  $('location').textContent = MAPS[route(s)];
  display('shot', s.goal > 0);
  $('shot-needle').style.left = shotPosition(s) * 100 + '%';
  $('action').textContent =
    s.goal > 0 ? 'ŞUT' : s.cooldown > 0 ? 'ÇALIM ' + Math.ceil(s.cooldown / HZ) + 's' : 'ÇALIM';
  if (challengeTarget && s.score >= challengeTarget && !passed) {
    passed = true;
    $('toast').textContent = 'Meydan okuma geçildi!';
    toastUntil = performance.now() + 1300;
  }
}
function showMenu() {
  state = 'menu';
  audio.cancel();
  s = null;
  queue = [];
  display('menu', true);
  display('hud', false);
  display('red', false);
  display('paused', false);
  display('over', false);
  menuData();
  theme();
  if (p.settings.cloud) scores(true);
}
function pause() {
  if (state !== 'run') return;
  state = 'paused';
  queue = [];
  acc = 0;
  audio.stop();
  display('paused', true);
}
function resume() {
  if (state !== 'paused') return;
  audio.unlock();
  audio.start(PLAYERS[selected].team);
  state = 'run';
  last = performance.now();
  acc = 0;
  display('paused', false);
}
function finish(now) {
  state = 'cinema';
  cinemaStart = now;
  audio.stop();
  const localSaved = complete(p, s, p.name || 'Misafir', PLAYERS[selected].team);
  display('hud', false);
  $('cup-result').textContent = s.cups
    ? s.cups + ' kupa · +' + s.cups * 60 + ' top · Şampiyon forması açık'
    : 'Kupa hedefi · ' +
      number(s.dist % CUP_DISTANCE) +
      ' / 1.200 m · ' +
      objective(s).goals +
      '/' +
      objective(s).needed +
      ' gol';
  $('red-title').textContent = s.reason === 'red' ? 'VAR / KIRMIZI KART' : 'MAÇ SONU';
  $('red-text').textContent = s.reason === 'red' ? 'Hakem kırmızı kart gösterdi!' : 'Süre doldu!';
  display('red', true);
  $('over-label').textContent = s.reason === 'red' ? 'KIRMIZI KART' : 'MAÇ SONU';
  $('result').textContent = number(s.score) + ' PUAN';
  $('record').textContent = 'Rekor: ' + number(p.best) + ' • ' + number(s.dist) + ' m';
  $('breakdown').textContent =
    s.coins + ' ⚽ Top • ' + s.dribbles + ' Çalım • ' + s.goals + ' Gol • x' + s.bestCombo + ' Seri';
  if (challengeTarget)
    $('breakdown').textContent +=
      ' • ' + (s.score >= challengeTarget ? 'Meydan okuma kazanıldı!' : 'Hedef: ' + number(challengeTarget));
  if (activeRun) {
    finishedId = activeRun.id;
    const item = cloud.remember(activeRun, runLog, s.tick);
    activeRun = null;
    $('submit-status').textContent = 'Skor kaydediliyor…';
    cloud.upload(item).then((result) => receipt(item.id, result));
  } else
    $('submit-status').textContent = localSaved
      ? 'Yalnızca bu cihaza kaydedildi.'
      : 'Cihaz kaydı yapılamadı.';
}
function receipt(id, result) {
  if (id !== finishedId || !['over', 'cinema'].includes(state)) return;
  if (result.pending)
    $('submit-status').textContent = 'Bağlantı bekleniyor. Kayıt otomatik yeniden denenecek.';
  else if (result.expired || result.rejected)
    $('submit-status').textContent = 'Koşu çevrimiçi doğrulanamadı.';
  else $('submit-status').textContent = 'Çevrimiçi kaydedildi · ' + number(result.score) + ' puan';
}
function sync() {
  if (p.settings.cloud && navigator.onLine !== false) cloud.retryUploads(receipt);
}
addEventListener('online', () => {
  sync();
  if (state === 'menu' && p.settings.cloud) scores(true);
});
addEventListener('offline', () => connection(false));
setInterval(() => {
  if (document.hidden || state === 'run') return;
  sync();
  if ($('drawer').open && !$('league').hidden && period !== 'local') scores();
}, 30000);
let lastPreview = -Infinity;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
function loop(now) {
  if (
    state === 'menu' &&
    !document.hidden &&
    !$('drawer').open &&
    now - lastPreview > (reduced.matches ? 240 : 1000 / 28)
  ) {
    view.preview(reduced.matches ? 0 : now / 1000, selected, p.outfit);
    lastPreview = now;
  }
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (state === 'run') {
    acc += dt;
    while (acc >= 1 / HZ && state === 'run') {
      const actions = queue.splice(0, 2);
      for (const a of actions) runLog.push([s.tick + 1, a]);
      step(s, actions);
      acc -= 1 / HZ;
      for (const e of s.events) {
        audio.event(e);
        if (e.text) {
          $('toast').textContent = e.text;
          toastUntil = now + 1300;
        }
      }
      if (s.ended) {
        updateHUD();
        finish(now);
        break;
      }
    }
    if (state === 'run') {
      updateHUD();
      if (now >= toastUntil) $('toast').textContent = '';
    }
  }
  if (state === 'cinema') {
    view.draw(s, selected, p.outfit, s.reason === 'red' ? Math.min(1, (now - cinemaStart) / 1400 + 0.01) : 0);
    if (now - cinemaStart >= 2300) {
      state = 'over';
      display('red', false);
      display('hud', false);
      display('over', true);
    }
  } else if (state === 'run') view.draw(s, selected, p.outfit);
  requestAnimationFrame(loop);
}
$('entry').onsubmit = (e) => {
  e.preventDefault();
  start();
};
$('retry').onclick = start;
$('back').onclick = showMenu;
$('pause').onclick = pause;
$('resume').onclick = resume;
$('quit').onclick = showMenu;
for (const a of ['left', 'right', 'jump', 'action'])
  $(a).addEventListener('pointerdown', (e) => {
    e.preventDefault();
    input(a);
  });
const keymap = {
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
  ArrowUp: 'jump',
  w: 'jump',
  ' ': 'jump',
  e: 'action',
  Enter: 'action'
};
addEventListener('keydown', (e) => {
  if (state === 'run' && e.key === 'Escape') {
    pause();
    return;
  }
  if (state === 'paused' && e.key === 'Escape') {
    resume();
    return;
  }
  if (state === 'run' && keymap[e.key] && !e.repeat) {
    e.preventDefault();
    input(keymap[e.key]);
  }
});
const canvas = $('game');
let startTouch = null;
canvas.addEventListener('pointerdown', (e) => {
  startTouch = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointercancel', () => (startTouch = null));
canvas.addEventListener('pointerup', (e) => {
  if (!startTouch) return;
  const dx = e.clientX - startTouch.x,
    dy = e.clientY - startTouch.y;
  startTouch = null;
  if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) input(dx > 0 ? 'right' : 'left');
  else if (dy < -24) input('jump');
  else if (Math.abs(dx) < 16 && Math.abs(dy) < 16) input('action');
});
addEventListener('resize', () => {
  view?.resize();
  if (state === 'over' || state === 'paused') view.draw(s, selected, p.outfit);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
function storyBlob() {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1920;
  const g = c.getContext('2d'),
    t = TEAMS[PLAYERS[selected].team];
  const bg = g.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#071619');
  bg.addColorStop(0.62, t.secondary);
  bg.addColorStop(1, '#071619');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1080, 1920);
  g.strokeStyle = t.primary;
  g.lineWidth = 8;
  g.strokeRect(45, 45, 990, 1830);
  g.strokeStyle = '#ffffff28';
  g.lineWidth = 3;
  g.strokeRect(85, 700, 910, 760);
  g.beginPath();
  g.arc(540, 1080, 240, 0, Math.PI * 2);
  g.stroke();
  const text = (v, y, size, color = '#fff', weight = '900') => {
    g.font = weight + ' ' + size + 'px Arial';
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(v, 540, y, 910);
  };
  text('KESITCIMZ', 180, 44, t.primary);
  text('ISTANBUL RUN', 350, 100);
  text('DERBİ DEVRİMİ', 440, 44, t.primary);
  text(PLAYERS[selected].name, 600, 60);
  text(t.name, 666, 46, t.primary);
  text(number(s.score), 1030, 165);
  text('PUAN', 1145, 52, t.primary);
  text(p.name || 'Misafir', 1280, 66);
  text(number(s.dist) + ' m  •  ' + s.coins + ' TOP', 1430, 43);
  text(s.goals + ' GOL  •  ' + s.dribbles + ' ÇALIM', 1510, 43);
  text('REKORUMU GEÇ!', 1740, 58, t.primary);
  text('KESITCIMZ  /  V6.0', 1820, 28, '#c2d1d2');
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
$('share').onclick = async () => {
  if (!s) return;
  try {
    const blob = await storyBlob();
    if (!blob) return;
    const file = new File([blob], 'istanbul-run-skor.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'ISTANBUL RUN' });
    } else {
      const url = URL.createObjectURL(blob),
        a = node('a');
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  } catch (e) {
    if (e.name !== 'AbortError') $('submit-status').textContent = 'Skor kartı paylaşılamadı.';
  }
};
$('challenge').onclick = async () => {
  if (!s) return;
  const url = new URL(location.href);
  url.search = '';
  url.searchParams.set('challenge', s.score);
  const text = 'ISTANBUL RUN • ' + number(s.score) + ' puanımı geç!';
  try {
    if (navigator.share) await navigator.share({ title: 'KESITCIMZ', text, url: url.href });
    else {
      await navigator.clipboard.writeText(text + ' ' + url.href);
      $('submit-status').textContent = 'Meydan okuma bağlantısı kopyalandı.';
    }
  } catch (e) {
    if (e.name !== 'AbortError') $('submit-status').textContent = 'Bağlantı paylaşılamadı.';
  }
};
view = createView($('game'), p.settings.quality, $('portrait'));
theme();
menuData();
sync();
if (p.settings.cloud) scores(true);
requestAnimationFrame(loop);
