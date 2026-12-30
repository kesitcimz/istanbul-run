import { FLIGHT, BOARD, HZ, RAGE, MASK, QUAKE_COOLDOWN, SPECIALS, pressure, finisher } from './core.mjs?v=710';

// The chase camera sees the kit from behind. Keep the live reaction visible
// using the same squad atlas as the 3D head and the share card.
function expression(canvas, atlas, slot, focused, active, broken, coachPortrait) {
  if(slot>=7){const card=document.getElementById('star-'+slot);if(card?.naturalWidth){const c=canvas.getContext('2d');c.resetTransform();c.drawImage(card,0,0,256,256)}return}
  if (slot === 6) {
    if (!coachPortrait?.width) return;
    if (canvas.dataset.mode === 'coach') return;
    canvas.dataset.mode = 'coach';
    canvas.classList.remove('charged');
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const w = coachPortrait.width;
    ctx.drawImage(coachPortrait, w * .375, 0, w * .235, w * .235, 0, 0, 256, 256);
    return;
  }
  if (!atlas?.width) return;
  const mode = [slot, focused, active, broken].join('/');
  if (canvas.dataset.mode === mode) return;
  canvas.dataset.mode = mode;
  canvas.classList.toggle('charged', active);
  const g = canvas.getContext('2d');
  g.setTransform(0.5, 0, 0, 0.5, 0, 0);
  g.drawImage(atlas, (slot % 3) * 512, Math.floor(slot / 3) * 512, 512, 512, 0, 0, 512, 512);
  const [left, right, y] = [[204,337,299],[184,321,292],[172,305,300],[222,368,309],
    [184,329,294],[176,311,286]][slot];
  g.lineCap = 'round';
  g.lineJoin = 'round';
  function stroke(color, size, ...pts) {
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x, y);
    g.strokeStyle = color;
    g.lineWidth = size;
    g.stroke();
  }
  g.save();
  if (focused) {
    for (const [x, side] of [[left, -1], [right, 1]])
      stroke('#2e1723', 22, [x + side * 50, y - 84], [x - side * 46, y - 42]);
  }
  if (active) {
    g.shadowBlur = 11;
    g.shadowColor = '#36fbff';
    for (const x of [left, right]) {
      g.fillStyle = '#cfffff';
      g.beginPath();
      g.arc(x, y, slot === 4 ? 15 : 24, 0, Math.PI * 2);
      g.fill();
      g.fill();
    }
    if (slot === 3) {
      stroke('#47faff', 10, [104,259], [150,213], [292,219], [416,208], [462,252]);
      stroke('#47faff', 10, [116,394], [237,355], [297,325], [421,388]);
    }
  }
  if (broken) {
    g.shadowColor = '#ff4500';
    stroke('#ffef8f', 13, [267,185], [299,241], [272,276], [314,303], [273,362]);
    stroke('#ffef8f', 7, [274,274], [222,235], [196,252]);
  }
  g.restore();
}

const seconds = ticks => Math.ceil(ticks / HZ) + ' sn';
function status(s, press) {
  if(s.jet) return ['JETPACK ×3', s.jet <= HZ*2 ? 'İNİŞ • '+seconds(s.jet) : seconds(s.jet), s.jet/FLIGHT];
  if(s.landing) return ['Güvenli iniş',seconds(s.landing),s.landing/HZ];
  const next=s.rows.find(o=>o.kind==='defender' && o.lane===s.lane && o.at>s.dist && o.at-s.dist<=s.speed*1.4);
  if(next?.style==='bus' || next?.style==='gate') return next.style==='bus' ?
    ['Takım otobüsü','ŞERİT DEĞİŞTİR',1] : ['Bariyer','KAY ↓',1];
  if(s.board) return ['Kaykay',seconds(s.board),s.board/BOARD];
  if (s.player === 3) {
    if (s.mask) return ['Maske', seconds(s.mask), s.mask / MASK];
    if (s.rage) return ['Maskeli Delirme', seconds(s.rage), s.rage / RAGE];
    return ['Maske', seconds(s.reload), 1 - s.reload / (12 * HZ)];
  }
  if (s.player === 2) return ['Ciğersiz Pres', '%' + Math.floor(press * 100), press];
  if (s.player === 1) return [SPECIALS[s.player], !s.reload || s.turbo ? 'Hazır' : seconds(s.reload),
    s.turbo ? 1 : 1 - s.reload / QUAKE_COOLDOWN];
  if (finisher(s)) {
    const rival = s.rows.find(o => o.kind === 'defender' && o.lane === s.lane && o.at > s.dist);
    const eta = rival ? (rival.at - s.dist) / s.speed : Infinity;
    const chain = s.jump && !s.slide && s.tick - s.lastJump <= 30;
    return [SPECIALS[s.player], chain && eta <= 0.30 ? 'ŞİMDİ KAY ↓' :
      eta < 0.72 && !s.jump ? 'ZIPLA ↑' : '↑ sonra ↓', Math.max(0, 1 - eta)];
  }
  return null;
}

