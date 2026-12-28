import { PLAYERS, TEAMS } from './core.mjs?v=60';
export function buildModels(T, soft) {
  const faces = new T.TextureLoader().load(new URL('../assets/faces.webp', import.meta.url).href);
  faces.colorSpace = T.SRGBColorSpace;
  faces.anisotropy = 4;
  const complexions = new T.MeshStandardMaterial({ map: faces, roughness: 0.74 });
  const heads = new Map();
  // Contours run from chin to crown. Frontal projection keeps nose and lips aligned
  // with the six original character textures, with different jawlines per slot.
  function sculpt(id) {
    if (heads.has(id)) return heads.get(id);
    const width = [1, 1.04, 0.99, 0.98, 0.98, 1.02][id],
      jaw = [0.98, 1.02, 1.02, 0.92, 0.94, 1.01][id];
    const profile = [
      [-0.194, 0.026, 0.049, -0.083, 521],
      [-0.178, 0.073, 0.089, -0.056, 499],
      [-0.143, 0.099 * jaw, 0.115, -0.025, 454],
      [-0.112, 0.124 * jaw, 0.131, -0.011, 414],
      [-0.091, 0.128, 0.136, -0.008, 388],
      [-0.067, 0.13, 0.14, -0.005, 358],
      [-0.047, 0.131, 0.144, -0.003, 333],
      [-0.032, 0.135, 0.146, -0.002, 311],
      [-0.012, 0.137, 0.149, 0, 284],
      [0.01, 0.138, 0.149, 0, 256],
      [0.031, 0.138, 0.147, 0.002, 230],
      [0.052, 0.14, 0.151, 0.001, 204],
      [0.069, 0.142, 0.154, 0, 184],
      [0.111, 0.142, 0.155, 0.004, 129],
      [0.149, 0.13, 0.144, 0.006, 81],
      [0.18, 0.099, 0.118, 0.012, 43],
      [0.203, 0.056, 0.078, 0.01, 19],
      [0.212, 0.001, 0.001, 0.01, 14]
    ];
    const segments = soft ? 44 : 64,
      p = [],
      u = [],
      indices = [];
    const bump = (a, b) => Math.exp(-a * a - b * b);
    profile.forEach(([y, rx, rz, cz, py], i) => {
      for (let j = 0; j <= segments; j++) {
        const a = (j / segments - 0.5) * 2 * Math.PI,
          front = Math.cos(a),
          x = -Math.sin(a) * rx * width;
        const eye = (Math.abs(x) - 0.062) / 0.034;
        let z = cz - rz * front;
        if (front > 0) {
          z -= 0.043 * bump(x / 0.024, (y + 0.034) / 0.027) + 0.021 * bump(x / 0.017, (y - 0.004) / 0.057);
          z += 0.013 * bump(eye, (y - 0.031) / 0.021) - 0.009 * bump(eye, (y + 0.009) / 0.023);
          z -= 0.01 * bump(x / 0.055, (y + 0.096) / 0.016);
        }
        p.push(x, y, z);
        const sample = front >= 0 ? Math.sin(a) : Math.sign(a) * (0.989 + 0.01 * front);
        const px = 209 + sample * (py > 460 ? 115 : py > 364 ? 136 : py < 80 ? 116 : 155);
        const sy = id === 5 ? py + Math.max(0, py - 290) * 0.07 : id === 3 ? py + 6 : py;
        u.push(((id % 3) + px / 418) / 3, 1 - (Math.floor(id / 3) + sy / 627) / 2);
        const k = i * (segments + 1) + j;
        if (i && j) indices.push(k - segments - 2, k - segments - 1, k, k - segments - 2, k, k - 1);
      }
    });
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    shape.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    shape.setIndex(indices);
    shape.computeVertexNormals();
    heads.set(id, shape);
    return shape;
  }

  function kit(player, outfit) {
    const t = TEAMS[player.team];
    return {
      a:
        outfit === 'away'
          ? player.team === 2
            ? '#20252c'
            : '#f3f5f4'
          : outfit === 'cup'
            ? '#101e32'
            : outfit === 'night'
              ? '#17252c'
              : t.primary,
      b: outfit === 'cup' ? '#eabb56' : t.secondary,
      boots: outfit === 'gold' ? '#edba35' : '#e8e8de'
    };
  }
  const materials = new Map(),
    geometries = new Map();
  const material = (c, emissive = false) => {
    const key = c + ':' + emissive;
    if (!materials.has(key))
      materials.set(
        key,
        new T.MeshStandardMaterial({
          color: c,
          roughness: 0.82,
          emissive: emissive ? c : 0x000000,
          emissiveIntensity: emissive ? 0.7 : 0
        })
      );
    return materials.get(key);
  };
  const geo = (key, make) => {
    if (!geometries.has(key)) geometries.set(key, make());
    return geometries.get(key);
  };
  function mesh(g, c, x, y, z, p, e = false) {
    const m = new T.Mesh(g, material(c, e));
    m.position.set(x, y, z);
    p.add(m);
    return m;
  }
  const box = (w, h, d, c, x, y, z, p, e = false) =>
    mesh(
      geo('box:' + w + ',' + h + ',' + d, () => new T.BoxGeometry(w, h, d)),
      c,
      x,
      y,
      z,
      p,
      e
    );
  const sphere = (r, c, x, y, z, p) =>
    mesh(
      geo('sphere:' + r, () => new T.SphereGeometry(r, 14, 10)),
      c,
      x,
      y,
      z,
      p
    );
  const capsule = (r, h, c, x, y, z, p) =>
    mesh(
      geo('capsule:' + r + ',' + h, () => new T.CapsuleGeometry(r, h, 5, 10)),
      c,
      x,
      y,
      z,
      p
    );
  function line(a, b, r, c, p) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      delta = end.clone().sub(start);
    const m = mesh(
      geo(
        'line:' + r + ',' + delta.length().toFixed(3),
        () => new T.CylinderGeometry(r, r, delta.length(), 6)
      ),
      c,
      0,
      0,
      0,
      p
    );
    m.position.copy(start).add(end).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    return m;
  }
  function texture(draw, w = 128, h = w) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const contact = texture((c, w, h) => {
    let g = c.createRadialGradient(w / 2, h / 2, 3, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const shadowMat = new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false });
  function shadow(p, size = 1.6) {
    const m = new T.Mesh(
      geo('shadow', () => new T.PlaneGeometry(1, 1)),
      shadowMat
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.035;
    m.scale.set(size, size, 1);
    p.add(m);
    return m;
  }
  // A sequence of elliptical cross sections shapes the kit and limbs. The UV seam
  // stays on the chest side so shirt lettering follows the player's back.
  function form(rings, material, parent, segments = 20) {
    if (soft && segments < 30) segments = 10;
    const key = 'form' + segments + JSON.stringify(rings);
    const shape = geo(key, () => {
      const vertices = [],
        uv = [],
        faces = [],
        height = rings.at(-1)[0] - rings[0][0];
      rings.forEach(([y, rx, rz, z = 0], i) => {
        for (let j = 0; j <= segments; j++) {
          const u = j / segments,
            a = (u - 0.5) * Math.PI * 2;
          vertices.push(Math.sin(a) * rx, y, z + Math.cos(a) * rz);
          uv.push(u, (y - rings[0][0]) / height);
          const v = i * (segments + 1) + j;
          if (i > 0 && j > 0) faces.push(v - segments - 2, v - segments - 1, v, v - segments - 2, v, v - 1);
        }
      });
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(faces);
      g.computeVertexNormals();
      return g;
    });
    const m = new T.Mesh(shape, material);
    parent.add(m);
    return m;
  }
  const shirts = new Map();
  function fabric(player, outfit, ref) {
    const id = [player.number, player.team, outfit, ref, player.name].join(':');
    if (shirts.has(id)) return shirts.get(id);
    const kitColors = kit(player, outfit);
    const map = texture(
      (c, w, h) => {
        const home = outfit === 'classic' || outfit === 'gold';
        const dark =
          outfit === 'cup' || ref || outfit === 'night' || (player.team === 2 && outfit === 'away');
        c.fillStyle = ref ? '#111821' : kitColors.a;
        c.fillRect(0, 0, w, h);
        if (home && !ref) {
          c.fillStyle = kitColors.b;
          if (player.team === 1) c.fillRect(0, 0, w / 2, h);
          else for (let x = 0; x < w; x += w / 8) c.fillRect(x, 0, w / 16, h);
        }
        if (!ref && !home) {
          c.fillStyle = outfit === 'cup' ? '#eabb56' : TEAMS[player.team].primary;
          c.fillRect(0, 45, w, 11);
          c.fillRect(0, h - 25, w, 12);
        }
        const ink = (player.team === 1 && home) || dark ? '#fffadd' : '#101935';
        if (!ref) {
          c.fillStyle = dark ? '#101927' : kitColors.a;
          c.beginPath();
          if (c.roundRect) c.roundRect(161, 78, 190, 302, 27);
          else c.rect(161, 78, 190, 302);
          c.fill();
          c.textAlign = 'center';
          c.fillStyle = ink;
          c.font = '900 33px Arial';
          c.fillText((player.name?.split(' ').pop() || '').toLocaleUpperCase('tr'), 256, 124, 177);
          c.font = '900 233px Arial';
          c.fillText(player.number, 256, 337, 164);
          c.font = 'bold 19px Arial';
          c.fillText('KESITCIMZ', 256, 370, 153);
        }
        // The front crosses the UV seam. Paint both halves at the same height.
        if (!ref) {
          for (const x of [0, w]) {
            c.fillStyle = outfit === 'cup' ? '#eabb56' : ink;
            c.strokeStyle = ink === '#101935' ? '#fff8' : '#15202a99';
            c.lineWidth = 4;
            c.font = 'italic 900 34px Arial';
            c.strokeText('KESITCIMZ', x, 229, 192);
            c.fillText('KESITCIMZ', x, 229, 192);
            c.font = 'bold 12px Arial';
            c.fillText('I S T A N B U L', x, 249, 98);
          }
          c.fillStyle = dark ? '#fff' : '#13233b';
          c.beginPath();
          c.moveTo(32, 109);
          c.lineTo(78, 109);
          c.lineTo(75, 151);
          c.lineTo(55, 165);
          c.lineTo(35, 151);
          c.fill();
          c.fillStyle = outfit === 'cup' ? '#eabb56' : kitColors.a;
          c.fillRect(38, 116, 34, 30);
          c.fillStyle = ink;
          c.font = '900 23px Arial';
          c.fillText('K', 55, 140);
          for (let i = 0; i < 3; i++) c.fillRect(w - 75 + i * 10, 130 - i * 6, 7, 11 + i * 6);
          c.lineWidth = 3;
          c.strokeStyle = kitColors.b;
          for (const x of [84, 423])
            for (let i = 0; i < 3; i++) {
              c.beginPath();
              c.moveTo(x - 26, i * 9 + 8);
              c.lineTo(x + 28, 61 + i * 9);
              c.stroke();
            }
        } else {
          c.textAlign = 'center';
          c.font = 'bold 42px Arial';
          c.fillStyle = '#e3f73f';
          c.fillText('HAKEM', 256, 187, 180);
          c.fillRect(156, 207, 200, 6);
          c.fillRect(25, 142, 64, 8);
        }
        for (let i = 0; i < h; i += 4) {
          c.fillStyle = '#080e2018';
          c.fillRect(0, i, w, 1);
        }
        for (let i = 0; i < w; i += 4) {
          c.fillStyle = '#ffffff15';
          c.fillRect(i, 0, 1, h);
        }
        for (const f of [0, 1, 2, 3]) {
          const y = h - 38 - f * 23;
          c.beginPath();
          c.moveTo(98, y);
          c.quadraticCurveTo(184 + f * 23, y - 25, 355, y + 8);
          c.lineWidth = 5;
          c.strokeStyle = '#050c182b';
          c.stroke();
        }
        const tone = c.createLinearGradient(0, 0, 0, h);
        tone.addColorStop(0, '#0004');
        tone.addColorStop(0.2, '#fffeea0e');
        tone.addColorStop(0.7, '#0000');
        tone.addColorStop(1, '#0005');
        c.fillStyle = tone;
        c.fillRect(0, 0, w, h);
      },
      512,
      512
    );
    map.anisotropy = 4;
    const m = new T.MeshStandardMaterial({ map, roughness: 0.78, side: T.DoubleSide });
    shirts.set(id, m);
    return m;
  }
  function human(p, ref = false) {
    const joint = (parent, x = 0, y = 0, z = 0) => {
      const g = new T.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    const root = joint(p),
      body = joint(root),
      spine = joint(body, 0, 1.24),
      head = joint(spine, 0, 1.065, -0.055);
    shadow(root, 1.56);
    const own = (color) => material(color).clone();
    const skin = own(0xb57d54),
      hair = own(0x261c13),
      sleeve = own(0xe9bd37),
      trim = own(0x142b58),
      shorts = own(0x152341),
      boot = own(0xf7f3e8),
      socks = own(0xecc031);
    skin.map = texture((c, w, h) => {
      const tone = c.createLinearGradient(0, 0, w, 0);
      ['#bfb5ad', '#ede5df', '#fff', '#f6eee9', '#bfb5ad'].forEach((v, i) => tone.addColorStop(i / 4, v));
      c.fillStyle = tone;
      c.fillRect(0, 0, w, h);
      const ao = c.createLinearGradient(0, 0, 0, h);
      ao.addColorStop(0, '#291d204d');
      ao.addColorStop(0.44, '#27141800');
      ao.addColorStop(1, '#381c171f');
      c.fillStyle = ao;
      c.fillRect(0, 0, w, h);
    }, 64);
    function oval(g, m, x, y, z, a, b, d) {
      const obj = new T.Mesh(
        geo('oval', () => new T.SphereGeometry(1, soft ? 9 : 16, soft ? 6 : 10)),
        m
      );
      obj.scale.set(a, b, d);
      obj.position.set(x, y, z);
      g.add(obj);
      return obj;
    }
    const back = form(
      [
        [-0.045, 0.248, 0.157],
        [0.01, 0.272, 0.183],
        [0.06, 0.254, 0.172],
        [0.095, 0.264, 0.173],
        [0.18, 0.232, 0.139],
        [0.31, 0.246, 0.145],
        [0.5, 0.295, 0.159],
        [0.635, 0.327, 0.184],
        [0.71, 0.327, 0.157],
        [0.78, 0.246, 0.128],
        [0.807, 0.119, 0.099]
      ],
      sleeve,
      spine,
      32
    );
    form(
      [
        [0.77, 0.17, 0.123],
        [0.816, 0.133, 0.112],
        [0.827, 0.117, 0.11]
      ],
      trim,
      spine
    );
    form(
      [
        [0.79, 0.119, 0.102],
        [0.91, 0.096, 0.096],
        [1.045, 0.11, 0.112]
      ],
      skin,
      spine
    );
    const face = new T.Mesh(sculpt(0), complexions);
    head.add(face);
    const cap = joint(head);
    form(
      [
        [-0.089, 0.11, 0.07, 0.084],
        [-0.021, 0.141, 0.096, 0.059],
        [0.054, 0.15, 0.124, 0.035],
        [0.124, 0.151, 0.155, 0.004],
        [0.182, 0.131, 0.135],
        [0.219, 0.069, 0.073],
        [0.235, 0.001, 0.001]
      ],
      hair,
      cap,
      30
    );
    const curls = joint(cap);
    // Short fibre texture, with individual ridges in the silhouette.
    const fibre = texture((c, w, h) => {
      c.fillStyle = '#c7c7cc';
      c.fillRect(0, 0, w, h);
      let seed = 567;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 3200; i++) {
        const x = random() * w,
          y = random() * h;
        c.strokeStyle = i % 4 ? '#1214238a' : '#ffffff8c';
        c.lineWidth = random() * 1.3 + 0.25;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x - 1, y - 6, x + random() * 11, y - 13);
        c.stroke();
      }
    }, 256);
    hair.map = fibre;
    hair.roughness = 0.62;
    // Tufts follow the skull, with a higher swept front.
    for (let i = 0; i < (soft ? 33 : 74); i++) {
      const ring = i < (soft ? 20 : 44) ? 1 : i % 3 ? 0.62 : 0.28,
        angle = i * 2.39996;
      const lock = oval(
        curls,
        hair,
        Math.sin(angle) * ring * 0.105,
        0.172 + (1 - ring) * 0.055 + Math.sin(i * 77) * 0.013,
        Math.cos(angle) * ring * 0.112 - 0.017,
        0.035,
        0.029 + 0.012 * ring,
        0.057
      );
      lock.rotation.set(0.28, -0.27 + 0.1 * Math.cos(i), -0.12 + Math.cos(i) * 0.15);
    }
    const faceguard = joint(head);
    for (const d of [-1, 1]) {
      const ring = new T.Mesh(
        geo('visor', () => new T.TorusGeometry(0.054, 0.011, 6, 24)),
        material(0x222530)
      );
      ring.position.set(d * 0.063, 0.03, -0.143);
      ring.scale.y = 0.7;
      ring.rotation.y = -d * 0.37;
      faceguard.add(ring);
    }
    oval(faceguard, material(0x1b1f26), 0, 0.005, -0.175, 0.016, 0.034, 0.012);
    const arms = [],
      legs = [];
    for (const d of [-1, 1]) {
      oval(head, skin, d * 0.137, -0.009, 0, 0.024, 0.048, 0.027);
      oval(head, skin, d * 0.138, -0.018, -0.016, 0.016, 0.029, 0.012);
      const arm = joint(spine, d * 0.315, 0.677),
        fore = joint(arm, 0, -0.352);
      form(
        [
          [-0.29, 0.088, 0.088],
          [-0.15, 0.105, 0.112],
          [-0.035, 0.113, 0.118],
          [0.046, 0.077, 0.083],
          [0.075, 0.005, 0.005]
        ],
        sleeve,
        arm,
        14
      );
      form(
        [
          [-0.289, 0.091, 0.095],
          [-0.25, 0.095, 0.099]
        ],
        trim,
        arm,
        14
      );
      form(
        [
          [-0.392, 0.063, 0.066],
          [-0.338, 0.073, 0.076],
          [-0.258, 0.085, 0.084],
          [-0.21, 0.07, 0.078]
        ],
        skin,
        arm,
        12
      );
      form(
        [
          [-0.362, 0.045, 0.054],
          [-0.238, 0.053, 0.058],
          [-0.11, 0.069, 0.077],
          [0, 0.066, 0.068],
          [0.04, 0.041, 0.053]
        ],
        skin,
        fore,
        12
      );
      oval(fore, skin, 0, -0.405, -0.006, 0.049, 0.098, 0.064);
      oval(fore, skin, -d * 0.029, -0.403, -0.052, 0.032, 0.059, 0.027);
      arms.push({ a: arm, fore });
      const l = joint(body, d * 0.132, 1.15),
        shin = joint(l, 0, -0.528);
      form(
        [
          [-0.385, 0.146, 0.144],
          [-0.254, 0.142, 0.157],
          [-0.065, 0.149, 0.174],
          [0.063, 0.133, 0.133]
        ],
        shorts,
        l,
        16
      );
      form(
        [
          [-0.386, 0.148, 0.146],
          [-0.357, 0.147, 0.146]
        ],
        sleeve,
        l,
        16
      );
      form(
        [
          [-0.564, 0.087, 0.087],
          [-0.5, 0.096, 0.099],
          [-0.346, 0.128, 0.124],
          [-0.274, 0.127, 0.126]
        ],
        skin,
        l,
        16
      );
      form(
        [
          [-0.528, 0.054, 0.062],
          [-0.401, 0.056, 0.066],
          [-0.22, 0.085, 0.099, 0.018],
          [-0.145, 0.093, 0.1, 0.023],
          [-0.056, 0.086, 0.087]
        ],
        socks,
        shin,
        16
      );
      form(
        [
          [-0.092, 0.089, 0.094, 0.009],
          [-0.045, 0.085, 0.092, 0.004]
        ],
        trim,
        shin,
        16
      );
      oval(shin, skin, 0, -0.009, 0, 0.09, 0.099, 0.09);
      const foot = joint(shin, 0, -0.493);
      oval(foot, boot, 0, -0.018, -0.064, 0.083, 0.085, 0.164);
      oval(foot, boot, 0, -0.045, -0.162, 0.084, 0.057, 0.128);
      oval(foot, material(0x1b2032), 0, -0.086, -0.096, 0.085, 0.029, 0.189);
      legs.push({ l, shin, foot });
    }
    form(
      [
        [1.037, 0.234, 0.164],
        [1.16, 0.267, 0.17],
        [1.255, 0.247, 0.143]
      ],
      shorts,
      body,
      20
    );
    function dress(player, outfit = 'classic') {
      const k = kit(player, outfit);
      skin.color.set(player.skin).multiplyScalar(0.82);
      hair.color.set(player.hair);

      const id = player.face ?? Math.max(0, PLAYERS.indexOf(player));
      face.geometry = sculpt(id);
      cap.visible = id !== 1;
      curls.visible = id !== 4 && !ref;
      curls.scale.set(1, [1.03, 1, 0.98, 1.09, 0.9, 1][id], 1);
      curls.rotation.y = 0.5 * id;
      cap.scale.set(1, id === 2 ? 1.07 : id === 4 ? 0.95 : 1, 1);
      curls.rotation.z = [0.13, 0, -0.17, 0, 0, -0.08][id];
      faceguard.visible = !!player.mask;
      sleeve.color.set(ref ? 0x181e29 : k.a);
      trim.color.set(ref ? 0xe7f351 : k.b);
      socks.color.set(ref ? 0x151920 : k.a);
      shorts.color.set(ref ? 0x1b2229 : k.b);
      boot.color.set(k.boots);
      back.material = fabric(player, outfit, ref);
      spine.scale.x = player.build;
      head.scale.x = 1 / player.build;
    }
    if (ref) dress({ face: 4, team: 2, skin: 0xc18c65, hair: 0x342820, build: 1, number: 0 }, 'night');
    function pose(phase, jump = 0, skill = false, still = false) {
      spine.scale.y = 1;
      head.rotation.z = 0;
      const stride = Math.sin(phase),
        run = still ? 0 : 1;
      body.position.y = jump + 0.039 * run * Math.cos(phase * 2);
      spine.rotation.set(-0.14 * run, run * stride * 0.15, skill ? stride * 0.29 : stride * run * 0.042);
      head.rotation.y = -stride * 0.09 * run;
      head.rotation.x = 0.07 * run;
      arms.forEach(({ a, fore }, i) => {
        const side = i === 0 ? -1 : 1,
          w = side * stride * run;
        a.rotation.x = w * 0.82 - 0.18 * run;
        a.rotation.z = side * (skill ? 0.67 : 0.175);
        fore.rotation.x = run * (1.18 + 0.17 * w) + 0.12;
      });
      legs.forEach(({ l, shin, foot }, i) => {
        const side = i === 0 ? -1 : 1,
          w = side * stride;
        const lift = run * Math.max(0, Math.cos(phase) * side);
        l.rotation.z = side * 0.04;
        l.rotation.x = jump > 0.05 ? 0.65 - side * 0.57 : (0.23 - w * 0.81) * run;
        shin.rotation.x = jump > 0.05 ? -1.25 : (-0.12 - 0.24 * Math.max(w, 0) - 1.25 * lift) * run;
        foot.rotation.x = jump > 0.05 ? -0.4 : 0.22 * lift - 0.23 * w * run;
      });
    }
    function idle(time, angle) {
      pose(0, 0, false, true);
      const breath = Math.sin(2.5 * time);
      spine.rotation.set(0.025 + 0.014 * breath, angle + 0.045 * Math.sin(time), -0.023);
      spine.scale.y = 1 + 0.007 * breath;
      head.rotation.set(
        -0.014 + 0.021 * Math.sin(time * 1.7),
        -angle * 0.77 + 0.067 * Math.sin(1.1 * time),
        0.024 * Math.sin(1.33 * time)
      );
      arms.forEach(({ a, fore }, i) => {
        a.rotation.z = (i ? 1 : -1) * (0.195 + 0.016 * breath);
        a.rotation.x = -0.14;
        fore.rotation.x = 0.47;
      });
    }
    root.traverse((m) => {
      if (m.isMesh && !m.material.transparent) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    pose(0, 0, false, true);
    function detail(distance) {
      // Avoid drawing individual locks of hair and a high-resolution face across the pitch.
      curls.visible = distance < 12 && face.geometry === heads.get(2);
      face.visible = distance < 24;
      if (!farHead) farHead = oval(head, skin, 0, 0, 0, 0.142, 0.191, 0.15);
      farHead.visible = !face.visible;
    }
    let farHead;
    return { root, body, spine, head, arms, legs, dress, pose, idle, detail };
  }
  return { box, sphere, line, human, material, texture, shadow, ready: () => !!faces.image?.width };
}
