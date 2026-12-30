import {market,equipped} from './store.mjs?v=710';
import { mountAdmin } from './admin-panel.mjs?v=710';
import { mountPenalty } from './penalty.mjs?v=710';
import {
  createRun,
  step,
  PLAYERS,
  SPECIALS,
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
} from './core.mjs?v=710';
import {
  loadProfile,
  persist,
  complete,
  weekly,
  equip,
  OUTFITS,
  teamName
} from './profile.mjs?v=710';
import { missionUI } from './mission-ui.mjs?v=710';
import { createView } from './render.mjs?v=710';
import { MatchAudio } from './audio.mjs?v=710';
import { broadcast } from './broadcast.mjs?v=710';
import * as cloud from './cloud.mjs?v=710';

import { fillScoreCard, scoreSnapshot, readChallenge, prepareShare, challengeUrl } from './score-card.mjs?v=710';

const $ = (id) => document.getElementById(id);
const live = broadcast($);
const strikeTip = 'Engelin önünde zıpla, ilk yarım saniye içinde aşağı kaydır. Temasa 0,30 saniye kala direkten dönen şut 125 puan getirir. Son 0,14 saniyede doksana atarsan 350 puan ve bir gol kazanırsın. Her iki puan da o anki çarpanınla çarpılır.';
const tips = [
  strikeTip,
  'Deprem hazırken engele koş. Engeli yıkıp bonusları üç şeride dağıtırsın. Güç 6 saniyede yenilenir. Turbo sırasında beklemeden engelleri yıkarsın.',
  'Yorulma göstergesi 9 saniyede dolar. Yarıda ×2, dolunca 4 saniye boyunca ×4 puan kazanırsın. Hız artar, daha yükseğe zıplaman ve çalım ile şutu daha hassas zamanlaman gerekir.',
  'Maske ilk darbede veya 6 saniye sonra çatlar. 3 saniye boyunca en yüksek hızla koşar, ×4 puan kazanırsın. Şeridi biraz erken değiştir. Bu sırada maske seni korumaz. 12 saniye sonra kalkan geri gelir.',
  strikeTip + ' Turbo aldığında roket sesini dinle.',
  'Klasik koşu. Topları topla, rakiplere çalım at ve 90+4’te gol ara.',
  'Okan Buruk ile koş. İkinci korumasız çarpışmada hakem seni belinden iter ve maç sona erer.'
];
const p = loadProfile(),
  audio = new MatchAudio(p.settings);
