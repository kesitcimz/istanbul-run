import { effect } from './effects.mjs?v=710';

// Offsets and durations are in source seconds, before pitch changes.
const DERBY = {
  pressure: [0.14, 2.89, 0.52],
  groan: [3.31, 2.06, 0.83],
  breath: [5.88, 1.12, 0.51],
  roar: [7.75, 2.12, 0.32]
};
const CUES = {
  magnet: [0, 0.96, 0.65],
  ball: [1, 0.39, 0.29],
  shield: [1.5, 0.67, 0.52],
  turbo: [2.2, 0.76, 0.68],
  reward: [3, 1.14, 0.58]
};
// One seamless terrace recording, three live mixes in TEAMS order.
// The entry point highlights whistles, the low roar, or rhythmic applause.
const STANDS = [
  { offset: 6.5, rate: 1.1, band: 3300, boost: 5, pulse: 0.54, depth: 0.18, volume: 0.22 },
  { offset: 0.6, rate: 0.85, band: 330, boost: 6, pulse: 0.23, depth: 0.35, volume: 0.20 },
  { offset: 3.6, rate: 1, band: 1350, boost: 3, pulse: 1.65, depth: 0.43, volume: 0.23 }
];

export class MatchAudio {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.crowd = null;
    this.lastSpeech = 0;
    this.track = null;
    this.buffers = new Map();
    this.loading = new Map();
    this.effects = new Set();
    this.team = null;
    this.offset = 0;
  }
  unlock(match = true) {
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      this.ctx.resume();
      if (this.settings.sound) this.load('oduller');
      if (match && (this.settings.sound || this.settings.crowd)) this.load('tribun-fx');
      if (match && this.settings.crowd) this.load('tribun');
      if (match && this.settings.music) this.load('derbi');
    } catch {}
    if(this.settings.commentary&&this.ctx)this.load('spiker');
  }
  tone(f, d = 0.13, delay = 0, type = 'triangle', vol = 0.065) {
    if (!this.settings.sound || !this.ctx) return;
    try {
      let a = this.ctx,
        t = a.currentTime + delay,
        o = a.createOscillator(),
        g = a.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(a.destination);
      this.watch(o);
      o.start(t);
      o.stop(t + d);
    } catch {}
  }
  speak(text,priority=false){
    const id=typeof text==='number'?text:/başladı/.test(text)?0:/kırmızı/.test(text)?2:/itti/.test(text)?3:/Gooool/.test(text)?5:/çalım/.test(text)?12:/fırsatı/.test(text)?11:/Kupa|Turbo|mıknatıs|VAR|sarı kart/.test(text)?1:null;
    if(id==null||!this.settings.commentary||!this.ctx)return;
    const now=performance.now();
    if(!priority&&this.lastSpeech&&now-this.lastSpeech<3400)return;
    this.lastSpeech=now;this.voice?.stop();this.voice=null;
    const token=this.sequence=1+(this.sequence||0);
    const play=()=>{
      const clip=this.buffers.get('spiker');
      if(!clip||this.sequence!==token||!this.settings.commentary||performance.now()-now>3500)return;
      const s=this.ctx.createBufferSource(),vol=this.ctx.createGain();vol.gain.value=.85;
      this.voice=s;s.buffer=clip;s.connect(vol);vol.connect(this.ctx.destination);this.watch(s);
      s.start(0,id*3+.02,2.85);
    };
    if(this.buffers.has('spiker'))play();else {this.load('spiker');this.loading.get('spiker')?.then(play)}
  }
  watch(src) {
    this.effects.add(src);
    src.onended = () => this.effects.delete(src);
  }
  load(name) {
    if (this.buffers.has(name) || this.loading.has(name)) return;
    this.loading.set(name, this.decode(name));
  }
  async decode(name) {
    try {
      const file = await fetch(new URL('../assets/' + name + '.mp3', import.meta.url));
      if (!file.ok) return;
      this.buffers.set(name, await this.ctx.decodeAudioData(await file.arrayBuffer()));
      this.playLoops();
      if (name === 'tribun-fx' && this.team !== null && this.pendingRoar && this.ctx.currentTime < this.pendingRoar)
        this.sample('roar', 0.9);
    } catch {
      // A new unlock can retry. Pickup tones also work without the MP3.
    } finally {
      this.loading.delete(name);
    }
  }
  sample(name, rate = 1, delay = 0, level = 1) {
    const stands = name === 'pressure' || name === 'groan';
    if (!this.ctx || !(stands ? this.settings.crowd : this.settings.sound)) return;
    const buffer = this.buffers.get('tribun-fx');
    if (!buffer) {
      if (name === 'roar') this.pendingRoar = this.ctx.currentTime + 1.4;
      return;
    }
    const [offset, duration, volume] = DERBY[name];
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    const t = this.ctx.currentTime + delay;
    src.buffer = buffer;
    src.playbackRate.value = rate;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume * level, t + 0.018);
    g.gain.setTargetAtTime(0, t + duration / rate - 0.12, 0.024);
    src.connect(g);
    g.connect(this.ctx.destination);
    this.watch(src);
    src.start(t, offset, duration);
    return src;
  }
  pressure(on) {
    if (!on) {
      this.drums?.stop();
      this.drums = null;
    } else if (!this.drums && this.team !== null) this.drums = this.sample('pressure');
  }
  cue(name, rate = 1, level = 1) {
    if (!this.settings.sound || !this.ctx) return;
    const buffer = this.buffers.get('oduller');
    if (!buffer) {
      const f = { ball: 1080, magnet: 580, turbo: 820, shield: 690, reward: 930 }[name];
      this.tone(f * rate, 0.14, 0, 'sine');
      if (name !== 'ball') this.tone(f * 1.5, 0.2, 0.08, 'sine');
      return;
    }
    const [offset, duration, volume] = CUES[name];
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    gain.gain.value = volume * level;
    src.connect(gain);
    gain.connect(this.ctx.destination);
    this.watch(src);
    src.start(this.ctx.currentTime, offset, duration);
  }
  loop(name, volume, offset, mix) {
    const a = this.ctx, now = a.currentTime;
    const src = a.createBufferSource(), gain = a.createGain();
    src.buffer = this.buffers.get(name);
    src.loop = true;
    let lfo;
    if (mix) {
      const eq = a.createBiquadFilter(), wave = a.createGain(), depth = a.createGain();
      src.playbackRate.value = mix.rate;
      eq.type = 'peaking';
      eq.frequency.value = mix.band;
      eq.Q.value = 0.86;
      eq.gain.value = mix.boost;
      lfo = a.createOscillator();
      lfo.frequency.value = mix.pulse;
      depth.gain.value = mix.depth;
      lfo.connect(depth);
      depth.connect(wave.gain);
      src.connect(eq);
      eq.connect(wave);
      wave.connect(gain);
      lfo.start(now);
    } else src.connect(gain);
    gain.connect(a.destination);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.45);
    src.start(now, offset % src.buffer.duration);
    return { src, gain, lfo, volume, now };
  }
  playLoops() {
    // A late decode may belong to a paused match or to another team.
    if (this.team === null) return;
    if (!this.track && this.settings.music && this.buffers.has('derbi'))
      this.track = this.loop('derbi', 0.38, this.offset);
    if (!this.crowd && this.settings.crowd && this.buffers.has('tribun')) {
      const mix = STANDS[this.team%3];
      this.crowd = this.loop('tribun', mix.volume, mix.offset, mix);
    }
  }
  cheer() {
    if (!this.crowd) return;
    const { gain, volume } = this.crowd, now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.linearRampToValueAtTime(volume * 1.85, now + 0.18);
    gain.gain.setTargetAtTime(volume, now + 0.48, 0.5);
  }
  start(team) {
    this.stop();
    this.team = team;
    this.playLoops();
  }
  stop() {
    this.pressure(false);
    this.pendingRoar = 0;
    this.team = null;
    for (const loop of [this.track, this.crowd]) {
      if (!loop) continue;
      const { src, gain, now, lfo } = loop, t = this.ctx.currentTime;
      if (loop === this.track) this.offset += t - now;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, 0.035);
      src.stop(t + 0.17);
      lfo?.stop(t + 0.17);
    }
    this.track = this.crowd = null;
  }
  cancel() {
    this.stop();
    for (const src of this.effects) src.stop();
    this.effects.clear();
    this.sequence=(this.sequence||0)+1;this.voice=null;
  }
  event(e) {
    const pitch = 0.91 + 0.92 * (1 - Math.exp(-(e.pickups || e.combo || 0) / 14));
    switch (e.type) {
      case 'ball':
        this.cue('ball', pitch);
        if (e.golden) this.cue('reward', 1.4, 0.68);
        else if (e.magnetic) this.cue('shield', 1.7, 0.2);
        break;
      case 'lane': case 'jump': case 'slide': case 'streak': case 'crack': case 'slam': case 'quake':
        effect(this, e.type);
        break;
      case 'mask':
        effect(this, 'mask');
        this.sample('roar', 0.9, 0.13);
        break;
      case 'press':
        effect(this, 'sprint');
        this.sample('breath', 1.08, 0.32);
        this.sample('breath', 1.15, 1.56, 0.78);
        break;
      case 'strike':
        if (e.goal) this.event({ type: 'goal' });
        else effect(this, 'post');
        break;
      case 'dribble':
        this.tone(640, 0.1);
        this.speak('Müthiş bir çalım!');
        break;
      case 'reward':
        this.cue('reward');
        break;
      case 'cup':
        this.cue('reward', 0.9);
        this.cheer();
        this.speak('İstanbul Kupası senin!', true);
        break;
      case 'goal':
        this.cue('reward', 1.16);
        this.cheer();
        this.speak('Gooool! Tribünler ayağa kalktı!', true);
        break;
      case 'chance':
        this.pressure(true);
        this.cheer();
        this.speak('Son dakika, gol fırsatı!');
        break;
      case 'power':
        this.cue(e.power === 'jet' ? 'turbo' : e.power === 'board' ? 'shield' : e.power, pitch);
        if (e.power === 'jet') effect(this, 'rocket');
        if (e.power === 'turbo' && e.player === 4) effect(this, 'rocket');
        if (e.power === 'turbo' && e.player === 2) this.event({ type: 'press' });
        this.speak(e.text);
        break;
      case 'yellow':
      case 'red':
        effect(this, 'whistle');
        this.sample('groan', 1, 0.46);
        if (e.type === 'red') effect(this, 'review');
        this.speak(e.type === 'yellow' ? 'Hakem sarı kart gösterdi!' : 'Hakem kırmızı kart gösterdi!', true);
        break;
      case 'shield':
        effect(this, 'whistle');
        this.sample('groan', 1, 0.46, 0.68);
        effect(this, 'review');
        this.cue('shield', 0.72);
        this.speak('VAR haklarından biri kullanıldı!');
        break;
    }
  }
}
