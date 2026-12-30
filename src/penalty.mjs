import {PLAYERS,TEAMS} from './core.mjs?v=710';
import {buildModels} from './players.mjs?v=710';
import {MeshRenderer} from './software.mjs?v=60';
import {strike} from './strike.mjs?v=710';
import {getCode,request} from './cloud.mjs?v=710';
import {effect} from './effects.mjs?v=710';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const Z=-11,W=3.66,H=2.44,R=.16,BY=.18;
const MUSLERA={name:'Fernando Muslera',shirt:'MUSLERA',number:1,team:1,skin:0xe5a880,build:1.035,face:5,keeper:true};
function makeScene(T,original,quality){
 let canvas=original,gpu=null,cpu=null;
 try{const gl=canvas.getContext('webgl2',{alpha:true,antialias:quality!=='low',powerPreference:'high-performance'});
 if(gl){gpu=new T.WebGLRenderer({canvas,context:gl,alpha:true});gpu.outputColorSpace=T.SRGBColorSpace;}}
 catch(err){console.warn('Penaltı WebGL',err);const copy=canvas.cloneNode();canvas.replaceWith(copy);canvas=copy;}
 if(!gpu)cpu=new MeshRenderer(T,canvas);
 const soft=!gpu,m=buildModels(T,soft),scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.07,110);
 scene.background=m.texture((c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#08162d');g.addColorStop(.50,'#204365');g.addColorStop(1,'#57798b');c.fillStyle=g;c.fillRect(0,0,w,h)},16,256);
 const sun=new T.DirectionalLight(0xfff2df,2.4);sun.position.set(-8,12,9);
 scene.add(sun,sun.target,new T.HemisphereLight(0xe4f2ff,0x69817a,1.65));
 const rim=new T.DirectionalLight(0x9cd7ff,1.45);rim.position.set(7,8,-14);scene.add(rim);
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.88,...extra});
 function plane(w,h,material,x,y,z,rot=0){const o=new T.Mesh(new T.PlaneGeometry(w,h),material);o.position.set(x,y,z);o.rotation.y=rot;scene.add(o);return o}
 function ground(w,h,material,x,z,y=0){const o=plane(w,h,material,x,y,z);o.rotation.x=-Math.PI/2;return o}
 let seed=71819;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const turf=m.texture((c,w,h)=>{c.fillStyle='#387849';c.fillRect(0,0,w,h);for(let i=0;i<27000;i++){const v=rand();c.fillStyle=v<.38?'#6ba15b':v<.72?'#235e38':'#488d45';c.globalAlpha=.55;c.fillRect(rand()*w,rand()*h,1+rand()*2,1+rand()*4)}c.globalAlpha=1},512,512);
 turf.wrapS=turf.wrapT=T.RepeatWrapping;turf.repeat.set(10,12);
 // Segment the pitch so the software renderer never loses a huge triangle at the near plane.
 const grassA=mat(0xffffff,{map:turf}),grassB=mat(0xc2d9a9,{map:turf});
 for(let j=0;j<20;j++){const z=-30+j*2;ground(44,2,j%2?grassA:grassB,0,z);}

 const white=mat(0xf4fff1),stripe=(x,z,w,d)=>ground(w,d,white,x,z,.025);
 stripe(0,Z,38,.075);stripe(0,Z+5.5,18.32,.075);stripe(-9.16,Z+2.75,.075,5.5);stripe(9.16,Z+2.75,.075,5.5);stripe(0,Z+16.5,40.32,.075);
 const mark=new T.Mesh(new T.CircleGeometry(.105,24),white);mark.rotation.x=-Math.PI/2;mark.position.set(0,.035,0);scene.add(mark);
 const post=(a,b)=>m.line(a,b,.065,0xf4f8fb,scene);
 for(const x of [-W,W]){post([x,0,Z],[x,H,Z]);post([x,H,Z],[x,H,Z-2]);post([x,0,Z-2],[x,H,Z-2]);post([x,0,Z],[x,0,Z-2])}
 post([-W,H,Z],[W,H,Z]);post([-W,H,Z-2],[W,H,Z-2]);
 const net=m.texture((c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle='rgba(230,245,255,.8)';c.lineWidth=1.4;for(let i=0;i<=w;i+=16){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke()}for(let i=0;i<=h;i+=16){c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke()}},512,256);
 const netMat=new T.MeshBasicMaterial({map:net,color:0xffffff,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.74});
 plane(W*2,H,netMat,0,H/2,Z-2);for(const x of [-W,W])plane(2,H,netMat,x,H/2,Z-1,Math.PI/2);
 const top=plane(W*2,2,netMat,0,H,Z-1);top.rotation.x=Math.PI/2;
 const crowd=new T.TextureLoader().load(new URL('../assets/stands.webp',import.meta.url).href);
 crowd.colorSpace=T.SRGBColorSpace;
 const crowdMat=new T.MeshBasicMaterial({map:crowd,side:T.DoubleSide});
 const banner=m.texture((c,w,h)=>{c.fillStyle='#0e2346';c.fillRect(0,0,w,h);c.fillStyle='#e9c34a';c.font='bold italic 40px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ISTANBUL RUN  •  KESITCIMZ  •  ISTANBUL RUN',w/2,h/2,w-25)},1024,80);
 plane(45,1.1,mat(0xffffff,{map:banner,side:T.DoubleSide}),0,.65,-15.2);
 plane(44,14,crowdMat,0,8.12,-16.45);
 const fans=[],flashes=[];
 for(let i=0;i<(soft?15:38);i++){
  const x=(rand()-.5)*27,y=1.55+rand()*3.65;
  const flag=plane(.28+rand()*.4,.16+rand()*.25,mat([0xffc932,0xe53742,0xffffff,0x2182e6][i%4],{side:T.DoubleSide}),x,y,-16.21);
  fans.push({flag,y});
  flashes.push(m.sphere(.035,0xffffff,x+.31,y+.48,-16.11,scene));
 }
 const shade=m.shadow(scene,.46);
 const crowdMotion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 for(const s of [-1,1]){plane(34,5.5,crowdMat,s*22,3.8,-3,s*Math.PI/2);for(let z=-18;z<=6;z+=12){m.box(.18,11,.18,0x75889f,s*16,5.5,z,scene);m.box(3.1,1.12,.3,0xe4f7ff,s*16,10.8,z,scene,true)}}
 const shooter=m.human(scene),keeper=m.human(scene),ball=m.football(scene);
 ball.scale.setScalar(R/.342);keeper.dress(MUSLERA,'keeper');
 // Separate, stylized Muslera goalkeeper face with short dark hair and gloves.
 for(const c of keeper.head.children)if(c.isMesh)c.visible=false;
 const head=keeper.head,geo=new T.SphereGeometry(1,soft?12:24,soft?9:16);
 function oval(parent,x,y,z,sx,sy,sz,color){const o=new T.Mesh(geo,m.material(color));o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o}
 oval(head,0,-.045,0,.425,.515,.422,0xe5a880);
 const hair=new T.Mesh(new T.SphereGeometry(1,22,12,0,Math.PI*2,0,Math.PI*.57),m.material(0x382a22));hair.position.set(0,.07,.025);hair.scale.set(.449,.44,.445);head.add(hair);
 for(let j=0;j<7;j++){const v=oval(head,-.30+j*.099,.27+Math.sin(j*.41)*.105,-.12,.115,.145,.30,j%2?0x4a3528:0x382a22);v.rotation.z=-.24}
 for(const s of [-1,1]){oval(head,s*.164,-.063,-.389,.106,.072,.037,0xf6eee4);oval(head,s*.166,-.06,-.423,.041,.045,.018,0x63442e);oval(head,s*.166,-.061,-.438,.02,.027,.008,0x17171c);const b=oval(head,s*.159,.039,-.391,.114,.024,.027,0x4a3326);b.rotation.z=s*-.10;oval(head,s*.394,.045,.035,.065,.176,.13,0x3d2d23)}
 oval(head,0,-.142,-.419,.074,.114,.069,0xd99a72);oval(head,0,-.30,-.354,.095,.018,.025,0x785048);
 for(const {hand} of keeper.arms){oval(hand,0,-.018,-.011,.119,.152,.13,0xf4f5ed);oval(hand,0,-.005,.098,.099,.1,.029,0x102d22)}
 keeper.root.scale.setScalar(.96);
 const resetBall=()=>{ball.position.set(0,BY,0);ball.rotation.set(0,0,0)};
 function resize(w,h,q){quality=q||quality;
 if(gpu){gpu.setPixelRatio(Math.min(devicePixelRatio||1,quality==='high'?1.8:quality==='low'?1:1.4));gpu.setSize(w,h,false)}else cpu.setSize(w,h,quality);
 camera.aspect=w/h;camera.fov=clamp(2*Math.atan(5.1/(18.8*camera.aspect))*180/Math.PI,34,72);
 camera.position.set(0,3.6,7.8);camera.lookAt(0,1.08,-5.8);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 }
 function project(x,y,z,w,h){const v=new T.Vector3(x,y,z).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2}}
 function unproject(x,y,w,h){const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),camera);const v=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-Z),new T.Vector3());return v?{x:clamp(v.x,-8,8),y:clamp(v.y,.13,5)}:{x:0,y:1.1}}
 function render(t,shot){
 const ageNow=shot?t-shot.started:0;
 const score=shot?.outcome==='goal'&&ageNow>.42+shot.duration;
 if(crowdMotion)fans.forEach(({flag,y},i)=>{
   const jump=Math.sin(t*5+i*4.7);flag.position.y=y+jump*(score?.18:.054);flag.rotation.z=.26*jump;flag.rotation.y=.24*Math.cos(t*4+i);
   flashes[i].visible=Math.sin(t*3.9+i*5.4)>(score?.95:.997);
 });
 const follow=shot&&crowdMotion?smooth((ageNow-.38)/.72):0;
 camera.position.set(follow*(shot?.target.x||0)*.14,3.6-follow*.85,7.8-4.35*follow);camera.lookAt(0,1.08,-5.8-4.7*follow);camera.updateMatrixWorld();
 shooter.root.position.set(-.78,0,1.18);shooter.root.rotation.set(0,-.11,0);shooter.body.rotation.set(0,0,0);shooter.pose(0,0,false,true);
 keeper.root.position.set(0,0,Z+.42);keeper.root.rotation.set(0,Math.PI,0);keeper.body.rotation.set(0,0,0);keeper.pose(t*4,0,false,true);keeper.body.position.y=.035*Math.sin(t*3.1);
 for(let i=0;i<2;i++){const d=i?1:-1;keeper.arms[i].a.rotation.set(.26,0,d*.73);keeper.arms[i].fore.rotation.set(.78,0,0);keeper.legs[i].l.rotation.set(.18,0,d*.18);keeper.legs[i].shin.rotation.x=-.22}
 if(!shot){resetBall();shooter.legs[1].foot.rotation.y=0;}else{
 const age=t-shot.started,kick=.42,run=smooth(age/kick),hit=Math.sin(Math.PI*clamp((age-.16)/.55,0,1));
 shooter.root.position.set(-.78+.59*run,.055*Math.abs(Math.sin(run*6.28)),1.18-.83*run);shooter.root.rotation.y=.11*run+(shot.type==='Trivela'?.32:0)*hit;shooter.pose(0,0,true,true);shooter.body.rotation.z=-.19*hit;shooter.spine.rotation.y=hit*(shot.spin*.14-.15);
 shooter.arms[0].a.rotation.z=-.32-hit*.87;shooter.arms[1].a.rotation.z=.32+hit*.46;
 shooter.legs[0].l.rotation.x=-.29*Math.sin(run*6.28);
 shooter.legs[1].l.rotation.x=(shot.type==='Panenka'?.77:1.13)*hit-.66*Math.sin(run*Math.PI);
 shooter.legs[1].foot.rotation.y=-shot.spin*.26;shooter.legs[1].shin.rotation.x=-.48*hit;
 const p=clamp((age-kick)/shot.duration,0,1);
 if(age<kick)resetBall();else{const endZ=Z+(shot.outcome==='save'?.48:0);
 ball.position.set(shot.target.x*p+shot.spin*Math.sin(Math.PI*p),Math.max(BY,BY+(shot.target.y-BY)*p+shot.arc*4*p*(1-p)),endZ*p);ball.rotation.set(p*10,shot.spin*p*6,p*(shot.type==='Trivela'?-7:5));
 if(age>kick+shot.duration){const post=clamp((age-kick-shot.duration)/.47,0,1);if(shot.outcome==='goal'){ball.position.z-=1.5*post;ball.position.y=Math.max(BY,shot.target.y*(1-post)+BY*post)}else if(shot.outcome==='save'||shot.outcome==='post'){ball.position.z+=2.7*post;ball.position.x+=(shot.target.x>=0?-1:1)*1.2*post;ball.position.y=Math.max(BY,shot.target.y*(1-post)+.35*Math.sin(Math.PI*post))}else{ball.position.z-=2*post;ball.position.y=Math.max(BY,shot.target.y-.9*post)}}}
 const dive=smooth((age-kick-shot.reaction)/Math.max(.15,shot.duration-shot.reaction)),dir=Math.sign(shot.diveX);
 keeper.root.position.x=shot.diveX*dive;keeper.root.position.y=Math.abs(dir)*.26*Math.sin(Math.PI*dive);keeper.root.rotation.z=-dir*.83*dive;keeper.root.position.x-=dir*1.02*dive;
 keeper.body.position.y+=dive*clamp(shot.target.y-1.1,0,.57)*.53;
 keeper.legs[0].l.rotation.x+=dive*.47;keeper.legs[1].l.rotation.x-=dive*.48;
 for(let i=0;i<2;i++){const d=i?1:-1;keeper.arms[i].a.rotation.set(.30+.32*dive,0,d*(.73+.74*dive));keeper.arms[i].fore.rotation.x=.78*(1-dive);keeper.legs[i].l.rotation.z=d*(.18+.47*dive)}
 }
 shade.position.x=ball.position.x;shade.position.z=ball.position.z;
 shade.scale.setScalar(.42+ball.position.y*.12);
 if(gpu)gpu.render(scene,camera);else cpu.render(scene,camera,sun);
 }
 return {resize,project,unproject,render,shooter,soft};
}
export function mountPenalty(getOptions){
 const $=id=>document.getElementById(id),dialog=$('penalty-dialog'),arena=$('pen-arena'),guide=$('pen-guide'),ctx=guide.getContext('2d'),dots=[...dialog.querySelectorAll('[data-kick]')];
 let view,w,h,opts,raf,shot,gesture,phase='closed',goals,inputs,ticket,seed,epoch=0,last=0,lastSound,keyboardX=0,keyboardY=1.32;
 const rival=new URLSearchParams(location.search).get('duel');
 const status=(s,d='')=>{$('pen-status').textContent=s;$('pen-result-detail').textContent=d};
 const tip=s=>$('pen-tip').textContent=s;
 const ball=()=>view.project(0,BY,0,w,h);
 function resize(){
  if(!dialog.open||!view)return;
  const r=arena.getBoundingClientRect();w=r.width;h=r.height;
  const d=Math.min(devicePixelRatio||1,2);
  guide.width=w*d;guide.height=h*d;ctx.setTransform(d,0,0,d,0,0);
  view.resize(w,h,opts.quality);gesture=null;
 }
 function ready(){
  phase='ready';shot=null;gesture=null;keyboardX=0;keyboardY=1.32;
  $('pen-attempt').textContent=(inputs.length+1)+'. vuruş';
  $('pen-next').hidden=true;$('strength').value=0;$('km').textContent='';
  status('Şuta hazır','Parmağını toptan yukarı kaydır.');
  tip(ticket?.opponent?ticket.opponent.name+' · '+ticket.opponent.goals+'/5 gol':(ticket?'Haftalık seri':'Cihazda oynuyorsun')+' · Yavaş dokunuşla aşırt, kavisle falso ver.');
  view.render(performance.now()/1000,null);arena.focus({preventScroll:true});
  if(inputs.length===4)opts.audio.speak(11,true);
 }
 async function round(){
  const n=++epoch;goals=0;inputs=[];shot=null;phase='starting';ticket=null;gesture=null;
  $('pen-tally').textContent='0 / 5';$('pen-next').hidden=$('end-tools').hidden=true;
  for(const d of dots){d.dataset.state='pending';d.textContent='';d.setAttribute('aria-label','Bekliyor')}
  status('Sahaya çıkılıyor');tip('');
  seed=crypto.getRandomValues(new Uint32Array(1))[0];
  if(opts.online){
   const key=getCode();
   const data={key,name:opts.name,player:opts.selected,team:opts.player.team};
   try{
    const match=await request('/penalty',{...data,rival:rival||null},3500);
    if(n!==epoch)return;
    ticket={...match,key};seed=ticket.seed;
   }catch{if(n!==epoch)return}
  }
  if(n!==epoch||!dialog.open)return;
  ready();if(rival&&!ticket)tip('Düello açılamadı. Bağlantıyı ve çevrimiçi modu kontrol et. Bu seri yerel.');
  opts.audio.speak(4,true);
 }
 const point=e=>{const b=arena.getBoundingClientRect();return{x:e.clientX-b.left,y:e.clientY-b.top}};
 function read(g){
  const a=g.path[0],b=g.path.at(-1),dx=b.x-a.x,rise=a.y-b.y;
  const origin=ball(),goal=view.project(0,1.18,Z,w,h),travel=Math.max(36,origin.y-goal.y);
  if(rise<Math.max(22,.14*travel))return;
  const d=Math.hypot(dx,rise),speed=d/travel/Math.max(.12,(performance.now()-g.start)/1000);
  const power=clamp(.16*d/travel+.215*speed,0,1);
  const flick=rise<.73*travel;
  const dest=view.unproject(origin.x+dx*(flick?travel/rise:1),flick?goal.y:origin.y-rise,w,h);
  let deviation=0;
  for(const p of g.path){
   const u=(a.y-p.y)/rise;
   if(u<.12||u>.88)continue;
   const v=p.x-a.x-dx*u;if(Math.abs(v)>Math.abs(deviation))deviation=v;
  }
  const bend=clamp(deviation/(travel*.27),-1,1);
  return [dest.x,flick?.42+1.47*power:dest.y,power,bend];
 }
 function draw(t){
  ctx.clearRect(0,0,w,h);if(phase!=='ready')return;
  const p=ball();
  if(gesture){
   ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(p.x,p.y);
   const first=gesture.path[0];for(const q of gesture.path)ctx.lineTo(p.x+q.x-first.x,p.y+q.y-first.y);
   ctx.lineWidth=9;ctx.strokeStyle='#42e5ff55';ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle='#fff6b8';ctx.stroke();
   $('strength').value=read(gesture)?.[2]||0;
  }else{
   const u=(t%1800)/1800;
   ctx.beginPath();ctx.arc(p.x,p.y,Math.max(21,h*.038),0,Math.PI*2);ctx.strokeStyle='#fff8';ctx.lineWidth=1.8;ctx.stroke();
   if(inputs.length===0){
    ctx.save();ctx.globalAlpha=1-u;ctx.beginPath();ctx.moveTo(p.x,p.y-28);
    for(let j=0;j<=u;j+=.025)ctx.lineTo(p.x+Math.sin(j*3)*17,p.y-28-j*h*.16);
    ctx.lineWidth=3;ctx.strokeStyle='#ffde5c';ctx.stroke();ctx.restore();
   }
  }
 }
 function kick(input){
  if(phase!=='ready')return;
  const info=strike(input,seed,inputs.length);inputs.push(input);
  shot={...info,started:performance.now()/1000};phase='flight';gesture=null;lastSound=false;
  $('strength').value=info.power;$('km').textContent=info.speed+' km/sa';status(info.type,'');tip('');
  ctx.clearRect(0,0,w,h);
 }
 function finish(){
  const n=epoch,i=inputs.length,out=shot.outcome,ok=out==='goal';
  if(ok)goals++;
  const d=dots[i-1],msg={goal:'Gol!',save:'Kaleci çıkardı!',miss:'Aut!',post:'Direk!'}[out];
  d.textContent=ok?'✓':'×';d.dataset.state=ok?'goal':'miss';d.setAttribute('aria-label',i+'. vuruş · '+msg);
  $('pen-tally').textContent=goals+' / 5';
  if(ok)opts.audio.cheer();else opts.audio.sample('groan');
  if(out==='post')effect(opts.audio,'post');
  opts.audio.speak(goals===5?9:{goal:5,save:6,post:7,miss:8}[out],true);
  phase=i===5?'done':'result';
  status(msg,shot.type+' · '+(out==='miss'?(shot.target.y>2.44?'Biraz daha alçak vur':'Açıyı daralt'):out==='save'?'Kaleci yönü okudu':out==='post'?'Çerçeveden döndü':'Ağlarda'));
  $('pen-next').hidden=false;$('pen-next').textContent=i===5?'Yeni seri':'Sonraki vuruş';
  $('pen-next').focus({preventScroll:true});
  if(i!==5)return;
  const award=5+goals*4+(goals===5?20:0);
  opts.reward(award);
  const other=ticket?.opponent;
  const result=other?opts.name+' '+goals+' – '+other.goals+' '+other.name+' · '+(goals===other.goals?'Berabere':goals>other.goals?'Kazandın':'Kaybettin'):goals+'/5 gol';
  status(result,'+'+award+' top kazandın');
  $('end-tools').hidden=false;$('duel').hidden=true;
  tip(ticket?'Seri kaydediliyor…':'Çevrimdışı seri');
  if(ticket){
   const {key,id}=ticket;
   request('/series',{key,id,shots:inputs}).then(r=>{
    if(n!==epoch)return;
    if(r.goals!==goals)throw Error();
    $('duel').hidden=false;tip('Haftalık sıralamaya kaydedildi.');
   }).catch(()=>{if(n===epoch)tip('Çevrimiçi kayıt başarısız. Ödül cihazına eklendi.')});
  }
 }
 function loop(t){
  if(!dialog.open)return;
  if(!document.hidden&&t-last>(view.soft?40:opts.quality==='low'?30:15)){
   last=t;view.render(t/1000,shot);draw(t);
   if(phase==='flight'){
    const age=t/1000-shot.started;
    if(age>.42&&!lastSound){lastSound=true;opts.audio.tone(115,.116,0,'triangle',.48);opts.audio.tone(72,.2,.02,'sine',.34)}
    if(age>.42+shot.duration+.31)finish();
   }
  }
  raf=requestAnimationFrame(loop);
 }
 $('penalty-start').onclick=()=>{
  opts=getOptions();if(!opts)return;
  try{
   opts.audio.unlock();opts.audio.start(opts.player.team);
   view??=makeScene(window.THREE,$('pen-world'),opts.quality);
   view.shooter.dress(opts.player,opts.outfit);
   $('pen-player').textContent=opts.player.name;$('pen-team').textContent=TEAMS[opts.player.team].name;
   dialog.showModal();resize();round();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
  }catch(e){opts.audio.cancel();console.error(e);dialog.close();alert('Saha açılamadı. Grafik kalitesini düşürüp tekrar dene.')}
 };
 $('pen-close').onclick=()=>dialog.close();
 dialog.onclose=()=>{epoch++;cancelAnimationFrame(raf);gesture=null;phase='closed';opts.audio.cancel();$('penalty-start').focus({preventScroll:true})};
 $('pen-next').onclick=()=>{if(phase==='result')ready();else if(phase==='done')round()};
 $('duel').onclick=async()=>{
  const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('duel',ticket.id);
  try{if(navigator.share)await navigator.share({text:'Ben '+goals+'/5 yaptım. Aynı seride beni geçebilir misin?',url:url.href});else{await navigator.clipboard.writeText(url.href);tip('Düello bağlantısı kopyalandı.')}}catch(e){if(e.name!=='AbortError')prompt('Düello bağlantısı',url.href)}
 };
 $('poster').onclick=()=>{
  const c=document.createElement('canvas');c.width=1080;c.height=1920;const g=c.getContext('2d');
  g.fillStyle='#091528';g.fillRect(0,0,1080,1920);
  view.render(performance.now()/1000,shot);
  const pitch=$('pen-world');const w=pitch.width,h=pitch.height,r=Math.max(1080/w,850/h);
  g.save();g.beginPath();g.rect(0,470,1080,850);g.clip();g.drawImage(pitch,(1080-w*r)/2,895-h*r/2,w*r,h*r);g.restore();
  g.textAlign='center';
  for(const [label,y,size,clr] of [['ISTANBUL RUN',305,116,'#ffd84b'],['PENALTI  /  KESITCIMZ',394,50,'#fff'],[goals+' / 5',1446,124,'#ffdc50'],[opts.name,1544,72,'white'],[opts.player.name+'  ·  '+TEAMS[opts.player.team].name,1616,46,'#b3cde7']]){
   g.fillStyle=clr;g.font='italic 900 '+size+'px Run, sans-serif';g.fillText(label,540,y,978)
  }
  const a=document.createElement('a');a.download='istanbul-run-penalti.png';a.href=c.toDataURL('image/png');a.click();
 };
 new ResizeObserver(resize).observe(arena);
 arena.onpointerdown=e=>{
  if(phase!=='ready'||gesture||!e.isPrimary||e.button!==0)return;
  const a=point(e),b=ball();
  if(Math.hypot(a.x-b.x,a.y-b.y)>Math.max(55,.13*h)){status('Topa dokun','Şutuna topun üzerinden başla.');return}
  e.preventDefault();arena.setPointerCapture(e.pointerId);gesture={id:e.pointerId,path:[a],start:performance.now()};
 };
 arena.onpointermove=e=>{if(e.pointerId===gesture?.id){gesture.path.push(point(e));if(gesture.path.length>150)gesture.path.splice(1,1)}};
 arena.onpointercancel=e=>{if(e.pointerId===gesture?.id)gesture=null};
 arena.onpointerup=e=>{
  if(e.pointerId!==gesture?.id)return;gesture.path.push(point(e));
  const input=read(gesture);gesture=null;if(input)kick(input);else status('Biraz daha uzun kaydır','Parmağını topun üzerinden yukarı sürükle.');
 };
 arena.onkeydown=e=>{
  if(phase!=='ready'||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
  e.preventDefault();
  if(e.key==='Enter'||e.key===' '){if(!e.repeat)kick([keyboardX,keyboardY,e.shiftKey?.24:.78,e.altKey?.6:0]);return}
  keyboardX=clamp(keyboardX+(e.key==='ArrowRight'?.45:e.key==='ArrowLeft'?-.45:0),-4,4);
  keyboardY=clamp(keyboardY+(e.key==='ArrowUp'?.24:e.key==='ArrowDown'?-.24:0),.2,2.8);
  status(keyboardX<0?'Sol':keyboardX>0?'Sağ':'Orta',Math.abs(keyboardX).toFixed(1)+' m · Yükseklik '+keyboardY.toFixed(1)+' m');
 };
}
