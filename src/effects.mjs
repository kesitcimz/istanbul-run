// Web Audio transients follow input immediately, even while the stadium samples decode.
export function effect(bus, name) {
  const a = bus.ctx;
  if (!a || !bus.settings.sound || !a.createOscillator) return;
  const now = a.currentTime;
  function voice(node, t, length, level, filter, attack = 0.006) {
    const gain = a.createGain(), start = now + t;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    node.connect(filter || gain);
    if (filter) filter.connect(gain);
    gain.connect(a.destination);
    bus.watch(node);
    node.start(start);
    node.stop(start + length);
  }
  function sweep(f, to, length, level, t = 0, type = 'sine', attack) {
    const osc = a.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, now + t);
    osc.frequency.exponentialRampToValueAtTime(to, now + t + length * 0.74);
    voice(osc, t, length, level, null, attack);
  }
  function air(f, end, length, level, t = 0, attack, q = 0.83) {
    if (!bus.noise) {
      bus.noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const samples = bus.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const n = a.createBufferSource(), filter = a.createBiquadFilter();
    n.buffer = bus.noise;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, now + t);
    filter.frequency.exponentialRampToValueAtTime(end, now + t + length);
    voice(n, t, length, level, filter, attack);
  }
  switch (name) {
    case 'lane':
      sweep(710, 355, 0.105, 0.105);
      sweep(870, 1320, 0.08, 0.04, 0.033);
      break;
    case 'jump':
      sweep(268, 980, 0.32, 0.14, 0, 'triangle', 0.051);
      sweep(734, 390, 0.21, 0.07, 0.11);
      break;
    case 'slide':
      air(1600, 300, 0.36, 0.29, 0, 0.046);
      break;
    case 'whistle':
      for (const t of [0, 0.235]) {
        const len = t ? 0.40 : 0.21;
        for (const [hz, v] of [[2250, 0.058], [2297, 0.043], [3040, 0.022]]) {
          sweep(hz, hz * 1.049, len, v, t, 'sine', len * 0.38);
          sweep(hz, hz * 1.036, len + 0.27, v * 0.24, t + 0.13);
        }
        air(2500, 3200, len, 0.2, t, 0.015, 3);
      }
      break;
    case 'review':
      // TV interference, then paired heartbeats.
      for (let i = 0; i < 10; i++)
        air(i % 2 ? 900 : 4500, 2700, 0.10, 0.17, i * 0.1, 0.07);
      for (const t of [0.14, 0.83, 1.52]) {
        sweep(126, 46, 0.27, 0.33, t, 'triangle', 0.026);
        sweep(95, 43, 0.25, 0.26, t + 0.17, 'triangle', 0.025);
      }
      break;
    case 'mask':
      for (const t of [0, 0.122]) {
        air(5100, 700, 0.155, 0.32, t);
        sweep(462, 118, 0.17, 0.15, t, 'triangle');
      }
      for (const f of [728, 1783, 3301]) sweep(f, f * 0.98, 0.62, 0.055, 0.125);
      break;
    case 'crack':
      for (let i = 0; i < 6; i++) {
        air(6300, 1400, 0.15, 0.29, 0.032 * i);
        sweep(1610 + i * 317, 1140, 0.28, 0.034, 0.032 * i);
      }
      sweep(180, 42, 0.46, 0.22);
      break;
    case 'slam':
    case 'quake':
      sweep(189, 45, 0.64, 0.48, 0, 'triangle');
      air(1200, 160, 0.42, 0.61);
      for (const t of [0.067, 0.154, 0.227])
        sweep(349, 100, 0.21, 0.125, t, 'triangle');
      break;
    case 'sprint':
      air(264, 5800, 0.8, 0.56, 0, 0.21);
      air(5000, 131, 0.7, 0.32, 0.22, 0.1);
      break;
    case 'rocket':
      sweep(139, 1990, 0.82, 0.18, 0, 'triangle', 0.18);
      sweep(266, 3200, 0.78, 0.067, 0.019, 'sine', 0.26);
      air(150, 2700, 0.91, 0.44, 0.15, 0.25);
      break;
    case 'post':
      for (const f of [412, 947, 1908]) sweep(f, f, 0.78, 0.09);
      break;
    case 'streak':
      for (const t of [0, 0.17]) {
        const base = t ? 1175 : 880;
        for (const partial of [1, 2.015, 3.94])
          sweep(base * partial, base * partial, 1.13 / partial, 0.12 / partial, t);
      }
      break;
  }
}
