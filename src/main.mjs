import {createRun,step,PLAYERS,TEAMS,MAPS,POWER_NAMES,route,shotPosition,multiplier,HZ} from './core.mjs';
import {loadProfile,persist,complete,weekly,today,claim,equip,MISSION_DATA,OUTFITS,teamName} from './profile.mjs';
import {createView,createPortrait} from './render.mjs';
import {MatchAudio} from './audio.mjs';
import {API_BASE} from './config.mjs';
const $=id=>document.getElementById(id);
const p=loadProfile(),audio=new MatchAudio(p.settings);
let selected=p.selected,s=null,state='menu',acc=0,last=performance.now(),runLog=[],queue=[],cinemaStart=0,toastUntil=0,activeRun=null,starting=false,onlineAvailable=false,onlineWanted=false,visualAngle=0,menuFrame=0,menuBackground=false;
let endpoint=API_BASE.replace(/\/$/,'');
if(!endpoint && !location.hostname.endsWith('.github.io'))endpoint='./api';
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const view=createView($('game'),p.settings.quality),portrait=createPortrait($('portrait'),p.settings.quality);
const display=(id,visible)=>$(id).hidden=!visible;
const number=n=>Math.floor(n).toLocaleString('tr-TR');
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function theme(){
 const pl=PLAYERS[selected],t=TEAMS[pl.team];document.documentElement.style.setProperty('--team',t.primary);document.documentElement.style.setProperty('--team2',t.secondary);
 $('player-name').textContent=pl.name;$('team-name').textContent=t.name;$('player-number').textContent=pl.number;$('dots').textContent=PLAYERS.map((_,i)=>i===selected?'●':'○').join('');p.selected=selected;persist(p);
 portrait(selected,p.outfit,visualAngle);menuBackground=false;
}
function choose(d){selected=(selected+d+PLAYERS.length)%PLAYERS.length;theme();}
function rankRow(parent,name,score,sub){
 const r=node('div',undefined,'rank-row'),a=node('div'),b=node('b',number(score));a.append(node('span',name));if(sub)a.append(node('div',sub,'hint'));r.append(a,b);parent.append(r);
}
function teamRows(el,values){
 el.replaceChildren();const max=Math.max(1,...values);
 TEAMS.forEach((t,i)=>{const row=node('div',undefined,'team-row'),bar=node('div',undefined,'bar'),fill=node('div',undefined,'fill');fill.style.width=(100*values[i]/max)+'%';fill.style.background=t.primary;bar.append(fill);row.append(node('span',t.name),bar,node('b',number(values[i])));el.append(row);});
}
function menuData(){
 $('wallet').textContent='⚽ '+number(p.wallet);
 teamRows($('teams'),weekly(p));$('ranks').replaceChildren();
 if(!p.ranks.length)$('ranks').append(node('p','Henüz skor yok. İlk rekoru sen kır!','hint'));
 for(const r of p.ranks.slice(0,5))rankRow($('ranks'),r.name,r.score,teamName(r.team));
 const d=today(p);$('mission-list').replaceChildren();
 for(const m of MISSION_DATA){const row=node('div',undefined,'item-row'),info=node('div'),button=node('button',d.claimed.includes(m.key)?'Alındı':'+'+m.reward+' ⚽');
  info.append(node('strong',m.label),node('small',Math.min(m.target,d[m.key])+' / '+m.target));button.disabled=d[m.key]<m.target||d.claimed.includes(m.key);button.onclick=()=>{claim(p,m.key);menuData();};row.append(info,button);$('mission-list').append(row);}
 $('shop-wallet').textContent='Bakiye: '+number(p.wallet)+' futbol topu';$('shop-list').replaceChildren();
 for(const o of OUTFITS){const row=node('div',undefined,'item-row'),info=node('div'),unlocked=p.unlocked.includes(o.id),button=node('button',p.outfit===o.id?'Seçili':unlocked?'Giy':o.cost+' ⚽');
  info.append(node('strong',o.name),node('small',unlocked?'Açık':'Toplarla aç'));button.disabled=p.outfit===o.id||(!unlocked&&p.wallet<o.cost);button.onclick=()=>{equip(p,o.id);menuData();theme();};row.append(info,button);$('shop-list').append(row);}
 $('renderer-info').textContent='Grafik motoru: '+view.mode+'. Türkçe spiker cihazın seslerine bağlıdır.';
}
$('username').value=p.name;$('username').addEventListener('change',()=>{p.name=$('username').value.trim().slice(0,20);persist(p);});
$('prev').onclick=()=>choose(-1);$('next').onclick=()=>choose(1);
let portraitX=0;$('portrait').addEventListener('pointerdown',e=>{portraitX=e.clientX;$('portrait').setPointerCapture(e.pointerId);});$('portrait').addEventListener('pointerup',e=>{if(Math.abs(e.clientX-portraitX)>25)choose(e.clientX<portraitX?1:-1);});
for(const tab of document.querySelectorAll('[data-tab]'))tab.onclick=()=>{for(const t of document.querySelectorAll('[data-tab]')){t.classList.toggle('active',t===tab);display(t.dataset.tab,t===tab);}};
for(const key of ['quality','sound','commentary','map']){const el=$(key);if(el.type==='checkbox')el.checked=p.settings[key];else el.value=p.settings[key];el.onchange=()=>{p.settings[key]=el.type==='checkbox'?el.checked:key==='map'?Number(el.value):el.value;if(key==='quality')view.quality(el.value);persist(p);menuData();};}
const params=new URLSearchParams(location.search),target=Number(params.get('challenge'));
const challengeTarget=Number.isFinite(target)&&target>0&&target<=1000000?Math.floor(target):0;
if(challengeTarget)$('network').textContent='Arkadaşının hedefi: '+number(challengeTarget)+' puan';
async function request(path,options){
 const response=await fetch(endpoint+path,{...options,headers:{'Content-Type':'application/json',...options?.headers},signal:AbortSignal.timeout(6000)});
 if(!response.ok)throw Error('Lig bağlantısı: '+response.status);
 return response.json();
}
async function refreshOnline(){
 if(!endpoint)return;
 try{const data=await request('/leaderboard');onlineAvailable=true;$('online').disabled=false;display('global',true);$('global-ranks').replaceChildren();teamRows($('global-ranks'),data.teams);for(const r of data.rows.slice(0,10))rankRow($('global-ranks'),r.name,r.score,teamName(r.team));$('network').textContent='Çevrimiçi lig aktif · Kullanıcı adı ve skor herkese açık • '+data.week;}
 catch{onlineAvailable=false;$('online').disabled=true;display('global',false);$('network').textContent='Lig sunucusuna ulaşılamadı • Yerel koşu açık';}
}
if(!endpoint){$('online').disabled=true;$('online').textContent='🏆 LİG · SUNUCU GEREKLİ';}
else { $('online').disabled=true; refreshOnline(); }
async function start(online=false){
 if(starting||!['menu','over'].includes(state))return;starting=true;
 audio.unlock();p.name=$('username').value.trim().slice(0,20);persist(p);
 let runSeed=seed();activeRun=null;onlineWanted=online;
 if(online){
  $('network').textContent='Lig bağlantısı kuruluyor…';$('online').disabled=true;
  try{const data=await request('/start',{method:'POST',body:JSON.stringify({name:p.name||'Misafir',player:selected})});activeRun=data.id;runSeed=data.seed;}
  catch{$('network').textContent='Lig bağlantısı başarısız. Yerel koşu başlatıldı.';onlineWanted=false;}
  finally{$('online').disabled=false;}
 }
 s=createRun(runSeed,{map:onlineWanted?0:p.settings.map});runLog=[];queue=[];acc=0;state='run';starting=false;last=performance.now();
 display('menu',false);display('over',false);display('red',false);display('paused',false);display('hud',true);$('submit-status').textContent='';$('toast').textContent='';toastUntil=0;
 audio.start(PLAYERS[selected].team);audio.speak('Maç başladı!',true);updateHUD();
}
function input(a){if(state!=='run')return;if(queue.length<2)queue.push(a);}
function updateHUD(){
 $('score').textContent=number(s.score);$('distance').textContent=number(s.dist)+' m';$('coins').textContent=number(s.coins);
 $('cards').textContent=s.yellow?'🟨 Sarı kart':'🟩 Kart yok';$('combo').textContent='x'+multiplier(s)+' • '+s.combo;
 $('power').textContent=[s.shield?'VAR':'',s.magnet?'🧲 '+Math.ceil(s.magnet/HZ)+'s':'',s.turbo?'⚡ '+Math.ceil(s.turbo/HZ)+'s':''].filter(Boolean).join(' · ');
 $('location').textContent=MAPS[route(s)];display('shot',s.goal>0);$('shot-needle').style.left=shotPosition(s)*100+'%';
 $('action').textContent=s.goal>0?'ŞUT':s.cooldown>0?'ÇALIM '+Math.ceil(s.cooldown/HZ)+'s':'ÇALIM';
 if(challengeTarget&&s.score>=challengeTarget&&s.score-2<challengeTarget){$('toast').textContent='Meydan okuma geçildi!';toastUntil=performance.now()+1300;}
}
function showMenu(){
 state='menu';audio.cancel();s=null;queue=[];display('menu',true);display('hud',false);display('red',false);display('paused',false);display('over',false);menuData();theme();refreshOnline();
}
function pause(){if(state!=='run')return;state='paused';queue=[];acc=0;audio.stop();display('paused',true);}
function resume(){if(state!=='paused')return;audio.unlock();audio.start(PLAYERS[selected].team);state='run';last=performance.now();acc=0;display('paused',false);}
function finish(now){
 state='cinema';cinemaStart=now;audio.stop();complete(p,s,p.name||'Misafir',PLAYERS[selected].team);
 $('red-icon').textContent=s.reason==='red'?'🟥':'🏁';$('red-title').textContent=s.reason==='red'?'VAR / KIRMIZI KART':'MAÇ SONU';
 $('red-text').textContent=s.reason==='red'?'Hakem kırmızı kart gösterdi!':'Süre doldu!';display('red',true);
 $('over-label').textContent=s.reason==='red'?'KIRMIZI KART':'MAÇ SONU';$('result').textContent=number(s.score)+' PUAN';
 $('record').textContent='Rekor: '+number(p.best)+' • '+number(s.dist)+' m';$('breakdown').textContent=s.coins+' ⚽ Top • '+s.dribbles+' Çalım • '+s.goals+' Gol • x'+s.bestCombo+' Seri';
 if(challengeTarget)$('breakdown').textContent+=' • '+(s.score>=challengeTarget?'Meydan okuma kazanıldı!':'Hedef: '+number(challengeTarget));
 if(activeRun){const id=activeRun;activeRun=null;$('submit-status').textContent='Lig skoru doğrulanıyor…';request('/finish',{method:'POST',body:JSON.stringify({id,log:runLog,finishTick:s.tick})}).then(data=>{if(state==='cinema'||state==='over')$('submit-status').textContent='Lig skoru doğrulandı: '+number(data.score);}).catch(()=>{if(state==='cinema'||state==='over')$('submit-status').textContent='Lig skoru doğrulanamadı • Yerel rekor kaydedildi.';});}
 else $('submit-status').textContent='Bu cihazda kaydedildi';
}
function loop(now){
 const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
 if(state==='run'){
  acc+=dt;while(acc>=1/HZ&&state==='run'){const actions=queue.splice(0,2);for(const a of actions)runLog.push([s.tick+1,a]);step(s,actions);acc-=1/HZ;
   for(const e of s.events){audio.event(e);if(e.text){$('toast').textContent=e.text;toastUntil=now+1300;}}
   if(s.ended){updateHUD();finish(now);break;}
  }
  if(state==='run'){updateHUD();if(now>=toastUntil)$('toast').textContent='';}
 }
 if(state==='cinema'){
  view.draw(s,selected,p.outfit,s.reason==='red'?Math.min(1,(now-cinemaStart)/1400+.01):0);
  if(now-cinemaStart>=2300){state='over';display('red',false);display('hud',false);display('over',true);}
 }else if(state==='run')view.draw(s,selected,p.outfit);
 else if(state==='menu'){if(now-menuFrame>66){visualAngle=Math.sin(now*.00065)*.22;portrait(selected,p.outfit,visualAngle);menuFrame=now;}if(!menuBackground){view.draw(null,selected,p.outfit);menuBackground=true;}}
 requestAnimationFrame(loop);
}
$('start').onclick=()=>start();$('online').onclick=()=>start(true);$('retry').onclick=()=>start(onlineWanted);$('back').onclick=showMenu;$('pause').onclick=pause;$('resume').onclick=resume;$('quit').onclick=showMenu;
for(const a of ['left','right','jump','action'])$(a).addEventListener('pointerdown',e=>{e.preventDefault();input(a);});
const keymap={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'jump',w:'jump',' ':'jump',e:'action',Enter:'action'};
addEventListener('keydown',e=>{if(state==='run'&&e.key==='Escape'){pause();return;}if(state==='paused'&&e.key==='Escape'){resume();return;}if(state==='run'&&keymap[e.key]&&!e.repeat){e.preventDefault();input(keymap[e.key]);}});
const canvas=$('game');let startTouch=null;
canvas.addEventListener('pointerdown',e=>{startTouch={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointercancel',()=>startTouch=null);
canvas.addEventListener('pointerup',e=>{if(!startTouch)return;const dx=e.clientX-startTouch.x,dy=e.clientY-startTouch.y;startTouch=null;if(Math.abs(dx)>24&&Math.abs(dx)>Math.abs(dy))input(dx>0?'right':'left');else if(dy<-24)input('jump');else if(Math.abs(dx)<16&&Math.abs(dy)<16)input('action');});
addEventListener('resize',()=>{view.resize();portrait(selected,p.outfit,visualAngle);menuBackground=false;if(state==='over'||state==='paused')view.draw(s,selected,p.outfit);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
function storyBlob(){
 const c=document.createElement('canvas');c.width=1080;c.height=1920;const g=c.getContext('2d'),t=TEAMS[PLAYERS[selected].team];
 const bg=g.createLinearGradient(0,0,1080,1920);bg.addColorStop(0,'#071619');bg.addColorStop(.62,t.secondary);bg.addColorStop(1,'#071619');g.fillStyle=bg;g.fillRect(0,0,1080,1920);
 g.strokeStyle=t.primary;g.lineWidth=8;g.strokeRect(45,45,990,1830);g.strokeStyle='#ffffff28';g.lineWidth=3;g.strokeRect(85,700,910,760);g.beginPath();g.arc(540,1080,240,0,Math.PI*2);g.stroke();
 const text=(v,y,size,color='#fff',weight='900')=>{g.font=weight+' '+size+'px Arial';g.fillStyle=color;g.textAlign='center';g.fillText(v,540,y,910);};
 text('KESITCIMZ',180,44,t.primary);text('ISTANBUL RUN',350,100);text('DERBİ DEVRİMİ',440,44,t.primary);text(PLAYERS[selected].name,600,60);text(t.name,666,46,t.primary);text(number(s.score),1030,165);text('PUAN',1145,52,t.primary);text(p.name||'Misafir',1280,66);text(number(s.dist)+' m  •  '+s.coins+' TOP',1430,43);text(s.goals+' GOL  •  '+s.dribbles+' ÇALIM',1510,43);text('REKORUMU GEÇ!',1740,58,t.primary);text('KESITCIMZ  /  V5.0',1820,28,'#c2d1d2');
 return new Promise(resolve=>c.toBlob(resolve,'image/png'));
}
$('share').onclick=async()=>{if(!s)return;try{const blob=await storyBlob();if(!blob)return;const file=new File([blob],'istanbul-run-skor.png',{type:'image/png'});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'ISTANBUL RUN'});}else{const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}}catch(e){if(e.name!=='AbortError')$('submit-status').textContent='Skor kartı paylaşılamadı.';}};
$('challenge').onclick=async()=>{if(!s)return;const url=new URL(location.href);url.search='';url.searchParams.set('challenge',s.score);const text='ISTANBUL RUN • '+number(s.score)+' puanımı geç!';try{if(navigator.share)await navigator.share({title:'KESITCIMZ',text,url:url.href});else{await navigator.clipboard.writeText(text+' '+url.href);$('submit-status').textContent='Meydan okuma bağlantısı kopyalandı.';}}catch(e){if(e.name!=='AbortError')$('submit-status').textContent='Bağlantı paylaşılamadı.';}};
theme();menuData();requestAnimationFrame(loop);
