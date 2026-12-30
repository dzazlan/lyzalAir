// The animals of the sea: where each of them lives, how often one meets it, how many there are and how they move. world/sealife.js draws them.
// Plain numbers, no picture: metres, X east, Z south, y up from the still water, h the heading (0 north, clockwise).
//
// What it follows:
//   Spinner dolphins are the Maldives' most common ones and come into the atolls by the channels: https://journal.iwc.int/index.php/jcrm/article/download/745/468
//   Turtles (hawksbill and green) keep to reefs and sea grass: https://www.mdpi.com/2076-2615/16/2/307
//   Reef mantas are on the west side of the atolls from December to March, on the east side the rest of the year: https://pmc.ncbi.nlm.nih.gov/articles/PMC8221513
//   Spotted eagle rays cruise channels and the sandy edges of lagoons, alone or a few together: https://resortlife.travel/marine-life/spotted-eagle-ray
//   Pink whiprays lie on sand in shallow lagoons: https://en.wikipedia.org/wiki/Pink_whipray
//   Blacktip reef sharks live on reef and sand flats, the young ones in lagoons along the beaches: https://www.floridamuseum.ufl.edu/fish/discover/species-profiles/carcharhinus-melanopterus
//   Flying fish live in the open top layer of the sea and glide some 50 m: https://en.wikipedia.org/wiki/Flyingfish
//   Convict surgeonfish school in lagoons, powder blue ones round the corals, Moorish idols go in twos to fours: https://www.dreamingofmaldives.com/10-common-fishes-you-will-meet-while-snorkeling-in-maldives/
//   Tables and branches of Acropora, Porites and Pocillopora build the reefs: https://pmc.ncbi.nlm.nih.gov/articles/PMC5046149 ; blue and mushroom corals: https://cococollection.com/news/post/identifying-types-of-corals-at-coco-bodu-hithi
//   Lollyfish (sea cucumbers) lie on sand down to 6 m: https://www.fao.org/4/X5623E/x5623e0n.htm ; the small giant clam: https://www.fao.org/4/ae451e/ae451e00.htm
//   Hard coral is thickest on the reefs' edges: https://peerj.com/articles/16071
const {sin,cos,abs,min,max,hypot,atan2,PI,sqrt,exp,floor}=Math,TAU=PI*2,clamp=(x,a=0,b=1)=>min(b,max(a,x)),sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},wrap=a=>a-TAU*Math.round(a/TAU);
/** 0 outside a to d, 1 between b and c */
const band=(x,a,b,c,d)=>sst(a,b,x)*(1-sst(c,d,x));

/** rate: meetings a minute where it likes it best; many: how few and how many together; size: half its length; fear: how near one may come; v: metres a second; clear: how far its middle keeps from the ground */
export const KINDS={
  turtle:{rate:.18,many:[1,1],size:.5,fear:7,v:.55,clear:.30},
  sting:{rate:.15,many:[1,2],size:.6,fear:4.5,v:.60,clear:.07},
  eagle:{rate:.10,many:[1,3],size:.8,fear:9,v:1.15,clear:.35},
  dolphin:{rate:.15,many:[4,8],size:1,fear:0,v:2.6,clear:1},
  manta:{rate:.12,many:[1,2],size:1.6,fear:8,v:1.1,clear:.6},
  shark:{rate:.13,many:[1,4],size:.6,fear:6,v:.95,clear:.22},
  flying:{rate:.20,many:[5,10],size:.15,fear:0,v:1.4,clear:1}};
const REST=[45,110];      // seconds between one meeting and the chance of the next
const AWAY=120;           // so far off nobody sees them any more

/** how well a kind likes a place, 0 to 1. g: as world.at() gives it; month 0 to 11; west: on the west side of the atoll */
export function fit(kind,g,{month=6,west=false}={}){const d=g.depth,out=-g.sd,e=g.e;if(out<4||d<.4)return 0;
  if(kind==='turtle')return band(d,.7,1.4,9,16)*sst(10,30,out)*(e<-60?0:e<200?1:.40);
  if(kind==='sting')return band(d,.4,.7,2.6,4.5)*sst(4,9,out)*(1-.75*sst(45,120,out))*sst(110,170,e);                      // sand, not reef
  if(kind==='eagle')return band(d,1.1,1.8,14,22)*sst(25,60,out)*(e<-70?0:e<120?.7:1);
  if(kind==='dolphin')return sst(10,16,d)*(out>100?1:0)*(1-sst(.70,.90,g.open));                                         // deep water inside the ring, and its channels
  if(kind==='shark')return band(d,.45,.8,6,12)*sst(6,14,out)*(e<-60?0:1)*(1-.45*sst(50,110,out));                        // along the beach, and over the reef flat
  if(kind==='flying')return sst(18,26,d)*(out>100?1:0);                                                                  // blue water, inside the atoll or out
  const side=(month===11||month<3)===!!west;return side?band(d,4,8,30,45)*band(e,-190,-110,25,70)*(1-sst(.85,1,g.open)):0}   // manta: the reef's slope

