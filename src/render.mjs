import { PLAYERS, TEAMS, MAPS, route } from './core.mjs';
const colors = { shield: '#5a88ff', magnet: '#e85ebd', turbo: '#ffb833' };
const laneX = (l) => l * 3.15;
const shade = (c) => '#' + c.toString(16).padStart(6, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function kit(player, outfit) {
  const t = TEAMS[player.team];
  return {
    a:
      outfit === 'away'
        ? player.team === 2
          ? '#20252c'
          : '#f3f5f4'
        : outfit === 'night'
          ? '#17252c'
          : t.primary,
    b: t.secondary,
    boots: outfit === 'gold' ? '#edba35' : '#e8e8de'
  };
}
function makeThree(canvas, quality) {
  const T = window.THREE;
  if (!T) throw Error('Three.js yok');
  const r = new T.WebGLRenderer({
    canvas,
    antialias: quality !== 'low',
    powerPreference: 'high-performance'
  });
  r.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : quality === 'high' ? 2 : 1.35)
  );
  r.outputColorSpace = T.SRGBColorSpace;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.1;
  return r;
}
function setup(T) {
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
        const dark = ref || outfit === 'night' || (player.team === 2 && outfit === 'away');
        c.fillStyle = ref ? '#111821' : kitColors.a;
        c.fillRect(0, 0, w, h);
        if (home && !ref) {
          c.fillStyle = kitColors.b;
          if (player.team === 1) c.fillRect(0, 0, w / 2, h);
          else for (let x = 0; x < w; x += w / 8) c.fillRect(x, 0, w / 16, h);
        }
        if (!ref && !home) {
          c.fillStyle = TEAMS[player.team].primary;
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
      head = joint(spine, 0, 1.1, -0.075);
    shadow(root, 1.56);
    const own = (color) => material(color).clone();
    const skin = own(0xb57d54),
      hair = own(0x261c13),
      sleeve = own(0xe9bd37),
      trim = own(0x142b58),
      shorts = own(0x152341),
      boot = own(0xf7f3e8),
      socks = own(0xecc031);
    function oval(g, m, x, y, z, a, b, d) {
      const obj = new T.Mesh(
        geo('oval', () => new T.SphereGeometry(1, 16, 10)),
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
        [0.91, 0.086, 0.087],
        [1.045, 0.11, 0.112]
      ],
      skin,
      spine
    );
    form(
      [
        [-0.168, 0.046, 0.062, -0.066],
        [-0.14, 0.096, 0.112, -0.029],
        [-0.077, 0.128, 0.128, -0.018],
        [0.036, 0.144, 0.148],
        [0.12, 0.133, 0.132],
        [0.175, 0.086, 0.099],
        [0.19, 0.002, 0.002]
      ],
      skin,
      head
    );
    const cap = joint(head);
    form(
      [
        [-0.082, 0.096, 0.051, 0.084],
        [-0.042, 0.125, 0.089, 0.056],
        [0.025, 0.15, 0.131, 0.021],
        [0.099, 0.152, 0.157],
        [0.17, 0.126, 0.136],
        [0.204, 0.07, 0.094],
        [0.22, 0.002, 0.002]
      ],
      hair,
      cap
    );
    const tuft = oval(cap, hair, -0.009, 0.168, -0.06, 0.136, 0.076, 0.13);
    tuft.rotation.z = 0.14;
    oval(head, skin, 0, -0.028, -0.149, 0.029, 0.044, 0.03);
    const mask = oval(head, material(0x222832), 0, 0.006, -0.141, 0.135, 0.044, 0.022);
    const arms = [],
      legs = [];
    for (const d of [-1, 1]) {
      oval(head, skin, d * 0.137, -0.009, 0, 0.028, 0.052, 0.027);
      oval(head, material(0x22232a), d * 0.06, 0.01, -0.142, 0.017, 0.008, 0.009);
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
      skin.color.set(player.skin);
      hair.color.set(player.hair);
      cap.visible = player.number !== 9 || player.team !== 0;
      tuft.visible = player.team !== 2 || player.number === 9;
      mask.visible = !!player.mask;
      sleeve.color.set(ref ? 0x181e29 : k.a);
      trim.color.set(ref ? 0xe7f351 : k.b);
      socks.color.set(ref ? 0x151920 : k.a);
      shorts.color.set(ref ? 0x1b2229 : k.b);
      boot.color.set(k.boots);
      back.material = fabric(player, outfit, ref);
      spine.scale.x = player.build;
      head.scale.x = 1 / player.build;
    }
    if (ref) dress({ team: 2, skin: 0xc18c65, hair: 0x342820, build: 1, number: 0 }, 'night');
    function pose(phase, jump = 0, skill = false, still = false) {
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
    pose(0, 0, false, true);
    return { root, body, arms, legs, dress, pose };
  }
  return { box, sphere, line, human, material, texture, shadow };
}
class ThreeView {
  constructor(target, quality) {
    const T = window.THREE;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
    target.before(this.canvas);
    try {
      this.r = makeThree(this.canvas, quality);
    } catch (e) {
      this.canvas.remove();
      throw e;
    }
    this.target = target;
    target.style.opacity = '0';
    this.T = T;
    this.scene = new T.Scene();
    this.scene.fog = new T.Fog(0x9baeb7, 45, 155);
    this.camera = new T.PerspectiveCamera(55, 1, 0.1, 220);
    this.setup = setup(T);
    const { box, sphere, line, human, shadow } = this.setup;
    this.hemi = new T.HemisphereLight(0xe6faff, 0x334b34, 2.5);
    this.sun = new T.DirectionalLight(0xffdbb2, 2.8);
    this.sun.position.set(-14, 20, 8);
    this.scene.add(this.hemi, this.sun);
    this.scene.background = new T.Color(0x92bfdb);
    box(14, 0.12, 200, 0x347e42, 0, -0.09, -80, this.scene);
    box(80, 0.12, 200, 0x217991, 47, -0.24, -80, this.scene);
    box(42, 0.15, 200, 0x655f56, -28, -0.17, -80, this.scene);
    this.tiles = [];
    this.trims = [];
    this.grass = [];
    const crowdColors = [0x345968, 0xe3d9bd, 0xa43b32, 0x172b43, 0xf0bd47, 0x3a4045];
    for (let i = 0; i < 19; i++) {
      const g = new T.Group();
      this.scene.add(g);
      this.tiles.push(g);
      const turf = box(14, 0.03, 8, i % 2 ? 0x307d40 : 0x39894a, 0, 0, 0, g);
      this.grass.push(turf);
      for (const x of [-6.9, -1.58, 1.58, 6.9]) box(0.06, 0.023, 8, 0xecead4, x, 0.03, 0, g);
      if (i % 3 === 0) box(14, 0.023, 0.07, 0xecead4, 0, 0.03, 0, g);
      box(0.18, 0.65, 8, 0x243139, -7.2, 0.32, 0, g);
      box(0.18, 0.65, 8, 0x243139, 7.2, 0.32, 0, g);
      const trim = box(0.2, 0.13, 7.7, 0xf5d329, -7.24, 0.63, 0, g);
      trim.material = trim.material.clone();
      this.trims.push(trim);
      const trim2 = box(0.2, 0.13, 7.7, 0xf5d329, 7.24, 0.63, 0, g);
      trim2.material = trim2.material.clone();
      this.trims.push(trim2);
      for (let j = 0; j < 3; j++) {
        box(2.15, 0.48, 7.95, 0x75838b, -8.8 - j * 1.7, j * 0.77 + 0.2, 0, g);
        for (let k = 0; k < (quality === 'low' ? 3 : 5); k++) {
          const z = -3.5 + k * (quality === 'low' ? 3.1 : 1.7);
          const color = crowdColors[(i * 7 + j * 3 + k) % crowdColors.length];
          box(0.43, 0.43, 0.4, color, -8.4 - j * 1.7, j * 0.77 + 0.65, z, g);
          sphere(0.14, 0xe1b28b, -8.4 - j * 1.7, j * 0.77 + 0.98, z, g);
        }
      }
      if (i % 4 === 0) {
        box(0.18, 10, 0.18, 0x8d9fa8, -14, 5, 0, g);
        box(3, 0.6, 0.25, 0xe6edf1, -14, 10, 0, g, true);
        box(0.17, 9, 0.17, 0x8798a0, 9, 4.5, 0, g);
        box(2.4, 0.55, 0.25, 0xe6edf1, 9, 9, 0, g, true);
        box(0.08, 1.7, 0.08, 0xe2e3d3, 7.4, 1.55, 3, g);
        const flag = box(0.7, 0.43, 0.035, 0xf5d329, 7.73, 2.24, 3, g);
        flag.material = flag.material.clone();
        this.trims.push(flag);
      }
    }
    this.bridge = new T.Group();
    this.scene.add(this.bridge);
    for (const x of [15, 43]) {
      for (const zz of [-91, -86]) box(0.75, 20, 0.75, 0xb8c6cb, x, 9.8, zz, this.bridge);
      box(0.8, 0.7, 5.7, 0xced5d5, x, 17, -88.5, this.bridge);
    }
    box(72, 0.5, 5.5, 0xaebec5, 28, 5, -88.5, this.bridge);
    for (const zz of [-91, -86]) {
      for (let i = 0; i < 16; i++) {
        const x = 15 + i * 1.8;
        const u = (x - 15) / 28,
          y = 17 - 10 * Math.sin(Math.PI * u);
        line(
          [x, y, zz],
          [x + 1.8, 17 - 10 * Math.sin(Math.PI * (u + 1.8 / 28)), zz],
          0.07,
          0xcddae1,
          this.bridge
        );
        line([x, y, zz], [x, 5.4, zz], 0.025, 0xb8c6cb, this.bridge);
      }
    }
    for (let i = 0; i < 20; i++) {
      const x = -36 + i * 4,
        h = 2.8 + ((i * 13) % 8);
      box(3.7, h, 4, [0xb5a99b, 0xa3aab0, 0xc8bea9][i % 3], x, h / 2, -119 - (i % 3) * 4, this.scene);
      box(3.9, 0.25, 4.2, 0x795c52, x, h, -119 - (i % 3) * 4, this.scene);
    }
    this.stadium = new T.Group();
    this.scene.add(this.stadium);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 9; j++) {
        const z = -j * 9;
        box(0.33, 7, 0.33, 0x8fadb4, side * 14, 3.5, z, this.stadium);
        box(3.9, 0.35, 8.95, 0x273b47, side * 12.5, 7.0, z, this.stadium);
        box(3.4, 0.18, 0.25, 0xeffcff, side * 12.5, 6.7, z, this.stadium, true);
      }
    }
    this.goalFrame = new T.Group();
    this.scene.add(this.goalFrame);
    for (const x of [-3.7, 3.7]) box(0.13, 2.4, 0.13, 0xf5f5ed, x, 1.2, 0, this.goalFrame);
    box(7.5, 0.13, 0.13, 0xf5f5ed, 0, 2.4, 0, this.goalFrame);
    for (let x = -3.6; x <= 3.6; x += 0.6) line([x, 0, -1.25], [x, 2.4, 0], 0.012, 0xd2dfdc, this.goalFrame);
    for (let y = 0.2; y < 2.4; y += 0.4)
      line([-3.7, y, -1.25 + y * 0.52], [3.7, y, -1.25 + y * 0.52], 0.012, 0xd2dfdc, this.goalFrame);
    this.goalFrame.visible = false;
    this.shotBall = sphere(0.29, 0xf5f5e9, 0, 0.4, 0, this.scene);
    this.shotBall.visible = false;
    this.player = human(this.scene);
    this.ref = human(this.scene, true);
    this.ref.root.visible = false;
    this.ref.body.rotation.y = Math.PI;
    this.ref.arms[1].a.add(box(0.25, 0.36, 0.035, 0xff1e38, 0, -0.92, 0, new T.Group(), true));
    this.pool = { defender: [], ball: [], shield: [], magnet: [], turbo: [] };
    this.active = new Map();
    this.look = 0;
    this.lastKit = '';
    this.quality = quality;
    this.setSize();
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.target.style.opacity = '1';
      this.canvas.style.visibility = 'hidden';
    });
  }
  setSize() {
    const w = innerWidth,
      h = innerHeight;
    this.r.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  setQuality(q) {
    this.quality = q;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, q === 'low' ? 1 : q === 'high' ? 2 : 1.35));
    this.setSize();
  }
  object(kind) {
    const pool = this.pool[kind];
    if (pool.length) {
      const g = pool.pop();
      g.visible = true;
      return g;
    }
    const {
      T,
      setup: { human, sphere, box, shadow, material }
    } = this;
    const g = new T.Group();
    this.scene.add(g);
    if (kind === 'defender') {
      const h = human(g);
      h.dress({ team: 1, number: 4, skin: 0xaa7959, hair: 0x211b17, build: 1.07 }, 'night');
      h.root.rotation.y = Math.PI;
      h.pose(0);
      h.arms.forEach((a) => (a.a.rotation.z *= 2));
      g.userData.human = h;
    } else {
      shadow(g, 0.7);
      if (kind === 'ball') {
        sphere(0.3, 0xf6f5ec, 0, 0.48, 0, g);
        for (let j = 0; j < 8; j++) {
          const a = (j * Math.PI) / 4;
          sphere(0.09, 0x25272a, Math.sin(a) * 0.25, 0.48 + Math.cos(a) * 0.25, j % 2 ? 0.09 : -0.09, g);
        }
      } else {
        sphere(0.33, kind === 'shield' ? 0x5a88ff : kind === 'magnet' ? 0xe85ebd : 0xffb833, 0, 0.65, 0, g);
        box(0.2, 0.08, 0.6, 0xfff4b9, 0, 0.65, 0, g, true);
      }
    }
    return g;
  }
  draw(s, selected, outfit, cinematic = 0, front = false) {
    if (this.lost) return;
    const T = this.T,
      team = TEAMS[PLAYERS[selected].team];
    const key = selected + outfit;
    if (this.lastKit !== key) {
      this.player.dress(PLAYERS[selected], outfit);
      this.trims.forEach((m) => m.material.color.set(team.primary));
      this.lastKit = key;
    }
    const dist = s?.dist || 0,
      phase = dist * 0.58,
      loc = s ? route(s) : 0;
    this.look += (laneX(s?.lane || 0) - this.look) * 0.19;
    this.player.root.position.x = this.look;
    this.player.pose(phase, s?.jump || 0, s?.skill > 0);
    this.tiles.forEach((g, i) => (g.position.z = 8 - ((i * 8 - (dist % 152) + 152) % 152)));
    const night = loc === 2 ? 1 : loc === 1 ? 0.45 : clamp(dist / 800, 0, 0.55);
    this.scene.background.setRGB(0.49 - night * 0.42, 0.68 - night * 0.58, 0.83 - night * 0.64);
    this.bridge.visible = loc !== 2;
    this.bridge.position.z = loc === 1 ? 28 : 0;
    this.stadium.visible = loc === 2;
    const goalAge = s ? (s.tick - s.lastGoalTick) / 60 : 999;
    const goalFx = goalAge >= 0 && goalAge < 1.05;
    this.goalFrame.visible = !!s?.goal || goalFx;
    this.goalFrame.position.z = goalFx ? -20 : -26 + shotPositionFor(s) * 11;
    this.shotBall.visible = goalFx;
    if (goalFx) {
      const p = clamp(goalAge / 0.85, 0, 1);
      this.shotBall.position.set(this.look * (1 - p), 0.45 + Math.sin(p * Math.PI) * 2.1, -p * 20);
      this.shotBall.rotation.x = p * 10;
    }
    this.scene.fog.color.copy(this.scene.background);
    this.hemi.intensity = 2.1 - night * 1.0;
    this.sun.intensity = 2.9 - night * 1.75;
    this.sun.color.setRGB(1, 0.85 - night * 0.15, 0.69 + night * 0.3);
    // Pool obstacle meshes; don't allocate/dispose them every frame.
    const rows = s?.rows || [],
      alive = new Set(rows);
    for (const [o, g] of this.active)
      if (!alive.has(o)) {
        g.visible = false;
        this.pool[o.kind].push(g);
        this.active.delete(o);
      }
    for (const o of rows) {
      let g = this.active.get(o);
      if (!g) {
        g = this.object(o.kind);
        this.active.set(o, g);
      }
      g.position.set(laneX(o.lane), 0, -(o.at - dist));
      if (o.kind !== 'defender') g.rotation.y = phase * 0.7;
      else g.userData.human.pose(-phase * 0.5);
    }
    this.ref.root.visible = cinematic > 0;
    if (cinematic > 0) {
      this.player.pose(0, 0, false, true);
      this.ref.root.position.set(this.look + 1.25, 0, 0.3);
      this.ref.arms[1].a.rotation.z = -2.86;
      this.ref.arms[1].fore.rotation.x = 0;
      this.camera.position.set(this.look + 3.3 * cinematic, 3.1, 6.7 - 2.6 * cinematic);
      this.camera.lookAt(this.look + 0.55, 1.35, 0);
    } else {
      const portrait = innerWidth / innerHeight < 0.8;
      this.camera.position.set(this.look * 0.38, portrait ? 5.5 : 4.55, portrait ? 10.4 : 8.2);
      this.camera.lookAt(this.look * 0.28, 1.05, -13);
    }
    this.r.render(this.scene, this.camera);
  }
}
function poly(c, pts, fill) {
  c.fillStyle = fill;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function circle(c, x, y, r, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
  c.fill();
}
function rect(c, x, y, w, h, fill) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}
function person2d(c, x, y, size, player, outfit, phase = 0, ref = false) {
  const k = kit(player, outfit),
    skin = shade(player.skin),
    dye = shade(player.hair);
  const shirt = ref ? '#181c26' : k.a,
    pants = ref ? '#121a26' : k.b;
  const back = !!player.name,
    home = outfit === 'classic' || outfit === 'gold',
    stride = ref ? 0 : Math.sin(phase);
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.lineCap = 'round';
  function oval(cx, cy, w, h, tint, angle = 0) {
    c.fillStyle = tint;
    c.beginPath();
    c.ellipse(cx, cy, w, h, angle, 0, 2 * Math.PI);
    c.fill();
  }
  function limb(ax, ay, bx, by, width, tint) {
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.lineWidth = width;
    c.strokeStyle = tint;
    c.stroke();
    c.lineWidth = width * 0.36;
    c.strokeStyle = '#ffffff1a';
    c.stroke();
  }
  oval(0, 0, 0.49, 0.092, '#03171478');
  c.translate(stride * 0.029, Math.cos(phase * 2) * 0.027);
  for (const side of [-1, 1]) {
    const t = side * stride,
      lift = ref ? 0 : 0.29 * Math.max(0, Math.cos(phase) * side);
    const hip = side * 0.123,
      knee = hip + side * 0.031,
      ankle = knee - t * 0.085 + side * (back ? 0 : 0.065);
    limb(hip, -0.91, knee, -0.53 + lift * 0.47, 0.168, skin);
    limb(knee, -0.49 + lift * 0.47, ankle, -0.127 + lift, 0.121, shirt);
    limb(knee, -0.485 + lift * 0.47, knee, -0.45 + lift * 0.47, 0.13, pants);
    limb(hip, -0.96, hip + side * 0.03, -0.75 + lift * 0.42, 0.243, pants);
    limb(hip, -0.68 + lift * 0.42, hip + side * 0.042, -0.68 + lift * 0.42, 0.053, shirt);
    oval(ankle, -0.104 + lift, 0.089, 0.135, k.boots, side * 0.17);
    oval(ankle, -0.077 + lift, 0.073, 0.105, '#182132', side * 0.17);
    for (let n = 0; n < 3; n++) oval(ankle - 0.028 + n * 0.028, -0.045 + lift, 0.009, 0.017, '#d2cfbc');
    const armX = side * (0.369 + 0.037 * t),
      armY = -1.22 + 0.115 * t;
    const handX = side * (0.325 + 0.094 * t),
      handY = ref && side < 0 ? -2.15 : armY + 0.17 - 0.12 * t;
    limb(side * 0.245, -1.523, armX, armY, 0.142, skin);
    limb(armX, armY, handX, handY, 0.117, skin);
    oval(handX, handY, 0.061, 0.081, skin);
    limb(side * 0.235, -1.538, side * 0.33, -1.378 + 0.052 * t, 0.193, shirt);
    limb(side * 0.307, -1.32 + 0.052 * t, side * 0.41, -1.361 + 0.052 * t, 0.046, pants);
  }
  c.scale(player.build || 1, 1);
  oval(0, -0.96, 0.25, 0.134, pants);
  limb(0, -1.71, 0, -1.55, 0.172, skin);
  c.save();
  c.beginPath();
  c.moveTo(-0.29, -1.56);
  c.quadraticCurveTo(0, -1.704, 0.29, -1.56);
  c.lineTo(0.22, -1.12);
  c.lineTo(0.244, -0.945);
  c.quadraticCurveTo(0, -0.889, -0.244, -0.945);
  c.lineTo(-0.22, -1.12);
  c.closePath();
  c.clip();
  rect(c, -0.3, -1.75, 0.6, 0.9, shirt);
  if (home && !ref) {
    if (player.team === 1) rect(c, -0.3, -1.7, 0.3, 0.83, pants);
    else for (let i = -2; i <= 2; i++) rect(c, 0.14 * i - 0.033, -1.66, 0.066, 0.8, pants);
  }
  const sheen = c.createLinearGradient(-0.28, 0, 0.28, 0);
  ['#030b2399', '#fff2', '#0000', '#030b2344', '#fff5'].forEach((t, i) => sheen.addColorStop(i / 4, t));
  rect(c, -0.3, -1.75, 0.6, 0.9, sheen);
  c.restore();
  oval(0, -1.609, 0.124, 0.043, pants);
  if (!ref) {
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.strokeStyle = '#091427';
    c.lineWidth = 0.032;
    c.lineJoin = 'round';
    if (back) {
      const name = player.name.split(' ').pop().toUpperCase();
      c.font = 'bold .066px Arial';
      c.strokeText(name, 0, -1.465, 0.385);
      c.fillText(name, 0, -1.465, 0.385);
    }
    c.font = '900 .338px Arial';
    c.strokeText(player.number, 0, -1.134, 0.31);
    c.fillText(player.number, 0, -1.134, 0.31);
  }
  oval(0, -1.818, 0.15, 0.187, skin);
  for (const d of [-1, 1]) oval(d * 0.148, -1.808, 0.029, 0.044, skin);
  if (player.team !== 0 || player.number !== 9)
    oval(0, back ? -1.877 : -1.957, 0.16, back ? 0.148 : 0.083, dye);
  if (!back) for (const d of [-1, 1]) oval(d * 0.063, -1.819, 0.024, 0.012, '#191522');
  c.restore();
}
class FlatView {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.look = 0;
    this.panorama = document.createElement('img');
    this.panorama.src = new URL('../assets/bogaz.webp', import.meta.url).href;
    this.setSize();
  }
  setSize() {
    this.c.width = innerWidth;
    this.c.height = innerHeight;
  }
  draw(s, selected, outfit, cinematic = 0) {
    const c = this.ctx,
      w = this.c.width,
      h = this.c.height,
      dist = s?.dist || 0,
      loc = s ? route(s) : 0,
      team = TEAMS[PLAYERS[selected].team];
    this.look += ((s?.lane || 0) - this.look) * 0.2;
    const horizon = h * 0.32,
      sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, ['#479ac8', '#654b8c', '#101d3a'][loc]);
    sky.addColorStop(1, ['#d7e8d3', '#f4a36e', '#3c5573'][loc]);
    rect(c, 0, 0, w, h, sky);
    if (!this.panorama.naturalWidth) {
      circle(c, w * 0.76, horizon * 0.3, horizon * 0.11, loc === 2 ? '#cce5f7' : '#fff1b3');
      rect(c, 0, horizon * 0.67, w, horizon * 0.35, '#247688');
      for (let i = 0; i < 36; i++) {
        const x = (w * i) / 35,
          bh = horizon * (0.06 + ((i * 19) % 13) / 100);
        rect(c, x, horizon * 0.7 - bh, w * 0.028, bh, i % 2 ? '#849096' : '#b6b6af');
      }
      c.strokeStyle = '#d1d6ce';
      c.lineWidth = Math.max(1, w * 0.003);
      c.beginPath();
      c.moveTo(w * 0.05, horizon * 0.65);
      c.lineTo(w * 0.98, horizon * 0.65);
      c.stroke();
      for (const x of [0.25, 0.75]) {
        rect(c, w * x, horizon * 0.18, w * 0.012, horizon * 0.53, '#cdd6d9');
        rect(c, w * (x + 0.04), horizon * 0.18, w * 0.012, horizon * 0.53, '#cdd6d9');
        rect(c, w * x, horizon * 0.27, w * 0.052, horizon * 0.025, '#cdd6d9');
      }
      c.beginPath();
      c.moveTo(0, horizon * 0.65);
      c.quadraticCurveTo(w * 0.14, horizon * 0.72, w * 0.27, horizon * 0.18);
      c.quadraticCurveTo(w * 0.52, horizon * 1.1, w * 0.77, horizon * 0.18);
      c.quadraticCurveTo(w * 0.9, horizon * 0.72, w, horizon * 0.65);
      c.stroke();
    } else {
      const image = this.panorama;
      const sw = Math.min(image.naturalWidth, (image.naturalHeight * 0.75 * w) / horizon);
      const sh = Math.min(image.naturalHeight * 0.8, (sw * horizon) / w);
      c.globalAlpha = [0.62, 0.78, 1][loc];
      c.drawImage(
        image,
        (image.naturalWidth - sw) * 0.44,
        image.naturalHeight * 0.77 - sh,
        sw,
        sh,
        0,
        0,
        w,
        horizon
      );
      c.globalAlpha = 1;
    }
    const border = c.createLinearGradient(0, horizon, 0, h);
    border.addColorStop(0, '#233646');
    border.addColorStop(0.73, '#0c1c2c');
    rect(c, 0, horizon, w, h - horizon, border);
    const project = (l, z) => {
      const p = clamp(1 - z / 90, 0, 1.12);
      const q = p * p;
      return { x: w / 2 + l * w * 0.245 * q, y: horizon + (h * 0.85 - horizon) * q, scale: q };
    };
    poly(
      c,
      [
        [-w * 0.17, h],
        [w * 1.17, h],
        [w * 0.5, horizon]
      ],
      '#337d42'
    );
    for (let i = 0; i < 18; i++) {
      const z = (i * 6 - (dist % 6) + 108) % 108,
        p = project(0, z),
        n = project(0, z + 6);
      const a = w * 0.49 * p.scale,
        b = w * 0.49 * n.scale;
      poly(
        c,
        [
          [p.x - a, p.y],
          [p.x + a, p.y],
          [n.x + b, n.y],
          [n.x - b, n.y]
        ],
        i % 2 ? '#32854d' : '#2b7944'
      );
    }
    const turf = c.createLinearGradient(0, horizon, 0, h);
    turf.addColorStop(0, '#b5daf039');
    turf.addColorStop(0.5, '#05121711');
    turf.addColorStop(1, '#02182970');
    rect(c, 0, horizon, w, h - horizon, turf);
    for (const lane of [-1.98, -0.5, 0.5, 1.98]) {
      const near = project(lane, -11),
        far = project(lane, 90);
      poly(
        c,
        [
          [near.x - 2, near.y],
          [near.x + 2, near.y],
          [far.x, far.y]
        ],
        '#e6e4cb'
      );
    }
    for (const side of [-1, 1])
      for (let i = 10; i >= 0; i--) {
        const z = (i * 9 - (dist % 99) + 99) % 99,
          p = project(side * 2.4, z);
        const sz = Math.max(1, p.scale * w * 0.172);
        if (sz < 2) continue;
        rect(c, p.x - sz * 0.5, p.y - sz * 0.51, sz, sz * 0.51, '#132437');
        rect(c, p.x - sz * 0.5, p.y - sz * 0.033, sz, sz * 0.033, team.primary);
        for (let k = 0; k < 25; k++) {
          const cx = p.x - sz * 0.48 + sz * 0.04 * k,
            cy = p.y - sz * (0.36 + 0.07 * Math.sin(k * 13 + i));
          circle(c, cx, cy, sz * 0.018, ['#e8d0a4', '#96aeb8', '#dd9d35', team.primary][k % 4]);
          rect(
            c,
            cx - sz * 0.017,
            cy + sz * 0.024,
            sz * 0.034,
            sz * 0.067,
            k % 3 === 0 ? team.primary : team.secondary
          );
        }
        if (sz > 49) {
          c.font = 'italic 900 ' + sz * 0.094 + 'px Arial';
          c.fillStyle = '#fff';
          c.textAlign = 'center';
          c.fillText('KESITCIMZ', p.x, p.y - sz * 0.102);
        }
      }
    const goalAge = s ? (s.tick - s.lastGoalTick) / 60 : 999;
    if (s?.goal || (goalAge >= 0 && goalAge < 1.05)) {
      const left = project(-1.4, 29),
        right = project(1.4, 29),
        gh = left.scale * h * 0.17;
      rect(c, left.x, left.y - gh, Math.max(2, right.x - left.x), 3, '#e8eee5');
      rect(c, left.x, left.y - gh, 3, gh, '#e8eee5');
      rect(c, right.x, left.y - gh, 3, gh, '#e8eee5');
    }
    if (goalAge >= 0 && goalAge < 1.05) {
      const v = clamp(goalAge / 0.85, 0, 1),
        q = project(this.look * (1 - v), 29 * v);
      circle(c, q.x, q.y - Math.sin(v * Math.PI) * h * 0.1, Math.max(5, 14 * q.scale), '#fff8df');
    }
    for (const o of [...(s?.rows || [])].sort((a, b) => b.at - a.at)) {
      const p = project(o.lane, o.at - dist);
      if (!p.scale) continue;
      const size = Math.max(1, p.scale * Math.min(w * 0.1, 60));
      if (o.kind === 'defender')
        person2d(
          c,
          p.x,
          p.y,
          size,
          { team: 2, skin: 0xb78462, hair: 0x272222, number: 4 },
          'night',
          -phaseFor(dist)
        );
      else {
        circle(c, p.x, p.y - size * 0.3, size * 0.27, o.kind === 'ball' ? '#f4f4df' : colors[o.kind]);
        circle(c, p.x, p.y - size * 0.3, size * 0.09, '#14242c');
      }
    }
    const p = project(this.look, 0),
      size = Math.min(w * 0.139, h * 0.145, 104) * (1 + cinematic * 0.4);
    person2d(c, p.x, p.y - (s?.jump || 0) * size * 0.6, size, PLAYERS[selected], outfit, phaseFor(dist));
    if (cinematic) {
      person2d(
        c,
        p.x + size * 1.25,
        p.y,
        size,
        { team: 2, skin: 0xc58b65, hair: 0x34251c, number: 0 },
        'night',
        0,
        true
      );
      rect(c, p.x + size * 0.77, p.y - size * 2.57, size * 0.31, size * 0.46, '#ff1738');
    }
  }
}
function phaseFor(dist) {
  return dist * 0.53;
}
function shotPositionFor(s) {
  return s?.goal ? clamp((150 - s.goal) / 150, 0, 1) : 0;
}
export function createView(canvas, quality) {
  const flat = new FlatView(canvas);
  let three;
  try {
    three = new ThreeView(canvas, quality);
  } catch {
    three = null;
    canvas.style.opacity = '1';
  }
  return {
    get mode() {
      return three && !three.lost ? 'Three.js 3D' : '2D güvenli mod';
    },
    resize() {
      flat.setSize();
      if (three && !three.lost) three.setSize();
    },
    quality(q) {
      three?.setQuality(q);
    },
    draw(s, p, o, cinematic = 0) {
      if (three && !three.lost) three.draw(s, p, o, cinematic);
      else flat.draw(s, p, o, cinematic);
    }
  };
}
