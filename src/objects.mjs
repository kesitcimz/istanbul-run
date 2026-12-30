import { roadside, rideModel } from './ride.mjs?v=710';
import { altitude, PLAYERS, defenderLane, magnetReach } from './core.mjs?v=710';
import { magneticField } from './magnet.mjs?v=710';
export const laneX = (l) => l * 3.15;
export function matchObjects(T, scene, model, soft) {
  const { box, sphere, material, texture, human, line, shadow } = model;
  const active = new Map(),
    pool = new Map();
  const group = (p) => {
    const g = new T.Group();
    p.add(g);
    return g;
  };
  const mesh = (g, mat, p) => {
    const obj = new T.Mesh(g, mat);
    p.add(obj);
    return obj;
  };
  const { football } = model;
  const road = roadside(T,model);
  const field = magneticField(T, scene, soft);
  const cardText = texture(
    (c, w, h) => {
      c.fillStyle = '#fc6523';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#151f2f';
      c.fillRect(0, 7, w, h - 14);
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.font = 'italic 900 56px Arial';
      c.fillText('ZIPLA', w / 2, 67);
      for (const x of [43, w - 43]) {
        c.beginPath();
        c.moveTo(x - 22, 60);
        c.lineTo(x, 32);
        c.lineTo(x + 22, 60);
        c.strokeStyle = '#ffb531';
        c.lineWidth = 10;
        c.stroke();
      }
    },
    384,
    96
  );
  function barrier(g) {
    const face = mesh(new T.BoxGeometry(2.17, 0.47, 0.115), new T.MeshStandardMaterial({ map: cardText }), g);
    face.position.y = 0.7;
    face.castShadow = true;
    for (const d of [-1, 1]) {
      box(0.14, 0.92, 0.14, 0xff691b, d * 1.03, 0.47, 0, g).castShadow = true;
      box(0.21, 0.08, 0.84, 0x18222c, d * 1.03, 0.065, 0, g);
      box(0.15, 0.09, 0.15, 0xffffff, d * 1.03, 0.34, 0, g);
    }
    box(2.13, 0.07, 0.12, 0xfc7023, 0, 0.18, 0, g);
  }
  function power(kind, parent) {
    const g = group(parent),
      shape = new T.Shape();
    if (kind === 'jet' || kind === 'board') {
      const prop=rideModel(T,model,g,kind);
      if(kind==='board'){
        prop.root.rotation.set(0,Math.PI/2,.0);
        prop.root.scale.setScalar(.64);
        prop.root.position.y=-.14;
        prop.root.rotation.x=.37;
      } else {
        prop.root.position.y=.08;
        prop.root.scale.setScalar(.87);
        for(const f of prop.jets) f.scale.y=.33;
      }
      g.add(new T.Mesh(new T.TorusGeometry(.76,.041,7,32),material(kind==='jet'?0xffbd30:0x29f5bd,true)));
      return g;
    }
    if (kind === 'magnet') {
      const ring = mesh(new T.TorusGeometry(0.265, 0.105, 8, 18, Math.PI), material(0xd8314f, true), g);
      ring.rotation.z = Math.PI;
      ring.position.y = 0.025;
      for (const d of [-1, 1]) {
        box(0.21, 0.25, 0.19, 0xf22741, 0.265 * d, 0.14, 0, g, true);
        box(0.21, 0.11, 0.2, 0xf7f3da, 0.265 * d, 0.32, 0, g, true);
      }
    } else {
      const pts =
        kind === 'turbo'
          ? [
              [0.08, 0.48],
              [-0.29, -0.055],
              [-0.06, -0.055],
              [-0.15, -0.48],
              [0.32, 0.06],
              [0.078, 0.06],
              [0.22, 0.48]
            ]
          : [
              [0, 0.44],
              [-0.355, 0.28],
              [-0.27, -0.18],
              [0, -0.44],
              [0.27, -0.18],
              [0.355, 0.28]
            ];
      pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
      shape.closePath();
      mesh(
        new T.ExtrudeGeometry(shape, {
          depth: 0.125,
          bevelThickness: 0.024,
          bevelSize: 0.025,
          bevelSegments: 2
        }),
        material(kind === 'turbo' ? 0xffb614 : 0x2382fa, true),
        g
      );
      if (kind === 'shield') {
        line([-0.19, 0.02, 0.17], [-0.047, -0.13, 0.17], 0.041, 0xffffff, g);
        line([-0.047, -0.13, 0.17], [0.19, 0.18, 0.17], 0.041, 0xffffff, g);
      }
    }
    mesh(new T.TorusGeometry(0.55, 0.024, 6, 32), material(0xffedba, true), g);
    return g;
  }
  function opponent(g, slot) {
    const avatar = human(g);
    avatar.root.rotation.y = Math.PI;
    avatar.dress(
      { ...PLAYERS[slot], face: slot, number: slot === 4 ? 4 : 6, name: 'DEFANS', team: 1 },
      'night'
    );
    return avatar;
  }
  const indicator = texture(
    (c, w, h) => {
      c.fillStyle = '#ed4a28';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff';
      c.font = '900 48px Arial';
      c.textAlign = 'center';
      c.fillText('ÇALIM', w / 2, 57);
    },
    228,
    78
  );
  function create(kind) {
    const g = group(scene),
      item = { g, kind };
    if (kind === 'gate') road.gate(g);
    else if (kind === 'bus') item.paint=road.bus(g);
    else if (kind === 'barrier') barrier(g);
    else if (['press', 'slide', 'wall'].includes(kind)) {
      item.actor = opponent(g, kind === 'slide' ? 2 : 4);
      if (kind === 'wall') {
        item.partner = opponent(g, 2);
        item.actor.root.position.x = -0.57;
        item.partner.root.position.x = 0.57;
        const sign = mesh(new T.PlaneGeometry(1.37, 0.45), new T.MeshBasicMaterial({ map: indicator }), g);
        sign.position.y = 3.08;
      }
      if (kind === 'slide') {
        const mark = mesh(new T.RingGeometry(0.62, 0.71, 24), material(0xff7211, true), g);
        mark.rotation.x = -Math.PI / 2;
        mark.position.y = 0.038;
        item.mark = mark;
      }
    } else {
      item.shade = shadow(g, 0.97);
      if (kind === 'goldBall') {
        item.pickup = football(g, true);
        const orbit = group(g);
        item.orbit = orbit;
        const ring = mesh(new T.TorusGeometry(0.51, 0.024, 5, 24), material(0xffcf32, true), orbit);
        ring.rotation.x = 0.75;
        const gem = new T.OctahedronGeometry(0.075);
        for (const side of [-1, 1]) {
          const spark = mesh(gem, material(0xfff6ab, true), orbit);
          spark.position.x = side * 0.51;
          spark.scale.y = 2;
        }
      } else item.pickup = kind === 'ball' ? football(g) : power(kind, g);
    }
    return item;
  }
  const frame = group(scene),
    shot = football(scene);
  for (const x of [-4.2, 4.2]) line([x, 0, 0], [x, 3.15, 0], 0.079, 0xffffff, frame);
  line([-4.2, 3.15, 0], [4.2, 3.15, 0], 0.082, 0xffffff, frame);
  for (let i = -10; i <= 10; i++) line([i * 0.42, 0, -1.38], [i * 0.42, 3.15, 0], 0.012, 0xf3feff, frame);
  for (let j = 0; j < 9; j++)
    line([-4.2, 0.35 * j, -1.38 + j * 0.153], [4.2, 0.35 * j, -1.38 + j * 0.153], 0.012, 0xf3feff, frame);
  return (s, look, phase) => {
    const height=altitude(s);
    const limit = magnetReach(s);
    field.update(s, look);
    const live = new Set(s.rows);
    for (const [o, it] of active)
      if (!live.has(o)) {
        it.g.visible = false;
        it.range = 0;
        pool.get(it.kind).push(it);
        active.delete(o);
      }
    for (const o of s.rows) {
      const dist = o.at - s.dist,
        key = o.golden ? 'goldBall' : o.style || o.kind;
      if (dist > (soft ? 64 : 86)) continue;
      let it = active.get(o);
      if (!it) {
        if (!pool.has(key)) pool.set(key, []);
        it = pool.get(key).pop() || create(key);
        it.paint?.(o.club);
        active.set(o, it);
        it.g.visible = true;
      }
      it.g.visible = !s.jet || o.kind==='ball' || (o.kind==='defender' && height>4.7);
      if (!it.g.visible) continue;
      const burst = o.scatter == null ? 1 : T.MathUtils.smoothstep(s.tick - o.scatter, 0, 11);
      const x = burst === 1 ? laneX(defenderLane(o, s.dist)) : laneX(T.MathUtils.lerp(o.origin, o.lane, burst));
      it.g.position.set(x, 0, -dist);
      if (it.pickup) {
        const ball = o.kind === 'ball';
        it.pickup.position.y = (ball ? 0.56 : 0.96) + 0.082 * Math.sin(s.tick * 0.082 + o.at)
          + 1.48 * Math.sin(burst * Math.PI);
        it.pickup.rotation.y = ball ? phase * 0.45 : 0.5 * Math.sin(s.tick * 0.07);
        if (ball) {
          it.pickup.rotation.x = phase * 0.3;
          field.attract(it, o, s, x, look, dist, limit);
          it.g.position.y=height;
          if (it.orbit) {
            it.orbit.position.y = it.pickup.position.y;
            it.orbit.rotation.z = phase * 0.46;
            it.orbit.scale.copy(it.pickup.scale);
          }
        }
      }
      if (!it.actor) continue;
      const a = it.actor;
      a.detail(dist);
      it.partner?.detail(dist);
      if (key === 'wall') {
        for (const m of [a, it.partner]) {
          m.pose(0, Math.max(0, 0.33 * Math.sin((11 - dist) * 0.37)) * (dist < 11 ? 1 : 0), false, true);
          m.arms.forEach(({ a, fore }, i) => {
            a.rotation.z = (i ? 1 : -1) * 0.18;
            fore.rotation.z = (i ? -1 : 1) * 1.25;
            fore.rotation.x = 0.41;
          });
        }
      } else {
        a.pose(phase * 0.74);
        a.body.rotation.y = 0;
        if (key === 'slide') {
          const t = T.MathUtils.smoothstep(19 - dist, 0, 10);
          a.body.position.y -= t * 0.49;
          a.body.rotation.y = t * (o.lane > 0 ? 0.62 : -0.62);
          a.spine.rotation.x = t * 0.59;
          a.legs.forEach(({ l, shin }, i) => {
            l.rotation.x = T.MathUtils.lerp(l.rotation.x, i ? 1.68 : 1.28, t);
            shin.rotation.x = T.MathUtils.lerp(shin.rotation.x, i ? -0.21 : -0.83, t);
          });
          it.mark.position.x = laneX(o.lane) - x;
        } else a.arms.forEach(({ a }, i) => (a.rotation.z = (i ? 1 : -1) * (0.72 + 0.17 * Math.sin(phase))));
      }
    }
    const strike = s.lastStrike >= s.lastGoalTick;
    const age = (s.tick - Math.max(s.lastStrike, s.lastGoalTick)) / 60;
    shot.visible = age >= 0 && age < 1.06;
    frame.visible = !!s.goal || shot.visible;
    // Keep the goal beyond upcoming obstacles until the player actually shoots.
    frame.position.y = height;
    frame.position.z = shot.visible ? -27 : -55 + (150 - s.goal) * 0.085;
    if (shot.visible) {
      const t = Math.min(age / 0.82, 1);
      shot.position.set(look * (1 - t) + 2.6 * t, 0.41 + 1.68 * Math.sin(t * Math.PI) + 1.7 * t, -27.5 * t);
      if (strike) {
        const fly = Math.min(1, age / 0.53), rebound = s.topCorner ? 0 : Math.max(0, age - 0.53);
        shot.position.set(look * (1 - fly) + (s.topCorner ? 3.68 : 4.1) * fly - 7 * rebound,
          0.58 + 2.1 * fly + Math.sin(fly * Math.PI) - 3.4 * rebound, -27 * fly + rebound * 26);
      }
      shot.position.y += height;
      shot.rotation.x = phase;
    }
  };
}