const noise=(x,z)=>{const h=(i,j)=>{let n=Math.imul(i,374761393)+Math.imul(j,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296},i=floor(x),j=floor(z),s=t=>t*t*(3-2*t),a=s(x-i),b=s(z-j);return(h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b};
/** what grows or lies on the ground. high: its top at size 1; sink: how much of it is in the ground; size: least and most; tint: comes in several colours; feet: so many of the shape make one thicket */
export const CORALS=[{name:'Branch',high:.62,sink:.55,size:[.55,2.2],tint:true,feet:3},{name:'Brain',high:.70,sink:.12,size:[.52,1.4],tint:true},{name:'Finger',high:.20,sink:.05,size:[.55,2.2],tint:true},{name:'Table',high:.52,sink:0,size:[.6,1.9]},{name:'Lobed',high:.60,sink:.08,size:[.55,2.2]},
  {name:'Cauliflower',high:.33,sink:.02,size:[.7,1.4]},{name:'Blue',high:.42,sink:.02,size:[.8,1.7]},{name:'Mushroom',high:.07,sink:0,size:[.8,1.2]},{name:'Clam',high:.13,sink:.02,size:[.8,1.3]},{name:'Cucumber',high:.07,sink:0,size:[.9,1.4]}];
//             Branch Brain Finger Table Lobed Caulif. Blue Mushroom Clam
const EDGE=    [.14,  .08,  .16,   .20,  .14,  .15,    .04, .03,     .06],   // the reef's edge and slope: tables, fingers, bushes
      FLAT=    [.17,  .12,  .08,   .04,  .24,  .10,    .11, .07,     .07],   // the flat behind it
      HEADS=   [.24,  .14,  .03,   .01,  .36,  .08,    .08, .06,     0  ];   // single heads in the lagoon
const pick=(w,q)=>{let i=0;while(i<w.length-1&&(q-=w[i])>0)i++;return i};
/** Corals stand only where the satellite's picture is really dark (at().dark), and so do the reef's fish. White sand stays white: Jazlan's rule. From where they begin, and where they are as thick as they get */
export const DARK=[.50,.80];
/** the corals within r of a place: {k kind, X, Z, y the ground there, s size, a turned by, c colour 0 to 1, top}. The same ones every time: they are worked out from the place itself */
export function corals({at,X,Z,r=40,most=90,cell=2.6}){const out=[],h=(i,j,k)=>noise(i*17.13+k*5.7+.31,j*13.77+k*3.1+.77),die=(i,j,k)=>{let n=Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k,83492791);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296},i0=floor((X-r)/cell),i1=floor((X+r)/cell),j0=floor((Z-r)/cell),j1=floor((Z+r)/cell);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=(i+.15+.7*h(i,j,1))*cell,z=(j+.15+.7*h(i,j,2))*cell,d=hypot(x-X,z-Z);if(d>r)continue;const p=h(i,j,3),slug=die(i,j,9)<.014;if(p<.35&&!slug)continue;
    const g=at(x,z);if(g.depth<.55||g.depth>11||g.sd>-16)continue;
    // thick on the reef and on the dark heads in the lagoon, nothing on the sand between
    const d_=g.dark||0,rim=g.e<150?band(g.e,-120,-30,60,150)*.45+.55:.8,want=d_<DARK[0]?0:(.35+.65*sst(...DARK,d_))*rim*(.45+.55*sst(.30,.68,noise(x/8.5+3,z/8.5+7)));let k;
    if(p>=1-want*.74)k=pick(g.e<60?EDGE:g.e<150?FLAT:HEADS,die(i,j,4));else if(slug&&g.e>100&&g.depth<6&&d_>.2)k=9;else continue;      // a sea cucumber beside the dark patches
    const K=CORALS[k],[a,b]=K.size,s=min(a+(b-a)*die(i,j,5)**1.8,(g.depth-.2)/(K.high+.05)),top=K.high*s;if(s<.45)continue;out.push({k,X:x,Z:z,y:g.y,s,a:h(i,j,6)*TAU*2,c:h(i,j,7),top,d})}
  out.sort((a,b)=>a.d-b.d);return out.slice(0,most)}

