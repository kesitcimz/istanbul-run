// Original procedural crowd and effects; speech uses device Turkish voices.
export class MatchAudio{
 constructor(settings){this.settings=settings;this.ctx=null;this.crowd=null;this.lastSpeech=0;}
 unlock(){try{this.ctx ||= new (window.AudioContext||window.webkitAudioContext)();this.ctx.resume();}catch{}try{speechSynthesis.getVoices();speechSynthesis.resume();}catch{}}
 tone(f,d=.13,delay=0,type='triangle',vol=.065){
  if(!this.settings.sound||!this.ctx)return;try{let a=this.ctx,t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d);}catch{}
 }
 speak(text,priority=false){
  if(!this.settings.commentary)return;try{const now=performance.now();if(!priority&&now-this.lastSpeech<3600)return;this.lastSpeech=now;const s=window.speechSynthesis;const voices=s.getVoices().filter(v=>v.lang.toLowerCase().startsWith('tr'));let v=voices.find(v=>/male|erkek|ahmet|mehmet|cem|murat|emir/i.test(v.name))||voices[0];if(!v)return;const u=new SpeechSynthesisUtterance(text);u.lang='tr-TR';u.pitch=.79;u.rate=1.04;u.voice=v;if(priority)s.cancel();s.resume();s.speak(u);}catch{}
 }
 start(team){
  this.stop();if(!this.settings.sound||!this.ctx)return;try{const a=this.ctx,b=a.createBuffer(1,a.sampleRate*5,a.sampleRate),data=b.getChannelData(0);let x=0;for(let i=0;i<data.length;i++){x=.94*x+.06*(Math.random()*2-1);data[i]=x*2;}const src=a.createBufferSource();src.buffer=b;src.loop=true;const filter=a.createBiquadFilter();filter.type='bandpass';filter.frequency.value=550+team*110;filter.Q.value=.45;const g=a.createGain();g.gain.value=.18;const lfo=a.createOscillator(),depth=a.createGain();lfo.frequency.value=.28+team*.11;depth.gain.value=.075;lfo.connect(depth);depth.connect(g.gain);src.connect(filter);filter.connect(g);g.connect(a.destination);src.start();lfo.start();this.crowd={src,g,lfo};}catch{}
 }
 stop(){if(this.crowd){try{this.crowd.src.stop();this.crowd.lfo.stop();this.crowd.g.disconnect();}catch{}this.crowd=null;}}
 cancel(){this.stop();try{speechSynthesis.cancel();}catch{}}
 event(e){
  switch(e.type){
   case 'ball':this.tone(1080,.11,0,'sine');break;
   case 'jump':this.tone(420,.1);break;
   case 'dribble':this.tone(640,.1);this.speak('Müthiş bir çalım!');break;
   case 'goal':this.tone(880,.3);this.speak('Gooool! Tribünler ayağa kalktı!',true);break;
   case 'chance':this.speak('Son dakika, gol fırsatı!');break;
   case 'power':this.tone(740,.2);this.speak(e.text);break;
   case 'yellow':this.tone(2100,.18);this.speak('Hakem sarı kart gösterdi!',true);break;
   case 'red':this.tone(2500,.24);this.tone(2700,.28,.25);this.speak('Hakem kırmızı kart gösterdi!',true);break;
   case 'shield':this.speak('VAR haklarından biri kullanıldı!');break;
  }
 }
}
