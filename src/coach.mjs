// Dedicated, articulated coach outfit. All dimensions are visual only;
// gameplay collision, the lane system and the score replay remain unchanged.
export function coachOutfit(T, tools, {body, spine, arms, legs, skin, inner}) {
  const {form, oval, box, line, texture, geo} = tools;
  const pieces = [];
  const mesh = (o) => {pieces.push(o); return o;};
  // Subtle fabric shading, shoulder seams and soft diagonal folds.
  const cloth = texture((c,w,h)=>{
    c.fillStyle='#222327'; c.fillRect(0,0,w,h);
    // A few quiet, irregular folds, not repeating horizontal stripes.
    for (const [x,y,r,shade] of [[.15,.70,.26,'#08090b20'],[.64,.87,.22,'#08090b24'],[.89,.37,.17,'#08090b1d'],[.41,.31,.23,'#7778800d']]){
      const g=c.createRadialGradient(x*w,y*h,1,x*w,y*h,r*w);
      g.addColorStop(0,shade); g.addColorStop(1,'#00000000');
      c.fillStyle=g; c.fillRect(0,0,w,h);
    }
    c.fillStyle='#0c0d11'; c.fillRect(0,h-5,w,2);
    c.fillStyle='#77788035'; c.fillRect(0,h-3,w,1);
    for(const x of [w*.25,w*.75]){
      c.fillStyle='#101114'; c.fillRect(x,0,1,h);
      c.fillStyle='#51525a65'; c.fillRect(x+1,0,1,h);
    }
  },256,256);
  const mat=(color,roughness=.84,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra});
  const shirt=mat(0xffffff,.93,{map:cloth}), pants=mat(0x202126,.88);
  const seam=mat(0x36383d,.94), collar=mat(0x15161a,.88);
  const leather=mat(0x17191d,.3), welt=mat(0x35373b,.65), outsole=mat(0x1e2024,.86);
  const edge=mat(0x4c4e53,.65), tongue=mat(0x24262b,.42);
  // The shirt is cut like the plain short-sleeved shirt in the supplied image.
  mesh(form([
    [-.092,.286,.206],[-.073,.305,.215],[-.032,.308,.215],
    [.06,.304,.22],[.13,.293,.218],[.22,.303,.227],[.34,.303,.230],
    [.48,.326,.235],[.61,.341,.230],[.72,.340,.213],[.78,.294,.188],
    [.83,.203,.144],[.855,.12,.112]
  ],shirt,spine,36));
  mesh(form([[-.095,.288,.207],[-.087,.309,.216],[-.072,.309,.216]],collar,spine,30));
  mesh(form([[.801,.17,.151],[.836,.156,.138],[.86,.116,.106]],collar,spine,30));
  mesh(form([[.823,.106,.107],[.888,.105,.104],[.98,.119,.11]],skin,spine,28));
  // Hips cover the gap between the trouser legs without balloon-like shorts.
  mesh(form([[.88,.13,.135],[.93,.272,.178],[1.02,.30,.194],[1.09,.29,.188]],pants,body,30));
  arms.forEach(({a,fore,hand},i)=>{
    // Wider upper sleeves, exposed naturally tapered forearms.
    mesh(form([[-.232,.102,.106],[-.221,.121,.125],[-.12,.133,.137],[-.02,.137,.140],[.059,.106,.115],[.09,.042,.049]],shirt,a,24));
    mesh(form([[-.242,.105,.107],[-.226,.123,.126],[-.212,.125,.127]],collar,a,24));
    mesh(form([[-.382,.077,.082],[-.34,.082,.085],[-.27,.087,.093],[-.201,.096,.099]],skin,a,24));
    mesh(oval(fore,skin,0,.012,0,.086,.092,.089));
    mesh(form([[-.302,.056,.061],[-.25,.061,.066],[-.15,.073,.078],[-.06,.086,.089],[.026,.085,.083]],skin,fore,24));
    mesh(oval(hand,skin,0,-.009,0,.064,.086,.064));
    mesh(oval(hand,skin,(i?-.043:.043),-.006,-.038,.033,.051,.033));
    for(let j=0;j<4;j++) mesh(oval(hand,skin,0,-.064+.003*j,-.046+.030*j,.043,.042,.019));
  });
  legs.forEach(({l,shin,foot},i)=>{
    // Straight, folded black fabric with hidden articulation at the knee.
    mesh(form([[-.515,.109,.106],[-.48,.115,.115],[-.40,.124,.128],[-.28,.133,.139],[-.14,.147,.153],[.01,.151,.167],[.055,.135,.148]],pants,l,30));
    mesh(form([[-.468,.108,.105],[-.438,.115,.112],[-.40,.115,.110],[-.353,.105,.108],[-.30,.107,.112],[-.22,.109,.117],[-.13,.114,.118],[-.051,.118,.12],[.044,.112,.11]],pants,shin,30));
    mesh(oval(shin,pants,0,.002,0,.113,.094,.115));
    // Cuff and long side stitching.
    mesh(form([[-.462,.109,.107],[-.448,.117,.114],[-.441,.116,.113]],seam,shin,24));
    const d=i?1:-1;
    mesh(line([d*.132,-.17,.02],[d*.114,-.46,.008],.0023,0x37383e,l));
    mesh(line([d*.11,-.08,.009],[d*.110,-.43,.009],.0023,0x37383e,shin));
    // Extra large black leather loafer, raised collar and ridged platform sole.
    // The heel and toe are intentionally much larger than the other players.
    // Shoe length ~.82 world units; calf diameter ~.22.
    mesh(form([[-.140,0,0,-.13],[-.139,.206,.374,-.13],[-.13,.212,.38,-.13],[-.119,.222,.408,-.13],[-.082,.219,.403,-.13],[-.063,.211,.397,-.13]],outsole,foot,36));
    mesh(form([[-.069,.211,.399,-.13],[-.054,.215,.40,-.13],[-.043,.208,.391,-.13]],welt,foot,36));
    mesh(form([[-.045,.207,.39,-.13],[-.004,.212,.388,-.13],[.035,.205,.345,-.094],[.071,.193,.28,-.042],[.116,.158,.182,.024],[.135,.141,.133,.052]],leather,foot,36));
    // Raised vamp, tongue and the distinctive broad loafer strap.
    const vamp=mesh(oval(foot,leather,0,.054,-.267,.19,.071,.226));
    vamp.rotation.x=-.13;
    const flap=mesh(oval(foot,tongue,0,.119,-.096,.155,.052,.139));
    flap.rotation.x=-.58;
    const strap=mesh(oval(foot,leather,0,.094,-.197,.193,.043,.075));
    strap.rotation.x=-.38;
    const buckle=mesh(oval(foot,edge,0,.137,-.195,.084,.012,.04));
    buckle.rotation.x=-.36;
    const inset=mesh(oval(foot,leather,0,.147,-.195,.063,.007,.026));
    inset.rotation.x=-.36;
    mesh(form([[.105,.144,.138,.065],[.133,.144,.138,.065],[.14,.132,.124,.065]],welt,foot,30));
    // Contrast stitched U-shaped toe cap and thick, segmented tread.
    const ring=[];
    for(let k=0;k<=12;k++){
      const a=Math.PI*k/12;
      ring.push(new T.Vector3(Math.cos(a)*.173,.051+Math.sin(a)*.005,-.236-Math.sin(a)*.212));
    }
    const stitches=new T.Mesh(geo('coach-toe-stitch',()=>new T.TubeGeometry(new T.CatmullRomCurve3(ring),24,.003,5,false)),welt);
    foot.add(stitches); mesh(stitches);
    for(const z of [-.4,-.25,-.095,.065,.20]) {
      for(const side of [-1,1]){
        const x=side*(z===-.4||z===.20?.166:.209);
        mesh(box(.051,.046,.087,0x25272c,x,-.127,z,foot));
      }
    }
    for(const x of [-.12,0,.12]) mesh(box(.070,.047,.046,0x26282d,x,-.127,-.499,foot));
    for(const x of [-.105,.105]) mesh(box(.078,.049,.040,0x26282d,x,-.126,.236,foot));
  });
  for(const p of pieces){p.castShadow=true;p.receiveShadow=true; p.userData.coachPiece=true;}
  return {show(visible){for(const p of pieces)p.visible=visible;}};
}