p.settings.cloud ??= true;
p.settings.telemetry = p.settings.telemetry === true;
const missions = missionUI(p, audio, menuData);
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
const club=()=>p.gear?.kit??PLAYERS[selected].team;
const showMarket=market(p,()=>{theme();menuData()});
PLAYERS.forEach((pl, i) => {
  const btn = node('button', undefined, 'head');
  const t = TEAMS[pl.team];
  if(i>=7){const image=new Image();image.id='star-'+i;image.className='star';image.src='./assets/star'+i+'.webp';image.alt='';btn.append(image)}
  if (pl.coach) btn.classList.add('coach');
  btn.setAttribute('aria-label', pl.name);
  btn.title = pl.name;
  btn.style.setProperty('--col', (i % 3) * 50 + '%');
  btn.style.setProperty('--row', Math.floor(i / 3) * 100 + '%');
  btn.append(node('span', pl.number, 'kit-number'));
  btn.setAttribute('data-team', pl.team);
  btn.style.setProperty('--kit', t.primary);
  btn.style.setProperty('--trim', t.secondary);
  btn.onclick = () => choose(i - selected);
  $('squad').append(btn);
});
function theme() {
  const pl = PLAYERS[selected],
    t = TEAMS[club()],
    css = document.documentElement.style;
  css.setProperty('--team', club() === 1 ? '#ff5543' : t.primary);
  css.setProperty('--team2', t.secondary);
  css.setProperty('--button-ink', '#080e1e');
  $('player-name').textContent = pl.menu || pl.name.toUpperCase();
  $('team-name').textContent = t.name;
  $('player-number').textContent = pl.coach ? '' : pl.number;
  $('move-name').textContent = SPECIALS[selected] || 'Klasik koşu';
  $('signature').textContent = pl.name + ' · ' + $('move-name').textContent;
  $('play-tip').textContent = tips[selected]||tips[5];

  $('portrait').setAttribute('aria-label', pl.name + ' • 3D chibi futbolcu');
  [...$('squad').children].forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === selected)));
  const squad=$('squad'), active=squad.children[selected];
  squad.scrollLeft=active.offsetLeft-squad.clientWidth/2+active.offsetWidth/2;
  p.selected = selected;
  persist(p);
}
function choose(d) {
  if (starting) return;
  selected = (selected + d + PLAYERS.length) % PLAYERS.length;
  theme();
}
function rankRow(parent, name, score, sub, verified = false) {
  const r = node('div', undefined, 'rank-row'),
    a = node('div'),
    b = node('b', number(score));
  const label = node('span', name);
  if (verified) {
    const check = node('span', '✓', 'rank-verified');
    check.setAttribute('role', 'img');
    check.setAttribute('aria-label', 'Yönetici onaylı kayıt');
    check.title = 'Yönetici onaylı kayıt';
    label.append(check);
  }
  a.append(label);
  if (sub) a.append(node('div', sub, 'hint'));
  r.append(a, b);
  parent.append(r);
}
function teamRows(el, values) {
  el.replaceChildren();
  values=TEAMS.map((_,i)=>Number(values[i])||0);const max = Math.max(1, ...values);
  TEAMS.map((t,i)=>({t,i})).sort((a,b)=>values[b.i]-values[a.i]).forEach(({t,i},place) => {
    const row = node('div', undefined, 'team-row'),
      bar = node('div', undefined, 'bar'),
      fill = node('div', undefined, 'fill');
    fill.style.width = (100 * values[i]) / max + '%';
    fill.style.background = t.primary;
    bar.append(fill);
    row.append(node('span', (place+1)+'. '+t.name), bar, node('b', number(values[i])));
    el.append(row);
  });
}
function showVoice() {
  const muted = !p.settings.sound && !p.settings.crowd && !p.settings.commentary && !p.settings.music;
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
    ? 'Adın, takımın ve skorun herkese açık. Maskelenmiş ağ kaydı ve gizlilik bilgileri Ayarlar’da.'
    : 'Skor yalnızca bu cihazda tutulur.';
}
function menuData() {
  $('cup-count').textContent = number(p.cups) + ' kupa';
  $('cup-total').textContent = 'Kazandığın kupa sayısı · ' + number(p.cups);
  $('best').textContent = number(p.best);
  $('wallet').textContent = number(p.wallet);
  missions.render();
  $('shop-wallet').textContent = 'Bakiye: ' + number(p.wallet) + ' futbol topu';
  $('shop-list').replaceChildren();
  for (const o of OUTFITS) {
    const row = node('div', undefined, 'item-row'),
      info = node('div'),
      unlocked = p.unlocked.includes(o.id),
      button = node(
        'button',
        p.outfit === o.id ? 'Seçili' : unlocked ? 'Giy' : o.cup ? 'Kupa kazan' : o.weekly ? 'Görevlere git' : o.cost + ' ⚽'
      );
    info.append(
      node('strong', o.name),
      node('small', unlocked ? 'Açık' : o.cup ? 'İstanbul Kupası ödülü' : o.weekly ? 'Haftanın 3 görevini tamamla' : 'Toplarla aç')
    );
    button.disabled = p.outfit === o.id || (!unlocked && !o.weekly && (o.cup || p.wallet < o.cost));
    button.onclick = () => {
      if (o.weekly && !unlocked) return openPanel('missions', 'weekly');
      if (equip(p, o.id) && !unlocked) {
        audio.unlock(false);
        audio.event({ type: 'reward' });
      }
      menuData();
      theme();
    };
    row.append(info, button);
    $('shop-list').append(row);
  }
  $('renderer-info').textContent =
    (view?.mode || '3D otomatik') + ' · Türkçe maç spikeri';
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
    rankRow($('ranks'), personal ? r.name : i + 1 + '. ' + r.name, r.score, text,
      r.verified===true);
  });
}
async function scores(probe = false) {
  $('more').hidden=true;$('clubs').hidden=period==='mine';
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
    const data = mine ? await cloud.profile() : await cloud.table(probe ? 'all' : period,0,selected);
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
      label.textContent = (period === 'all' ? 'Tüm kayıtlı rekorlar' : 'Hafta başlangıcı ' + data.week.split('-').reverse().join('.')) + ' · ' + number(data.total??data.rows.length) + ' kayıt';
      if(period==='penalty')label.textContent='Haftalık penaltı · 5 atışta en çok gol';
      if(period==='player')label.textContent=PLAYERS[selected].name+' · Yeni sezon koşu rekorları';
      const rows=data.rows;
      const more=$('more'); more.hidden=rows.length>=data.total||!rows.length;more.disabled=false;
      more.onclick=async()=>{more.disabled=true;try{const page=await cloud.table(period,rows.length,selected);if(id!==readNumber)return;rows.push(...page.rows);drawRows(rows);more.hidden=rows.length>=page.total||!page.rows.length}catch{label.textContent='Bağlantıyı kontrol edip tekrar dene.'}finally{more.disabled=false}};
      teamRows($('teams'), data.teams);
      drawRows(data.rows);
    }
  } catch {
    if (id !== readNumber) return;
    connection(false);
    if (!probe) label.textContent = 'Sunucuya ulaşılamadı. Tekrar dene veya Cihaz sekmesini aç.';
  }
}
function openPanel(tab, scope) {
  if (starting) return;
  for (const panel of document.querySelectorAll('.panel')) panel.hidden = panel.id !== tab;
  if(tab==='market'||tab==='shop')showMarket();
  if (tab === 'missions') missions.open(scope);
  if (!$('drawer').open) $('drawer').showModal();
  $('drawer').scrollTop = 0;
  if (tab === 'league') {
    if (!p.settings.cloud) period = 'local';
    scores();
  }
}
for (const btn of document.querySelectorAll('[data-tab]')) btn.onclick = () => openPanel(btn.dataset.tab, btn.dataset.scope);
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
$('username').required = true;
$('username').addEventListener('input', () => $('username').setCustomValidity(''));
$('username').addEventListener('change', () => {
  p.name = $('username').value.trim().slice(0, 20);
  persist(p);
});
$('prev').onclick = () => choose(-1);
$('next').onclick = () => choose(1);
let portraitX = null;
$('stage').addEventListener('pointerdown', (e) => {
  if (e.isPrimary && !e.target.closest('button,#squad')) {
    portraitX = e.clientX;
    $('stage').setPointerCapture(e.pointerId);
  }
});
$('stage').addEventListener('pointercancel', () => (portraitX = null));
$('stage').addEventListener('pointerup', (e) => {
  if (portraitX !== null && Math.abs(e.clientX - portraitX) > 25) choose(e.clientX < portraitX ? 1 : -1);
  portraitX = null;
});
$('visit-consent').checked = p.settings.telemetry;
$('visit-consent').onchange = () => {
  p.settings.telemetry = $('visit-consent').checked === true;
  persist(p);
};
for (const key of ['quality', 'music', 'sound', 'crowd', 'commentary', 'map', 'cloud']) {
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
  const on = !p.settings.sound && !p.settings.crowd && !p.settings.commentary && !p.settings.music;
  p.settings.sound = p.settings.crowd = p.settings.commentary = p.settings.music = on;
  $('sound').checked = $('crowd').checked = $('commentary').checked = $('music').checked = on;
  audio.cancel();
  showVoice();
  persist(p);
};
const challengeTarget = readChallenge(location.search);
if (challengeTarget) {
  display('challenge-target', true);
  $('challenge-target').textContent = 'Arkadaşının skorunu geç • ' + number(challengeTarget) + ' puan';
}
let passed = false;
async function start() {
  if (starting || !['menu', 'over'].includes(state) || $('drawer').open) return;
  const name = $('username').value.trim().normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 20);
  if (!name || /^(misafir|guest)$/.test(name.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i'))) {
    display('over', false);
    display('menu', true);
    state = 'menu';
    $('username').setCustomValidity('Lütfen geçerli bir oyuncu adı gir.');
    $('username').reportValidity();
    $('username').focus();
    return;
  }
  starting = true;
  clearResult();
  audio.unlock();
  p.name = name;
  persist(p);
  $('username').value = p.name;
  $('start-label').textContent = 'HAZIRLANIYOR…';
  $('entry').setAttribute('aria-busy', 'true');
  for (const el of document.querySelectorAll('#menu button, #username, #over button')) el.disabled = true;
  if (state === 'over') $('submit-status').textContent = 'Yeni koşu hazırlanıyor…';
  activeRun = null;
  finishedId = null;
  passed = false;
  const init = p.settings.cloud ? cloud.join(p.name, selected, $('visit-consent').checked,club()).catch(() => null) : null;
  view.init();
  activeRun = await init;
  if (p.settings.cloud) connection(Boolean(activeRun));
  $('start-label').textContent = 'KOŞUYA BAŞLA';
  $('entry').removeAttribute('aria-busy');
  for (const el of document.querySelectorAll('#menu button, #username, #over button')) el.disabled = false;
  menuData();
  s = createRun(activeRun?.seed ?? seed(), { map: p.settings.map, player: selected });
  live.start();
  runLog = [];
  queue = [];
  acc = 0;
  state = 'run';
  missions.begin();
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
  audio.start(club());
  if (s.mask) audio.event({ type: 'mask' });
  audio.speak('Maç başladı!', true);
  updateHUD();
  if (document.hidden) pause();
}
function input(a) {
  if (state !== 'run') return;
  if (queue.length < 2) queue.push(a);
}
function updateHUD() {
  live.update(s, view.faces(), reduced.matches, view.coachPortrait());
  audio.pressure(s.goal > 0 && !s.ended);
  missions.track(s, club());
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
  $('power').textContent = s.jet ? '🚀 ×3 · ' + Math.ceil(s.jet / HZ) + ' sn' : [
    s.board ? '🛹 ' + Math.ceil(s.board / HZ) + ' sn' : '',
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
    s.goal > 0 ? 'ŞUT' : s.jet ? 'UÇUŞ' : s.cooldown > 0 ? 'ÇALIM ' + Math.ceil(s.cooldown / HZ) + 's' : 'ÇALIM';
  if (challengeTarget && s.score > challengeTarget && !passed) {
    passed = true;
    audio.event({ type: 'reward' });
    $('toast').textContent = 'Meydan okuma geçildi!';
    toastUntil = performance.now() + 1300;
  }
}
function showMenu() {
  state = 'menu';
  audio.cancel();
  s = null;
  clearResult();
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
  audio.cancel();
  display('paused', true);
}
function resume() {
  if (state !== 'paused') return;
  audio.unlock();
  audio.start(club());
  state = 'run';
  last = performance.now();
  acc = 0;
  display('paused', false);
}
function finish(now) {
  state = 'cinema';
  cinemaStart = now;
  prepareResult();
  audio.stop();
  const localSaved = complete(p, s, p.name, club());
  missions.finish(s);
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
  $('red').classList.toggle('coach-end', s.reason === 'push');
  $('red-title').textContent = s.reason === 'push' ? 'HAKEM MÜDAHALESİ' : s.reason === 'red' ? 'VAR İNCELEMESİ' : 'MAÇ SONU';
  $('red-text').textContent = s.reason === 'push' ? 'Hakem Okan Buruk’a yaklaşıyor…' : s.reason === 'red' ? 'Pozisyon kontrol ediliyor…' : 'Süre doldu!';
  display('red', true);
  $('over').classList.toggle('after-card', s.reason === 'red');
  $('over-label').textContent = s.reason === 'push' ? 'HAKEM MÜDAHALESİ' : s.reason === 'red' ? 'KIRMIZI KART' : 'MAÇ SONU';
  $('result').textContent = number(s.score) + ' PUAN';
  $('record').textContent = 'Rekor: ' + number(p.best) + ' • ' + number(s.dist) + ' m';
  $('breakdown').textContent =
    s.coins + ' ⚽ Top • ' + s.dribbles + ' Çalım • ' + s.goals + ' Gol • x' + s.bestCombo + ' Seri';
  if (challengeTarget)
    $('breakdown').textContent +=
      ' • ' + (s.score > challengeTarget ? 'Meydan okuma kazanıldı!' : 'Hedef: ' + number(challengeTarget));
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
    !$('penalty-dialog')?.open &&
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
        if (e.type !== 'push') audio.event(e);
        live.event(e, s.tick);
        if (e.type === 'strike') {
          $('toast').textContent = '';
          continue;
        }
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
    const age = now - cinemaStart, red = s.reason === 'red', pushed = s.reason === 'push';
    const point = view.draw(s, selected, p.outfit, red || pushed ? Math.min(1, (age + 1) / (pushed ? 2800 : 2200)) : 0, reduced.matches);
    if (red) live.cinema(age, point, reduced.matches, audio);
    if (pushed && age >= 1400 && $('red-text').textContent !== 'Hakem Okan Buruk’u itti!') {
      $('red-text').textContent = 'Hakem Okan Buruk’u itti!';
      audio.speak('Hakem Okan Buruk’u itti! Maç sona erdi.', true);
    }
    if (age >= (pushed ? 3200 : red ? 2490 : 1750)) {
      state = 'over';
      display('red', false);
      display('hud', false);
      display('over', true);
      $('over').scrollTop = 0;
    }
  } else if (state === 'run') view.draw(s, selected, p.outfit, 0, reduced.matches, $('face'));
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
for (const a of ['left', 'right', 'jump', 'slide', 'action'])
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
  ArrowDown: 'slide',
  s: 'slide',
  ' ': 'jump',
  e: 'action',
  Enter: 'action'
};
addEventListener('keydown', (e) => {
  if ($('drawer').open) return;
  if (state === 'over' && e.key === 'Escape' && $('over').classList.contains('expanded')) {
    expandCard(false);
    $('preview').focus();
    return;
  }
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
  if(!e.isPrimary||startTouch)return;startTouch = { id:e.pointerId,x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointercancel', e => {if(startTouch?.id===e.pointerId)startTouch=null});
canvas.addEventListener('pointerup', (e) => {
  if (startTouch?.id!==e.pointerId) return;
  const dx = e.clientX - startTouch.x,
    dy = e.clientY - startTouch.y;
  startTouch = null;
  if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) input(dx > 0 ? 'right' : 'left');
  else if (dy < -24) input('jump');
  else if (dy > 24) input('slide');
  else if (Math.abs(dx) < 16 && Math.abs(dy) < 16) input('action');
});
addEventListener('resize', () => {
  view?.resize();
  if (state === 'over' || state === 'paused') view.draw(s, selected, p.outfit, 0, reduced.matches, $('face'));
});
function refreshMissionDate() {
  if (!document.hidden && (state === 'menu' || state === 'over')) missions.refreshDate();
}
setInterval(refreshMissionDate, 15000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  else refreshMissionDate();
});
let lastResult = null;
function expandCard(expanded) {
  $('preview').setAttribute('aria-expanded', String(expanded));
  $('preview').setAttribute('aria-label', expanded ? 'Maç sonucuna dön' : 'Skor kartını büyüt');
  $('over').classList.toggle('expanded', expanded);
  $('over').scrollTop = 0;
}
$('preview').onclick = () => expandCard(!$('over').classList.contains('expanded'));
function clearResult() {
  expandCard(false);
  if (lastResult?.url) URL.revokeObjectURL(lastResult.url);
  lastResult = null;
  $('download').removeAttribute('href');
  $('story').removeAttribute('src');
}
function prepareResult() {
  const run = scoreSnapshot(s, p.name, selected,club());
  lastResult = { run, png: null };
  $('share-status').textContent = '';
  display('share-link', false);
  $('download').setAttribute('aria-disabled', 'true');
  $('story').setAttribute('alt', run.fields.player + ' • ' + run.player.name + ' • ' + number(run.score) + ' puan');
  // Encode before the click. Waiting on a canvas inside a click handler can
  // exhaust transient user activation in iOS Safari.
  try {
    const card = fillScoreCard(document.createElement('canvas'), run, view.faces(), view.coachPortrait());
    card.toBlob((png) => {
      if (lastResult?.run !== run) return;
      lastResult.png = png;
      if (png) {
        lastResult.url = URL.createObjectURL(png);
        $('download').href = lastResult.url;
        $('download').removeAttribute('aria-disabled');
        $('story').src = lastResult.url;
      }
      if (!png) $('share-status').textContent = 'Kart oluşturulamadı. Bağlantıyı paylaşabilirsin.';
    }, 'image/png');
  } catch {
    $('share-status').textContent = 'Kart oluşturulamadı. Bağlantıyı paylaşabilirsin.';
  }
}
async function copyChallenge() {
  const snapshot = lastResult;
  if (!snapshot) return;
  const url = challengeUrl(location.href, snapshot.run.score);
  try {
    await navigator.clipboard.writeText(url);
    if (lastResult !== snapshot) return;
    display('share-link', false);
    $('share-status').textContent = 'Meydan okuma bağlantısı kopyalandı.';
  } catch {
    if (lastResult !== snapshot) return;
    $('share-link').value = url;
    display('share-link', true);
    $('share-link').select();
    $('share-status').textContent = 'Bağlantıyı seçip arkadaşına gönderebilirsin.';
  }
}
$('challenge').onclick = copyChallenge;
$('share').onclick = async () => {
  if (!lastResult) return;
  if (!navigator.share) return copyChallenge();
  const snapshot = lastResult;
  try {
    const data = prepareShare(snapshot.run, location.href, snapshot.png);
    await navigator.share(data);
    if (lastResult === snapshot) $('share-status').textContent = 'Paylaşım tamamlandı.';
  } catch (err) {
    if (lastResult === snapshot && err.name !== 'AbortError')
      $('share-status').textContent = 'Paylaşım açılamadı. PNG indir veya bağlantıyı kopyala.';
  }
};

view = createView($('game'), p.settings.quality, $('portrait'),p);
mountAdmin(() => { openPanel('settings'); $('admin-embedded').scrollIntoView({block:'start'}); });
if ($('penalty-start')) mountPenalty(() => {
  if (starting || state !== 'menu' || $('drawer').open) return null;
  const name = $('username').value.trim().normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0,20);
  if (!name || /^(misafir|guest)$/.test(name.toLocaleLowerCase('tr-TR').replace(/ı/g,'i'))) {
    $('username').setCustomValidity('Lütfen geçerli bir oyuncu adı gir.');
    $('username').reportValidity();
    $('username').focus();
    return null;
  }
  p.name = name;
  $('username').value = name;
  persist(p);
  return { selected, player:equipped(selected,p), name, audio, online:p.settings.cloud, reward:n=>{p.wallet+=n;persist(p);menuData()},outfit:p.outfit,quality:p.settings.quality };
});
if(new URLSearchParams(location.search).has('duel'))$('penalty-start').textContent='DÜELLOYU OYNA';
theme();menuData();sync();
if (p.settings.cloud) scores(true);
requestAnimationFrame(loop);