/** the small fish that belong to a place. many: in one school; wide: how far apart they swim; up: how high over the ground */
export const FISH={Convict:{many:[8,15],wide:.30,up:.40},Powder:{many:[3,7],wide:.55,up:.55},Snapper:{many:[8,14],wide:.27,up:.45},Fusilier:{many:[10,18],wide:.34,up:1.5},Idol:{many:[1,3],wide:.45,up:.60},Parrot:{many:[1,3],wide:.90,up:.45}};
/** the schools within r of a place, the same ones every time: on the reef one every 25 m or so, over the dark heads of the lagoon now and then some convicts */
export function schools({at,X,Z,r=40,most=70,cell=17}){const out=[],die=(i,j,k)=>{let n=Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k+31,83492791);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
  for(let j=floor((Z-r)/cell);j<=floor((Z+r)/cell);j++)for(let i=floor((X-r)/cell);i<=floor((X+r)/cell);i++){const p=die(i,j,1);if(p>.5)continue;const x=(i+.2+.6*die(i,j,2))*cell,z=(j+.2+.6*die(i,j,3))*cell,d=hypot(x-X,z-Z);if(d>r)continue;const g=at(x,z);if(g.depth<.9||g.depth>12||g.sd>-14||!(g.dark>=DARK[0]))continue;
    const q=die(i,j,4),reef=g.e>-120&&g.e<150;if(!reef&&(p>.07||g.depth>4))continue;const kind=!reef?'Convict':g.depth>3.5&&q>.62?'Fusilier':q<.30?'Convict':q<.52?'Powder':q<.72?'Snapper':q<.86?'Idol':'Parrot',[a,b]=FISH[kind].many;out.push({id:i+'_'+j,kind,X:x,Z:z,y:g.y,depth:g.depth,n:Math.round(a+(b-a)*die(i,j,5)),a:die(i,j,6)*TAU,d,push:[0,0],scare:0})}
  out.sort((a,b)=>a.d-b.d);let n=0;return out.filter(s=>(n+=s.n)<=most)}
/** a school a moment later: whoever comes near drives it aside, and it spreads and swims back after a while */
export function startle(s,dt,others){let near=null,d0=6.5;for(const o of others){const d=hypot(o.X-s.X-s.push[0],o.Z-s.Z-s.push[1]);if(d<d0){d0=d;near=o}}if(near){s.scare+=(1-s.scare)*min(1,dt*5);const x=s.X+s.push[0]-near.X,z=s.Z+s.push[1]-near.Z,l=hypot(x,z)||1,v=(6.5-d0)*1.1*dt;s.push[0]=clamp(s.push[0]+x/l*v,-5,5);s.push[1]=clamp(s.push[1]+z/l*v,-5,5)}else{s.scare*=exp(-dt*.7);const k=exp(-dt*.12);s.push[0]*=k;s.push[1]*=k}}
/** where the i-th fish of a school is at time t: {X,Y,Z over still water, h} */
export function fishAt(s,i,t,o={}){const F=FISH[s.kind],b=i*2.39996+s.a,q=sqrt(i+.3)*F.wide*(1+.9*s.scare),w=.20,A=2.7,B=2.0,u=t*w+s.a,c=u*.83+s.a*2,vx=A*w*cos(u),vz=-B*w*.83*sin(c),h=atan2(vx,-vz),fx=sin(h),fz=-cos(h),al=cos(b)*q*1.35+.10*sin(t*.7+i*1.7),si=sin(b)*q+.07*sin(t*.9+i*2.3);
  o.X=s.X+s.push[0]+A*sin(u)+fx*al-fz*si;o.Z=s.Z+s.push[1]+B*cos(c)+fz*al+fx*si;o.Y=min(s.y+F.up*min(1,s.depth/2)+.13*sin(i*4.1)*min(2,s.depth)+.05*sin(t*.8+i),-.28);o.h=h+.16*sin(t*.6+i*1.3);return o}

