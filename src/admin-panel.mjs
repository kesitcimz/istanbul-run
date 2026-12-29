import { API_BASE } from './config.mjs?v=60';
import { PLAYERS, TEAMS } from './core.mjs?v=656';

const privateSite='https://kesitcimz-istanbul-run-admin.lastname4.chatgpt.site/?return=game';
let grant='';
if(location.hash.startsWith('#admin=')){
  try{
    const value=decodeURIComponent(location.hash.slice(7));
    if(/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(value))grant=value;
  }catch{}
  // Never leave a grant in history, copied links, or persistent storage.
  history.replaceState(null,'',location.pathname+location.search);
}
const fmt=new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'});
const countries=new Intl.DisplayNames(['tr'],{type:'region'});
const date=n=>n>0?fmt.format(new Date(n)):'Zaman kaydı yok';
function country(c){try{return c?countries.of(c):'';}catch{return '';}}
function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=String(text);
  if(cls)el.className=cls;
  return el;
}
export function mountAdmin(open){
  const $=id=>document.getElementById(id);
  const content=$('admin-content'),status=$('admin-status'),rows=$('admin-rows'),metrics=$('admin-metrics');
  const enter=$('admin-enter'),exit=$('admin-exit'),current=$('admin-current'),historical=$('admin-history');
  const prev=$('admin-prev'),next=$('admin-next'),search=$('admin-search'),days=$('admin-days');
  let page=1,total=0,view='visits',abort,timer,debounce;
  const active=()=>grant && Number(grant.split('.')[0])>Date.now();
  function clear(message='Yalnızca oyun sahibi.'){
    grant='';abort?.abort();clearTimeout(timer);content.hidden=true;enter.hidden=false;status.textContent=message;
    rows.replaceChildren();metrics.replaceChildren();search.value='';$('admin-page').textContent='';
  }
  function metric(label,val){
    const card=node('div',null,'admin-metric');
    card.append(node('b',Number(val||0).toLocaleString('tr-TR')),node('small',label));return card;
  }
  function row(item){
    const card=node('article',null,'admin-record');
    const top=node('div',null,'admin-record-head');
    const label=node('strong',item.name);
    top.append(label,node('small',date(item.started)));card.append(top);
    const character=PLAYERS[item.player]?.name;
    if(view==='history'){
      card.append(node('p',[character||TEAMS[item.team]?.name,item.source+' kaydı'].filter(Boolean).join(' · '),'admin-record-detail'));
      card.append(node('p','Geçmiş profil kaydı; IP ve konum bilgisi bu görünümde yer almaz.','hint'));
    }else{
      card.append(node('p',character||'Karakter bilgisi yok','admin-record-detail'));
      const grid=node('div',null,'admin-details');
      const details=[['Maskelenmiş ağ',item.network||'Bilinmiyor']];
      if(item.consent)details.push(['Cihaz',[item.device,item.browser,item.os].filter(Boolean).join(' · ')||'Bilinmiyor'],
          ['Tam bağlantı IP’si',item.ip||'Bilinmiyor'],['Yaklaşık konum',[item.city,country(item.country)].filter(Boolean).join(', ')||'Bilinmiyor']);
      for(const [name,value] of details){
        const cell=node('div',null);cell.append(node('small',name),node('span',value));grid.append(cell);
      }
      card.append(grid);
      if(!item.consent)card.append(node('p','Tam IP, cihaz ve konum paylaşılmadı.','hint'));
    }
    return card;
  }
  function show(data){
    total=Number(data.total)||0;
    metrics.replaceChildren();
    if(view==='history')metrics.append(metric('Kayıtlı oyuncu',total));
    else if(data.stats)metrics.append(metric('Giriş',data.stats.visits),metric('Oyuncu',data.stats.players),metric('İzinli giriş',data.stats.consented),metric('Son 24 saat',data.stats.last24));
    rows.replaceChildren(...(data.rows?.length?data.rows.map(row):[node('p',search.value?'Aramaya uygun kayıt bulunamadı.':'Henüz kayıt bulunamadı.','hint')]));
    $('admin-page').textContent=(total?((page-1)*50+1)+'–'+Math.min(page*50,total)+' / '+total:'0 kayıt');
    prev.disabled=page<=1;next.disabled=page*50>=total;
    status.textContent='Yönetici oturumu açık • 15 dakika';
  }
  async function load(){
    if(!active()){clear('Oturum sona erdi. Yeniden yönetici girişi yap.');return;}
    abort?.abort();const req=new AbortController();abort=req;
    rows.replaceChildren(node('p','Kayıtlar yükleniyor…','hint'));prev.disabled=next.disabled=true;
    const params=new URLSearchParams({view,days:days.value,q:search.value,page:String(page)});
    try{
      const r=await fetch(API_BASE+'/admin/game-overview?'+params,{headers:{Authorization:'Bearer '+grant},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:req.signal});
      if(req.signal.aborted)return;
      if(r.status===401||r.status===403){clear('Oturum sona erdi. Yeniden yönetici girişi yap.');return;}
      if(!r.ok)throw Error();
      const data=await r.json();if(!req.signal.aborted && active())show(data);
    }catch{if(!req.signal.aborted)rows.replaceChildren(node('p','Kayıtlara ulaşılamadı. Yenile düğmesiyle tekrar dene.','hint'));}
  }
  function switchView(v){
    view=v;page=1;search.value='';current.setAttribute('aria-pressed',String(v==='visits'));historical.setAttribute('aria-pressed',String(v==='history'));
    search.placeholder=v==='history'?'Oyuncu adı ara':'Oyuncu, ağ, IP veya şehir ara';
    days.hidden=v==='history';
    $('admin-note').textContent=v==='history'?'Önceden kaydedilmiş oyuncuların en son mevcut koşu veya skor kaydı gösterilir. Daha önce hiç kaydedilmeyen ziyaretler ve eski IP/konum bilgileri getirilemez.':'Son 14 günlük çevrimiçi koşular. Maskelenmiş ağ sunucu sağladığında gösterilir. Tam IP, cihaz ve yaklaşık konum yalnızca oyuncu izin verdiğinde görünür.';
    load();
  }
  enter.onclick=()=>location.assign(privateSite);
  exit.onclick=()=>clear('Yönetici oturumundan çıktın.');
  current.onclick=()=>switchView('visits');historical.onclick=()=>switchView('history');
  $('admin-refresh').onclick=()=>load();days.onchange=()=>{page=1;load();};
  search.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(()=>{page=1;load();},250);};
  prev.onclick=()=>{if(page>1){page--;load();}};
  next.onclick=()=>{if(page*50<total){page++;load();}};
  if(active()){
    enter.hidden=true;content.hidden=false;
    timer=setTimeout(()=>clear('Oturum sona erdi. Yeniden yönetici girişi yap.'),Math.max(0,Number(grant.split('.')[0])-Date.now()));
    open();switchView('visits');
  }else if(grant)clear('Oturum sona erdi. Yeniden yönetici girişi yap.');
}
