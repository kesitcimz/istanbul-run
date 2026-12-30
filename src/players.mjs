import {colors} from './store.mjs?v=710';
import { PLAYERS, TEAMS } from './core.mjs?v=710';
import { chibiHeads } from './chibi.mjs?v=710';
import { coachOutfit } from './coach.mjs?v=710';

export function buildModels(T, soft) {
  const heads = chibiHeads(T, soft);

  function kit(player, outfit) {
    if (player.keeper) return { a: '#159447', b: '#073b29', boots: '#e7f0e9' };
    if (player.coach) return {a: "#191a1d", b: "#242529", boots: "#141518"};
    const t = TEAMS[player.team];
    if (outfit === 'bosporus') return { a: '#073c54', b: '#36efcb', boots: '#41ffce' };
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
              : player.team === 1 ? '#b51c36' : t.primary,
      b: outfit === 'cup' ? '#eabb56' : player.team === 1 ? '#fca926' : t.secondary,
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
        const sea = outfit === 'bosporus';
        const dark = player.keeper || sea ||
          outfit === 'cup' || ref || outfit === 'night' || (player.team === 2 && outfit === 'away');
        c.fillStyle = ref ? '#111821' : kitColors.a;
        c.fillRect(0, 0, w, h);
        if (home && !ref) {
          c.fillStyle = kitColors.b;
          if (player.team === 1) c.fillRect(w / 2, 0, w / 2, h);
          else for (let x = 0; x < w; x += w / 8) c.fillRect(x, 0, w / 16, h);
        }
        if (sea) {
          // V-shaped ripples and the bridge along the bottom of the shirt.
          for (let y = -90; y < h; y += 32) {
            c.strokeStyle = '#20afd766';
            c.lineWidth = 10;
            c.beginPath();
            c.moveTo(0, y + 70);
            c.lineTo(w / 2, y - 60);
            c.lineTo(w, y + 70);
            c.stroke();
          }
          c.strokeStyle = kitColors.b;
          c.lineWidth = 7;
          for (const edge of [0, w]) {
            c.beginPath();
            c.moveTo(edge - 102, 380);
            c.quadraticCurveTo(edge, 474, edge + 102, 380);
            c.stroke();
            for (let x = -100; x <= 100; x += 20) {
              const top = 427 - 47 * (x / 100) ** 2;
              c.fillStyle = kitColors.b;
              c.fillRect(edge + x, top, Math.abs(x) === 100 ? 10 : 3, 31 + 427 - top);
            }
          }
          c.fillRect(0, 456, w, 10);
        }
        if (!ref && !home) {
          c.fillStyle = player.keeper ? kitColors.b : sea ? kitColors.b : outfit === 'cup' ? '#eabb56' : TEAMS[player.team].primary;
          c.fillRect(0, 45, w, 11);
          c.fillRect(0, h - 25, w, 12);
        }
        const ink = (player.team === 1 && home) || dark ? '#fffadd' : '#101935';
        if (!ref) {
          const label = player.shirt || player.name.toUpperCase();
          c.textAlign = 'center';
          c.fillStyle = player.keeper ? kitColors.a : sea ? '#06354b' : dark ? '#101927' : player.team === 0 && home ? kitColors.b : kitColors.a;
          c.fillRect(157, 0, 198, 462);
          c.fillStyle = sea ? kitColors.b : player.team === 0 && home ? '#fff' : ink;
          c.font = '900 36px Arial';
          c.fillText('KESITCIMZ', 256, 118, 168);
          c.font = '900 284px Arial';
          c.fillText(player.number, 256, 350, 165);
          c.font = '900 53px Arial';
          c.fillText(label, 256, 426, 172);
          // Both edges of the UV map meet at the chest.
          for (const x of [0, w]) {
            c.fillStyle = outfit === 'cup' ? '#eabb56' : home ? '#fff' : ink;
            c.strokeStyle = home && player.team !== 1 ? '#0a1632' : '#20172f5c';
            c.lineWidth = home && player.team !== 1 ? 10 : 4;
            c.lineJoin = 'round';
            c.font = '900 61px Arial';
            c.strokeText(label, x, 223, 124);
            c.fillText(label, x, 223, 124);
            c.font = '900 184px Arial';
            c.strokeText(player.number, x, 369, 79);
            c.fillText(player.number, x, 369, 79);
          }
          c.fillStyle = dark ? '#fff' : '#13233b';
          c.beginPath();
          c.moveTo(32, 109);
          c.lineTo(78, 109);
          c.lineTo(75, 151);
          c.lineTo(55, 165);
          c.lineTo(35, 151);
          c.fill();
          c.fillStyle = sea ? kitColors.b : outfit === 'cup' ? '#eabb56' : kitColors.a;
          c.fillRect(38, 116, 34, 30);
          c.fillStyle = '#101935';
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
    // Wrap the front photograph across the central chest UV seam, keeping the printed back.
    if(!ref&&!player.keeper&&(outfit==='classic'||outfit==='gold')&&typeof Image!=='undefined'){
      const src=new Image(), crop=[
      [119,48,182,337],[104,46,205,350],[109,86,203,325],[100,54,220,350],
      [98,25,227,345],[95,76,230,330],[113,42,194,358],[107,89,206,322],
      [119,86,182,321],[110,51,200,350],[113,66,199,319],[109,73,202,325],
      [135,66,150,285],[117,66,186,320],[121,51,178,313],[114,59,192,339],[119,157,184,258]
      ][player.team];
      src.onload=()=>{const c=map.image.getContext('2d');const [x,y,w,h]=crop;
        for(const edge of [0,512])c.drawImage(src,x,y,w,h,edge-112,0,224,512);
        for(let line=0;line<512;line+=5){c.fillStyle='#06142a12';c.fillRect(0,line,512,1)}
        map.needsUpdate=true};
      src.src=new URL('../assets/kit'+player.team+'.webp',import.meta.url).href;
    }
    map.anisotropy = 4;
    const m = new T.MeshStandardMaterial({ map, roughness: 0.78, side: T.DoubleSide });
    shirts.set(id, m);
    return m;
  }

  // Twelve pentagonal patches sit at the vertices of an icosahedron.
  const ballGeo = new T.SphereGeometry(0.342, soft ? 16 : 26, soft ? 10 : 22);
  const patches = new T.IcosahedronGeometry(1, 0).attributes.position;
  const pentagon = new T.CircleGeometry(0.12, 5);
  const goldLeather = new T.MeshStandardMaterial({
    color: 0xffbd14, emissive: 0x804200, roughness: 0.28, metalness: 0.25
  });
  const starTexture=new T.TextureLoader().load(new URL('../assets/final.webp',import.meta.url).href);
  starTexture.colorSpace=T.SRGBColorSpace;
  const leather=new T.MeshStandardMaterial({map:starTexture,roughness:.63});
  // Paired hemispheres, perimeter inset avoids the studio backdrop in the ball photograph.
  const spherePanel=ballGeo.clone(),vtx=spherePanel.attributes.position;
  for(let i=0;i<vtx.count;i++)spherePanel.attributes.uv.setXY(i,.5+vtx.getX(i)*1.36,.5+vtx.getY(i)*1.36);
  const football = (parent, golden = false) => {
    const g = new T.Group();
    parent.add(g);
    if(!golden){const skin=new T.Mesh(spherePanel,leather);skin.castShadow=true;g.add(skin);return g}
    const base = new T.Mesh(ballGeo, golden ? goldLeather : material(0xf6f6ee));
    g.add(base);
    base.castShadow = true;
    const unique = new Set(),
      z = new T.Vector3(0, 0, 1);
    for (let i = 0; i < patches.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(patches, i);
      const key = v.toArray().join(',');
      if (unique.has(key)) continue;
      unique.add(key);
      const face = new T.Mesh(pentagon, material(golden ? 0x773b0e : 0x111729));
      g.add(face);
      face.quaternion.setFromUnitVectors(z, v.normalize());
      face.position.copy(v.multiplyScalar(0.336));
    }
    return g;
  };

  function human(parent, ref = false) {
    const joint = (p, x = 0, y = 0, z = 0) => {
      const g = new T.Group();
      g.position.set(x, y, z);
      p.add(g);
      return g;
    };
    const root = joint(parent), body = joint(root), spine = joint(body, 0, 0.725);
    const head = joint(spine, 0, 1.128, -0.065);
    const skull = heads.mount(head);
    const contact = shadow(root, 1.64);
    const oval = (p, mat, x, y, z, rx, ry, rz) => {
      const g = geo('oval', () => new T.SphereGeometry(1, soft ? 10 : 18, soft ? 7 : 12));
      const o = new T.Mesh(g, mat);
      o.position.set(x, y, z);
      o.scale.set(rx, ry, rz);
      p.add(o);
      return o;
    };
    const own = () => material(0xffffff).clone();
    const skin = own(), inner = own(), shirt = own(), trim = own(),
      shorts = own(), boot = own(), sock = own();
    const jersey = form([
      [-0.06, 0.308, 0.263], [-0.025, 0.343, 0.277], [0.009, 0.34, 0.27],
      [0.045, 0.347, 0.28], [0.17, 0.344, 0.291, -0.013], [0.29, 0.323, 0.28, -0.013],
      [0.43, 0.32, 0.246], [0.52, 0.345, 0.237], [0.576, 0.313, 0.21],
      [0.601, 0.221, 0.186], [0.62, 0.138, 0.124]
    ], shirt, spine, 36);
    form([[0.59, 0.238, 0.198], [0.623, 0.194, 0.181], [0.637, 0.143, 0.152]], trim, spine);
    oval(spine, skin, 0, 0.644, 0, 0.171, 0.15, 0.15);
    oval(body, shorts, 0, 0.638, 0, 0.349, 0.175, 0.258);
    const arms = [], legs = [], ears = [];
    let isCoach = false;
    for (const d of [-1, 1]) {
      const ear = joint(head, d * 0.435, -0.195, -0.018);
      ears.push(ear);
      ear.rotation.set(0, -d * 0.36, -d * 0.23);
      oval(ear, skin, 0, 0, 0, 0.087, 0.139, 0.072);
      oval(ear, inner, 0, 0.01, -0.036, 0.061, 0.094, 0.043);
      oval(ear, skin, -d * 0.021, -0.043, -0.051, 0.044, 0.053, 0.031);
      const a = joint(spine, d * 0.321, 0.476),
        fore = joint(a, 0, -0.262);
      const half = own(), cuff = own();
      form([
        [-0.172, 0.128, 0.133], [-0.06, 0.141, 0.15], [0.021, 0.13, 0.14],
        [0.082, 0.091, 0.095], [0.105, 0.001, 0.001]
      ], half, a, 18);
      form([[-0.192, 0.129, 0.139], [-0.182, 0.135, 0.142], [-0.15, 0.137, 0.145]], cuff, a, 18);
      oval(a, skin, 0, -0.204, 0, 0.12, 0.169, 0.124);
      oval(fore, skin, 0, -0.09, 0, 0.106, 0.183, 0.111);
      const hand = joint(fore, 0, -0.243, -0.003);
      oval(hand, skin, 0, 0, 0, 0.079, 0.107, 0.092);
      oval(hand, skin, -d * 0.048, 0, -0.066, 0.044, 0.066, 0.042);
      for (let j = 0; j < 4; j++)
        oval(hand, skin, 0, -0.077 + 0.006 * j, -0.064 + j * 0.044, 0.053, 0.055, 0.026);
      arms.push({ a, fore, half, cuff, hand });
      const l = joint(body, d * 0.177, 0.704), shin = joint(l, 0, -0.292);
      oval(l, skin, 0, -0.186, 0, 0.145, 0.226, 0.151);
      form([
        [-0.168, 0.164, 0.177], [-0.103, 0.18, 0.203], [0.029, 0.181, 0.21],
        [0.084, 0.157, 0.176], [0.112, 0.02, 0.021]
      ], shorts, l, 18);
      form([[-0.172, 0.168, 0.182], [-0.147, 0.173, 0.19]], trim, l, 18);
      oval(shin, skin, 0, -0.021, 0, 0.126, 0.133, 0.128);
      form([
        [-0.293, 0.093, 0.101], [-0.169, 0.112, 0.124], [-0.094, 0.13, 0.132],
        [-0.061, 0.135, 0.135], [-0.044, 0.129, 0.13]
      ], sock, shin, 18);
      form([[-0.103, 0.133, 0.136], [-0.081, 0.137, 0.14]], trim, shin, 18);
      const foot = joint(shin, 0, -0.273);
      oval(foot, shirt, 0, -0.01, -0.048, 0.128, 0.114, 0.194);
      oval(foot, boot, 0, -0.033, -0.145, 0.128, 0.089, 0.163);
      oval(foot, boot, 0, -0.088, -0.084, 0.134, 0.043, 0.225);
      const studs = joint(foot);
      for (const x of [-0.063, 0.063]) for (const z of [-0.212, -0.105, 0.047])
        oval(studs, material(0x384152), x, -0.121, z, 0.024, 0.023, 0.025);
      legs.push({ l, shin, foot, studs });
    }
    // Build the detailed outfit only when a playable avatar selects Okan.
    // Existing player meshes, scale, positions and kit switching stay intact.
    const headPieces = new Set();
    head.traverse(o=>headPieces.add(o));
    const standardPieces=[];
    body.traverse(o=>{if(o.isMesh&&!headPieces.has(o))standardPieces.push(o);});
    let coachModel;
    function coachRig(enabled) {
      if(enabled&&!coachModel) coachModel=coachOutfit(T,{form,oval,box,line,texture,geo},{body,spine,arms,legs,skin,inner});
      for(const p of standardPieces)p.visible=!enabled;
      coachModel?.show(enabled);
      for(const ear of ears)ear.visible=!enabled;
      spine.position.y=enabled?1.03:.725;
      head.position.set(0,enabled?1.09:1.128,enabled?-.033:-.065);
      for(let i=0;i<2;i++){
        const d=i?1:-1,{a,fore,hand}=arms[i],{l,shin,foot}=legs[i];
        a.position.set(d*.321,enabled?.70:.476,0);
        fore.position.y=enabled?-.34:-.262;
        hand.position.set(0,enabled?-.30:-.243,-.003);
        l.position.set(d*(enabled?.21:.177),enabled?1.045:.704,0);
        shin.position.y=enabled?-.49:-.292;
        foot.position.y=enabled?-.42:-.273;
      }
    }
    const bands=arms.map(({a,fore,hand},i)=>{
      const band=form([[-.22,.128,.132],[-.14,.13,.134]],material(0xffd322),a,20);
      const tape=form([[-.23,.095,.10],[-.155,.103,.104]],material(0xf2f6fd),fore,20);
      const glove=oval(hand,material(0x111929),0,-.018,-.022,.095,.143,.11);
      return {band,tape,glove};
    });
    const bootTrim=own();
    for(const {foot} of legs){
      for(let i=0;i<3;i++)oval(foot,bootTrim,0,.047-i*.012,-.127-i*.035,.092,.014,.012);
    }
    if (ref) {
      oval(head, material(0x142334), 0, 0.325, 0, 0.519, 0.304, 0.56);
      oval(head, material(0xdef13f), 0, 0.231, -0.417, 0.43, 0.042, 0.25);
      dress({ face: 4, team: 2, skin: 0xebb797, build: 1, number: 0 }, 'night');
    }
    function dress(player, outfit = 'classic') {
      const k = kit(player, outfit);
      isCoach = !!player.coach;
      skull.dress(player.face ?? PLAYERS.indexOf(player));
      skin.color.set(player.skin);
      inner.color.copy(skin.color).multiplyScalar(0.55);
      shirt.color.set(ref ? 0x181e29 : k.a);
      trim.color.set(ref ? 0xe7f351 : k.b);
      sock.color.set(ref ? 0x151920 : k.a);
      shorts.color.set(ref ? 0x1b2229 : player.team === 1 ? k.a : k.b);
      boot.color.set(colors[player.boot]??k.boots);
      bootTrim.color.set(['#183a9c','#202932','#151723','#101928','#4577ce','#151920','#bbb','#132345','#27357d'][player.boot]??k.b);
      for(const {foot} of legs){foot.children[0].material=player.boot!==undefined?boot:shirt;}
      bands.forEach(({band,tape,glove},i)=>{band.visible=player.acc===0&&i===1&&!isCoach;tape.visible=player.acc===1&&!isCoach;glove.visible=player.acc===2&&!isCoach});
      arms.forEach(({ half, cuff }, i) => {
        const home = !ref && (outfit === 'classic' || outfit === 'gold');
        const flip = home && (player.team === 0 || (player.team === 1 && !i));
        half.color.copy(flip ? trim.color : shirt.color);
        cuff.color.copy(flip ? shirt.color : trim.color);
      });
      jersey.material = isCoach ? material(0x191a1d) : fabric(player, outfit, ref);
      coachRig(isCoach);
      if (isCoach) shorts.color.set(0x191a1d);
      for (const leg of legs) {
        leg.studs.visible = !isCoach;
      }
      spine.scale.x = isCoach ? 1 : player.build;
      head.scale.set(isCoach ? 1 : 1.068 / player.build,1,1);
    }

    // Use distance and simulation ticks for cadence. The server owns vertical
    // motion, so a visual hop cannot dodge an obstacle or cause a second jump.
    function pose(phase, jump = 0, skill = false, still = false) {
      const run = still || jump > 0 ? 0 : 1;
      const stride = Math.sin(phase) * run, air = Math.min(1, jump * 3);
      body.position.y = jump + Math.abs(stride) * 0.087;
      body.position.x = stride * 0.043;
      contact.scale.setScalar(1.64 - air * 0.42);
      spine.scale.y = 1;
      spine.rotation.set(-0.14 * run - 0.09 * air, stride * 0.12, stride * (skill ? 0.27 : 0.08));
      head.rotation.set(0.09 * run + 0.19 * air, -stride * 0.1, -stride * 0.039);
      arms.forEach(({ a, fore }, i) => {
        const side = i ? 1 : -1;
        a.rotation.set(side * stride * 0.92 - run * 0.16, 0, side * (skill ? 0.93 : 0.24 + air * 0.77));
        fore.rotation.set(0.17 + run * 0.99 + air * 0.29, 0, 0);
      });
      legs.forEach(({ l, shin, foot }, i) => {
        const side = i ? 1 : -1, w = side * stride;
        const lift = run * Math.max(0, Math.cos(phase) * side);
        l.rotation.set((0.19 * run - w * 0.92) + air * (0.69 - side * 0.57), 0, side * 0.055, 'YXZ');
        shin.rotation.x = -1.12 * air - 0.14 * run - 0.27 * Math.max(w, 0) - 1.17 * lift;
        foot.rotation.x = -0.38 * air + 0.18 * lift - 0.23 * w;
      });
    }
    function idle(time, angle) {
      pose(0, 0, false, true);
      const breath = Math.sin(time * 2.53);
      if (isCoach) {
        spine.rotation.set(0, angle, 0.01 * breath);
        // Aim the joints at the opposite chest, so the arms actually cross.
        const down=new T.Vector3(0,-1,0);
        arms.forEach(({a,fore},i) => {
          const d=i?1:-1;
          const elbow=new T.Vector3(-d*.073,-.272,-.178).normalize();
          a.quaternion.setFromUnitVectors(down,elbow);
          const wrist=new T.Vector3(-d*.295,i?.067:.112,i?-.035:-.085)
            .normalize().applyQuaternion(a.quaternion.clone().invert());
          fore.quaternion.setFromUnitVectors(down,wrist);
        });
        return;
      }
      body.position.y = -0.482;
      spine.rotation.set(0.043, angle, -0.015 + 0.018 * breath);
      spine.scale.y = 1 + 0.013 * breath;
      head.rotation.set(0.034 + 0.026 * breath, -angle * 0.7 + 0.078 * Math.sin(1.12 * time),
        0.057 * Math.sin(1.61 * time));
      arms.forEach(({ a, fore }, i) => {
        const d = i ? 1 : -1;
        a.rotation.set(0.68, d * 0.33, d * 0.27, 'YXZ');
        fore.rotation.set(0.53 + 0.043 * breath, 0, -d * 0.51, 'ZXY');
      });
      legs.forEach(({ l, shin, foot }, i) => {
        const d = i ? 1 : -1;
        l.rotation.set(1.86, -d * 0.68, 0, 'YXZ');
        shin.rotation.x = -0.76;
        foot.rotation.x = 0.13 + 0.1 * Math.sin(3.14 * time + i * Math.PI);
      });
    }
    function detail(distance) {
      skull.detail(distance);
      for (const leg of legs) leg.studs.visible = !isCoach && distance < 9;
      for (const arm of arms) arm.hand.visible = distance < 25;
    }
    root.traverse((m) => {
      if (m.isMesh && !m.material.transparent) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    pose(0, 0, false, true);
    return { root, body, spine, head, arms, legs, dress, pose, idle, detail, react: skull.react };
  }
  return { box, sphere, line, human, material, texture, football, shadow, faces: heads.faces, coachPortrait: heads.coachPortrait, ready: heads.ready };
}
