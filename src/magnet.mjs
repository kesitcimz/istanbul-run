// A ball is still owned by its original row. Only its pooled visual moves.
// Sample the same curve for the head and the trail, even on skipped frames.
export function pullPoint(out, t, start, target, height, jump, range, side) {
  const ease = t * t * (2 - t);
  const arc = Math.sin(t * Math.PI);
  out.x = start + (target - start) * ease + side * 1.06 * arc;
  out.y = height + (1.05 + jump - height) * ease + 1.83 * arc;
  out.z = -range * (1 - t) * (1 + 0.36 * t * t);
  return out;
}

export function magneticField(T, scene, soft) {
  const point = new T.Vector3();
  const ice = new T.MeshBasicMaterial({ color: 0x45faff });
  const gold = new T.MeshBasicMaterial({ color: 0xffdc48 });
  const white = new T.MeshBasicMaterial({ color: 0xe7ffff });
  const bead = new T.OctahedronGeometry(1);
  const orbit = new T.RingGeometry(0.96, 1.03, 36, 1, 0, Math.PI * 0.79);
  const halo = new T.RingGeometry(0.405, 0.46, 24);
  function add(parent, geo, mat) {
    const m = new T.Mesh(geo, mat);
    parent.add(m);
    return m;
  }
  const field = new T.Group();
  scene.add(field);
  const arcs = [ice, gold].map((mat, i) => {
    const m = add(field, orbit, mat);
    m.rotation.set(-Math.PI / 2, 0, i * Math.PI);
    return m;
  });
  const sparks = Array.from({ length: soft ? 8 : 14 }, (_, i) => add(field, bead, i % 2 ? ice : gold));
  function update(s, look) {
    field.visible = s.magnet > 0 && !s.ended;
    if (!field.visible) return;
    field.position.set(look, 0.065, 0);
    const burst = (s.tick - (s.lastPullTick ?? -100)) / 15;
    const flash = Math.max(0, 1 - burst);
    arcs.forEach((m, i) => {
      m.rotation.z = s.tick * 0.094 + i * Math.PI;
      m.scale.setScalar(1 + 0.09 * Math.sin(s.tick * 0.16) + 0.32 * flash);
    });
    sparks.forEach((m, i) => {
      m.visible = flash > 0;
      if (!m.visible) return;
      const angle = (i * 2 * Math.PI) / sparks.length;
      const radius = 0.42 + 1.09 * Math.sqrt(burst);
      m.position.set(Math.cos(angle) * radius, s.jump + 0.78 + burst * (0.56 + i % 3 * 0.45), Math.sin(angle) * radius);
      m.scale.set(0.08 * flash, 0.18 * flash, 0.08 * flash);
      m.rotation.z = -Math.cos(angle) * 0.85;
    });
  }

  function attract(it, o, s, start, target, dist, limit) {
    if (o.at > limit || dist <= 0 || s.ended) {
      if (it.trail) it.trail.visible = false;
      it.range = 0;
      it.pickup.scale.setScalar(1);
      it.shade.visible = true;
      return;
    }
    if (!it.trail) {
      it.trail = new T.Group();
      it.g.add(it.trail);
      it.halo = add(it.trail, halo, ice);
      it.dots = Array.from({ length: soft ? 6 : 10 }, (_, i) =>
        add(it.trail, bead, i % 3 === 0 ? white : i % 2 ? ice : gold)
      );
    }
    // Capture the actual distance at pickup so nearby balls don't teleport.
    if (!it.range) {
      it.range = dist;
      it.side = Math.sign(start - target) || -Math.sign(start) || (Math.floor(o.at / 4) % 2 ? 1 : -1);
    }
    const t = 1 - dist / it.range;
    const y = it.pickup.position.y;
    pullPoint(point, t, start, target, y, s.jump, it.range, it.side);
    it.g.position.set(point.x, 0, point.z);
    it.shade.visible = t < 0.22;
    it.pickup.position.y = point.y;
    it.pickup.rotation.x += 8 * t;
    const size = 1 + 0.19 * Math.sin(t * Math.PI) - 0.74 * t ** 12;
    it.pickup.scale.setScalar(size);
    it.trail.visible = true;
    it.halo.position.y = point.y;
    it.halo.scale.setScalar(size);
    it.halo.rotation.x = -0.27;
    it.dots.forEach((m, i) => {
      const u = (i + 1) / it.dots.length;
      const behind = t - u * 0.24;
      m.visible = behind >= 0;
      if (!m.visible) return;
      pullPoint(m.position, behind, start, target, y, s.jump, it.range, it.side);
      m.position.x -= point.x;
      m.position.z -= point.z;
      m.scale.setScalar(0.16 - u * 0.112);
    });
  }
  return { update, attract };
}
