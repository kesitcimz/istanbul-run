// Shared deterministic simulation. No DOM, clock, network, or random global state.
export const HZ = 60, MAX_TICKS = 60 * 60 * 10;
export const ACTIONS = ['left','right','jump','action'];
export const TEAMS = [
  {name:'Fenerbahçe', primary:'#f5d329', secondary:'#172d68'},
  {name:'Galatasaray', primary:'#ef4444', secondary:'#e9ad16'},
  {name:'Beşiktaş', primary:'#f4f4f4', secondary:'#25282c'}
];
export const PLAYERS = [
  {name:'Marco Asensio', number:20, team:0, skin:0xdca37c, hair:0x342820, build:1},
  {name:'Romelu Lukaku', number:9, team:0, skin:0x835137, hair:0x252120, build:1.15},
  {name:'Barış Alper Yılmaz', number:53, team:1, skin:0xdca47e, hair:0x342820, build:1.05},
  {name:'Victor Osimhen', number:45, team:1, skin:0x895238, hair:0xd4ac56, build:1.08, mask:true},
  {name:'Leandro Trossard', number:19, team:2, skin:0xefc09e, hair:0x4a352a, build:.92},
  {name:'Dušan Vlahović', number:9, team:2, skin:0xe3ad87, hair:0x30251f, build:1.08}
];
export const MAPS = ['BOĞAZ SAHİLİ','KÖPRÜ GEÇİŞİ','GECE ARENASI'];
export const POWER_NAMES = {shield:'VAR Hakkı',magnet:'Top mıknatısı',turbo:'Turbo sprint'};
export function rng(seed) {
  let x=(seed>>>0)||1;
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createRun(seed,{map=0}={}) {
  return {seed:seed>>>0,random:rng(seed),tick:0,dist:0,lane:0,jump:0,vy:0,speed:17,
    rows:[],nextRow:45,coins:0,dribbles:0,goals:0,combo:0,bestCombo:0,bonus:0,
    yellow:0,shield:false,magnet:0,turbo:0,skill:0,cooldown:0,goal:0,nextGoal:280,
    nextPower:130,lastGoalTick:-1000,ended:false,reason:'',map,events:[],score:0};
}
function event(s,type,text){s.events.push({type,text});}
function combo(s){s.combo++;s.bestCombo=Math.max(s.bestCombo,s.combo);}
export function multiplier(s){return Math.min(5,1+Math.floor(s.combo/5));}
export function route(s){return (s.map+Math.floor(s.dist/400))%3;}
export function shotPosition(s){return clamp((150-s.goal)/150,0,1);}
function spawn(s) {
  const rand=s.random;
  const lanes=[-1,0,1];
  const safe=lanes[Math.floor(rand()*3)];
  const rest=lanes.filter(l=>l!==safe);
  const block=rest[Math.floor(rand()*2)];
  const row=s.nextRow;
  s.rows.push({kind:'defender',lane:block,at:row});
  if(s.dist>220&&rand()<.36) s.rows.push({kind:'defender',lane:rest.find(l=>l!==block),at:row});
  for(let j=0;j<3;j++)s.rows.push({kind:'ball',lane:safe,at:row-8+j*4});
  if(row>=s.nextPower){
    const powers=['shield','magnet','turbo'];
    s.rows.push({kind:powers[Math.floor(rand()*3)],lane:safe,at:row+5});
    s.nextPower=row+110+rand()*65;
  }
  s.nextRow+=Math.max(15,s.speed*1.15)+rand()*6;
}
function action(s,a){
  if(a==='left')s.lane=clamp(s.lane-1,-1,1);
  else if(a==='right')s.lane=clamp(s.lane+1,-1,1);
  else if(a==='jump'&&s.jump===0){s.vy=8.4;event(s,'jump','');}
  else if(a==='action'){
    if(s.goal>0){
      const p=shotPosition(s);s.goal=0;
      if(p>=.42&&p<=.58){s.goals++;s.lastGoalTick=s.tick;s.bonus+=350*multiplier(s);combo(s);event(s,'goal','GOOOL! +350 × kombo');}
      else{event(s,'miss','Şut auta gitti!');}
    }else if(s.cooldown===0){
      s.cooldown=72;
      const target=s.rows.find(o=>!o.hit&&o.kind==='defender'&&o.lane===s.lane&&o.at-s.dist>=0&&o.at-s.dist<=11);
      if(target){target.hit=true;s.dribbles++;s.bonus+=75*multiplier(s);combo(s);s.skill=22;event(s,'dribble','MÜKEMMEL ÇALIM!');}
      else{event(s,'miss','Çalım için rakibe yaklaş!');}
    }
  }
}
function meet(s,o){
  if(o.kind==='ball'){
    if(o.lane===s.lane||s.magnet>0){s.coins++;s.bonus+=10*multiplier(s);combo(s);event(s,'ball','');}
  } else if(o.kind==='defender'&&o.lane===s.lane){
    if(s.jump>.75||s.skill>0||s.turbo>0){s.bonus+=25*multiplier(s);combo(s);event(s,'avoid','Rakibi geçtin!');}
    else if(s.shield){s.shield=false;s.combo=0;event(s,'shield','VAR! Çarpışma iptal.');}
    else if(s.yellow===0){s.yellow=1;s.combo=0;event(s,'yellow','Sarı kart! Bir hakkın kaldı.');}
    else{s.ended=true;s.reason='red';event(s,'red','Hakem kırmızı kart gösterdi!');}
  } else if(o.lane===s.lane&&POWER_NAMES[o.kind]){
    if(o.kind==='shield')s.shield=true;
    if(o.kind==='magnet')s.magnet=60*7;
    if(o.kind==='turbo')s.turbo=60*5;
    event(s,'power',POWER_NAMES[o.kind]+' AKTİF!');
  }
}
export function step(s,inputs=[]){
  if(s.ended)return s;
  s.events=[];
  s.tick++;
  for(const k of ['magnet','turbo','skill','cooldown'])s[k]=Math.max(0,s[k]-1);
  if(s.goal>0&&--s.goal===0)event(s,'miss','Gol fırsatı kaçtı.');
  for(const a of inputs)if(ACTIONS.includes(a))action(s,a);
  if(s.jump>0||s.vy>0){s.jump=Math.max(0,s.jump+s.vy/HZ);s.vy-=23/HZ;if(s.jump===0)s.vy=0;}
  s.speed=Math.min(34,17+s.dist*.013)+(s.turbo>0?7:0);
  const old=s.dist;s.dist+=s.speed/HZ;
  while(s.nextRow<s.dist+90)spawn(s);
  if(s.dist>=s.nextGoal){s.goal=150;s.nextGoal+=300;event(s,'chance','90+4! Şut zamanlamanı yakala.');}
  for(const o of s.rows){
    if(o.hit)continue;
    if(o.at>=old&&o.at<=s.dist){o.hit=true;meet(s,o);if(s.ended)break;}
  }
  s.rows=s.rows.filter(o=>!o.hit&&o.at>s.dist-8);
  s.score=Math.floor(s.dist*2)+s.bonus;
  if(s.tick>=MAX_TICKS&&!s.ended){s.ended=true;s.reason='time';event(s,'time','Süre doldu.');}
  return s;
}
// Rebuild a completed run from the server's own seed and an ordered input log.
export function replay(seed,log,finishTick,{map=0}={}){
  if(!Number.isInteger(finishTick)||finishTick<1||finishTick>MAX_TICKS||!Array.isArray(log)||log.length>MAX_TICKS*2)throw Error('Geçersiz koşu');
  let prev=0,perTick=0;
  for(const entry of log){
    if(!Array.isArray(entry)||entry.length!==2||!Number.isInteger(entry[0])||entry[0]<1||entry[0]>finishTick||entry[0]<prev||!ACTIONS.includes(entry[1]))throw Error('Geçersiz girdi');
    perTick=entry[0]===prev?perTick+1:1;if(perTick>2)throw Error('Fazla girdi');prev=entry[0];
  }
  const state=createRun(seed,{map});let i=0;
  while(state.tick<finishTick&&!state.ended){const inputs=[];while(i<log.length&&log[i][0]===state.tick+1)inputs.push(log[i++][1]);step(state,inputs);}
  if(!state.ended||state.tick!==finishTick||i!==log.length)throw Error('Koşu tamamlanmadı');
  return state;
}
