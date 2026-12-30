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
  const arda=surface('arda.webp');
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
  // Keep the UV seam inside the hair and jaw on the supplied two-view sheet.
  const ardaWidths=[0,67,119,165,192,209,217,222,226,232,243,263,276,293,310,320,315,290,250,209,146,121,87,54,0];
  const bump = (x, y) => Math.exp(-x * x - y * y);
  function half(id, rear, far) {
    const key = [id, rear, far].join(':');
    if (cache.has(key)) return cache.get(key);
    const n = far ? 10 : soft ? 28 : 48;
    const positions = [], uv = [], indices = [];
    const rings = far ? contours.filter((_, i) => i % 3 === 0) : contours;
    const side = rear ? 1 : -1;
    const curl = [0.009, 0.005, 0.011, 0.011, 0.006, 0.009][id] ?? 0.007;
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
        const k = i * (n + 1) + j;
        if (i && j) indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
        if(id===7){
          const u=(row-10)/488;
          const rw=ardaWidths[far?3*i:i];
          uv.push(((rear?1319:453+16*u)+sin*rw)/1774,1-(66+u*776)/887);
          continue;
        }
        const [px, py] = atlasPoint(id, rear, row, sin, width);
        uv.push(((id % 3) + px / 512) / 3, 1 - (Math.floor(id / 3) + py / 512) / 2);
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
  // Okan uses an independent orthographic head texture derived from the
  // supplied character reference: mature proportions and detailed hair.
  const coachMap=surface('okan-head-turnaround.webp?v=1');
  coachMap.alphaTest=.2;
  // Image coordinates in the original 1774 x 887 reference sheet. Each ring
  // samples only the head, keeping ears separate from the facial surface.
  // y row, front texture radius, rear radius, head depth, sagittal offset.
  const coachRings=[
    [857,12,8,.018,-.035],[839,85,90,.065,-.022],
    [815,126,141,.105,-.012],[780,165,174,.139,-.006],
    [745,201,196,.16,0],[705,222,218,.176,.006],
    [665,234,232,.184,.008],[625,241,242,.193,.010],
    [585,246,251,.200,.011],[545,249,258,.205,.013],
    [505,251,265,.211,.014],[465,258,272,.217,.012],
    [425,262,277,.223,.011],[385,267,279,.228,.009],
    [345,280,282,.233,.006],[300,280,281,.236,.006],
    [255,275,275,.231,.005],[210,261,263,.22,.002],
    [165,239,238,.196,-.004],[125,210,210,.168,-.005],
    [95,178,179,.142,-.007],[68,142,141,.109,-.009],
    [48,98,99,.073,-.008],[35,20,15,.022,-.006]
  ];
  function coachHalf(rear){
    const side=rear?1:-1,n=soft?28:48,positions=[],uv=[],indices=[];
    coachRings.forEach(([row,fw,bw,depth,offset],i)=>{
      for(let j=0;j<=n;j++){
        const a=(j/n-.5)*Math.PI,sin=Math.sin(a),cos=Math.cos(a);
        const radius=fw*.00073,x=side*sin*radius;
        const hair=Math.max(0,Math.min(1,(225-row)/120));
        const lock=.0024*hair*Math.sin(89*x+row*.08);
        const y=(440-row)*.00070+lock;
        let z=offset+side*cos*(depth+lock);
        if(!rear){
          const eye=(Math.abs(x)-.076)/.042;
          z-=cos*(.052*bump(x/.043,(row-560)/50)+.027*bump(x/.027,(row-485)/70)
            +.010*bump(eye,(row-525)/62)-.004*bump(eye,(row-435)/28)
            +.009*bump(x/.073,(row-669)/37));
        }
        positions.push(x,y,z);
        const cx=rear?1317:462,py=rear?27+(row-35)*.987:row;
        uv.push((cx+sin*(rear?bw:fw))/1774,1-py/887);
        const k=i*(n+1)+j;
        if(i&&j)indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    return g;
  }
  const coachFront=coachHalf(false),coachBack=coachHalf(true);
  const earsGeo=new T.SphereGeometry(1,soft?12:24,soft?10:18);
  const earSkin=new T.MeshStandardMaterial({color:0xd69a78,roughness:.85});
  const earInner=new T.MeshStandardMaterial({color:0x9f5f4b,roughness:.88});
  const sculpt=(parent)=>{
    const g=new T.Group();parent.add(g);
    g.add(new T.Mesh(coachFront,coachMap),new T.Mesh(coachBack,coachMap));
    for(const d of [-1,1]){
      const ear=new T.Group();g.add(ear);
      ear.position.set(d*.197,-.058,-.012);ear.rotation.set(0,-d*.35,-d*.15);
      for(const [mat,x,y,z,sx,sy,sz] of [[earSkin,0,0,0,.046,.088,.036],[earInner,0,.003,-.024,.030,.059,.016],[earSkin,-d*.013,-.025,-.032,.021,.033,.012]]){
        const e=new T.Mesh(earsGeo,mat);e.position.set(x,y,z);e.scale.set(sx,sy,sz);ear.add(e);
      }
    }
    return g;
  };
  const coachImage = loader.load(new URL('../assets/okan-buruk.webp', import.meta.url).href);
  function mount(parent) {
    const face = new T.Mesh(half(0, false, false), front);
    const scalp = new T.Mesh(half(0, true, false), back);
    parent.add(face, scalp);
    const coach = sculpt(parent); coach.visible = false;
    let expression, expressionCanvas, lastMode;
    function react(canvas) {
      if (slot >= 6) return;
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
      face.material=id===7?arda:front;
      scalp.material=id===7?arda:back;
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
  return { mount, faces: () => front.map.image, coachPortrait: () => coachImage.image, ready: () => !!front.map.image?.width && !!back.map.image?.width && !!coachMap.map.image?.width };
}

function atlasPoint(id, rear, row, sin, width) {
  const cx = rear ? [262, 255, 252, 260, 254, 251][id] : [271, 253, 241, 282, 256, 246][id];
  const py = rear ? 30 + (row - 10) * 0.93 : 24 + (row - 10) * 0.93;
  const radius = Math.min(width * (rear ? 363 : 361), row < 102 ? row + 65 : 182);
  return [cx + sin * radius, py];
}
