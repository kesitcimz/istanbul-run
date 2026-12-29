import {PLAYERS,TEAMS} from './core.mjs?v=656';
import {buildModels} from './players.mjs?v=658';
import {MeshRenderer} from './software.mjs?v=60';
export const SHOTS={
 normal:{label:'Normal',tip:'Düz ve güçlü vuruş. Topu hedefe doğru kaydır.',flight:.84,arc:.28,curve:0,read:.62},
 curve:{label:'Falsolu',tip:'İçe kıvrılan top. Parmağını kavis çizerek kaydır.',flight:1.02,arc:.36,curve:.95,read:.49},
 trivela:{label:'Trivela',tip:'Ayağın dışıyla ters falso. Hedefe çapraz kaydır.',flight:.91,arc:.42,curve:-1.17,read:.45},
 panenka:{label:'Panenka',tip:'Yumuşak aşırtma. Kaleciyi köşeye yatırmak için ortayı dene.',flight:1.35,arc:1.55,curve:0,read:.25}
};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const Z=-11,W=3.66,H=2.44,R=.16,BY=.18;
const MUSLERA={name:'Fernando Muslera',shirt:'MUSLERA',number:1,team:1,skin:0xe5a880,build:1.035,face:5,keeper:true};
export function resolvePenalty(target,type,rng=Math.random){
 const {x,y}=target,style=SHOTS[type]||SHOTS.normal;
 const post=(Math.abs(Math.abs(x)-W)<.19&&y>=0&&y<=H+.15)||(Math.abs(y-H)<.19&&Math.abs(x)<=W+.13);
 const inside=Math.abs(x)<W-R*.7&&y>=.07&&y<H-R*.7,read=rng()<style.read,fallback=rng();
 const diveX=read?clamp(x+(rng()-.5)*.55,-2.65,2.65):fallback<.46?-2.45:fallback<.92?2.45:0;
 const reach=read?(y>1.5?2.25:1.93):1.78;
 return {diveX,outcome:post?'post':!inside?'miss':Math.abs(x-diveX)<(read?.96:.78)&&y<=reach?'save':'goal'};
}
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
 const crowd=m.texture((c,w,h)=>{c.fillStyle='#182337';c.fillRect(0,0,w,h);const colors=['#d6e1e6','#d9a94b','#a23a39','#27506a','#f1f0eb','#5d6e83','#34435c'];for(let y=5;y<h;y+=15){c.fillStyle='#26384b';c.fillRect(0,y+10,w,3);for(let x=4;x<w;x+=12){c.fillStyle=colors[Math.floor(rand()*colors.length)];c.fillRect(x+(rand()-.5)*4,y,6,8);c.fillStyle='#c99d80';c.fillRect(x+1,y-3,3,3)}}},1024,256);
 const crowdMat=mat(0xffffff,{map:crowd,side:T.DoubleSide});
 const banner=m.texture((c,w,h)=>{c.fillStyle='#0e2346';c.fillRect(0,0,w,h);c.fillStyle='#e9c34a';c.font='bold italic 40px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ISTANBUL RUN  •  KESITCIMZ  •  ISTANBUL RUN',w/2,h/2,w-25)},1024,80);
 plane(45,1.1,mat(0xffffff,{map:banner,side:T.DoubleSide}),0,.65,-15.2);
 for(let tier=0;tier<3;tier++){const p=plane(45,3.1,crowdMat,0,2.65+tier*3.15,-16.5-tier*1.5);p.rotation.x=-.12;m.box(45,.22,1.4,0x293951,0,1.18+tier*3.15,-16.15-tier*1.5,scene)}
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
 function resize(w,h){
 if(gpu){gpu.setPixelRatio(Math.min(devicePixelRatio||1,quality==='high'?1.8:quality==='low'?1:1.4));gpu.setSize(w,h,false)}else cpu.setSize(w,h,quality);
 camera.aspect=w/h;camera.fov=clamp(2*Math.atan(5.1/(18.8*camera.aspect))*180/Math.PI,34,72);
 camera.position.set(0,3.6,7.8);camera.lookAt(0,1.08,-5.8);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 }
 function project(x,y,z,w,h){const v=new T.Vector3(x,y,z).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2}}
 function unproject(x,y,w,h){const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),camera);const v=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-Z),new T.Vector3());return v?{x:clamp(v.x,-8,8),y:clamp(v.y,.13,5)}:{x:0,y:1.1}}
 function render(t,shot){
 shooter.root.position.set(-.78,0,1.18);shooter.root.rotation.set(0,-.11,0);shooter.body.rotation.set(0,0,0);shooter.pose(0,0,false,true);
 keeper.root.position.set(0,0,Z+.42);keeper.root.rotation.set(0,Math.PI,0);keeper.body.rotation.set(0,0,0);keeper.pose(t*4,0,false,true);keeper.body.position.y=.035*Math.sin(t*3.1);
 for(let i=0;i<2;i++){const d=i?1:-1;keeper.arms[i].a.rotation.set(.26,0,d*.73);keeper.arms[i].fore.rotation.set(.78,0,0);keeper.legs[i].l.rotation.set(.18,0,d*.18);keeper.legs[i].shin.rotation.x=-.22}
 if(!shot)resetBall();else{
 const age=t-shot.started,kick=.42,run=smooth(age/kick),hit=Math.sin(Math.PI*clamp((age-.16)/.55,0,1));
 shooter.root.position.set(-.78+.34*run,0,1.18-.63*run);shooter.root.rotation.y=.11*run+(shot.type==='trivela'?.32:0)*hit;shooter.pose(0,0,true,true);shooter.body.rotation.z=-.19*hit;shooter.legs[1].l.rotation.x=1.38*hit;shooter.legs[1].shin.rotation.x=-.48*hit;
 const p=clamp((age-kick)/shot.duration,0,1);
 if(age<kick)resetBall();else{const endZ=Z+(shot.outcome==='save'?.48:0);
 ball.position.set(shot.target.x*p+shot.spin*Math.sin(Math.PI*p),Math.max(BY,BY+(shot.target.y-BY)*p+shot.arc*4*p*(1-p)),endZ*p);ball.rotation.set(p*10,shot.spin*p*6,p*(shot.type==='trivela'?-7:5));
 if(age>kick+shot.duration){const post=clamp((age-kick-shot.duration)/.47,0,1);if(shot.outcome==='goal'){ball.position.z-=1.5*post;ball.position.y=Math.max(BY,shot.target.y*(1-post)+BY*post)}else if(shot.outcome==='save'||shot.outcome==='post'){ball.position.z+=2.7*post;ball.position.x+=(shot.target.x>=0?-1:1)*1.2*post;ball.position.y=Math.max(BY,shot.target.y*(1-post)+.35*Math.sin(Math.PI*post))}else{ball.position.z-=2*post;ball.position.y=Math.max(BY,shot.target.y-.9*post)}}}
 const dive=smooth((age-kick-.09)/Math.max(.25,shot.duration*.76)),dir=Math.sign(shot.diveX);
 keeper.root.position.x=shot.diveX*dive;keeper.root.position.y=Math.abs(dir)*.26*Math.sin(Math.PI*dive);keeper.root.rotation.z=dir*.96*dive;
 for(let i=0;i<2;i++){const d=i?1:-1;keeper.arms[i].a.rotation.set(.30+.32*dive,0,d*(.73+.74*dive));keeper.arms[i].fore.rotation.x=.78*(1-dive);keeper.legs[i].l.rotation.z=d*(.18+.47*dive)}
 }
 if(gpu)gpu.render(scene,camera);else cpu.render(scene,camera,sun);
 }
 return {resize,project,unproject,render,shooter,soft};
}
export function mountPenalty(getOptions){
 const $=id=>document.getElementById(id),dialog=$('penalty-dialog'),arena=$('pen-arena'),guide=$('pen-guide'),ctx=guide.getContext('2d'),choices=[...dialog.querySelectorAll('[data-shot]')],dots=[...dialog.querySelectorAll('[data-kick]')];
 let view=null,w=1,h=1,raf=0,last=0,phase='ready',type='normal',shot=null,attempts=0,goals=0,gesture=null,keyboard={x:0,y:1.15},keyAim=false;
 const status=(s,d='')=>{$('pen-status').textContent=s;$('pen-result-detail').textContent=d};
 function select(next){if(!SHOTS[next]||phase!=='ready')return;type=next;choices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.shot===type)));$('pen-tip').textContent=SHOTS[type].tip}
 function ready(){phase='ready';shot=null;gesture=null;keyAim=false;keyboard={x:0,y:1.15};choices.forEach(b=>b.disabled=false);$('pen-next').hidden=true;status('Şuta hazır','Topu kaleye doğru kaydır.');select(type);draw();arena.focus({preventScroll:true})}
 function round(){attempts=goals=0;for(const d of dots){d.dataset.state='pending';d.textContent='';d.setAttribute('aria-label','Henüz kullanılmadı')}$('pen-tally').textContent='0 / 5';$('pen-attempt').textContent='1. vuruş';type='normal';ready()}
 function size(){if(!dialog.open||!view)return;const b=arena.getBoundingClientRect();w=Math.max(1,b.width);h=Math.max(1,b.height);const scale=Math.min(devicePixelRatio||1,2);guide.width=Math.round(w*scale);guide.height=Math.round(h*scale);ctx.setTransform(scale,0,0,scale,0,0);view.resize(w,h);draw()}
 const point=e=>{const b=arena.getBoundingClientRect();return{x:e.clientX-b.left,y:e.clientY-b.top}};
 function aim(g){const first=g.points[0],end=g.points.at(-1),dx=end.x-first.x,dy=end.y-first.y;
 const ball=view.project(0,BY,0,w,h),center=view.project(0,1.1,Z,w,h),travel=Math.max(30,ball.y-center.y),len=Math.hypot(dx,dy),sec=Math.max(.09,(performance.now()-g.begin)/1000);
 const power=clamp(.48+len/h*.58+len/sec/1800,.44,1.14),flick=-dy<travel*.65;
 const x=ball.x+(flick?dx*travel/Math.max(22,-dy):dx),y=flick?view.project(0,.45+power*1.3,Z,w,h).y:ball.y+dy;
 const target=view.unproject(x,y,w,h);if(type==='panenka'&&flick)target.y=clamp(.83+power*.55,.9,1.55);
 const mid=g.points[Math.floor(g.points.length/2)]||first;
 return{target,power,bend:clamp((mid.x-(first.x+end.x)/2)/w*7,-.65,.65),valid:dy<-24&&len>30}}
 function cross(p,color){ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(p.x,p.y,13,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(p.x-18,p.y);ctx.lineTo(p.x-6,p.y);ctx.moveTo(p.x+6,p.y);ctx.lineTo(p.x+18,p.y);ctx.moveTo(p.x,p.y-18);ctx.lineTo(p.x,p.y-6);ctx.moveTo(p.x,p.y+6);ctx.lineTo(p.x,p.y+18);ctx.stroke()}
 function draw(){ctx.clearRect(0,0,w,h);if(!view||phase!=='ready')return;
 if(gesture&&gesture.points.length>1){ctx.lineWidth=4;ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#ffda49cc';ctx.beginPath();gesture.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();const a=aim(gesture);if(a.valid)cross(view.project(a.target.x,a.target.y,Z,w,h),Math.abs(a.target.x)<W&&a.target.y<H?'#8fffc8':'#ff827c')}
 else if(keyAim)cross(view.project(keyboard.x,keyboard.y,Z,w,h),'#8fffc8');
 else{const b=view.project(0,BY,0,w,h);ctx.strokeStyle='#ffda49ad';ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.beginPath();ctx.arc(b.x,b.y,23,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle='#fff5bd';ctx.beginPath();ctx.moveTo(b.x,b.y-30);ctx.lineTo(b.x,b.y-57);ctx.lineTo(b.x-8,b.y-49);ctx.moveTo(b.x,b.y-57);ctx.lineTo(b.x+8,b.y-49);ctx.stroke()}}
 function kick(target,power,bend=0){if(phase!=='ready')return;const style=SHOTS[type],res=resolvePenalty(target,type),direction=Math.sign(target.x)||1;
 shot={...res,type,target,started:performance.now()/1000,duration:style.flight/clamp(power,.68,1.13),arc:style.arc,spin:style.curve*direction+bend};phase='flight';gesture=null;keyAim=false;choices.forEach(b=>b.disabled=true);status(style.label+' vuruş!','Muslera kaleyi koruyor…');draw()}
 function finish(){const outcome=shot.outcome,goal=outcome==='goal';attempts++;if(goal)goals++;const d=dots[attempts-1];d.dataset.state=goal?'goal':'miss';d.textContent=goal?'✓':'×';d.setAttribute('aria-label',attempts+'. vuruş: '+(goal?'Gol':outcome==='save'?'Kurtarış':outcome==='post'?'Direk':'Aut'));$('pen-tally').textContent=goals+' / 5';
 const messages={goal:['GOL!','Ağları havalandırdın.'],save:['MUSLERA KURTARDI!','Kaleci topa uzandı.'],post:['DİREK!','Top çerçeveden döndü.'],miss:['AUT!','Top kaleyi bulmadı.']},info=messages[outcome];phase=attempts===5?'done':'result';status(info[0],attempts===5?'Seri tamamlandı · '+goals+'/5 gol':info[1]);$('pen-next').textContent=attempts===5?'Yeni penaltı serisi':'Sonraki vuruş';$('pen-next').hidden=false;$('pen-next').focus({preventScroll:true})}
 function loop(now){if(!dialog.open)return;if(!document.hidden&&now-last>(view.soft?40:16)){last=now;view.render(now/1000,shot);if(phase==='flight'&&now/1000-shot.started>.42+shot.duration+.48)finish()}raf=requestAnimationFrame(loop)}
 $('penalty-start').addEventListener('click',()=>{const opts=getOptions();if(!opts)return;try{if(!view)view=makeScene(window.THREE,$('pen-world'),opts.quality||'auto');view.shooter.dress(PLAYERS[opts.selected],opts.outfit||'classic');$('pen-player').textContent=PLAYERS[opts.selected].name;$('pen-team').textContent=TEAMS[PLAYERS[opts.selected].team].name;dialog.showModal();size();round();cancelAnimationFrame(raf);last=0;raf=requestAnimationFrame(loop)}catch(err){console.error('Penaltı modu',err);if(dialog.open)dialog.close();alert('Penaltı sahası bu cihazda başlatılamadı.')}});
 $('pen-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{cancelAnimationFrame(raf);gesture=null;shot=null;phase='ready';$('penalty-start').focus({preventScroll:true})});
 $('pen-next').addEventListener('click',()=>{if(phase==='done')round();else if(phase==='result'){$('pen-attempt').textContent=(attempts+1)+'. vuruş';ready()}});
 choices.forEach(b=>b.addEventListener('click',()=>select(b.dataset.shot)));new ResizeObserver(size).observe(arena);
 arena.addEventListener('pointerdown',e=>{if(phase!=='ready'||!view||gesture||!e.isPrimary||e.button!==0)return;const p=point(e);if(p.y<h*.36){status('Topu aşağıdan yukarı kaydır','Vuruşa topun yakınından başla.');return}e.preventDefault();arena.setPointerCapture(e.pointerId);gesture={id:e.pointerId,begin:performance.now(),points:[p]};draw()});
 arena.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;gesture.points.push(point(e));if(gesture.points.length>90)gesture.points.splice(1,1);draw()});
 arena.addEventListener('pointercancel',()=>{gesture=null;draw()});arena.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;gesture.points.push(point(e));const a=aim(gesture);gesture=null;if(a.valid)kick(a.target,a.power,a.bend);else{status('Topu yukarı kaydır','Daha uzun bir kaydırma ile kaleyi hedefle.');draw()}});
 arena.addEventListener('keydown',e=>{if(phase!=='ready'||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;e.preventDefault();keyAim=true;if(e.key==='ArrowLeft')keyboard.x=clamp(keyboard.x-.45,-4.2,4.2);if(e.key==='ArrowRight')keyboard.x=clamp(keyboard.x+.45,-4.2,4.2);if(e.key==='ArrowUp')keyboard.y=clamp(keyboard.y+.24,.18,2.8);if(e.key==='ArrowDown')keyboard.y=clamp(keyboard.y-.24,.18,2.8);if((e.key==='Enter'||e.key===' ')&&!e.repeat){kick({...keyboard},.88);return}draw()});
}
