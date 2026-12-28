// Original procedural crowd and effects; speech uses device Turkish voices.
export class MatchAudio {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.crowd = null;
    this.lastSpeech = 0;
    this.track = null;
    this.playing = false;
    this.offset = 0;
  }
  unlock() {
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      this.ctx.resume();
      if (this.settings.music && !this.loading) this.loadTrack();
    } catch {}
    try {
      speechSynthesis.getVoices();
      speechSynthesis.resume();
    } catch {}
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
      o.start(t);
      o.stop(t + d);
    } catch {}
  }
  speak(text, priority = false) {
    if (!this.settings.commentary) return;
    try {
      const now = performance.now();
      if (!priority && now - this.lastSpeech < 3600) return;
      this.lastSpeech = now;
      const s = window.speechSynthesis;
      const voices = s.getVoices().filter((v) => v.lang.toLowerCase().startsWith('tr'));
      let v = voices.find((v) => /male|erkek|ahmet|mehmet|cem|murat|emir/i.test(v.name)) || voices[0];
      if (!v) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'tr-TR';
      u.pitch = 0.79;
      u.rate = 1.04;
      u.voice = v;
      if (priority) s.cancel();
      s.resume();
      s.speak(u);
    } catch {}
  }
  async loadTrack() {
    this.loading = true;
    try {
      const file = await fetch(new URL('../assets/derbi.mp3', import.meta.url));
      if (!file.ok) throw Error('Müzik yüklenemedi');
      this.buffer = await this.ctx.decodeAudioData(await file.arrayBuffer());
      this.playTrack();
    } catch {
      this.loading = false;
    }
  }
  playTrack() {
    if (!this.buffer || !this.playing || !this.settings.music || this.track) return;
    const ctx = this.ctx,
      src = ctx.createBufferSource(),
      gain = ctx.createGain();
    src.buffer = this.buffer;
    src.loop = true;
    src.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.38, now + 0.45);
    src.start(now, this.offset % this.buffer.duration);
    this.track = { src, gain, now };
  }
  start(team) {
    this.stop();
    this.playing = true;
    this.playTrack();
    if (!this.settings.sound || !this.ctx) return;
    try {
      const a = this.ctx,
        b = a.createBuffer(1, a.sampleRate * 5, a.sampleRate),
        data = b.getChannelData(0);
      let x = 0;
      for (let i = 0; i < data.length; i++) {
        x = 0.94 * x + 0.06 * (Math.random() * 2 - 1);
        data[i] = x * 2;
      }
      const src = a.createBufferSource();
      src.buffer = b;
      src.loop = true;
      const filter = a.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 550 + team * 110;
      filter.Q.value = 0.45;
      const g = a.createGain();
      g.gain.value = 0.18;
      const lfo = a.createOscillator(),
        depth = a.createGain();
      lfo.frequency.value = 0.28 + team * 0.11;
      depth.gain.value = 0.075;
      lfo.connect(depth);
      depth.connect(g.gain);
      src.connect(filter);
      filter.connect(g);
      g.connect(a.destination);
      src.start();
      lfo.start();
      this.crowd = { src, g, lfo };
    } catch {}
  }
  stop() {
    this.playing = false;
    if (this.track) {
      const { src, gain, now } = this.track,
        t = this.ctx.currentTime;
      this.offset += t - now;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, 0.035);
      src.stop(t + 0.17);
      this.track = null;
    }
    if (this.crowd) {
      try {
        this.crowd.src.stop();
        this.crowd.lfo.stop();
        this.crowd.g.disconnect();
      } catch {}
      this.crowd = null;
    }
  }
  cancel() {
    this.stop();
    try {
      speechSynthesis.cancel();
    } catch {}
  }
  event(e) {
    switch (e.type) {
      case 'ball':
        this.tone(1080, 0.11, 0, 'sine');
        break;
      case 'jump':
        this.tone(420, 0.1);
        break;
      case 'dribble':
        this.tone(640, 0.1);
        this.speak('Müthiş bir çalım!');
        break;
      case 'cup':
        this.speak('İstanbul Kupası senin!', true);
        break;
      case 'goal':
        this.tone(880, 0.3);
        this.speak('Gooool! Tribünler ayağa kalktı!', true);
        break;
      case 'chance':
        this.speak('Son dakika, gol fırsatı!');
        break;
      case 'power':
        this.tone(740, 0.2);
        this.speak(e.text);
        break;
      case 'yellow':
        this.tone(2100, 0.18);
        this.speak('Hakem sarı kart gösterdi!', true);
        break;
      case 'red':
        this.tone(2500, 0.24);
        this.tone(2700, 0.28, 0.25);
        this.speak('Hakem kırmızı kart gösterdi!', true);
        break;
      case 'shield':
        this.speak('VAR haklarından biri kullanıldı!');
        break;
    }
  }
}
