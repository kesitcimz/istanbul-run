import { rng, TEAMS } from './core.mjs?v=655';

export function stadium(T, scene, model, soft) {
  const rand = rng(61825),
    { box, line, texture, material } = model;
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const panel = (parent, map, w, h, x, y, z, lit = false) => {
    const face = new T.Mesh(
      new T.PlaneGeometry(w, h),
      lit ? new T.MeshBasicMaterial({ map }) : new T.MeshStandardMaterial({ map, roughness: 0.91 })
    );
    face.position.set(x, y, z);
    parent.add(face);
    return face;
  };
  const maps = [
    ['#1573b4', '#82cfe9', '#fff3d3', '#86cce5'],
    ['#201f55', '#ab6491', '#ffb472', '#f1aa82'],
    ['#040a19', '#0b1d42', '#24477c', '#162444']
  ];
  const skies = maps.map((p) =>
    texture(
      (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        p.forEach((v, i) => g.addColorStop([0, 0.172, 0.315, 1][i], v));
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
      },
      4,
      256
    )
  );
  scene.fog = new T.Fog(0xc0e1ea, 40, 167);
  // Blades, checkerboard mowing, paint, stud marks and worn touch lines.
  const grass = texture(
    (c, w, h) => {
      c.fillStyle = '#287542';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = i % 2 === 0 ? '#9fca6820' : '#00312414';
          c.fillRect(0, (h * i) / 4, w, h / 4);
          c.fillStyle = j % 2 === 0 ? '#fff88609' : '#01181607';
          c.fillRect((j * w) / 4, 0, w / 4, h);
        }
      for (let i = 0; i < 38000; i++) {
        c.fillStyle = i % 2 ? '#16251912' : '#bfd07614';
        c.fillRect(w * rand(), h * rand(), rand() * 7, rand() * 11);
      }
      c.fillStyle = '#f2ffe8e8';
      for (const m of [-6.7, -1.575, 1.575, 6.7])
        c.fillRect((m / 14 + 0.5) * w - 2, 0, Math.abs(m) > 5 ? 7 : 4, h);
      c.fillRect(19, h / 2 - 3, w - 38, 6);
      c.beginPath();
      c.ellipse(w / 2, h / 2, w * 0.195, h * 0.115, 0, 0, Math.PI * 2);
      c.lineWidth = 5;
      c.strokeStyle = '#fffde3bd';
      c.stroke();
      c.beginPath();
      c.arc(w / 2, h / 2, 8, 0, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 185000; i++) {
        const x = w * rand(),
          y = h * rand();
        c.fillStyle = ['#043a2077', '#dde89638', '#073b2666', '#81aa4140'][i % 4];
        c.fillRect(x, y, 0.7 + rand() * 1.3, rand() * 4 + 0.7);
      }
    },
    1024,
    1024
  );
  grass.anisotropy = 8;
  const turf = new T.MeshStandardMaterial({ map: grass, roughness: 0.97 });
  if (!soft) {
    turf.bumpMap = grass;
    turf.bumpScale = 0.029;
  }
  const stands = texture(
    (c, w, h) => {
      const colors = ['#aabbc4', '#b13a42', '#34547a', '#f1c551', '#e1e9ee', '#3f4346', '#2e4d74'];
      c.fillStyle = '#12203b';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 13; i++) {
        const y = 27 + i * 40;
        c.fillStyle = '#081423';
        c.fillRect(0, y + 12, w, 14);
        for (let j = 0; j < 59; j++) {
          const x = j * 18 + rand() * 4;
          if (j % 19 < 2 || rand() < 0.05) continue;
          const color = colors[Math.floor(rand() * 7)];
          const dy = y + rand() * 10;
          c.fillStyle = color;
          c.fillRect(x - 6, dy, 13, 23);
          c.strokeStyle = color;
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(x - 7, dy + 8);
          c.lineTo(x - 10, dy - 12 + rand() * 36);
          c.moveTo(x + 6, dy + 8);
          c.lineTo(x + 12, dy - 10 + rand() * 34);
          c.stroke();
          c.fillStyle = rand() > 0.5 ? '#d4a280' : '#986c53';
          c.beginPath();
          c.arc(x, dy - 5, 5, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#101928';
          c.fillRect(x - 5, dy - 10, 10, 4);
        }
      }
      const shade = c.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, '#050b1caa');
      shade.addColorStop(1, '#08152733');
      c.fillStyle = shade;
      c.fillRect(0, 0, w, h);
    },
    1024,
    512
  );
  const ads = TEAMS.map((team) =>
    texture(
      (c, w, h) => {
        c.fillStyle = '#0a1b38';
        c.fillRect(0, 0, w, h);
        c.fillStyle = team.primary;
        c.fillRect(0, 0, w, 6);
        c.fillRect(0, h - 6, w, 6);
        c.font = 'italic 900 64px Arial';
        c.textAlign = 'center';
        c.fillText('KESITCIMZ', w * 0.25, 81);
        c.fillStyle = '#f1f7ff';
        c.fillText('ISTANBUL RUN', w * 0.735, 81);
        for (let y = 0; y < h; y += 4) {
          c.fillStyle = '#05091c3d';
          c.fillRect(0, y, w, 1);
        }
      },
      1024,
      120
    )
  );
  const lights = texture(
    (c, w, h) => {
      c.fillStyle = '#26384c';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 3; j++) {
          c.fillStyle = '#fffde4';
          c.fillRect(6 + i * 28, 4 + j * 29, 23, 23);
        }
    },
    256,
    92
  );
  const glow = texture((c, w, h) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffffffdc');
    g.addColorStop(0.17, '#c4f5ff73');
    g.addColorStop(1, '#8edcff00');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const tuft = new T.BufferGeometry(),
    pts = [];
  if (!soft) {
    for (let i = 0; i < 4100; i++) {
      const x = rand() * 13.8 - 6.9,
        z = rand() * 24 - 12,
        y = 0.015 + rand() * 0.048;
      if (Math.abs(Math.abs(x) - 1.575) < 0.06) continue;
      pts.push(x - 0.012, 0, z, x + 0.013, 0, z, x + 0.03 * rand(), y, z - 0.024);
    }
    tuft.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  }
  const tiles = [],
    boards = [],
    halos = [],
    lamps = [],
    crowds = [],
    flags = [];
  const seats = group(scene);
  const groundGeo = new T.PlaneGeometry(14, 24, 1, 12);
  for (let i = 0; i < 7; i++) {
    const strip = group(seats);
    const plane = new T.Mesh(groundGeo, turf);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    strip.add(plane);
    const blades = soft
      ? null
      : new T.Mesh(tuft, new T.MeshBasicMaterial({ color: 0x498640, side: T.DoubleSide }));
    if (blades) strip.add(blades);
    const right = group(strip);
    tiles.push({ strip, blades, right });
    for (const d of [-1, 1]) {
      const inner = group(d === 1 ? right : strip, 7.12 * d);
      const screen = panel(inner, ads[0], 24, 1.05, 0, 0.525, 0, true);
      screen.rotation.y = (-d * Math.PI) / 2;
      screen.geometry = new T.PlaneGeometry(24, 1.05, 8, 1);
      boards.push(screen);
      box(0.27, 1.14, 24, 0x1a3452, 0.15 * d, 0.55, 0, inner);
      const fans = panel(inner, stands, 24, 11, d * 5, 4.26, 0);
      fans.geometry = new T.PlaneGeometry(24, 11, 6, 1);
      fans.rotation.order = 'YXZ';
      fans.rotation.y = (-d * Math.PI) / 2;
      fans.rotation.x = -0.87;
      crowds.push(fans);
      box(7.8, 0.42, 24, 0x263b54, 5 * d, 8.8, 0, inner);
      box(0.13, 0.24, 24, 0xf5faff, 1.12 * d, 8.8, 0, inner, true);
      box(0.18, 8.8, 0.16, 0x414d61, d * 2, 4.4, 9, inner);
      line([d * 2, 6.4, 9], [d * 1.12, 8.7, 6], 0.077, 0xc5ccd9, inner);
      line([d * 2, 6.4, 9], [d * 1.12, 8.7, 12], 0.077, 0xc5ccd9, inner);
      if (i % 2 === 0) {
        const mast = group(inner, d * 2, 0, -7);
        box(0.18, 11, 0.19, 0x919dab, 0, 5.5, 0, mast);
        const spot = panel(mast, lights, 4, 1.4, 0, 11, 0, true);
        spot.rotation.y = -d * 0.49;
        spot.rotation.x = 0.2;
        lamps.push(spot);
        const halo = panel(mast, glow, 9, 6, 0, 11, 0.25, true);
        halo.material.transparent = true;
        halo.material.depthWrite = false;
        halo.material.blending = T.AdditiveBlending;
        halos.push(halo);
      }
      const post = group(inner, d * 0.45, 0, 4);
      box(0.05, 3.2, 0.04, 0xb2bec9, 0, 1.6, 0, post);
      const flag = new T.Mesh(
        new T.PlaneGeometry(1.9, 1.1, 8, 2),
        new T.MeshStandardMaterial({ color: 0xffffff, side: T.DoubleSide })
      );
      flag.geometry.translate(d * 0.95, 0, 0);
      flag.position.y = 2.75;
      post.add(flag);
      flags.push(flag);
    }
  }
  const coast = group(scene),
    bridge = group(coast),
    buildings = group(scene);
  const sea = texture(
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#a5dfe3');
      g.addColorStop(0.38, '#307f99');
      g.addColorStop(1, '#0f546b');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 16000; i++) {
        c.fillStyle = rand() > 0.48 ? '#d7fff846' : '#03436140';
        c.fillRect(rand() * w, rand() * h, rand() * 14 + 0.7, rand() * 1.8 + 0.45);
      }
    },
    512,
    1024
  );
  const water = panel(coast, sea, 97, 141, 55, -0.15, -56);
  water.geometry = new T.PlaneGeometry(97, 141, 4, 47);
  water.rotation.x = -Math.PI / 2;
  for (let j = 0; j < 2; j++) {
    const ferry = group(coast, 19 + j * 23, 0, -44 - j * 23);
    box(9, 0.86, 2.66, 0xf2ece0, 0, 0.54, 0, ferry);
    box(7, 1, 2, 0xfaf4dd, -0.32, 1.35, 0, ferry);
    box(7.5, 0.17, 2.25, 0x4c3930, -0.32, 1.95, 0, ferry);
    box(1.55, 0.95, 1.4, 0xffeed7, 1.63, 2.32, 0, ferry);
    box(0.64, 1.3, 0.67, 0xf3a52f, -0.69, 2.64, 0, ferry);
    box(0.67, 0.27, 0.7, 0x132433, -0.69, 3.34, 0, ferry);
    for (let i = 0; i < 12; i++) box(0.41, 0.46, 0.05, 0x1c3544, -3.5 + i * 0.55, 1.44, 1.035, ferry);
    box(9, 0.2, 2.81, 0xc92f32, 0, 0.42, 0, ferry);
    ferry.rotation.y = 0.31;
    ferry.userData.boat = j + 1;
  }
  // A waterside safety rail stays in place along the open stand.

  for (const { strip } of tiles) {
    const rail = group(strip, 7.15, 0, 0);
    rail.userData.rail = true;
    box(0.22, 0.62, 24, 0x142944, 0, 0.32, 0, rail);
    box(0.26, 0.08, 24, 0xf1eddd, 0, 0.68, 0, rail);
    for (let i = 0; i < 6; i++) box(0.12, 0.9, 0.1, 0xf4eee0, 0, 0.48, -11 + i * 4, rail);
    box(0.07, 0.09, 24, 0xc8cfd3, 0, 0.92, 0, rail);
    const screen = panel(rail, ads[0], 24, 0.54, -0.125, 0.33, 0, true);
    screen.rotation.y = -Math.PI / 2;
    screen.geometry = new T.PlaneGeometry(24, 0.54, 12, 1);
    boards.push(screen);
  }
  const front = texture(
    (c, w, h) => {
      c.fillStyle = '#f7e9d9';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 7; j++) {
          c.fillStyle = rand() < 0.7 ? '#536780' : '#ffc37a';
          c.fillRect(i * 25 + 6, j * 36 + 7, 13, 19);
          c.fillStyle = '#ac9986';
          c.fillRect(i * 25 + 4, j * 36 + 26, 17, 2);
        }
    },
    128,
    256
  );
  for (const [x, z] of [
    [27, -101],
    [-12, -108]
  ]) {
    const shore = group(buildings, x, 0, z);
    const dome = new T.Mesh(
      new T.SphereGeometry(3.95, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      material(0x586577)
    );
    dome.position.y = 8.6;
    shore.add(dome);
    box(8.4, 8.7, 6.6, 0xe1d3bd, 0, 4.3, 0, shore);
    for (const d of [-5, 5]) {
      line([d, 1, 0], [d, 14, 0], 0.42, 0xe4d8c9, shore);
      line([d, 11, 0], [d, 11.54, 0], 0.67, 0xf5e8da, shore);
      const cap = new T.Mesh(new T.ConeGeometry(0.5, 3.73, 9), material(0x4e5d6e));
      cap.position.set(d, 15.85, 0);
      shore.add(cap);
    }
  }

  for (let i = 0; i < 52; i++) {
    const x = 12 + rand() * 65;
    box(
      2 + rand() * 4,
      0.017,
      0.05 + rand() * 0.14,
      i % 2 ? 0x64b7c7 : 0x3da4b5,
      x,
      -0.109,
      -rand() * 97,
      coast
    );
  }
  // Actual suspension geometry over the water beyond the pitch.
  const steel = 0xcdd9e4;
  for (const x of [-16, 20]) {
    for (const z of [-92, -87]) box(0.86, 21, 0.8, steel, x, 10.3, z, bridge);
    for (const h of [5, 17, 19.8]) box(0.95, 0.68, 5.8, steel, x, h, -89.5, bridge);
    box(1, 0.5, 6, 0xf44a3f, x, 20.7, -89.5, bridge, true);
  }
  box(113, 0.72, 5.8, 0x8294a9, 6, 5, -89.5, bridge);
  box(112, 0.18, 0.16, 0xf8c990, 6, 5.45, -86.7, bridge, true);
  for (const z of [-92, -87]) {
    for (let j = -9; j < 33; j++) {
      const height = (n) => 6.25 + 13.6 * ((n - 12) / 12) ** 2;
      const y = (n) => (n < 0 ? 19.85 + n * 1.2 : n > 24 ? 19.85 - (n - 24) * 1.2 : height(n));
      const x = -16 + 1.5 * j;
      line([x, y(j), z], [x + 1.5, y(j + 1), z], 0.123, steel, bridge);
      if (z === -87) line([x, 5, z], [x, y(j), z], 0.047, steel, bridge);
    }
  }
  for (let i = 0; i < 30; i++) {
    const x = i * 3.86 - 46,
      h = 2.4 + rand() * 6.8;
    const facade = box(3.75, h, 3, i % 2 ? 0xb9987f : 0xe6d7bf, x, h / 2, -111 - rand() * 6, buildings);
    panel(buildings, front, 3.73, h, x, h / 2, facade.position.z + 1.52);
    box(4, 0.45, 3.4, 0x9d5342, x, h, facade.position.z, buildings);
  }
  const end = group(scene, 0, 0, -107);
  panel(end, stands, 85, 18, 0, 8, 0);
  panel(end, ads[0], 41, 4, 0, 15, 0.15, true);
  for (const x of [-20, 0, 20]) panel(end, lights, 8, 2, x, 19, 0, true);
  const gulls = [];
  for (let j = 0; j < 7; j++) {
    const bird = group(coast);
    const wings = [-1, 1].map((d) => {
      const pivot = group(bird);
      box(1.3, 0.08, 0.39, 0xfff8ec, d * 0.64, 0, 0, pivot);
      return pivot;
    });
    gulls.push({ bird, wings });
  }
  let last = -1;
  return (s, team, loc) => {
    scene.background = skies[loc];
    scene.fog.color.set([0xbbd9df, 0xc68b86, 0x1a2c4e][loc]);
    const time = s.tick / 60;
    if (last !== team) {
      boards.forEach((m) => (m.material.map = ads[team]));
      flags.forEach((m, i) => m.material.color.set(i % 2 ? TEAMS[team].primary : TEAMS[team].secondary));
      last = team;
    }
    tiles.forEach(({ strip, blades, right }, i) => {
      const z = 16 - ((i * 24 - (s.dist % 168) + 168) % 168);
      strip.position.z = z;
      if (blades) blades.visible = z > -20;
      right.visible = loc === 2;
      strip.visible = z > -106;
    });
    for (let i = 0; i < flags.length; i++) {
      const flag = flags[i],
        pos = flag.geometry.attributes.position;
      for (let k = 0; k < pos.count; k++)
        pos.setZ(k, (0.29 * Math.sin((k % 9) * 0.75 - time * 5 + i) * Math.abs(pos.getX(k))) / 1.9);
      pos.needsUpdate = true;
      flag.rotation.y = 0.5 * Math.sin(time * 1.1 + i);
      crowds[i].position.y = 4.26 + 0.065 * Math.sin(8 * time + i);
    }
    halos.forEach((m, i) => (m.material.opacity = (loc === 2 ? 0.9 : 0.33) + 0.06 * Math.sin(time * 3 + i)));
    for (const o of coast.children)
      if (o.userData.boat) {
        o.position.x = 16 + o.userData.boat * 9 + Math.sin(time * 0.17) * 8;
        o.position.y = 0.06 * Math.sin(time * 2.5);
      }
    coast.visible = loc !== 2;
    end.visible = loc === 2;
    buildings.visible = loc !== 2;
    bridge.position.set(loc === 0 ? 8 : 0, 0, loc === 0 ? 0 : 20 + (s.dist % 400) * 0.065);
    gulls.forEach(({ bird, wings }, i) => {
      bird.position.set(((time * 4 + 7 * i) % 64) - 32, 12 + Math.sin(time + i) + i * 0.64, -58 + i * 2);
      wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * Math.sin(time * 5 + i) * 0.5));
    });
  };
}
