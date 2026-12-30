import { altitude, TEAMS } from './core.mjs?v=710';

function group(T, parent) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
export function rideModel(T, model, parent, kind) {
  const {box, sphere, line, material} = model;
  const root = group(T,parent);
  const jets = [];
  if (kind === 'jet') {
    box(.55,.52,.25,0x162142,0,0,0,root);
    box(.19,.36,.1,0x45ecff,0,.03,.136,root,true);
    for (const side of [-1,1]) {
      const x = .267*side;
      const tube = (a,b,w,c) => line([x,a,0],[x,b,0],w,c,root);
      tube(-.28,.28,.148,0xff5130);
      sphere(.15,0xffbd24,x,.28,0,root);
      tube(.115,.175,.156,0xfff2c6);
      tube(-.32,-.18,.164,0x223453);
      tube(-.35,-.31,.146,0x36c5f8);
      const flame = group(T,root);
      flame.position.set(x,-.35,0);
      for (const [r,h,c] of [[.13,.65,0x14adff],[.086,.85,0xc4faff]]) {
        const fire = new T.Mesh(new T.ConeGeometry(r,h,8),material(c,true));
        fire.position.y=-h/2;
        fire.rotation.x=Math.PI;
        flame.add(fire);
      }
      jets.push(flame);
    }
  } else {
    box(.64,.085,1.52,0xff632b,0,.156,0,root);
    box(.61,.035,1.48,0x131c39,0,.21,0,root);
    for (const d of [-1,1]) {
      box(.62,.08,.29,0x2ee5c3,0,.226,d*.864,root).rotation.x=-d*.36;
      box(.58,.016,.055,0xfcdf40,0,.232,d*.54,root);
      line([-.33,.105,d*.55],[.33,.105,d*.55],.036,0x152039,root);
      for(const side of [-1,1])
        line([side*.255,.107,d*.55],[side*.36,.107,d*.55],.104,0x31ebcd,root);
    }
  }
  return {root,jets};
}
export function rider(T,model,player) {
  const board = rideModel(T,model,player.root,'board').root;
  const {root:pack,jets} = rideModel(T,model,player.spine,'jet');
  pack.position.set(0,.31,.376);
  return (s,cinema,reduced) => {
    const y = altitude(s);
    pack.visible = !!s.jet && !cinema;
    board.visible = !!s.board && !s.jet && !cinema;
    if (!pack.visible && !board.visible) return 0;
    const {body,spine,head,arms,legs}=player;
    if (pack.visible) {
      body.position.set(0,y,0);
      spine.rotation.x=-.38;
      head.rotation.x=.31;
      for (let i=0;i<2;i++) {
        const side=i?1:-1;
        arms[i].a.rotation.set(-.56,0,side*1.23);
        arms[i].fore.rotation.x=.22;
        legs[i].l.rotation.x=-.29+side*.14;
        legs[i].shin.rotation.x=-.42;
        jets[i].scale.y=reduced?.8:.93+.21*Math.sin(.75*s.tick+side);
      }
      return y;
    }
    board.position.set(0,s.jump,0);
    board.rotation.set(-.13*s.vy/9,0,0);
    body.position.y+=.21;
    if (!s.slide && !s.jump && !s.skill) {
      body.rotation.y=.91;
      spine.rotation.set(-.19,-.42,0);
      head.rotation.y=-.46;
      for(let i=0;i<2;i++){
        const side=i?1:-1;
        legs[i].l.rotation.set(.30,0,side*.25);
        legs[i].shin.rotation.x=-.57;
        arms[i].a.rotation.set(.12,0,side*(1.18+.09*Math.sin(s.tick*.1)));
      }
    }
    return 0;
  };
}

// Reuse geometry and signage between spawns. Team liveries change only on acquisition.
export function roadside(T,model) {
  const {box,line,sphere,texture,material} = model;
  const signs = new Map();
  function signMaterial(text) {
    if (!signs.has(text)) {
      const map=texture((ctx,W,H)=>{
        ctx.fillStyle=text==='KAY'?'#0958ba':'#080f20';
        ctx.fillRect(0,0,W,H);ctx.textAlign='center';
        ctx.font='900 86px Arial';ctx.fillStyle='#fff';
        ctx.fillText(text==='KAY'?'↓  KAY  ↓':text,W/2,93,W-32);
      },512,128);
      signs.set(text,new T.MeshBasicMaterial({map}));
    }
    return signs.get(text);
  }
  function sign(parent,text,w,h,y,z) {
    const m=new T.Mesh(new T.PlaneGeometry(w,h),signMaterial(text));
    m.position.set(0,y,z);parent.add(m);
    return m;
  }
  function gate(g) {
    for(const d of [-1,1]) {
      for(const z of [0,-3.4]) {
        box(.13,2.92,.16,0x177edf,d*1.39,1.46,z,g);
        for(const h of [.42,1.12,1.82])box(.145,.21,.178,0xbcecff,d*1.39,h,z,g,true);
      }
      box(.14,.16,3.55,0x2071cd,d*1.39,2.64,-1.7,g);
      box(2.85,.08,.18,0x54e7ff,0,2.51+d*.39,0,g,true);
    }
    box(2.85,.71,.13,0x0a4b9d,0,2.51,-3.4,g);
    sign(g,'KAY',2.8,.72,2.51,.11);
  }
  function bus(g) {
    const body = box(2.62,2.68,7.6,0x22345e,0,1.77,-3.8,g);
    body.castShadow=true;
    box(2.67,1.19,7.56,0x142744,0,2.15,-3.78,g);
    box(2.52,.12,7.47,0xf4f5f3,0,3.15,-3.8,g);
    box(1.37,.19,1.99,0xb5bdcc,0,3.29,-3.86,g);
    const stripe=box(2.66,.34,7.64,0xffc82c,0,1.29,-3.79,g);
    box(2.49,1.29,.04,0x0c1a31,0,2.11,.025,g);
    box(2.34,.88,.03,0x26527b,0,2.26,.06,g);
    box(2.34,.12,.04,0x5482a2,0,2.64,.08,g);
    for (const x of [-.9,-.62,.7]) {
      box(.12,.86,.021,0x477099,x,2.26,.09,g).rotation.z=-.42;
    }
    box(2.48,.29,.05,0x0d1623,0,.84,.046,g);
    for(const y of [.77,.85,.93]) box(1.19,.03,.033,0x6c839c,0,y,.081,g);
    for(const x of [-.6,.55]) line([x-.41,1.67,.09],[x+.32,1.94,.09],.028,0x090f1e,g);
    sphere(.112,0xffce58,0,.85,.108,g);
    const badge=sign(g,'FB',1.44,.32,2.89,.019);
    box(2.66,.21,7.7,0x10203b,0,.48,-3.79,g);
    box(.64,.14,.08,0xfeffff,0,.56,.1,g);
    for(const side of [-1,1]){
      box(.47,.16,.09,0xfff4b7,side*.97,.87,.09,g,true);
      box(.22,.29,.2,0x19283a,side*1.394,2.1,0,g);
      for(let z=-1;z>-7;z-=1.29)box(.04,1.19,.087,0x070f27,side*1.338,2.15,z,g);
      for(const z of [-1.19,-5.45,-6.45]){
        line([side*1.03,.43,z],[side*1.36,.43,z],.43,0x101723,g);
        line([side*1.36,.43,z],[side*1.38,.43,z],.22,0xbfcbd4,g);
      }
    }
    return i=>{
      const team=TEAMS[i];
      body.material=material(team.primary);
      stripe.material=material(team.secondary);
      badge.material=signMaterial(team.short);
    };
  }
  return {bus,gate};
}
