import {rider} from './ride.mjs?v=710';
import {equipped} from './store.mjs?v=710';
import { PLAYERS, route, pursuit, HZ } from './core.mjs?v=710';
import { buildModels } from './players.mjs?v=710';
import { stadium } from './stadium.mjs?v=710';
import { matchObjects, laneX } from './objects.mjs?v=710';
import { MeshRenderer } from './software.mjs?v=60';
import { followThrough, fieldEffects, cameraFX } from './motion.mjs?v=710';

export function createView(target, quality, portrait, profile) {
  const T = window.THREE,
    canvas = document.createElement('canvas');
  let gpu = null,
    cpu = null;
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: quality !== 'low',
      powerPreference: 'high-performance'
    });
    if (gl) {
      gpu = new T.WebGLRenderer({ canvas, context: gl, alpha: true });
      gpu.outputColorSpace = T.SRGBColorSpace;
      gpu.shadowMap.type = T.PCFSoftShadowMap;
      gpu.setClearColor(0x000000, 0);
    }
  } catch (e) {
    console.warn('WebGL başlatılamadı', e);
  }
  const soft = !gpu;
  if (soft) cpu = new MeshRenderer(T, canvas);
  const scene = new T.Scene(),
    lobby = new T.Scene(),
    camera = new T.PerspectiveCamera(53, 1, 0.08, 190);

  let inMenu = null,
    q = quality,
    dirty = true;
  function mount(menu) {
    if (menu === inMenu) return;
    inMenu = menu;
    dirty = true;
    if (menu) {
      portrait.appendChild(canvasNode);
      canvasNode.className = 'preview-model';
    } else {
      target.before(canvasNode);
      canvasNode.className = 'match-view';
    }
  }
  function resize() {
    const w = inMenu ? portrait.clientWidth : innerWidth,
      h = inMenu ? portrait.clientHeight : innerHeight;
    if (!w || !h) return false;
    if (gpu) {
      gpu.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'low' ? 1 : 1.45));
      gpu.setSize(w, h, false);
      gpu.shadowMap.enabled = q !== 'low' && !inMenu;
    } else cpu.setSize(w, h, q);
    camera.aspect = w / h;
    dirty = false;
    return true;
  }
  function render(view, key) {
    if (gpu) gpu.render(view, camera);
    else cpu.render(view, camera, key);
  }
  if (gpu)
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      const fallback = document.createElement('canvas');
      fallback.className = canvas.className;
      canvas.replaceWith(fallback);
      cpu = new MeshRenderer(T, fallback);
      gpu = null;
      dirty = true;
      canvasNode = fallback;
    });
  let canvasNode = canvas;
  const coachPhoto=document.createElement('img');
  coachPhoto.className='coach-reference';
  coachPhoto.src=new URL('../assets/okan-buruk.webp',import.meta.url).href;
  coachPhoto.alt='';
  coachPhoto.draggable=false;
  portrait.append(coachPhoto);
  const setup = buildModels(T, soft);
  const light = (view, color, intensity, x, y, z) => {
    const l = new T.DirectionalLight(color, intensity);
    l.position.set(x, y, z);
    view.add(l, l.target);
    return l;
  };
  const studio = light(lobby, 0xffe6cd, 2.08, -2, 3, 3);
  light(lobby, 0x85caff, 3.25, 1.4, 2.5, -1.3);
  lobby.add(new T.HemisphereLight(0xe7f6ff, 0xf8dec6, 1.5));
  const sun = light(scene, 0xffe4bb, 2.65, -6, 11, 7);
  const sky = new T.HemisphereLight(0xe0f5ff, 0x8a9386, 1.78);
  scene.add(sky);
  const rim = light(scene, 0xb0dfff, 0.7, 3, 4, -7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 12, bottom: -12, near: 0.15, far: 49 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00038;
  sun.shadow.normalBias = 0.014;
  const hero = setup.human(lobby),
    player = setup.human(scene);
  const ride = rider(T,setup,player);
  const effects = fieldEffects(T, scene, setup, player);
  const landing = new T.Vector3(), aiming = new T.Vector3(), cardPoint = new T.Vector3();
  const matchBall = setup.football(hero.root);
  matchBall.position.set(0, 0.248, -0.504);
  matchBall.scale.setScalar(0.692);
  hero.root.rotation.y = Math.PI;
  let key = '',
    oldPreview = -1,
    change = 0,
    track = null,
    objects,
    referee,
    card;
  function wear(selected, outfit) {
    const next = selected + ':' + outfit +JSON.stringify(profile.gear);
    if (next === key) return;
    hero.dress(equipped(selected,profile), outfit);
    player.dress(equipped(selected,profile), outfit);
    key = next;
  }
  function preview(t, selected, outfit) {
    mount(true);
    const coach = !!PLAYERS[selected].coach;
    portrait.classList.toggle('coach-selected',coach);
    if (!setup.ready() || (dirty && !resize())) return;
    wear(selected, outfit);
    if (oldPreview !== selected) {
      oldPreview = selected;
      change = t;
    }
    const turn = Math.exp(-6 * (t - change));
    hero.idle(t, 0.064 + 0.05 * turn);
    matchBall.visible = !coach;
    hero.root.rotation.y = Math.PI + (coach ? 0.22 : 0.056) - 0.34 * turn;
    matchBall.rotation.set(0.35, 0.26 + 0.085 * Math.sin(2.53 * t), 0.17);
    camera.fov = coach ? 37 : 29;
    camera.updateProjectionMatrix();
    const z = Math.max(4.42, 3.32 / camera.aspect);
    camera.position.set(0, 1.3, z);
    camera.lookAt(0, coach ? 1.18 : 0.948, 0);
    if (!coach) render(lobby, studio);
  }
  function init() {
    if (track) return;
    track = stadium(T, scene, setup, soft);
    objects = matchObjects(T, scene, setup, soft);
    referee = setup.human(scene, true);
    card = setup.box(0.25, 0.37, 0.032, 0xe41022, 0, -0.483, -0.02, referee.arms[1].fore, true);
    // Assistant's fluorescent sleeve bands and watch.
    for (const { fore } of referee.arms) {
      const band = new T.Mesh(new T.CylinderGeometry(0.109, 0.108, 0.048, 12), setup.material(0xf1ed48));
      band.position.y = -0.16;
      fore.add(band);
    }
  }
  let look = 0,
    chaseX = 0,
    oldTick = 0,
    oldRun;
  function draw(s, selected, outfit, cinema = 0, reduced = false, face) {
    mount(false);
    if (dirty && !resize()) return;
    init();
    wear(selected, outfit);
    if (oldRun !== s) {
      look = 0;
      chaseX = 0;
      oldTick = 0;
      oldRun = s;
    }
    const elapsed = Math.max(0, s.tick - oldTick);
    oldTick = s.tick;
    const progress = s.dist,
      loc = route(s);
    const phase = s.tick * 0.123 + progress * 0.205;
    const delta = laneX(s.lane) - look;
    look += delta * (1 - Math.exp(-elapsed * 0.32));
    chaseX += (look - chaseX) * (1 - Math.exp(-elapsed * 0.119));
    player.root.position.set(look, 0, 0);
    player.pose(phase, s.jump, s.skill > 0, !!(cinema || s.board || s.jet));
    player.body.rotation.x = player.body.rotation.z = 0;
    player.react(cinema ? null : face);
    const pushed = s.reason === "push" && cinema > 0;
    followThrough(player, s, delta, pushed ? 0 : cinema, reduced);
    const height=ride(s,cinema,reduced);
    effects(s, cinema, reduced);
    if (s.tick - s.lastGoalTick < 24 && !cinema && !s.slide) {
      const kick = Math.sin((Math.PI * (s.tick - s.lastGoalTick)) / 24);
      player.legs[1].l.rotation.x = 1.53 * kick;
      player.legs[1].shin.rotation.x = -0.32 * kick;
    }
    track(s, profile.gear?.kit??PLAYERS[selected].team, loc);
    objects(s, look, phase);
    const time = s.tick / HZ;
    sun.position.set(-10 + 5 * Math.sin(time * 0.39), 13, loc === 2 ? -6 : 6);
    sun.target.position.set(look * 0.5, 0, -3);
    sun.intensity = [2.32, 1.96, 1.26][loc];
    sun.color.set([0xfff3dc, 0xffb57d, 0xc9ddff][loc]);
    sky.intensity = [1.72, 1.42, 1.23][loc];
    sky.color.set([0xe7f7ff, 0xf4ddff, 0xadcaff][loc]);
    rim.intensity = loc === 2 ? 1.88 : 0.48;
    const phone = camera.aspect < 0.85;
    const chase = s.jet ? null : pursuit(s);
    referee.root.visible = !!chase || cinema > 0;
    card.visible = cinema > 0 && !pushed;
    let pull = 0;
    if (chase) {
      const { age, progress: p } = chase;
      const enter = T.MathUtils.smoothstep(age, 0, 0.54);
      pull = enter * (1 - T.MathUtils.smoothstep(p, 0.76, 1));
      const drift = 0.19 * p + 0.81 * T.MathUtils.smoothstep(p, 0.77, 1);
      const side = 1 - 2 * T.MathUtils.smoothstep(chaseX, 0.2, 2.55);
      const away = phone ? 7.8 : 5.7;
      referee.root.position.set(chaseX + side * 1.53, 0, 1.29 + (away - 1.29) * Math.max(1 - enter, drift));
      referee.root.rotation.y = 0.08;
      referee.pose(phase * 1.13);
    }
    const cameraZ = (phone ? 11.3 : 7.55) + pull * 1.32;
    camera.fov = (phone ? 60 : 52) + (reduced ? 0 : height*.87);
    camera.position.set(
      look * (phone ? 0.53 : 0.32),
      (phone ? 5.62 : 4.12) + height*1.15 + 0.026 * Math.cos(phase * 2) + pull * 0.81,
      cameraZ + height*.22
    );
    camera.lookAt(look * 0.18, 1.12 + height*.79 - pull * 0.92, -12);
    if (pushed) {
      // Referee approaches from the runner's back, extends both arms at
      // waist height, then the runner stumbles forward and lands.
      const smooth = T.MathUtils.smoothstep;
      const arrive = smooth(cinema, .02, .39);
      const touch = smooth(cinema, .35, .50);
      const fall = smooth(cinema, .47, .77);
      const release = smooth(cinema, .55, .72);
      const yaw = -.92;
      player.pose(0, 0, false, true);
      player.root.rotation.y = yaw;
      player.body.scale.set(1,1,1);
      player.body.rotation.set(-1.48*fall, 0, .12*fall);
      player.body.position.set(0,.18*fall+.06*Math.sin(Math.PI*fall),0);
      player.root.position.set(look + 1.12*fall,0,-.87*fall);
      for (let i=0;i<2;i++) {
        const side = i ? 1 : -1;
        player.arms[i].a.rotation.set(-.55*fall,0,side*(.24+.68*fall));
        player.arms[i].fore.rotation.x = .17+.32*fall;
        player.legs[i].l.rotation.x = (i ? -.20 : .28)*fall;
        player.legs[i].shin.rotation.x = -.35*fall;
      }
      referee.root.position.set(look - (2.6-1.95*arrive), 0, 2.12-1.57*arrive+.17*release);
      referee.root.rotation.y = yaw;
      referee.pose(cinema*28,0,false,arrive>.97);
      for (let i=0;i<2;i++) {
        const arm=referee.arms[i], side=i?1:-1;
        arm.a.rotation.set(.82*touch*(1-release*.65),0,side*(.24-.13*touch));
        arm.fore.rotation.set(.17+.55*touch*(1-release),0,0);
      }
      const f = reduced ? 1 : smooth(cinema,0,.22);
      const distance = phone ? Math.max(6.8,3.5/camera.aspect) : 6.4;
      camera.position.lerp(landing.set(look+distance*.7,2.7,distance*.74),f);
      camera.lookAt(aiming.set(look*.18,1.12,-12).lerp(landing.set(look+.17+fall*.72,1.15-.30*fall,-.32*fall),f));
    } else if (cinema) {
      const f = reduced ? 1 : T.MathUtils.smoothstep(cinema, 0, 0.48);
      const rush = T.MathUtils.smoothstep(cinema, 0.18, 0.95);
      const raise = T.MathUtils.smoothstep(cinema, 0.52, 0.88);
      const distance = phone ? Math.max(5.05, 2.3 / camera.aspect) : 4.35;
      referee.root.position.set(look + 1.42 - rush * 0.53, 0, -4.9 + (distance + 2.68) * rush);
      referee.root.rotation.y = Math.PI + 0.07;
      referee.pose(cinema * 19, 0, false, rush >= 0.94);
      const arm = referee.arms[1];
      arm.a.rotation.set(0.45 + 1.82 * raise, 0, 0.37 - raise * 0.12);
      arm.fore.rotation.set(0.31, 0, 0);
      card.rotation.set(0.7 * raise, 0, -0.12);
      camera.position.lerp(landing.set(look + 0.68, 1.74, distance), f);
      camera.lookAt(aiming.set(look * 0.18, 1.12, -12).lerp(landing.set(look + 0.64, 1.23 + rush * 0.29, 0), f));
    }
    cameraFX(camera, s, cinema, reduced);
    camera.updateProjectionMatrix();
    if (cinema && !pushed) {
      camera.updateMatrixWorld();
      card.getWorldPosition(cardPoint).project(camera);
      card.visible = cinema < 0.84;
    }
    render(scene, sun);
    if (cinema && !pushed) return cardPoint;
  }
  return {
    faces: setup.faces,
    coachPortrait: setup.coachPortrait,
    get mode() {
      return gpu ? 'Three.js 3D • WebGL' : 'Three.js 3D • İşlemci';
    },
    resize() {
      dirty = true;
    },
    quality(next) {
      q = next;
      dirty = true;
    },
    preview,
    draw,
    init
  };
}
