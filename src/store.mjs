import {TEAMS,PLAYERS} from './core.mjs?v=700';
import {persist} from './profile.mjs?v=700';
export const boots=['Nike Mercurial Vapor 16','Nike Phantom GX 2','Nike Tiempo Legend 10','adidas Predator Elite','adidas F50 Elite','adidas Copa Pure 3','PUMA Ultra 5','PUMA Future 8','PUMA King Ultimate'];
export const colors=['#56c2ff','#d8ff3b','#ff4935','#cbf53d','#92caff','#fff679','#efe4de','#ff6657','#468eff'];
const accessories=['Kaptan pazubandı','Beyaz bileklik','Gece eldiveni'];
const $=id=>document.getElementById(id);
export function market(p,refresh){
 const groups={kit:TEAMS.map(t=>t.name),boot:boots,acc:accessories};
 const items=Object.entries(groups).flatMap(([kind,list])=>list.map((title,i)=>({title,kind,i,id:kind+i,cost:kind==='kit'?(i<3?0:60):kind==='boot'?90+i*5:35+i*10})));
 p.gear??={};let tab='kit';
 const owned=item=>!item.cost||p.unlocked.includes(item.id);
 function render(){
  $('funds').textContent=p.wallet.toLocaleString('tr-TR')+' top';
  for(const b of document.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',b.dataset.cat===tab);
  for(const mode of ['stock','closet']){
   const root=$(mode);root.replaceChildren();
   for(const item of items){
    const {kind,i,title,cost,id}=item,has=owned(item),active=p.gear[kind]===i;
    if(mode==='stock'?kind!==tab:!has)continue;
    const card=document.createElement('button');card.className='merch';card.classList.toggle('worn',active);
    const art=document.createElement('div');art.className='merch-art '+kind;
    if(kind==='acc')art.innerHTML=['<i class="armband">C</i>','<i class="tape"></i>','🧤'][i];
    else {const img=new Image();img.src='./assets/'+id+'.webp';img.alt='';img.loading='lazy';art.append(img)}
    const name=document.createElement('strong'),label=document.createElement('span');name.textContent=title;
    label.textContent=active?'Çıkar':has?'Giy':cost+' ⚽ · Satın al';
    card.append(art,name,label);card.disabled=!has&&p.wallet<cost;
    card.onclick=()=>{
     if(!owned(item)){if(p.wallet<cost)return;p.wallet-=cost;p.unlocked.push(id)}
     if(active)delete p.gear[kind];else p.gear[kind]=i;
     if(kind==='kit')p.outfit='classic';
     persist(p);render();refresh();$('shop-msg').textContent=title+(active?' çıkarıldı.':' seçildi.');
    };root.append(card)
   }
  }
 }
 for(const b of document.querySelectorAll('[data-cat]'))b.onclick=()=>{tab=b.dataset.cat;$('shop-msg').textContent='';render()};
 return render;
}
export function equipped(player,p){
 const gear=p.gear||{};
 return {...PLAYERS[player],face:PLAYERS[player].face??player,team:gear.kit??PLAYERS[player].team,boot:gear.boot,acc:gear.acc,clubKit:gear.kit!==undefined};
}
