// Both atlases use the squad order, three columns by two rows. The centre of
// each sphere faces the corresponding camera (local -Z for the portrait).
export function chibiHeads(T, soft) {
  const loader = new T.TextureLoader();
  function surface(file) {
    const map = loader.load(new URL('../assets/' + file, import.meta.url).href);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshStandardMaterial({ map, roughness: 0.83 });
  }
  const front = surface('chibi.webp'), back = surface('chibi-back.webp');
  const cache = new Map();

  // From chin to crown: texture row, half width, depth and longitudinal offset.
  // Both halves share a silhouette, including the uneven outline of the curls.
  const contours = [
    [498, 0, 0, -0.125],
    [489, 0.126, 0.155, -0.105],
    [469, 0.236, 0.262, -0.076],
    [442, 0.332, 0.346, -0.047],
    [413, 0.387, 0.397, -0.027],
    [387, 0.413, 0.429, -0.013],
    [367, 0.425, 0.443, -0.009],
    [350, 0.427, 0.452, -0.005],
    [337, 0.427, 0.458, -0.003],
    [321, 0.426, 0.465, 0],
    [306, 0.426, 0.469, 0],
    [288, 0.43, 0.474, 0.002],
    [269, 0.44, 0.482, 0.003],
    [245, 0.45, 0.49, 0.005],
    [216, 0.459, 0.496, 0.006],
    [188, 0.462, 0.489, 0.008],
    [162, 0.458, 0.478, 0.007],
    [136, 0.448, 0.466, 0.004],
    [112, 0.428, 0.442, 0],
    [90, 0.4, 0.405, 0],
    [66, 0.354, 0.35, -0.006],
    [46, 0.295, 0.29, -0.014],
    [30, 0.216, 0.213, -0.023],
    [19, 0.148, 0.141, -0.032],
    [10, 0, 0, -0.04]
  ];
  const bump = (x, y) => Math.exp(-x * x - y * y);
  function half(id, rear, far) {
    const key = [id, rear, far].join(':');
    if (cache.has(key)) return cache.get(key);
    const n = far ? 10 : soft ? 28 : 48;
    const positions = [], uv = [], indices = [];
    const rings = far ? contours.filter((_, i) => i % 3 === 0) : contours;
    const side = rear ? 1 : -1;
    const curl = [0.009, 0.005, 0.011, 0.011, 0.006, 0.009][id];
    rings.forEach(([row, width, depth, offset], i) => {
      for (let j = 0; j <= n; j++) {
        const a = (j / n - 0.5) * Math.PI, sin = Math.sin(a), cos = Math.cos(a);
        const x = side * sin * width;
        const hair = Math.min(1, Math.max(0, (158 - row) / 70));
        const lock = curl * hair * (Math.sin(43 * x + row * 0.09) + 0.53 * Math.cos(78 * x - row * 0.13));
        let y = (263 - row) * 0.00232 + lock;
        let z = offset + side * cos * (depth + lock);
        if (!rear && !far) {
          // Project the bridge, round cheeks, eye sockets and little button nose.
          const eye = (Math.abs(x) - 0.18) / 0.096;
          z -= cos * (0.046 * bump(x / 0.082, (row - 345) / 20)
            + 0.021 * bump(x / 0.048, (row - 314) / 36)
            + 0.026 * bump(eye, (row - 358) / 41)
            - 0.006 * bump(eye, (row - 300) / 25)
            + 0.017 * bump(x / 0.14, (row - 410) / 35));
        }
        positions.push(x, y, z);
        const [px, py] = atlasPoint(id, rear, row, sin, width);
        uv.push(((id % 3) + px / 512) / 3, 1 - (Math.floor(id / 3) + py / 512) / 2);
        const k = i * (n + 1) + j;
        if (i && j) indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    cache.set(key, g);
    return g;
  }
  // The coach has a separate sculpt rather than sampling a seventh cell
  // outside the six-player atlas. Geometry follows the supplied portrait.
  const sculpt = (parent) => {
    const group = new T.Group();
    parent.add(group);
    const geo = new T.SphereGeometry(1, soft ? 12 : 24, soft ? 10 : 18);
    const mats = new Map();
    const ell = (c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) => {
      if (!mats.has(c)) mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.84}));
      const o = new T.Mesh(geo,mats.get(c));
      o.position.set(x,y,z); o.scale.set(sx,sy,sz); o.rotation.set(rx,ry,rz);
      group.add(o); return o;
    };
    const skin=0xe8ad86, hair=0x362721, beard=0xa87c66;
    ell(skin,0,-.04,0,.436,.545,.435);
    ell(skin,0,-.283,-.035,.359,.252,.36);
    // Stubble, jaw, cheeks and short sideburns.
    ell(beard,0,-.325,-.185,.307,.183,.236);
    for (const d of [-1,1]) {
      ell(skin,d*.245,-.17,-.25,.172,.195,.205);
      ell(hair,d*.373,.124,.045,.09,.29,.30,0,0,d*.13);
      ell(hair,d*.416,-.04,-.06,.035,.14,.115);
      ell(0x794c37,d*.168,.001,-.358,.153,.104,.08);
      ell(0xffead3,d*.17,.001,-.405,.113,.072,.052);
      ell(0x704528,d*.164,.001,-.450,.045,.059,.023);
      ell(0x171617,d*.164,.001,-.467,.024,.037,.012);
      ell(0xffffff,d*.153,.018,-.477,.011,.014,.006);
      ell(hair,d*.174,.116,-.395,.145,.041,.064,0,0,-d*.16);
    }
    ell(skin,0,-.058,-.392,.078,.164,.12);
    ell(skin,0,-.147,-.485,.097,.073,.064);
    ell(0xca8b71,0,-.282,-.391,.115,.033,.035);
    ell(0x623f36,0,-.286,-.424,.106,.012,.012);
    ell(skin,0,-.38,-.28,.168,.083,.115);
    // Swept-back dark hair: cap and raised swept locks.
    ell(hair,0,.296,.042,.443,.267,.421,-.10);
    for(let i=0;i<9;i++) {
      const x=(i-4)*.08;
      ell(i%3===0?0x4e392d:hair,x,.395+.035*Math.cos(i*.6),-.11,.081,.20,.35,-.56,.08,-.24);
    }
    return group;
  };
  const coachImage = loader.load(new URL('../assets/okan-buruk.webp', import.meta.url).href);
  function mount(parent) {
    const face = new T.Mesh(half(0, false, false), front);
    const scalp = new T.Mesh(half(0, true, false), back);
    parent.add(face, scalp);
    const coach = sculpt(parent); coach.visible = false;
    let expression, expressionCanvas, lastMode;
    function react(canvas) {
      if (slot === 6) return;
      const mode = canvas?.dataset.mode;
      if (!mode || !mode.startsWith(slot + '/') || mode === slot + '/false/false/false') {
        face.material = front;
        return;
      }
      // Only the local runner needs the modified face. Leave the atlas used by
      // the lobby, defenders, ref and share card intact on both renderers.
      if (!expression) {
        expressionCanvas = document.createElement('canvas');
        expressionCanvas.width = 3 * canvas.width;
        expressionCanvas.height = 2 * canvas.height;
        expression = front.clone();
        expression.map = new T.CanvasTexture(expressionCanvas);
        expression.map.colorSpace = T.SRGBColorSpace;
      }
      if (mode !== lastMode) {
        expressionCanvas.getContext('2d').drawImage(canvas, (slot % 3) * canvas.width,
          Math.floor(slot / 3) * canvas.height);
        expression.map.needsUpdate = true;
        lastMode = mode;
      }
      face.material = expression;
    }
    let slot = 0, distant = false;
    function set(id, far) {
      slot = id;
      distant = far;
      coach.visible = id === 6;
      face.visible = scalp.visible = id !== 6;
      face.material = front;
      if (id === 6) return;
      face.geometry = half(slot, false, far);
      scalp.geometry = half(slot, true, far);
    }
    return {
      react,
      dress(id) { set(id, false); },
      detail(distance) {
        if ((distance > 16) !== distant) set(slot, !distant);
      }
    };
  }
  return { mount, faces: () => front.map.image, coachPortrait: () => coachImage.image, ready: () => !!front.map.image?.width && !!back.map.image?.width };
}

function atlasPoint(id, rear, row, sin, width) {
  const cx = rear ? [262, 255, 252, 260, 254, 251][id] : [271, 253, 241, 282, 256, 246][id];
  const py = rear ? 30 + (row - 10) * 0.93 : 24 + (row - 10) * 0.93;
  const radius = Math.min(width * (rear ? 363 : 361), row < 102 ? row + 65 : 182);
  return [cx + sin * radius, py];
}
