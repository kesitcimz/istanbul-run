import { collectMissions, focusTask, missionBoard, progress, dayKey } from './missions.mjs?v=655';
import { persist } from './profile.mjs?v=655';
import { GOLD_REWARD, HZ, TEAMS } from './core.mjs?v=655';

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('tr-TR');
const node = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};

export function missionUI(profile, audio, updateMenu) {
  let tab = 'daily', board, active, lastLabel, flashUntil, nextDateCheck, gold = 0;
  const tabs = document.querySelectorAll('#mission-tabs button');
  function open(scope) {
    const b = missionBoard(profile);
    tab = scope || (b.weekly.payout && !b.daily.payout ? 'weekly' : 'daily');
    $('task-notice').textContent = '';
    render();
  }
  for (const button of tabs) button.onclick = () => open(button.dataset.scope);

  function showRow(row, focused) {
    const wrap = node('div', 'task-row' + (focused ? ' tracking' : ''));
    const data = node('div', 'task-data');
    data.append(node('b', null, row.label));
    if (row.key === 'teams') {
      const teams = node('div', 'team-ticks');
      TEAMS.forEach((t, i) => {
        const ok = board.weekly.stats.teams.includes(i);
        const el = node('span', ok ? 'played' : '', (ok ? '✓ ' : '') + ['FB', 'GS', 'BJK'][i]);
        el.title = t.name;
        teams.append(el);
      });
      data.append(teams);
    } else {
      const meter = node('div', 'task-meter');
      const fill = node('div');
      fill.style.width = 100 * row.value / row.target + '%';
      meter.append(fill);
      data.append(meter);
    }
    const numbers = node('div', 'task-values');
    numbers.append(node('span', null, fmt(row.value) + ' / ' + fmt(row.target)));
    numbers.append(node('span', null, '+' + row.reward + ' top'));
    data.append(numbers);
    const icon = node('i', 'icon-' + (row.done ? 'circle-check' : row.icon));
    icon.setAttribute('aria-hidden', 'true');
    wrap.append(icon, data);
    if (row.done) {
      wrap.classList.add('finished');
      wrap.append(node('b', 'task-state', row.taken ? 'Alındı' : 'Hazır'));
    } else {
      const pin = node('button', 'task-pin', focused ? 'Takipte' : 'Takip et');
      pin.setAttribute('aria-label', row.label + ' • ' + pin.textContent);
      pin.setAttribute('aria-pressed', String(focused));
      pin.disabled = focused;
      pin.onclick = () => {
        profile.focusTask = row.id;
        const saved = persist(profile);
        $('task-notice').textContent = saved ? 'Maçta takip edilecek • ' + row.label : 'Hedef yalnızca bu oturumda seçildi.';
        render();
      };
      wrap.append(pin);
    }
    $('mission-list').append(wrap);
  }

  function render() {
    board = missionBoard(profile);
    const { daily, weekly } = board;
    const payout = daily.payout + weekly.payout;
    $('reward-dot').hidden = !payout;
    const text = daily.payout && weekly.payout
      ? 'Günlük ve haftalık ödüller hazır'
      : payout ? 'Görevler • +' + payout + ' top hazır' : 'Günlük görevler • ' + daily.done + '/5';
    $('task-summary').textContent = (gold ? 'Altın top +' + gold + '  ·  ' : '') + text;
    $('mission-result').classList.toggle('has-prize', !!payout);
    if ($('missions').hidden) return;
    for (const btn of tabs) {
      const key = btn.dataset.scope;
      btn.setAttribute('aria-pressed', String(key === tab));
      btn.classList.toggle('has-prize', !!board[key]?.payout);
    }
    $('task-page').hidden = tab === 'cup';
    $('task-cup').hidden = tab !== 'cup';
    if (tab === 'cup') return;
    const group = board[tab], week = tab === 'weekly';
    $('task-hero').classList.toggle('weekly', week);
    $('task-kicker').textContent = week ? 'HAFTANIN ÖDÜLÜ'
      : board.streak ? 'HAT-TRICK  •  ' + board.streak + ' GÜNLÜK SERİ' : 'HAT-TRICK BONUSU';
    $('task-prize').textContent = week && !profile.unlocked.includes('bosporus')
      ? 'Boğaz Işığı'
      : '+' + group.bonus + ' top';
    $('task-sub').textContent = group.stats.paid
      ? week ? 'Forma gardırobunda. Bonus alındı!' : 'Bonus alındı. Yarın serini sürdür!'
      : week
        ? profile.unlocked.includes('bosporus')
          ? 'Haftanın 3 görevini bitir ve bonusu kazan.'
          : '3 görevi bitir, formayı aç ve 150 ek top kazan.'
        : 'Bugün 3 görev bitir. Her gün bonusunu al, 80 topa kadar çık.';
    [...document.querySelectorAll('.stamps i')].forEach((el, i) => el.classList.toggle('filled', i < group.done));
    $('tasks-done').textContent = group.done + '/' + group.rows.length + ' tamamlandı';
    $('reset-time').textContent = week ? 'Pazartesi yenilenir' : 'Gece yarısı yenilenir';
    $('task-claim').hidden = !group.payout;
    $('task-claim').textContent = 'Ödülleri al  •  +' + group.payout + ' top';
    $('mission-list').replaceChildren();
    const focus = focusTask(board, profile.focusTask);
    for (const row of group.rows) showRow(row, row.id === focus?.id);
  }

  $('task-claim').onclick = () => {
    const result = collectMissions(profile, tab);
    if (result.balls) {
      const saved = persist(profile);
      audio.unlock(false);
      audio.event({ type: 'reward' });
      $('task-notice').textContent = '+' + result.balls + ' top aldın!' +
        (result.kit ? ' Boğaz Işığı gardırobuna eklendi.' : '') +
        (saved ? '' : ' Cihaza kaydedilemedi.');
    } else $('task-notice').textContent = 'Görevler yenilendi.';
    updateMenu();
  };

  function begin() {
    board = missionBoard(profile);
    active = focusTask(board, profile.focusTask);
    flashUntil = 0;
    lastLabel = '';
    nextDateCheck = Date.now() + 1000;
    gold = 0;
    $('task-live').hidden = !active;
    $('task-live').classList.remove('finished');
  }

  function track(run, team) {
    if (run.ended) return;
    if (Date.now() >= nextDateCheck) {
      nextDateCheck = Date.now() + 1000;
      if (board.day !== dayKey()) begin();
    }
    if (run.tick < flashUntil || !active) return;
    if (flashUntil) {
      flashUntil = 0;
      active = focusTask(board, profile.focusTask);
      $('task-live').classList.remove('finished');
      if (!active) {
        $('task-live').hidden = true;
        return;
      }
    }
    // Update a snapshot only. Quitting a match must not commit partial progress.
    const group = active.id.startsWith('weekly-') ? board.weekly : board.daily;
    const n = Math.min(active.target, progress(group.stats, active.key, run, team));
    const label = active.id + '-' + n;
    if (label === lastLabel) return;
    lastLabel = label;
    $('live-label').textContent = active.label;
    $('live-progress').textContent = fmt(n) + ' / ' + fmt(active.target);
    if (n === active.target) {
      active.done = true;
      flashUntil = run.tick + 2 * HZ;
      $('task-live').classList.add('finished');
      $('live-progress').textContent = '✓ Tamam';
    }
  }

  function finish(run) {
    gold = run.goldBalls * GOLD_REWARD;
    render();
  }
  function refreshDate() {
    if (board && board.day !== dayKey()) {
      $('task-notice').textContent = '';
      render();
    }
  }
  return { open, render, begin, track, finish, refreshDate };
}