export function broadcast(get) {
  const badge = get('face'), mode = get('special'), flash = get('burst');
  const lines = get('tunnel'), overlay = get('red'), card = get('slam');
  let cueEnd = 0, slammed = false;
  function event(e, tick) {
    if (e.type !== 'strike' && e.type !== 'streak') return;
    if (e.type === 'streak' && cueEnd > tick) return;
    flash.firstElementChild.textContent = e.text || e.combo + ' KOMBO!';
    flash.lastElementChild.textContent = e.points ? '+' + e.points.toLocaleString('tr-TR') : 'SERİ DEVAM EDİYOR';
    flash.classList.toggle('post', e.type === 'strike' && !e.goal);
    cueEnd = tick + 57;
    flash.hidden = false;
    flash.getAnimations?.().forEach(anim => { anim.currentTime = 0; });
  }
  function update(s, atlas, reduced, coachPortrait) {
    const p = pressure(s);
    const active = !!(s.jet || s.board || s.mask || s.rage || s.turbo || s.shield || s.magnet || p === 1 ||
      s.tick - s.lastQuake < 45 || s.tick - s.lastStrike < 55);
    expression(badge, atlas, s.player, !!(s.goal || s.rage || s.turbo || p > 0.7), active, !!s.rage, coachPortrait);
    const info = status(s, p);
    mode.hidden = !info;
    if (info) {
      mode.firstElementChild.textContent = info[0];
      mode.lastElementChild.textContent = info[1];
      mode.style.setProperty('--charge', info[2]);
      mode.classList.toggle('lit', active || info[1] === 'ŞİMDİ KAY ↓');
    }
    const intensity = s.jet ? .8 : s.rage ? 1 : p;
    lines.hidden = reduced || intensity < 0.25;
    if (!lines.hidden) lines.style.opacity = intensity ** 2 * 0.68;
    get('hud').classList.toggle('review', s.tick - s.lastReview < HZ);
    flash.hidden = s.tick >= cueEnd;
  }
  function start() {
    cueEnd = 0;
    slammed = false;
    card.hidden = true;
    overlay.classList.remove('review', 'impact');
  }
  function cinema(age, point, reduced, audio) {
    overlay.classList.toggle('review', age < 1000);
    if (age >= 1000 && get('red-title').textContent !== 'KIRMIZI KART') {
      get('red-title').textContent = 'KIRMIZI KART';
      get('red-text').textContent = 'Hakem kırmızı kart gösterdi!';
    }
    if (age < 1848 || !point) return;
    const t = reduced ? 1 : Math.min(1, (age - 1848) / 300);
    card.hidden = false;
    const size = 0.052 + 1.15 * t ** 2;
    card.style.transform = 'translate(-50%,-50%) translate(' + point.x * 50 * (1 - t) +
      'vw,' + -point.y * 50 * (1 - t) + 'vh) rotate(' + (22 - t * 26) + 'deg) scale(' + size + ')';
    if (t === 1 && !slammed) {
      audio.event({ type: 'slam' });
      overlay.classList.add('impact');
      slammed = true;
    }
  }
  return { start, event, update, cinema };
}
