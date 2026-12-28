import { MAPS, objective, route } from './core.mjs?v=60';

const $ = (id) => document.getElementById(id);
const number = (n) => Math.floor(n).toLocaleString('tr-TR');
const filename = 'istanbul-run-skor.png';

// Snapshot the finished run. The wallet, personal best and online team total are separate values.
export function scoreCardData(run, name, team) {
  const player = name?.trim() || 'Misafir';
  const key = player.normalize('NFC').replace(/^@/, '').toLowerCase().replace(/i\u0307/g, 'i');
  const red = run.reason === 'red';
  return {
    player,
    test: key === 'gemini-test' || key === 'misafir',
    team: ['FB', 'GS', 'BJK'][team],
    route: MAPS[route(run)] + ' • ' + objective(run).round,
    score: number(run.score),
    distance: number(run.dist) + ' m',
    goals: number(run.goals),
    balls: number(run.coins),
    red,
    reason: red ? 'İkinci çarpışma' : 'Süre doldu',
    card: red ? 'VAR / KIRMIZI KART' : 'MAÇ SONU',
    hook: 'Bu skoru geçebilecek misin?'
  };
}

export function fillScoreCard(data) {
  for (const key of ['Player', 'Team', 'Route', 'Score', 'Distance', 'Goals', 'Balls', 'Reason', 'Card', 'Hook'])
    $('card' + key).textContent = data[key.toLowerCase()];
  $('cardTest').setAttribute('display', data.test ? 'inline' : 'none');
  $('cardDecision').setAttribute('fill', data.red ? '#ef4444' : '#22d3ee');
  $('cardDecision').setAttribute('color', data.red ? '#fca5a5' : '#67e8f9');
  const description = [
    data.player, data.team, data.test && 'TEST KOŞUSU', data.route, data.score + ' puan',
    data.distance, data.goals + ' gol', data.balls + ' top', data.card
  ];
  $('preview').setAttribute('aria-description', description.filter(Boolean).join(', '));

  // The results overlay is still hidden during the referee scene, so DOM layout has no width yet.
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '700 16px system-ui, -apple-system, "Segoe UI", sans-serif';
  const width = ctx.measureText(data.player + '•' + data.team).width + 16;
  const pill = Math.min(464, Math.max(150, width + 42));
  $('player-pill').setAttribute('width', pill);
  $('player-pill').setAttribute('x', (540 - pill) / 2);
  $('player-line').setAttribute('font-size', 16 * Math.min(1, 416 / width));
  $('cardScore').setAttribute('font-size', data.score.length > 8 ? 72 : 84);
}

// The preview is self-contained. No page styles, remote images or game canvas enter the PNG.
async function renderPNG() {
  const svg = new XMLSerializer().serializeToString($('scoreCard'));
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('PNG oluşturulamadı.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function downloadPNG(blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function shareableFile(blob) {
  try {
    if (!navigator.share || !navigator.canShare) return null;
    const file = new File([blob], filename, { type: 'image/png' });
    return navigator.canShare({ files: [file] }) ? file : null;
  } catch {
    return null;
  }
}

export function expandCard(expanded) {
  $('preview').setAttribute('aria-expanded', String(expanded));
  $('preview').setAttribute('aria-label', expanded ? 'Maç sonucuna dön' : 'Skor kartını büyüt');
  $('over').classList.toggle('expanded', expanded);
  $('over').scrollTop = 0;
}

let current = null;
export function resetScoreCard() {
  current = null;
  $('share').onclick = $('download').onclick = null;
  expandCard(false);
}

// Render during the 2.3 s end scene. A share tap can now open the OS sheet synchronously.
export async function prepareScoreCard(data) {
  resetScoreCard();
  current = data;
  const share = $('share'),
    download = $('download'),
    status = $('card-status');
  share.hidden = true;
  download.disabled = true;
  status.textContent = 'Skor kartı hazırlanıyor…';
  try {
    fillScoreCard(data);
    const blob = await renderPNG();
    if (current !== data) return;
    const file = shareableFile(blob);
    status.textContent = '';
    download.disabled = false;
    download.querySelector('span').textContent = file ? 'PNG İNDİR' : 'SKOR KARTINI İNDİR · PNG';
    download.onclick = () => downloadPNG(blob);
    if (!file) return;
    share.hidden = false;
    share.onclick = async () => {
      try {
        await navigator.share({ files: [file], title: 'ISTANBUL RUN' });
      } catch (error) {
        if (error.name !== 'AbortError' && current === data) downloadPNG(blob);
      }
    };
  } catch {
    if (current !== data) return;
    status.textContent = 'Skor kartı oluşturulamadı.';
    download.disabled = false;
    download.querySelector('span').textContent = 'TEKRAR DENE';
    download.onclick = () => prepareScoreCard(data);
  }
}