/** at(X,Z): as world.at(); height(X,Z): the water just now; middle: X of the middle of the atoll */
export function createSealife({at,height=()=>0,rnd=Math.random,middle=0,tide=()=>0}){
  const list=[],past={X:0,Z:0,vx:0,vz:0,on:false};let month=6,wait=20+rnd()*30,meet=0,look=0;const span=([a,b])=>a+rnd()*(b-a),env=X=>({month,west:X<middle}),likes=(k,X,Z,g=at(X,Z))=>fit(k,g,env(X));
  /** puts them there. rest: a ray lies on the sand for so many seconds */
  const call=(kind,{X,Z,h=rnd()*TAU,n,rest})=>{const K=KINDS[kind],N=n??Math.round(span(K.many));list.length=0;meet++;for(let i=0;i<N;i++){const a=i?rnd()*TAU:0,r=i?(kind==='dolphin'?1.6+rnd()*5:2.7+rnd()*1.6):0,x=X+sin(a)*r,z=Z-cos(a)*r,g=at(x,z);
    list.push({kind,meet,i,X:x,Z:z,y:0,h:h+(i?(rnd()-.5)*.3:0),pitch:0,roll:0,spin:0,g,size:.86+.28*rnd(),off:[sin(a)*r,-cos(a)*r],beat:rnd()*TAU,flap:1,v:K.v,rush:0,t:0,turn:0,look:rnd(),leap:0,splash:0,tone:rnd(),
      next:kind==='turtle'?7+rnd()*16:rnd()*4,up:0,rest:kind==='sting'?rest??(rnd()<.7?40+rnd()*200:0):0,jumps:kind==='dolphin'?rnd()<.75&&i<3?6+rnd()*22:1e9:kind==='eagle'?i===0&&rnd()<.18?8+rnd()*25:1e9:1e9});
    const q=list[i];q.y=deep(q,g)}return list};
  // the depth it likes to swim at, under the still water
  const deep=(a,g)=>{const K=KINDS[a.kind],low=g.y+K.clear*a.size;return a.kind==='sting'?low+(a.rest>0?0:.12):a.kind==='turtle'?max(low,-min(g.depth*.55,2.2)):a.kind==='eagle'?max(low,-min(g.depth*.6,2.6)):a.kind==='shark'?max(low,-min(g.depth*.5,1.1)):a.kind==='flying'?-.35:a.kind==='manta'?max(low,-min(g.depth*.35,2.4)):max(low,-1.7)};
  // now and then somebody passes: where one is heading, so that there is a chance to see it, but well away
  const chance=(dt,eye)=>{if((wait-=dt)>0)return;if((look-=dt)>0)return;look=3;const v=hypot(past.vx,past.vz),h=v>1.5?atan2(past.vx,-past.vz):eye.yaw||0,far=clamp(26+v*3.6,28,75);for(let n=0;n<4;n++){const a=h+(rnd()-.5)*(v>1.5?.62:1.7),r=far*(.85+.4*rnd()),X=eye.X+sin(a)*r,Z=eye.Z-cos(a)*r,g=at(X,Z);let sum=0;const w=Object.keys(KINDS).map(k=>[k,KINDS[k].rate*likes(k,X,Z,g)]);for(const q of w)sum+=q[1];
      if(rnd()>=sum*look/60/4*4)continue;let q=rnd()*sum;const kind=w.find(x=>(q-=x[1])<=0)?.[0]||w[0][0];return call(kind,{X,Z,h:a+PI/2*(rnd()<.5?-1:1)+(rnd()-.5)*.9})}};
  const swim=(a,dt,lead,near)=>{const K=KINDS[a.kind],g=a.g=at(a.X,a.Z),sea=height(a.X,a.Z)-tide(),d=near?hypot(a.X-near.X,a.Z-near.Z):1e9;a.t+=dt;a.splash=0;
    // somebody comes: away from him, to the side of his way, and faster
    let want=0,dive=0;if(near&&K.fear){const v=hypot(near.vx,near.vz),t=v>1?clamp(((a.X-near.X)*near.vx+(a.Z-near.Z)*near.vz)/(v*v),0,2.2):0,x=near.X+near.vx*t,z=near.Z+near.vz*t,q=hypot(a.X-x,a.Z-z);if(q<K.fear||d<K.fear*.8){a.rest=0;a.rush=1;a.up=0;dive=sst(K.fear,2,min(q,d));const s=v>1?Math.sign((a.X-near.X)*-near.vz+(a.Z-near.Z)*near.vx)||1:0,to=v>1?atan2(-near.vz*s,-near.vx*s):atan2(a.X-near.X,near.Z-a.Z);want=clamp(wrap(to-a.h)*2.2,-2.4,2.4)}}
    if(a.kind==='flying')return skim(a,dt,g,sea,near,d);
    a.rush*=exp(-dt*.45);
    if(a.rest>0){a.rest-=dt;a.v=0;a.y+=(deep(a,g)-a.y)*min(1,dt*2);a.pitch*=1-min(1,dt*2);a.roll*=1-min(1,dt*2);a.flap+=(.12-a.flap)*min(1,dt);a.beat+=dt*1.4;return}
    // it keeps to where it likes to be: feels its way ahead, and turns to the better side
    if(!want){if(lead){const x=lead.X+a.off[0]-a.X,z=lead.Z+a.off[1]-a.Z,far=hypot(x,z);want=clamp(wrap(lead.h-a.h)*1.5+(far>1.2?wrap(atan2(x,-z)-a.h)*min(1,far/9)*.8:0),-1,1);a.v=lead.v*clamp(1+(x*sin(a.h)-z*cos(a.h))*.10,.6,1.5)}else want=.16*sin(a.t*.23+a.tone*9)+.10*sin(a.t*.61+a.beat*0+a.tone*4)}
    if(!lead||d<20){const p=(q,r)=>likes(a.kind,a.X+sin(a.h+q)*r,a.Z-cos(a.h+q)*r),r=4+K.v*4+a.rush*4,f=p(0,r);if(f<.10){const l=p(-.9,r)+p(-1.8,r*.7),q=p(.9,r)+p(1.8,r*.7);if(l||q||f<.02)want=(l>q||l===q&&a.tone<.5?-1:1)*(1.1+a.rush)}}
    // dolphins come to look, and swim along at the side
    if(a.kind==='dolphin'&&!lead&&near){const v=hypot(near.vx,near.vz);if(d<70&&d>14)want+=clamp(wrap(atan2(near.X-a.X,a.Z-near.Z)-a.h),-.5,.5);else if(d<9)want+=clamp(-wrap(atan2(near.X-a.X,a.Z-near.Z)-a.h)*.8||.5,-.9,.9);a.v+=((v>3?clamp(v*.95,2.6,7):K.v)-a.v)*min(1,dt*.5)}
    else if(!lead)a.v+=(K.v*(1+2.6*a.rush)-a.v)*min(1,dt*(a.rush>.5?3:.8));else if(a.kind!=='dolphin')a.v+=K.v*2.6*a.rush;
    a.turn+=(want-a.turn)*min(1,dt*(a.rush>.4?4:1.6));a.h+=a.turn*dt;const sp=a.v;a.X+=sin(a.h)*sp*dt;a.Z-=cos(a.h)*sp*dt;
    // up and down
    const y0=a.y;let to=deep(a,g);if(dive)to=max(g.y+K.clear*a.size,min(to,-1.0-1.3*dive));
    if(a.leap){a.vy-=9.8*dt;a.y+=a.vy*dt;a.spin+=a.leap*dt;if(a.y<sea-.25&&a.vy<0){a.splash=a.kind==='eagle'?.7:.9;a.leap=0;a.next=3+rnd()*3;a.down=a.vy*.45}}
    else{if(a.down){a.y+=a.down*dt;a.down*=exp(-dt*3);if(a.down>-.2)a.down=0}a.spin*=exp(-dt*3);
      if((a.jumps-=dt)<0&&g.depth>1.4&&!a.up){a.jumps=rnd()<.5?14+rnd()*30:1e9;a.vy=a.kind==='eagle'?4.0:5.4+rnd()*.7;a.leap=a.kind==='eagle'?.001:rnd()<.7?TAU*(1.6+rnd()):.001;a.y=max(a.y,sea-.55);a.splash=.35}
      else if(a.kind==='dolphin'){if(!a.up&&(a.next-=dt)<0)a.up=.001;if(a.up){a.up+=dt/1.7;const k=sin(PI*min(1,a.up));a.y=to+(sea+.07-to)*k*k;if(a.up>=1){a.up=0;a.next=3.2+rnd()*5}}else a.y+=(to-a.y)*min(1,dt*1.5)}
      else if(a.kind==='turtle'){if(a.up){a.up=max(0,a.up-dt*(abs(a.y-sea+.13)>.06?.07:1));to=sea-.13}else if((a.next-=dt)<0){a.up=2.6+rnd()*2;a.next=55+rnd()*40}a.y+=clamp((to-a.y)*.9,-.7,.38)*dt*(1+a.rush)}
      else a.y+=clamp((to-a.y)*1.1,-1.6,1.0)*dt;
      a.y=max(a.y,g.y+K.clear*a.size)}
    const climb=dt?(a.y-y0)/dt:0,p=a.leap?atan2(a.vy,max(2.2,sp)):clamp(atan2(climb,max(.8,sp)),-.9,.9);a.pitch+=(p-a.pitch)*min(1,dt*(a.leap||a.up?9:3));a.roll+=(clamp(a.turn*(a.kind==='dolphin'?.35:.5),-.7,.7)-a.roll)*min(1,dt*3);
    a.beat+=dt*({turtle:1.9,sting:4.2,eagle:2.5,dolphin:5.2,manta:1.55,shark:3.4}[a.kind])*(.7+.3*sp/K.v+a.rush*.6);a.flap+=((a.leap?.3:.85+a.rush*.35)-a.flap)*min(1,dt*2)};
  // flying fish: under the surface until a board comes, or by themselves; then out, a long flat glide away from it, and in again
  const skim=(a,dt,g,sea,near,d)=>{if(!a.up){a.y+=(sea-.35-a.y)*min(1,dt*3);a.flap+=(.15-a.flap)*min(1,dt*6);a.pitch*=1-min(1,dt*5);a.v+=(1.4-a.v)*min(1,dt*2);a.next-=dt*(d<18?9:.5);if(a.next<0){a.up=a.all=2.2+rnd()*3.2;a.high=.45+rnd()*.7;a.v=11+rnd()*3;const v=near?hypot(near.vx,near.vz):0,away=near?atan2(a.X-near.X,near.Z-a.Z):a.h;a.h=(v>2?atan2(near.vx,-near.vz)+clamp(wrap(away-atan2(near.vx,-near.vz)),-.9,.9):away)+(rnd()-.5)*.5;a.splash=.12;a.next=4+rnd()*9}}
    else{a.up=max(0,a.up-dt);const q=1-a.up/a.all,y=sea+a.high*sqrt(max(0,sin(PI*q)))-.05,c=dt?(y-a.y)/dt:0;a.y=y;a.pitch+=(clamp(atan2(c,a.v),-.4,.4)-a.pitch)*min(1,dt*8);a.flap=1;a.v-=dt*.8;if(likes('flying',a.X+sin(a.h)*20,a.Z-cos(a.h)*20)<.05)a.h+=dt*1.2;if(!a.up)a.splash=.12}
    a.beat+=dt*(a.up?20:9);a.roll*=1-min(1,dt*3);a.X+=sin(a.h)*a.v*dt;a.Z-=cos(a.h)*a.v*dt};
  /** eye: {X,Y,Z,yaw}, from where one looks; others: whatever moves on the water, {X,Z,vx,vz} */
  const step=(dt,eye,others=[])=>{if(!dt){if(!list.length||!past.on)Object.assign(past,{X:eye.X,Z:eye.Z,on:true});return}if(past.on){const k=min(1,dt*2),x=(eye.X-past.X)/dt,z=(eye.Z-past.Z)/dt;if(hypot(x,z)*dt<12){past.vx+=(x-past.vx)*k;past.vz+=(z-past.vz)*k}else{list.length=0;past.vx=past.vz=0;wait=min(wait,8+rnd()*20)}}Object.assign(past,{X:eye.X,Z:eye.Z,on:true});
    if(!list.length){if(eye.Y<60)chance(dt,eye);return}
    const l=list[0];for(const a of list){let near=null,d0=70;for(const o of others){const d=hypot(o.X-a.X,o.Z-a.Z);if(d<d0){d0=d;near=o}}swim(a,dt,a===l||a.rush>.3?null:l,near)}
    if(list.every(a=>hypot(a.X-eye.X,a.Z-eye.Z)>AWAY)){list.length=0;wait=span(REST)}};
  return{list,call,step,setMonth:m=>{month=m},clear(){list.length=0;wait=span(REST)},get wait(){return wait}}}
