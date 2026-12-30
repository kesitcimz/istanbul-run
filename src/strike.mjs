// Physical metres at the goal line. The same bounded gesture is replayed by the server.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function strike(input,seed,index){
 if(!Array.isArray(input)||input.length!==4||input.some((v,i)=>!Number.isFinite(v)||v<[-8,.12,0,-1][i]||v>[8,5,1,1][i]))throw Error('gesture');
 let [x,y,power,bend]=input;
 let state=(seed+Math.imul(index+1,0x9e3779b9))>>>0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const chip=power<.34&&Math.abs(bend)<.29;
 const type=chip?'Panenka':Math.abs(bend)<.18?'Düz vuruş':bend*(x||1)>0?'Falsolu':'Trivela';
 const spin=bend*1.52, duration=chip?1.05-power*.48: .75-power*.39+.04*Math.abs(spin);
 // Speed creates lift and increases scatter near maximum force.
 const spray=.045+Math.max(0,power-.82)*1.08+Math.abs(bend)*.065;
 x+=(rand()-.5)*spray*2; y=chip?.88+.35*y:Math.max(.14,y+(power-.58)*.23+(rand()-.5)*spray);
 const arc=chip?1.22:1.22*duration*duration, target={x,y};
 const early=rand()<.46,choice=rand(),side=choice<.43?-1:choice<.86?1:0;
 const anticipated=x+spin*1.55;
 const diveX=early?side*2.42:clamp(anticipated+(rand()-.5)*.62,-2.85,2.85);
 const reaction=early?-.09:.155+.075*rand()+Math.abs(bend)*.065;
 const reach=clamp((duration-reaction)*5.6,0,Math.abs(diveX));
 const stop=Math.sign(diveX)*reach;
 const top=early&&side!==0?1.61:1.96+rand()*.34-.25*Math.abs(stop)/3;
 const save=Math.abs(x-stop)<(.88+.13*(1-power))&&y<=top;
 const post=(Math.abs(Math.abs(x)-3.66)<.165&&y<=2.55)||(Math.abs(y-2.44)<.165&&Math.abs(x)<=3.79);
 const outcome=post?'post':Math.abs(x)>3.66||y>2.44?'miss':save?'save':'goal';
 return {target,power,type,spin,duration,arc,diveX:stop,reaction,outcome,speed:Math.round(39.6/duration)};
}
export function series(inputs,seed){
 if(!Array.isArray(inputs)||inputs.length!==5)throw Error('series');
 const shots=inputs.map((v,i)=>strike(v,seed,i));
 return shots.filter(s=>s.outcome==='goal').length;
}
