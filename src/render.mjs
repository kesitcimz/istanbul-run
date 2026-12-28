import {PLAYERS,TEAMS,MAPS,route} from './core.mjs';
const colors={shield:'#5a88ff',magnet:'#e85ebd',turbo:'#ffb833'};
const laneX=l=>l*3.15;
const shade=(c)=>'#'+c.toString(16).padStart(6,'0');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function kit(player,outfit){
 const t=TEAMS[player.team];return {a:outfit==='away'?(player.team===2?'#20252c':'#f3f5f4'):outfit==='night'?'#17252c':t.primary,b:t.secondary,boots:outfit==='gold'?'#edba35':'#e8e8de'};
}
function makeThree(canvas,quality){
 const T=window.THREE;if(!T)throw Error('Three.js yok');
 const r=new T.WebGLRenderer({canvas,antialias:quality!=='low',powerPreference:'high-performance'});
 r.setPixelRatio(Math.min(window.devicePixelRatio||1,quality==='low'?1:quality==='high'?2:1.35));
 r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.1;
 return r;
}
function setup(T){
 const materials=new Map(),geometries=new Map();
 const material=(c,emissive=false)=>{const key=c+':'+emissive;if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color:c,roughness:.82,emissive:emissive?c:0x000000,emissiveIntensity:emissive?.7:0}));return materials.get(key);};
 const geo=(key,make)=>{if(!geometries.has(key))geometries.set(key,make());return geometries.get(key);};
 function mesh(g,c,x,y,z,p,e=false){const m=new T.Mesh(g,material(c,e));m.position.set(x,y,z);p.add(m);return m;}
 const box=(w,h,d,c,x,y,z,p,e=false)=>mesh(geo('box:'+w+','+h+','+d,()=>new T.BoxGeometry(w,h,d)),c,x,y,z,p,e);
 const sphere=(r,c,x,y,z,p)=>mesh(geo('sphere:'+r,()=>new T.SphereGeometry(r,14,10)),c,x,y,z,p);
 const capsule=(r,h,c,x,y,z,p)=>mesh(geo('capsule:'+r+','+h,()=>new T.CapsuleGeometry(r,h,5,10)),c,x,y,z,p);
 function line(a,b,r,c,p){const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);const m=mesh(geo('line:'+r+','+delta.length().toFixed(3),()=>new T.CylinderGeometry(r,r,delta.length(),6)),c,0,0,0,p);m.position.copy(start).add(end).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m;}
 function texture(draw,w=128,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
 const contact=texture((c,w,h)=>{let g=c.createRadialGradient(w/2,h/2,3,w/2,h/2,w/2);g.addColorStop(0,'rgba(0,0,0,.45)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
 const shadowMat=new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false});
 function shadow(p,size=1.6){const m=new T.Mesh(geo('shadow',()=>new T.PlaneGeometry(1,1)),shadowMat);m.rotation.x=-Math.PI/2;m.position.y=.035;m.scale.set(size,size,1);p.add(m);return m;}
 const jerseyTexture=texture((c,w,h)=>{c.fillStyle='#eff0e6';c.fillRect(0,0,w,h);c.fillStyle='#556058';for(let i=0;i<w;i+=5)c.fillRect(i,0,1,h);},64,64);
 function human(p,ref=false){
  const root=new T.Group();p.add(root);const body=new T.Group();root.add(body);shadow(root,1.65);
  const torso=capsule(.39,.53,ref?0x161b21:0xf5d329,0,1.43,0,body);torso.scale.set(1.15,1,.68);
  // Per-character materials: shared geometry but individually changeable colors.
  torso.material=torso.material.clone();if(!ref)torso.material.map=jerseyTexture;
  const shorts=box(.68,.38,.46,0x182b58,0,.88,0,body);shorts.material=shorts.material.clone();
  const neck=capsule(.12,.15,0xb88059,0,1.98,0,body);
  const head=sphere(.29,0xb88059,0,2.24,0,body);head.scale.set(.86,1.13,.87);
  const hair=sphere(.30,0x30251f,0,2.38,0,body);hair.scale.set(.91,.61,.95);
  const ears=[-1,1].map(d=>sphere(.071,0xb88059,d*.25,2.23,0,body));
  const mask=box(.45,.095,.05,0x171b21,0,2.25,-.245,body);mask.visible=false;
  for(const d of [-1,1]) sphere(.035,0x292b2b,d*.09,2.26,-.247,body);
  const stripes=[];for(const d of [-1,1]){const m=box(.11,.66,.05,0x182b58,d*.24,1.45,.275,body);m.material=m.material.clone();stripes.push(m);}
  const arms=[],legs=[],skin=[neck,head,...ears],boots=[],socks=[],sleeves=[];
  for(const d of [-1,1]){
   const a=new T.Group();a.position.set(d*.48,1.72,0);body.add(a);
   const sleeve=capsule(.14,.15,0xeee6d9,0,-.11,0,a);sleeve.material=sleeve.material.clone();sleeves.push(sleeve);
   const fore=new T.Group();fore.position.y=-.29;a.add(fore);const arm=capsule(.09,.23,0xb88059,0,-.15,0,fore);skin.push(arm);arms.push({a,fore});
   const l=new T.Group();l.position.set(d*.19,.82,0);body.add(l);
   const thigh=capsule(.135,.25,0xb88059,0,-.14,0,l);skin.push(thigh);
   const shin=new T.Group();shin.position.y=-.33;l.add(shin);
   const sock=capsule(.105,.24,0x182b58,0,-.15,0,shin);sock.material=sock.material.clone();socks.push(sock);
   const boot=box(.23,.15,.37,0xf4f3e8,0,-.33,-.055,shin);boot.material=boot.material.clone();boots.push(boot);legs.push({l,shin});
  }
  for(const m of [...skin,hair])m.material=m.material.clone();
  const numberCanvas=document.createElement('canvas');numberCanvas.width=128;numberCanvas.height=128;const numberMap=new T.CanvasTexture(numberCanvas);numberMap.colorSpace=T.SRGBColorSpace;
  const number=new T.Mesh(new T.PlaneGeometry(.46,.46),new T.MeshBasicMaterial({map:numberMap,transparent:true,depthWrite:false}));number.position.set(0,1.46,.288);body.add(number);
  function dress(player,outfit='classic'){
   const k=kit(player,outfit);body.scale.x=player.build;torso.material.color.set(k.a);shorts.material.color.set(k.b);stripes.forEach(m=>m.material.color.set(k.b));sleeves.forEach(m=>m.material.color.set(k.a));socks.forEach(m=>m.material.color.set(k.b));boots.forEach(m=>m.material.color.set(k.boots));skin.forEach(m=>m.material.color.set(player.skin));hair.material.color.set(player.hair);mask.visible=!!player.mask;
   const c=numberCanvas.getContext('2d');c.clearRect(0,0,128,128);c.font='900 78px Arial';c.textAlign='center';c.strokeStyle='#141b21';c.lineWidth=7;c.strokeText(player.number,64,86);c.fillStyle='white';c.fillText(player.number,64,86);numberMap.needsUpdate=true;
  }
  function pose(phase,jump=0,skill=false){
   body.position.y=.045*Math.abs(Math.sin(phase))+jump;body.rotation.z=skill?Math.sin(phase)*.24:0;
   arms.forEach(({a,fore},i)=>{a.rotation.x=Math.sin(phase+i*Math.PI)*.75;a.rotation.z=(i?1:-1)*.15;fore.rotation.x=-.65;});
   legs.forEach(({l,shin},i)=>{l.rotation.x=jump>.1?-.45:Math.sin(phase+i*Math.PI)*.88;shin.rotation.x=jump>.1?1:Math.max(0,Math.sin(phase+i*Math.PI+.7))*.95;});
  }
  return {root,body,arms,legs,dress,pose};
 }
 return {box,sphere,line,human,material,texture,shadow};
}
class ThreeView{
 constructor(target,quality){
  const T=window.THREE;this.canvas=document.createElement('canvas');this.canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';target.before(this.canvas);
  try{this.r=makeThree(this.canvas,quality);}catch(e){this.canvas.remove();throw e;}
  this.target=target;target.style.opacity='0';this.T=T;this.scene=new T.Scene();this.scene.fog=new T.Fog(0x9baeb7,45,155);this.camera=new T.PerspectiveCamera(55,1,.1,220);this.setup=setup(T);const {box,sphere,line,human,shadow}=this.setup;
  this.hemi=new T.HemisphereLight(0xe6faff,0x334b34,2.5);this.sun=new T.DirectionalLight(0xffdbb2,2.8);this.sun.position.set(-14,20,8);this.scene.add(this.hemi,this.sun);
  this.scene.background=new T.Color(0x92bfdb);
  box(14,.12,200,0x347e42,0,-.09,-80,this.scene);box(80,.12,200,0x217991,47,-.24,-80,this.scene);box(42,.15,200,0x655f56,-28,-.17,-80,this.scene);
  this.tiles=[];this.trims=[];this.grass=[];
  const crowdColors=[0x345968,0xe3d9bd,0xa43b32,0x172b43,0xf0bd47,0x3a4045];
  for(let i=0;i<19;i++){
   const g=new T.Group();this.scene.add(g);this.tiles.push(g);
   const turf=box(14,.03,8,i%2?0x307d40:0x39894a,0,0,0,g);this.grass.push(turf);
   for(const x of [-6.9,-1.58,1.58,6.9])box(.06,.023,8,0xecead4,x,.03,0,g);
   if(i%3===0)box(14,.023,.07,0xecead4,0,.03,0,g);
   box(.18,.65,8,0x243139,-7.2,.32,0,g);box(.18,.65,8,0x243139,7.2,.32,0,g);
   const trim=box(.2,.13,7.7,0xf5d329,-7.24,.63,0,g);trim.material=trim.material.clone();this.trims.push(trim);
   const trim2=box(.2,.13,7.7,0xf5d329,7.24,.63,0,g);trim2.material=trim2.material.clone();this.trims.push(trim2);
   for(let j=0;j<3;j++){
    box(2.15,.48,7.95,0x75838b,-8.8-j*1.7,j*.77+.2,0,g);
    for(let k=0;k<(quality==='low'?3:5);k++){const z=-3.5+k*(quality==='low'?3.1:1.7);const color=crowdColors[(i*7+j*3+k)%crowdColors.length];box(.43,.43,.4,color,-8.4-j*1.7,j*.77+.65,z,g);sphere(.14,0xe1b28b,-8.4-j*1.7,j*.77+.98,z,g);}
   }
   if(i%4===0){
    box(.18,10,.18,0x8d9fa8,-14,5,0,g);box(3,.6,.25,0xe6edf1,-14,10,0,g,true);
    box(.17,9,.17,0x8798a0,9,4.5,0,g);box(2.4,.55,.25,0xe6edf1,9,9,0,g,true);
    box(.08,1.7,.08,0xe2e3d3,7.4,1.55,3,g);const flag=box(.7,.43,.035,0xf5d329,7.73,2.24,3,g);flag.material=flag.material.clone();this.trims.push(flag);
   }
  }
  this.bridge=new T.Group();this.scene.add(this.bridge);
  for(const x of [15,43]){for(const zz of [-91,-86])box(.75,20,.75,0xb8c6cb,x,9.8,zz,this.bridge);box(.8,.7,5.7,0xced5d5,x,17,-88.5,this.bridge);}
  box(72,.5,5.5,0xaebec5,28,5,-88.5,this.bridge);
  for(const zz of [-91,-86]){for(let i=0;i<16;i++){const x=15+i*1.8;const u=(x-15)/28,y=17-10*Math.sin(Math.PI*u);line([x,y,zz],[x+1.8,17-10*Math.sin(Math.PI*(u+1.8/28)),zz],.07,0xcddae1,this.bridge);line([x,y,zz],[x,5.4,zz],.025,0xb8c6cb,this.bridge);}}
  for(let i=0;i<20;i++){const x=-36+i*4, h=2.8+(i*13%8);box(3.7,h,4, [0xb5a99b,0xa3aab0,0xc8bea9][i%3],x,h/2,-119-(i%3)*4,this.scene);box(3.9,.25,4.2,0x795c52,x,h,-119-(i%3)*4,this.scene);}
  this.stadium=new T.Group();this.scene.add(this.stadium);
  for(const side of [-1,1]){for(let j=0;j<9;j++){const z=-j*9;box(.33,7,.33,0x8fadb4,side*14,3.5,z,this.stadium);box(3.9,.35,8.95,0x273b47,side*12.5,7.0,z,this.stadium);box(3.4,.18,.25,0xeffcff,side*12.5,6.7,z,this.stadium,true);}}
  this.goalFrame=new T.Group();this.scene.add(this.goalFrame);
  for(const x of [-3.7,3.7])box(.13,2.4,.13,0xf5f5ed,x,1.2,0,this.goalFrame);
  box(7.5,.13,.13,0xf5f5ed,0,2.4,0,this.goalFrame);
  for(let x=-3.6;x<=3.6;x+=.6)line([x,0,-1.25],[x,2.4,0],.012,0xd2dfdc,this.goalFrame);
  for(let y=.2;y<2.4;y+=.4)line([-3.7,y,-1.25+y*.52],[3.7,y,-1.25+y*.52],.012,0xd2dfdc,this.goalFrame);
  this.goalFrame.visible=false;this.shotBall=sphere(.29,0xf5f5e9,0,.4,0,this.scene);this.shotBall.visible=false;
  this.player=human(this.scene);this.ref=human(this.scene,true);this.ref.root.visible=false;this.ref.body.rotation.y=Math.PI;this.ref.arms[1].a.add(box(.28,.4,.035,0xff1e38,0,-.52,0,new T.Group(),true));
  this.pool={defender:[],ball:[],shield:[],magnet:[],turbo:[]};
  this.active=new Map();this.look=0;this.lastKit='';this.quality=quality;this.setSize();
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.target.style.opacity='1';this.canvas.style.visibility='hidden';});
 }
 setSize(){const w=innerWidth,h=innerHeight;this.r.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 setQuality(q){this.quality=q;this.r.setPixelRatio(Math.min(devicePixelRatio||1,q==='low'?1:q==='high'?2:1.35));this.setSize();}
 object(kind){const pool=this.pool[kind];if(pool.length){const g=pool.pop();g.visible=true;return g;}
  const {T,setup:{human,sphere,box,shadow,material}}=this;const g=new T.Group();this.scene.add(g);
  if(kind==='defender'){const h=human(g);h.dress({team:2,number:4,skin:0xaa7959,hair:0x211b17,build:1.12},'night');h.root.rotation.y=Math.PI;h.pose(0);h.arms.forEach(a=>a.a.rotation.z*=2);g.userData.human=h;}
  else{shadow(g,.7);if(kind==='ball'){sphere(.3,0xf6f5ec,0,.48,0,g);for(let j=0;j<8;j++){const a=j*Math.PI/4;sphere(.09,0x25272a,Math.sin(a)*.25,.48+Math.cos(a)*.25,(j%2?.09:-.09),g);}}else{sphere(.33,kind==='shield'?0x5a88ff:kind==='magnet'?0xe85ebd:0xffb833,0,.65,0,g);box(.2,.08,.6,0xfff4b9,0,.65,0,g,true);}}
  return g;
 }
 draw(s,selected,outfit,cinematic=0,front=false){
  if(this.lost)return;const T=this.T,team=TEAMS[PLAYERS[selected].team];
  const key=selected+outfit;if(this.lastKit!==key){this.player.dress(PLAYERS[selected],outfit);this.trims.forEach(m=>m.material.color.set(team.primary));this.lastKit=key;}
  const dist=s?.dist||0,phase=dist*.53,loc=s?route(s):0;
  this.look+=(laneX(s?.lane||0)-this.look)*.19;
  this.player.root.position.x=this.look;this.player.pose(phase,s?.jump||0,s?.skill>0);
  this.tiles.forEach((g,i)=>g.position.z=8-((i*8-dist%152+152)%152));
  const night=loc===2?1:loc===1?.45:clamp(dist/800,0,.55);
  this.scene.background.setRGB(.49-night*.42,.68-night*.58,.83-night*.64);
  this.bridge.visible=loc!==2;this.bridge.position.z=loc===1?28:0;this.stadium.visible=loc===2;const goalAge=s?(s.tick-s.lastGoalTick)/60:999;const goalFx=goalAge>=0&&goalAge<1.05;this.goalFrame.visible=!!s?.goal||goalFx;this.goalFrame.position.z=goalFx?-20:-26+shotPositionFor(s)*11;this.shotBall.visible=goalFx;if(goalFx){const p=clamp(goalAge/.85,0,1);this.shotBall.position.set(this.look*(1-p),.45+Math.sin(p*Math.PI)*2.1,-p*20);this.shotBall.rotation.x=p*10;}this.scene.fog.color.copy(this.scene.background);this.hemi.intensity=2.1-night*1.0;this.sun.intensity=2.9-night*1.75;this.sun.color.setRGB(1,.85-night*.15,.69+night*.3);
  // Pool obstacle meshes; don't allocate/dispose them every frame.
  const rows=s?.rows||[],alive=new Set(rows);
  for(const [o,g] of this.active)if(!alive.has(o)){g.visible=false;this.pool[o.kind].push(g);this.active.delete(o);}
  for(const o of rows){let g=this.active.get(o);if(!g){g=this.object(o.kind);this.active.set(o,g);}g.position.set(laneX(o.lane),0,-(o.at-dist));if(o.kind!=='defender')g.rotation.y=phase*.7;else g.userData.human.pose(-phase*.5);}
  this.ref.root.visible=cinematic>0;
  if(cinematic>0){this.player.pose(0,0);this.ref.root.position.set(this.look+1.25,0,.3);this.ref.arms[1].a.rotation.z=-2.85;this.ref.arms[1].fore.rotation.x=0;this.camera.position.set(this.look+3.3*cinematic,3.1,6.7-2.6*cinematic);this.camera.lookAt(this.look+.55,1.35,0);}
  else{const portrait=innerWidth/innerHeight<.8;this.camera.position.set(this.look*.38,portrait?5.5:4.55,portrait?10.4:8.2);this.camera.lookAt(this.look*.28,1.05,-13);}
  this.r.render(this.scene,this.camera);
 }
}
function poly(c,pts,fill){c.fillStyle=fill;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function circle(c,x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,Math.max(.1,r),0,Math.PI*2);c.fill();}
function rect(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h);}
function person2d(c,x,y,size,player,outfit,phase=0,ref=false){
 const k=kit(player,outfit);c.save();c.translate(x,y);c.scale(size,size);
 c.fillStyle='#0005';c.beginPath();c.ellipse(0,0,.55,.14,0,0,Math.PI*2);c.fill();
 for(const d of [-1,1]){const stride=Math.sin(phase+d*Math.PI/2)*.18;rect(c,d*.19-.125,-.85+stride,.25,.45,k.b);rect(c,d*.19-.10,-.40+stride,.2,.3,shade(player.skin));rect(c,d*.19-.14,-.13+stride,.29,.16,k.boots);c.save();c.translate(d*.42,-1.46);c.rotate(d*.18+Math.sin(phase+d)*.4);rect(c,-.12,0,.24,.27,k.a);rect(c,-.09,.25,.18,.39,shade(player.skin));c.restore();}
 poly(c,[[-.39,-1.58],[.39,-1.58],[.32,-.8],[-.32,-.8]],ref?'#222933':k.a);for(const d of [-1,1])rect(c,d*.23-.045,-1.52,.09,.59,k.b);
 circle(c,0,-1.79,.26,shade(player.skin));c.fillStyle=shade(player.hair);c.beginPath();c.ellipse(0,-1.92,.26,.15,0,0,Math.PI*2);c.fill();
 c.font='900 .31px Arial';c.lineWidth=.028;c.textAlign='center';c.strokeStyle='#132027';c.strokeText(player.number,0,-1.1);c.fillStyle='#fff';c.fillText(player.number,0,-1.1);c.restore();
}
class FlatView{
 constructor(canvas){this.c=canvas;this.ctx=canvas.getContext('2d');this.look=0;this.setSize();}
 setSize(){this.c.width=innerWidth;this.c.height=innerHeight;}
 draw(s,selected,outfit,cinematic=0){
  const c=this.ctx,w=this.c.width,h=this.c.height,dist=s?.dist||0,loc=s?route(s):0,team=TEAMS[PLAYERS[selected].team];this.look+=((s?.lane||0)-this.look)*.2;
  const horizon=h*.32,sky=c.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,['#479ac8','#654b8c','#101d3a'][loc]);sky.addColorStop(1,['#d7e8d3','#f4a36e','#3c5573'][loc]);rect(c,0,0,w,h,sky);
  circle(c,w*.76,horizon*.3,horizon*.11,loc===2?'#cce5f7':'#fff1b3');
  rect(c,0,horizon*.67,w,horizon*.35,'#247688');
  for(let i=0;i<36;i++){const x=w*i/35,bh=horizon*(.06+(i*19%13)/100);rect(c,x,horizon*.7-bh,w*.028,bh,i%2?'#849096':'#b6b6af');}
  c.strokeStyle='#d1d6ce';c.lineWidth=Math.max(1,w*.003);c.beginPath();c.moveTo(w*.05,horizon*.65);c.lineTo(w*.98,horizon*.65);c.stroke();
  for(const x of [.25,.75]){rect(c,w*x,horizon*.18,w*.012,horizon*.53,'#cdd6d9');rect(c,w*(x+.04),horizon*.18,w*.012,horizon*.53,'#cdd6d9');rect(c,w*x,horizon*.27,w*.052,horizon*.025,'#cdd6d9');}
  c.beginPath();c.moveTo(0,horizon*.65);c.quadraticCurveTo(w*.14,horizon*.72,w*.27,horizon*.18);c.quadraticCurveTo(w*.52,horizon*1.1,w*.77,horizon*.18);c.quadraticCurveTo(w*.9,horizon*.72,w,horizon*.65);c.stroke();
  const project=(l,z)=>{const p=clamp(1-z/90,0,1.12);const q=p*p;return {x:w/2+l*w*.245*q,y:horizon+(h*.85-horizon)*q,scale:q};};
  poly(c,[[0,h],[w,h],[w*.53,horizon],[w*.47,horizon]],'#337d42');
  for(let i=0;i<18;i++){const z=(i*6-dist%6+108)%108,p=project(0,z),n=project(0,z+6);const a=w*.49*p.scale,b=w*.49*n.scale;poly(c,[[p.x-a,p.y],[p.x+a,p.y],[n.x+b,n.y],[n.x-b,n.y]],i%2?'#428b4b':'#398145');}
  for(const lane of [-1.98,-.5,.5,1.98]){const near=project(lane,-2),far=project(lane,90);poly(c,[[near.x-2,near.y],[near.x+2,near.y],[far.x,far.y]],'#e6e4cb');}
  for(const side of [-1,1])for(let i=10;i>=0;i--){const z=(i*9-dist%99+99)%99,p=project(side*2.4,z);const sz=Math.max(1,p.scale*w*.17);rect(c,p.x-sz*.5,p.y-sz*.78,sz,sz*.78,'#33444b');rect(c,p.x-sz*.5,p.y-sz*.13,sz,sz*.13,team.primary);for(let k=0;k<6;k++)circle(c,p.x-sz*.4+k*sz*.16,p.y-sz*.62-(k%2)*sz*.1,sz*.045,['#e8d0a4','#96aeb8','#dd9d35'][k%3]);}
  const goalAge=s?(s.tick-s.lastGoalTick)/60:999;if(s?.goal||(goalAge>=0&&goalAge<1.05)){const left=project(-1.4,29),right=project(1.4,29),gh=left.scale*h*.17;rect(c,left.x,left.y-gh,Math.max(2,right.x-left.x),3,'#e8eee5');rect(c,left.x,left.y-gh,3,gh,'#e8eee5');rect(c,right.x,left.y-gh,3,gh,'#e8eee5');}
  if(goalAge>=0&&goalAge<1.05){const v=clamp(goalAge/.85,0,1),q=project(this.look*(1-v),29*v);circle(c,q.x,q.y-Math.sin(v*Math.PI)*h*.1,Math.max(5,14*q.scale),'#fff8df');}
  for(const o of [...(s?.rows||[])].sort((a,b)=>b.at-a.at)){const p=project(o.lane,o.at-dist);if(!p.scale)continue;const size=Math.max(1,p.scale*Math.min(w*.10,60));if(o.kind==='defender')person2d(c,p.x,p.y,size,{team:2,skin:0xb78462,hair:0x272222,number:4},'night');else{circle(c,p.x,p.y-size*.3,size*.27,o.kind==='ball'?'#f4f4df':colors[o.kind]);circle(c,p.x,p.y-size*.3,size*.09,'#14242c');}}
  const p=project(this.look,0),size=Math.min(w*.10,75)*(1+cinematic*.4);
  person2d(c,p.x,p.y-(s?.jump||0)*size*.6,size,PLAYERS[selected],outfit,phaseFor(dist));
  if(cinematic){person2d(c,p.x+size*1.25,p.y,size,{team:2,skin:0xc58b65,hair:0x34251c,number:0},'night',0,true);rect(c,p.x+size*.86,p.y-size*2.35,size*.31,size*.46,'#ff1738');}
 }
}
function phaseFor(dist){return dist*.53;}
function shotPositionFor(s){return s?.goal?clamp((150-s.goal)/150,0,1):0;}
export function createView(canvas,quality){
 const flat=new FlatView(canvas);let three;
 try{three=new ThreeView(canvas,quality);}catch{three=null;canvas.style.opacity='1';}
 return {get mode(){return three&&!three.lost?'Three.js 3D':'2D güvenli mod';},resize(){flat.setSize();if(three&&!three.lost)three.setSize();},quality(q){three?.setQuality(q);},draw(s,p,o,cinematic=0){if(three&&!three.lost)three.draw(s,p,o,cinematic);else flat.draw(s,p,o,cinematic);}};
}
export function createPortrait(canvas,quality){
 let r,scene,camera,human,T=window.THREE,last='';
 try{r=makeThree(canvas,quality);scene=new T.Scene();camera=new T.PerspectiveCamera(34,1,.1,30);camera.position.set(3.1,2.1,5.6);camera.lookAt(0,1.25,0);
  scene.background=new T.Color(0x14242b);scene.add(new T.HemisphereLight(0xf0fdff,0x314637,3));const light=new T.DirectionalLight(0xffe5bf,4);light.position.set(3,6,4);scene.add(light);const s=setup(T);human=s.human(scene);human.root.rotation.y=Math.PI;human.pose(0);s.box(2,.13,1.5,0x29464b,0,-.08,0,scene);
 }catch{r=null;}
 return (i,outfit,angle=0)=>{const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),p=PLAYERS[i];if(r){if(canvas.width!==Math.round(w*r.getPixelRatio())||canvas.height!==Math.round(h*r.getPixelRatio())){r.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  if(last!==i+outfit){human.dress(p,outfit);last=i+outfit;}human.root.rotation.y=Math.PI+angle;r.render(scene,camera);
 }else{canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');if(!c)return;const g=c.createRadialGradient(w*.5,h*.6,0,w*.5,h*.6,w*.65);g.addColorStop(0,TEAMS[p.team].secondary);g.addColorStop(1,'#12212a');rect(c,0,0,w,h,g);person2d(c,w*.5,h*.9,h*.41,p,outfit);}};
}
