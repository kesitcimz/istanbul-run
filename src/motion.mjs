import { HZ, SLIDE, RAGE, pressure } from './core.mjs?v=655';

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

// All character slots share the same joint animation. The root stays at the
// simulated lane; the torso and limbs absorb the sideways force and landing.
export function followThrough(m, s, delta, cinema, reduced) {
  const { body, spine, legs, arms, head } = m;
  const turn = (s.tick - s.lastTurn) / 18;
  const swing = s.turnDir * Math.sin(Math.PI * clamp(turn));
  const skid = s.rage && !reduced ? -0.36 * Math.sin(turn * Math.PI * 2) * (1 - clamp(turn)) : 0;
  const tilt = Math.max(-0.36, Math.min(0.36, delta * 0.079 + 0.18 * swing + skid));
  const t = (s.tick - s.lastLand) / 15;
  const rebound = t >= 1 ? 0 : -0.22 * Math.sin(t * 2 * Math.PI) * (1 - t);
  const stretch = 1 + rebound + 0.065 * Math.min(1, s.jump) + 0.05 * Math.abs(swing);
  const impact = cinema ? cinema * 2.2 : (s.tick - s.lastImpact) / HZ;
  const falling = cinema || (impact < 0.55 && !s.jump && !s.slide);
  body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
  body.position.z = 0;
  body.rotation.y = s.skill && !cinema ? 2 * Math.PI * (1 - s.skill / 22) : 0;
  m.root.rotation.y = -tilt + skid;
  spine.rotation.z -= tilt;
  head.rotation.z += tilt * 0.52;
  if (s.rage) body.position.x += skid;
  if (s.jump > 0) {
    const spread = Math.min(1, s.jump * 2.35);
    arms.forEach(({ a, fore }, i) => {
      a.rotation.z = (i ? 1 : -1) * (0.28 + spread * 1.28);
      fore.rotation.x = 0.15;
    });
  }
  if (!falling && !s.slide) return;
  const age = falling ? impact : (SLIDE - s.slide) / HZ;
  const recovery = cinema ? 1 : 1 - ease((age - (falling ? 0.31 : 0.24)) / (falling ? 0.24 : 0.16));
  const amount = ease(age / (falling ? 0.16 : 0.08)) * recovery;
  const bounce = falling ? Math.abs(Math.sin(Math.max(0, age - 0.16) * 17)) *
    Math.exp(-Math.max(0, age - 0.16) * 8) * 0.32 : 0;
  body.position.y = (cinema ? 0 : s.jump) - 0.47 * amount + bounce;
  body.rotation.y = falling ? 0 : 0.48 * amount;
  if (cinema) m.root.rotation.y = -Math.PI * 0.95 * ease(age / 0.38);
  spine.rotation.x = amount * (falling ? 0.23 + bounce * 2 : 0.81);
  spine.rotation.z *= 1 - amount;
  head.rotation.x = amount * (falling ? -0.16 : -0.42);
  legs.forEach(({ l, shin, foot }, i) => {
    const dir = i ? 1 : -1;
    l.rotation.set(amount * (falling ? 1.86 : i ? 1.65 : 1.97), -dir * 0.39 * amount, 0, 'YXZ');
    shin.rotation.x = -(falling ? 0.69 : i ? 0.33 : 1.07) * amount;
    foot.rotation.x = 0.07;
    const { a, fore } = arms[i];
    a.rotation.set((falling ? 0.82 : -0.48) * amount, 0, dir * (0.27 + 0.61 * amount));
    fore.rotation.set((falling ? 0.72 : 0.24) * amount, 0, 0);
  });
}

export function fieldEffects(T, scene, model, player) {
  const sparks = new T.Group(), cards = new T.Group(), shield = new T.Group();
  scene.add(sparks);
  player.root.add(cards, shield);
  const ring = (group, color, r, thickness) => {
    const mesh = new T.Mesh(new T.RingGeometry(r, r + thickness, 36), model.material(color, true));
    mesh.rotation.x = -Math.PI / 2;
    group.add(mesh);
    return mesh;
  };
  const shock = ring(sparks, 0xffd953, 1, 0.045);
  const chips = Array.from({ length: 16 }, (_, i) =>
    model.box(0.17, 0.12, 0.3, [0xff7434, 0xefd48a, 0x256044][i % 3], 0, 0, 0, sparks));
  const caution = [0xffdc24, 0xff3221, 0xffdc24].map((c, i) => {
    const obj = model.box(0.18, 0.265, 0.035, c, 0, 0, 0, cards, true);
    const a = 2 * Math.PI * i / 3;
    obj.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
    obj.rotation.set(-0.24, -a, i % 2 ? 0.24 : -0.24);
    return obj;
  });
  const aura = ring(shield, 0x4fffff, 0.88, 0.05);
  const fragments = Array.from({ length: 8 }, (_, i) =>
    model.box(0.09, 0.2, 0.055, i % 2 ? 0x80ffff : 0x182a4a, 0, 0, 0, shield, true));
  return (s, cinema, reduced) => {
    const q = (s.tick - s.lastQuake) / 26;
    sparks.visible = q < 1 && !cinema;
    if (sparks.visible) {
      sparks.position.set(3.15 * s.quakeLane, 0.067, Math.min(3, q * 4));
      shock.scale.setScalar(0.25 + 4.3 * Math.sqrt(q));
      chips.forEach((chip, i) => {
        const angle = i * 2.4, d = 0.3 + (3 + i % 3) * q;
        chip.position.set(d * Math.cos(angle), (1 + i % 4 * 0.5) * 3.9 * q * (1 - q), d * Math.sin(angle));
        chip.rotation.set(i + q * 9, q * 4, angle + q * 6);
        chip.scale.setScalar(1 - q * q);
      });
    }
    cards.visible = s.reason !== 'push' && (!!cinema || s.tick - s.lastImpact < 32);
    if (cards.visible) {
      const time = cinema ? cinema * 2.2 : (s.tick - s.lastImpact) / HZ;
      cards.position.y = 2.41 - 0.24 * ease(time / 0.3);
      cards.rotation.y = reduced ? 0 : time * 4;
      caution.forEach((c, i) => { c.position.y = Math.sin(i + time * 7) * 0.06; });
    }
    shield.visible = !cinema && !!(s.mask || s.rage);
    if (shield.visible) {
      aura.visible = !!s.mask;
      aura.position.y = 0.08;
      aura.scale.setScalar(1 + Math.sin(s.tick * 0.17) * 0.08);
      const a = (RAGE - s.rage) / 23;
      fragments.forEach((chip, i) => {
        chip.visible = a < 1;
        const angle = i * Math.PI / 4;
        chip.position.set(Math.cos(angle) * (0.45 + a * 1.8), s.jump + 1.85 + Math.sin(angle) * 1.4 * a - a * a, a);
        chip.rotation.z = angle + 4 * a;
        chip.scale.setScalar(1 - clamp(a));
      });
    }
  };
}

export function cameraFX(camera, s, cinema, reduced) {
  if (reduced) return;
  const q = Math.max(0, 1 - (s.tick - s.lastQuake) / 17);
  const time = s.tick / HZ, p = pressure(s);
  if (!cinema) {
    camera.position.z += p * (0.61 * Math.sin(time * 5.1) - 0.32);
    camera.fov += p * (4.8 - 2.25 * Math.sin(time * 5.1)) + (s.rage ? 4 : 0);
    camera.position.x += 0.135 * Math.sin(92 * time) * q;
    camera.position.y += 0.17 * Math.cos(79 * time) * q;
    camera.rotation.z += 0.013 * q * Math.sin(time * 87);
  }
}
