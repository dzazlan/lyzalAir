// The game without any graphics: money, contracts, clearances, handling and where every aircraft is. Runs in the browser and in the test robot.
import {AIRCRAFT as AC,CATS,TASKS,JOBS,EQUIP,STAND,STAFF,AIRPORTS,PLACES,RULES,nm} from './data.js?v=4';import {AIRLINE,INTL,DOM,SEA,VIP,NUMS} from './airlines.js?v=4';
const {sin,cos,PI,hypot,max,min,abs,atan2,sqrt,round,floor}=Math;
export class Path{constructor(P,r){const o=[],n=P.length;for(let i=0;i<n;i++){if(!i||i===n-1){o.push(P[i]);continue}const a=P[i-1],b=P[i],c=P[i+1],u=[a[0]-b[0],a[1]-b[1]],v=[c[0]-b[0],c[1]-b[1]],lu=hypot(...u)||1,lv=hypot(...v)||1,d=min(Array.isArray(r)?r[i]:r,lu*.49,lv*.49);const p=[b[0]+u[0]/lu*d,b[1]+u[1]/lu*d],q=[b[0]+v[0]/lv*d,b[1]+v[1]/lv*d];for(let k=0;k<=12;k++){const t=k/12,e=1-t;o.push([e*e*p[0]+2*e*t*b[0]+t*t*q[0],e*e*p[1]+2*e*t*b[1]+t*t*q[1]])}}
    this.p=[o[0]];this.s=[0];for(let i=1;i<o.length;i++){const a=this.p[this.p.length-1],l=hypot(o[i][0]-a[0],o[i][1]-a[1]);if(l>.01){this.p.push(o[i]);this.s.push(this.s[this.s.length-1]+l)}}this.L=this.s[this.s.length-1]}
  at(s){const S=this.s,P=this.p;s=max(0,min(this.L,s));let a=0,b=S.length-1;while(b-a>1){const m=(a+b)>>1;S[m]<=s?a=m:b=m}const t=(s-S[a])/(S[b]-S[a]);return[P[a][0]+(P[b][0]-P[a][0])*t,P[a][1]+(P[b][1]-P[a][1])*t]}
  head(s,d=5){const a=this.at(s-d),b=this.at(s+d);return atan2(b[0]-a[0],b[1]-a[1])}
  near(x,z){let m=1e9,r=0;for(let s=0;s<=this.L;s+=3){const p=this.at(s),d=hypot(p[0]-x,p[1]-z);if(d<m){m=d;r=s}}return r}}
const wrap=a=>atan2(sin(a),cos(a)),DIM={'TwinOtter':[6,9.7],'Dash8-200':[9.3,13],'Dash8-300':[11.3,14.3],'ATR42-600':[9.6,13.4],'ATR72-600':[12.1,15.1],'Legacy650':[13.5,12.8],'A320':[16.2,21.5],'A321':[20.5,24.2],'B737-10':[20.5,23.2],'A330-200':[29.4,28.8],'A350-1000':[37.1,36.8],'B787-9':[31.4,31.4]};
export const dims=ac=>DIM[AC[ac].mdl].map(v=>v*(AC[ac].k||1));
// ---------- the ground plan of an airport, in one shape for all of them
const pairs=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i],a[i+1]]);return o};
export function plan(id,reg,lay){
  if(id==='MLE'){const TX=pairs(lay.taxil[45]),LN=pairs(lay.taxil[18]),ix=(P,z)=>{for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];if((a[1]-z)*(b[1]-z)<=0&&abs(a[1]-b[1])>.01)return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])}return P[0][0]},tx=z=>ix(TX,z),lx=z=>ix(LN,z);
    const st=[];const add=(t,x,zs)=>{for(const z of zs)st.push({t,z,x})};add('W',-184,[551,636,724,807,890,974]);add('N',-136,[331,380.6,422,462]);add('R',-128,[247,287]);add('V',-128,[1040,1085]);add('R',-128,[1126]);
    return{id,rx:212,lx,stands:st,td:330,exit:-565,top:[[tx(-565),-565],[tx(-200),-200],[tx(156),156],[lx(156),156]],low:[[lx(1166),1166],[tx(1166),1166],[tx(1085),1085],[212,1085]],hold:[tx(1085)+62,1085],line:1085,W:60,
      water:{wx:[850,886],td:60,pier:688,slots:[[755,-90.25,-1,-1],[732,-90.25,-1,-1],[759,-57.75,1,1],[736,-57.75,1,1],[760,-217.75,-1,-1],[737,-217.75,-1,-1],[767,-184.25,1,1],[746,-184.25,1,1]],face:'quay'}}}
  const g=reg[id],l=g.lane,px=g.pier.x;return{id,rx:0,lx:()=>l,stands:g.stands,td:g.td,exit:g.zN,top:[[l,g.zN]],low:[[l,g.zS],[0,g.zS]],hold:[-(g.W/2+48),g.zS],line:g.zS,W:g.W,
    water:{wx:[px+145,px+181],td:g.pier.z+330,pier:px,slots:Array.from({length:6},(_,i)=>[px+19,g.pier.z-60+i*25]),face:'pier'}}}

export const newSave=()=>({v:1,mvr:RULES.startMVR,sp:RULES.startSP,xp:0,level:1,at:'FND',staff:{},auto:{},fleet:[],routes:{},air:{},done:0,nid:1,hint:0});
const hash=s=>{let h=7;for(const c of s)h=h*31+c.charCodeAt(0)|0;return abs(h)};
export class Game{
  constructor(save,reg,lay){this.S=save;this.reg=reg;this.lay=lay;this.on={};this.time=0;save.seen??={};save.types??={};save.mini??={};save.got??={};save.been??={};
    // every airport is open from the first minute; an older save keeps what it has
    for(const k in AIRPORTS)this.base(k);if(!save.easy){save.easy=1;save.mvr=max(save.mvr,RULES.startMVR);save.sp=max(save.sp,RULES.startSP);for(const k in save.air){const A=save.air[k];A.offers=[];A.contracts=[];for(const e in EQUIP)A.eq[e]=max(A.eq[e]||0,EQUIP[e].start)}for(const f of save.fleet)f.on=null}
    this.open(save.at)}
  emit(e,d){this.on[e]?.(d)}
  // ---------- airport
  base(id){const A=this.S.air;if(!A[id]){const eq={};for(const k in EQUIP)eq[k]=EQUIP[k].start;const P=plan(id,this.reg,this.lay),own=[];const n={};[...P.stands.map(s=>s.t),...P.water.slots.map(()=>'P')].forEach((t,i)=>{n[t]=(n[t]||0)+1;own.push(n[t]<=STAND[t].free?1:0)});A[id]={eq,own,contracts:[],offers:[],t:0};if(id==='MLE'){A[id].eq.agents=24;for(const k of['stairs','carts','fuel','cater','loader'])A[id].eq[k]=4;for(let i=0;i<P.stands.length;i++)if([0,1,6,7,10,12].includes(i))A[id].own[i]=1;A[id].own[P.stands.length]=1}}return A[id]}
  open(id){this.S.at=id;this.id=id;this.A=this.base(id);this.P=plan(id,this.reg,this.lay);this.flights=[];this.rw={land:{q:[],own:null},water:{q:[],own:null}};
    this.stands=[...this.P.stands.map((s,i)=>({...s,i,r:-PI/2})),...this.P.water.slots.map(([x,z,d,side],j)=>({t:'P',x,z,side,i:this.P.stands.length+j,r:(d||-1)*PI/2}))];this.stands.forEach((s,i)=>s.by=null);
    this.A.contracts.forEach((c,i)=>{c.fl=0;c.last=0;c.next=3+i*9});this.S.been[id]=1;if(!this.A.offers.length)this.refresh();
    // a new airport starts with a few flights of each kind already agreed
    if(!this.A.contracts.length){const seen={};for(let t=0;t<30&&this.A.contracts.length<4;t++){const i=this.A.offers.findIndex(c=>this.fits(c.ac).length&&(seen[AC[c.ac].cat]||0)<(t>12?3:1));if(i<0){this.refresh();continue}const c=this.A.offers[i];seen[AC[c.ac].cat]=(seen[AC[c.ac].cat]||0)+1;if(this.accept(i))break}this.A.contracts.forEach((c,i)=>c.next=1.5+i*14)}}
  get slots(){return RULES.slots(this.S.level)}
  need(){return RULES.xpFor(this.S.level)}
  owned(t){return this.stands.filter(s=>s.t===t&&this.A.own[s.i]).length}
  // which stands an aircraft may use, best first
  fits(ac){const z=AC[ac].size,ok={P:'P',R:'RN',N:'NW',V:'V',W:'W'}[z];return this.stands.filter(s=>this.A.own[s.i]&&ok.includes(s.t)).sort((a,b)=>ok.indexOf(a.t)-ok.indexOf(b.t))}
  len(){return this.id==='MLE'?3400:this.reg[this.id].L}
  serves(ac,id=this.id){const a=AC[ac],p=AIRPORTS[id];return p.cats.includes(a.cat)&&(!p.sizes||p.sizes.includes(a.size))&&a.rwy<=(id==='MLE'?3400:this.reg[id].L)}
  dests(ac,id=this.id){const a=AC[ac],p=AIRPORTS[id],k=a.cat==='sea'?'s':a.cat==='dom'?'d':'c';return Object.keys(PLACES).filter(d=>d!==id&&PLACES[d][3]===k).map(d=>[d,nm([p.lat,p.lon],PLACES[d].slice(1))]).filter(([,n])=>n>8&&n<=a.rng*.95&&n<=(a.cat==='vip'?max(p.max,a.rng):p.max))}
  // ---------- contracts
  make(ac,dest,dist,liv,num){const a=AC[ac],r=CATS[a.cat].rounds,key=[this.id,liv,ac,dest].join('|'),lv=this.S.routes[key]||1;return{id:this.S.nid++,key,ac,dest,nm:dist,liv,lv,n:this.S.done<2?2:r[0]+hash(key)%(r[1]-r[0]+1),done:0,xp:0,sp:0,fl:0,next:4,code:AIRLINE[liv].code,num:num||this.free1(AIRLINE[liv].code,hash(key))}}
  free1(code,h){for(let i=0;i<NUMS.length;i++){const n=NUMS[(h+i)%NUMS.length];if(![...this.A.contracts,...(this.A.offers||[])].some(c=>c.code===code&&c.num===n))return n}return NUMS[h%NUMS.length]}
  refresh(){const o=[],all=Object.keys(AC).filter(a=>this.serves(a)),used=new Set(this.A.contracts.map(c=>c.key));const cats=AIRPORTS[this.id].cats.filter(c=>all.some(a=>AC[a].cat===c));
    for(let t=0;t<60&&o.length<6;t++){const cat=cats[(o.length+floor(Math.random()*1.4))%cats.length];
      if(cat==='intl'){const L=INTL.filter(q=>this.serves(q.ac)),q=L[floor(Math.random()*L.length)];if(!q)continue;const p=AIRPORTS[this.id],n=nm([p.lat,p.lon],PLACES[q.d].slice(1)),c=this.make(q.ac,q.d,n,q.liv,q.num);if(n>AC[q.ac].rng||used.has(c.key)||o.some(x=>x.key===c.key))continue;o.push(c);continue}
      const L=all.filter(a=>AC[a].cat===cat),ac=L[floor(Math.random()**.7*L.length)],D=this.dests(ac);if(!D.length)continue;const[d,n]=D[floor(Math.random()*D.length)],R=cat==='dom'?DOM(this.id,d):[],r=R[floor(Math.random()*R.length)],al=cat==='sea'?SEA:cat==='vip'?VIP:['Q2','Q2','VP'],c=this.make(ac,d,n,r?r.liv:al[floor(Math.random()*al.length)],r?.num);if(used.has(c.key)||o.some(q=>q.key===c.key))continue;o.push(c)}this.A.offers=o.sort((a,b)=>(this.fits(b.ac).length>0)-(this.fits(a.ac).length>0))}
  accept(i){if(this.A.contracts.length>=this.slots)return'No free contract slot';const c=this.A.offers[i];if(!c)return;if(!this.fits(c.ac).length)return'Build a '+STAND[AC[c.ac].size].name.toLowerCase()+' first';this.A.offers.splice(i,1);c.next=3;this.A.contracts.push(c);if(this.A.offers.length<3)this.refresh();this.emit('change')}
  renew(c){this.S.routes[c.key]=min(RULES.contractMax,c.lv+1);const q=this.make(c.ac,c.dest,c.nm,c.liv,c.num);q.fleet=c.fleet;this.A.contracts[this.A.contracts.indexOf(c)]=q;this.emit('change');return q}
  drop(c){if(this.flights.some(f=>f.c===c))return'Its aircraft is still here';const i=this.A.contracts.indexOf(c);if(i>=0)this.A.contracts.splice(i,1);if(c.fleet){const f=this.S.fleet.find(f=>f.id===c.fleet);if(f)f.on=null}this.emit('change')}
  xpEach(c){return round(AC[c.ac].xp*(1+RULES.xpPerContractLevel*(c.lv-1)))}
  // ---------- buying
  price(kind,k,id=this.id){const A=this.base(id);if(kind==='eq'){const e=EQUIP[k],have=k==='agents'?(A.eq[k]-(id==='MLE'?24:e.start))/e.step:A.eq[k]-(id==='MLE'&&A.eq[k]>3?4:e.start);return round(e.cost*e.grow**max(0,have)*(1+.25*max(0,AIRPORTS[id].level-1)/5)/100)*100}const s=STAND[k];return round(s.cost*s.grow**max(0,this.owned(k)-s.free)/100)*100}
  buy(kind,k){const p=this.price(kind,k);if(kind==='eq'){if(this.A.eq[k]>=EQUIP[k].max)return'Already at the maximum'}else if(!this.stands.some(s=>s.t===k&&!this.A.own[s.i]))return'No room for more';if(this.S.mvr<p)return'Not enough MVR';this.S.mvr-=p;if(kind==='eq')this.A.eq[k]+=EQUIP[k].step||1;else{const s=this.stands.find(s=>s.t===k&&!this.A.own[s.i]);this.A.own[s.i]=1;this.emit('stand',s)}this.emit('change')}
  hire(k){const s=STAFF[k];if(this.S.staff[k]){this.S.auto[k]=!this.S.auto[k];this.emit('change');return}if(this.S.level<s.level)return'Opens at level '+s.level;if(this.S.mvr<s.cost)return'Not enough MVR';this.S.mvr-=s.cost;this.S.staff[k]=1;this.S.auto[k]=true;this.emit('change')}
  buyAir(id){const a=AIRPORTS[id];if(this.S.air[id])return;if(this.S.level<a.level)return'Opens at level '+a.level;if(this.S.sp<a.sp)return'Not enough SP';this.S.sp-=a.sp;this.base(id);this.emit('change')}
  buyPlane(ac){const a=AC[ac];if(this.S.sp<a.sp)return'Not enough SP';this.S.sp-=a.sp;this.S.fleet.push({id:this.S.nid++,ac,on:null,cond:100});this.emit('change')}
  // own aircraft wear out a little on every flight; a service puts them right
  service(f){const p=500;if(this.S.mvr<p)return'Not enough MVR';this.S.mvr-=p;f.cond=100;this.emit('change')}
  fly(f,dest){if(!this.serves(f.ac))return'This airport cannot take it';if(!this.fits(f.ac).length)return'Build a '+STAND[AC[f.ac].size].name.toLowerCase()+' first';if(this.A.contracts.length>=this.slots)return'No free contract slot';const d=this.dests(f.ac).find(d=>d[0]===dest);if(!d)return'Too far';const c=this.make(f.ac,d[0],d[1],'lz');c.fleet=f.id;f.on=this.id;this.A.contracts.push(c);this.emit('change')}
  // ---------- flights
  spawn(c){const a=AC[c.ac],d=dims(c.ac);const f={id:this.S.nid++,c,ac:c.ac,liv:c.liv,num:c.code+' '+c.num,want:c.want,cat:a.cat,water:a.cat==='sea',d:{nose:d[0],tail:d[1]},st:'inbound',t:0,s:0,v:0,x:0,y:0,z:0,h:0,pit:0,vis:false,cut:0,wait:0};c.fl=1;this.flights.push(f);this.emit('call',f);return f}
  route(f,s){const P=this.P,d=f.d;f.stand=s;s.by=f;const jet=f.cat==='intl'||f.cat==='vip';f.jet=jet;f.vapp=f.water?44:jet?70:58;f.vr=f.water?40:jet?76:57;f.dec=f.water?3:jet?3.1:2.9;
    if(f.water){const w=P.water,wx=w.wx[0];f.cx=s.x;f.A=new Path(w.face==='quay'?[[wx,w.td+2600],[wx,s.z+s.side*24],[s.x+17,s.z+s.side*24],[s.x,s.z]]:[[wx,w.td+2600],[wx,s.z],[s.x,s.z]],[0,45,12,0]);f.td=2600;const q=w.face==='quay',oz=s.z+(q?s.side*22:0),ox=s.x+(q?12:34);f.ex=f.A.near(wx-50,oz);f.B=new Path([[s.x,s.z],[ox,oz]],5);f.C=new Path([[ox,oz],[w.wx[0]-62,oz],[w.wx[0]-62,oz+40],[w.wx[0]-62,w.td+120],[w.wx[1],w.td+180],[w.wx[1],w.td-9000]],[0,16,8,30,40,0]);f.hold=f.C.near(w.wx[0]-62,w.td+90);f.roll=f.C.near(w.wx[1],w.td+120);f.free=0;return}
    f.cx=s.x+d.nose;const lz=P.lx(s.z),ps=s.z-(AC[f.ac].size==='W'?70:44);f.A=new Path([[P.rx,P.td+2600],[P.rx,P.exit],...P.top,[lz,s.z],[f.cx,s.z]],[0,70,...P.top.map(()=>38),34,0]);f.td=2600;f.ex=f.A.near(P.rx-(P.W/2+20),P.exit);
    f.B=new Path([[f.cx,s.z],[lz,s.z],[P.lx(ps),ps]],32);f.C=new Path([[P.lx(ps),ps],...P.low,[P.rx,P.line-9500]],[0,...P.low.map((_,i)=>i===P.low.length-1?40:36),0]);f.hold=f.C.near(...P.hold)-d.nose;f.roll=f.C.near(P.rx,P.line-46)}
  act(f){const S=f.st;
    if(S==='inbound'){const L=this.fits(f.ac).filter(s=>!s.by),s=L.find(s=>s.i===f.want)||L[0];if(!s)return'No free stand';this.route(f,s);f.st='cleared';this.rw[f.water?'water':'land'].q.push(f)}
    else if(S==='stand'){for(const j of f.jobs)if(!j.st)this.send(f,j)}
    else if(S==='ready'){f.st='pushq'}
    else if((S==='taxi'||S==='push'||S==='hold')&&!f.clr){f.clr=1;this.rw[f.water?'water':'land'].q.push(f)}
    else return;this.emit('change')}
  label(f){return{inbound:['Clear to land',1],cleared:['In the landing queue'],final:['On final'],roll:['Landing'],taxiin:[f.water?'To the pontoon':'Taxi to stand'],stand:['Send crew',1],service:['Handling'],ready:[f.water?'Cast off':'Push back',1],pushq:['Waiting for space'],push:f.clr?['Take-off queued']:['Clear take-off',1],taxi:f.clr?['Take-off queued']:['Clear take-off',1],hold:f.clr?['Take-off queued']:['Clear take-off',1],line:['Lining up'],takeoff:['Taking off'],climb:['Airborne']}[f.st]}
  // one more agent on a job that is running makes it faster, up to three
  help(f,j){if(j.st!==2)return;if((j.x||0)>=3)return'Three extra agents are the most';if(this.free('agents')<1)return'All agents are busy';j.x=(j.x||0)+1;this.emit('change')}
  send(f,j){if(j.st)return;j.st=1;j.o=++this.S.nid;if(f.st==='stand')f.st='service';this.emit('change')}
  free(k){if(!k)return 1;let u=0;for(const f of this.flights)for(const j of f.jobs||[])if(j.st===2){if(k==='agents')u+=1+(j.x||0);else if(TASKS[j.k].res===k)u++}return this.A.eq[k]-u}
  handle(dt){const Q=[];for(const f of this.flights)for(const j of f.jobs||[]){if(j.st===1)Q.push([f.cat==='vip'?0:1,j.o,j]);else if(j.st===2){j.p+=dt*(1+.1*this.A.eq.skill)*(1+.5*(j.x||0))/j.need;if(j.game)j.p=min(j.p,.98);if(j.p>=1){j.p=1;j.st=3;if(f.jobs.every(q=>q.st===3)){f.st='ready';f.t=0;this.emit('call',f)}this.emit('change')}}}
    if(Q.length){let a=this.free('agents');Q.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);for(const[,,j]of Q){if(a<1)break;if(this.free(TASKS[j.k].res)<1)continue;j.st=2;j.p=0;a--;this.emit('change')}}}
  onTime(f){return f.turn<=CATS[f.cat].target*(f.cat==='intl'&&AC[f.ac].size==='W'?1.45:1)}
  pay(f){const c=f.c,a=AC[f.ac],own=!!c.fleet,quick=this.onTime(f),vip=f.cat==='vip';let m=a.mvr*(own?RULES.fleetMVR:1);const base=m;let note='';if(quick){m+=base*(vip?RULES.vipSpeed.mvr:RULES.onTime);note=vip?'VIP speed':'On time'}m*=1-RULES.staffCut*f.cut;m=round(m/10)*10;let sp=RULES.spFor(c.nm);if(quick&&vip)sp=Math.ceil(sp*(1+RULES.vipSpeed.sp));
    this.tally(f,m,sp,quick);this.S.seen[c.liv]=(this.S.seen[c.liv]||0)+1;this.S.types[f.ac]=(this.S.types[f.ac]||0)+1;c.sat=max(40,min(100,(c.sat??80)+(quick?10:-10)));if(own){const q=this.S.fleet.find(q=>q.id===c.fleet);if(q)q.cond=max(0,(q.cond??100)-6)}this.S.mvr+=m;c.xp+=this.xpEach(c);c.sp+=sp;c.done++;this.S.done++;this.emit('pay',{f,mvr:m,note});if(c.done>=c.n){c.over=1;if((c.sat??80)>=90)c.sp+=c.bonus=2;this.S.sp+=c.sp;this.gain(c.xp);this.emit('done',c);if(c.fleet){this.renew(c)}}}
  // figures for the statistics page, and the last twenty turnarounds of each airport for its stars
  tally(f,m,sp,quick){const t=this.S.st??={fl:0,ot:0,mvr:0,xp:0,sp:0,cat:{}};t.fl++;t.ot+=quick?1:0;t.mvr+=m;t.sp+=sp;t.cat[f.cat]=(t.cat[f.cat]||0)+1;const A=this.A;A.n=(A.n||0)+1;A.m=(A.m||0)+m;(A.ot??=[]).push(quick?1:0);if(A.ot.length>20)A.ot.shift()}
  // airport level 1 to 10: how much of it has been built. stars: turnarounds inside the target time
  rank(id){const A=this.S.air[id];if(!A)return null;const P=plan(id,this.reg,this.lay),c=AIRPORTS[id].cats;let a=0,b=0;const n={};[...P.stands.map(s=>s.t),...P.water.slots.map(()=>'P')].forEach((t,i)=>{n[t]=(n[t]||0)+1;if(n[t]>STAND[t].free){b++;a+=A.own[i]?1:0}});let e=0,m=0;for(const k in EQUIP){const q=EQUIP[k];if(q.cats&&!q.cats.some(x=>c.includes(x)))continue;m++;e+=Math.min(1,(A.eq[k]-q.start)/(Math.min(q.max,q.start+(q.step||1)*6)-q.start))}
    const ot=A.ot||[],r=ot.length?ot.reduce((x,y)=>x+y,0)/ot.length:0;return{lvl:1+floor(9*(.5*a/Math.max(1,b)+.5*e/m)+1e-6),stars:ot.length<3?0:max(1,round(r*5)),ot:r,open:A.own.reduce((x,y)=>x+y,0),all:A.own.length,n:A.n||0}}
  gain(x){if(this.S.st)this.S.st.xp+=x;this.S.xp+=x;while(this.S.xp>=this.need()){this.S.xp-=this.need();this.S.level++;this.S.mvr+=RULES.levelGift(this.S.level);this.emit('level',this.S.level)}}
  // ---------- one step of time
  step(dt){this.time+=dt;for(const c of this.A.contracts){if(c.over||c.fl||c.last)continue;c.next-=dt;if(c.next<=0)this.spawn(c)}
    const au=this.S.auto;for(const f of this.flights){if(au.tower&&(f.st==='inbound'&&f.t>1.5&&this.rw[f.water?'water':'land'].q.length<3||f.st==='hold'&&!f.clr)){if(!this.act(f)&&!f.ct){f.cut++;f.ct=1}}if(au.ramp&&f.st==='stand'&&f.t>1.5){f.cut++;this.act(f)}if(au.ground&&f.st==='ready'&&f.t>1.5){f.cut++;this.act(f)}}
    this.handle(dt);for(const k in this.rw)this.runway(this.rw[k],k);for(const f of[...this.flights])this.move(f,dt)}
  // clearances are used in the order given; the engine waits until the next one is safe
  runway(R,k){const n=R.q.find(f=>f.st==='cleared'||f.st==='hold'||f.st==='taxi'&&f.s>f.hold-30),out=()=>R.q.splice(R.q.indexOf(n),1);if(!n)return;const fin=this.flights.filter(f=>f.water===(k==='water')&&(f.st==='final'||f.st==='roll'||f.st==='line'||f.st==='takeoff'));if(n.st==='cleared'){if(fin.every(f=>f.st==='roll'&&f.v<45||f.st==='takeoff'&&f.v>18)){out();n.st='final';n.s=0;n.t=0;n.v=n.vapp;n.vis=true;this.emit('change')}}
    else if(n.st==='hold'||n.st==='taxi'&&n.s>n.hold-30){if(!fin.length){out();n.st='line';this.emit('change')}}}
  ground(f){return f.st==='taxiin'||f.st==='push'||f.st==='taxi'||f.st==='hold'||f.st==='line'}
  // how far along its own path a would meet b
  sees(a,b){const d=hypot(b.x-a.x,b.z-a.z);if(d>330)return 0;const T=[[b.x,b.z]];if(b.st==='push'&&!b.water)T.push(b.B.at(b.B.L),b.B.at(b.B.L-44),[this.P.lx(b.stand.z),b.stand.z+12]);const P=a.st==='taxiin'||a.st==='roll'?a.A:a.st==='push'?a.B:a.C,w=a.water?19:AC[b.ac].size==='W'||AC[a.ac].size==='W'?44:30;for(let q=10;q<200;q+=12){if(a.s+q>P.L+6)break;const p=P.at(a.s+q);if(T.some(t=>hypot(p[0]-t[0],p[1]-t[1])<w))return q+w*.5}return 0}
  limit(f){let v=99;for(const o of this.flights)if(o!==f&&o.water===f.water&&this.ground(o)){const q=this.sees(f,o);if(q&&(o.st==='push'||!(this.sees(o,f)&&f.id<o.id)))v=min(v,max(0,(q-f.d.nose-o.d.tail-(f.water?14:26))*.25))}return v}
  bend(P,s){let a=0;for(const d of[6,24,42])a=max(a,abs(wrap(P.head(s+d+10)-P.head(s+d-10))));return a}
  move(f,dt){f.t+=dt;const go=(v,a=1.3)=>{f.v+=max(-2.6*dt,min(a*dt,v-f.v));f.v=max(0,f.v);f.s+=f.v*dt},put=(P,h)=>{const p=P.at(f.s);f.x=p[0];f.z=p[1];f.h=h};const fast=f.water?9:17,slow=f.water?6:8.5;let P;
    switch(f.st){
    case'final':P=f.A;{const sl=f.td-f.s;f.s+=f.v*dt;f.y=max(0,sl*.0524);f.pit=.045;if(sl<=0){f.st='roll';f.y=0;this.emit('touch',f)}put(P,P.head(f.s,3))}break;
    case'roll':P=f.A;{f.pit=max(0,f.pit-dt*.025);const r=f.ex-70-f.s;f.v=max(f.water?8:12,min(f.v,sqrt(144+2*f.dec*max(0,r))));f.s+=f.v*dt;put(P,P.head(f.s,f.s>f.ex-90?8:3));if(f.s>f.ex+(f.water?0:f.d.tail+12)){f.st='taxiin';this.emit('change')}}break;
    case'taxiin':P=f.A;{let v=this.bend(P,f.s)>.12?slow:fast;v=min(v,this.limit(f));const e=P.L-f.s;v=min(v,sqrt(max(0,.7*e))+.15);if(f.park==='now'){f.v=0;break}if(f.park&&!f.water&&e<abs(this.P.lx(f.stand.z)-f.cx)+8){f.park='now';f.v=0;this.emit('park',f);break}go(v);put(P,P.head(f.s,8));if(f.water&&e<26&&this.P.water.face==='quay')f.h+=wrap(f.stand.r-f.h)*(1-e/26);if(e<.3||f.t>400){f.st='stand';f.t=0;f.v=0;f.h=f.stand.r;f.x=f.cx;f.z=f.stand.z;const z=AC[f.ac].size;{const L=[...JOBS[f.cat]],r=Math.random();if(z==='W')L.push('water','toilet');if(r<.3)L.push('wash');else if(r<.42)L.push('tech');else if(r<.56&&TASKS.lift.s[z])L.push('lift');f.jobs=L.map(k=>({k,need:TASKS[k].s[z],st:0,p:0}))}this.emit('call',f);this.emit('change')}}break;
    case'stand':case'service':case'ready':f.clock=(f.clock||0)+dt;break;
    case'pushq':{f.clock+=dt;const lz=this.P.lx(f.stand.z),ok=!f.water&&this.flights.some(o=>o.st==='push'&&!o.water&&abs(o.stand.z-f.stand.z)<190)?false:f.water?this.flights.every(o=>o===f||!o.water||!this.ground(o)||hypot(o.x-f.x-30,o.z-f.z)>46):this.flights.every(o=>o===f||o.water||!this.ground(o)||(abs(o.x-lz)>75||o.z<f.stand.z-190||o.z>f.stand.z+(AC[f.ac].size==='W'?95:72))&&!(o.st==='taxiin'&&o.stand.z>f.stand.z-110&&o.z<f.stand.z+40&&o.A.L-o.s-abs(o.stand.z-f.stand.z)<520));if(ok){f.st='push';f.turn=f.clock;f.s=0;f.v=0;f.t=0;this.emit('change')}}break;
    case'push':P=f.B;go(min(f.water?1.8:3.2,sqrt(max(0,.5*(P.L-f.s)))+.15),.5);if(f.water){const q=P.at(f.s);f.x=q[0];f.z=q[1];f.h=f.stand.r+wrap(f.C.head(4,4)-f.stand.r)*min(1,f.s/P.L)}else put(P,P.head(f.s,8)+PI);if(f.s>=P.L-.35){f.pw=(f.pw||0)+dt;f.v=0;if(f.pw>(f.water?1:3)){f.st='taxi';f.s=0;f.t=0;f.stand.by=null;f.c.fl=0;f.c.next=CATS[f.cat].gap;if(f.c.done+1>=f.c.n)f.c.last=1;this.emit('change')}}break;
    case'taxi':case'hold':case'line':P=f.C;{let v=this.bend(P,f.s)>.12?slow:fast;v=min(v,this.limit(f));if(f.st!=='line'){const r=f.hold-f.s;v=min(v,sqrt(max(0,1.3*(r-1))));if(r<4&&f.st==='taxi'){f.st='hold';f.t=0;this.emit('call',f);this.emit('change')}}go(v,1.2);put(P,P.head(f.s,8));if(f.st==='line'&&f.s>=f.roll){f.st='takeoff';f.t=0;this.emit('change')}}break;
    case'takeoff':case'climb':P=f.C;go(f.st==='climb'?f.vr+26:f.vr+2,f.st==='climb'?1:f.water?2.3:3);if(f.st==='takeoff'&&f.v>=f.vr){f.st='climb';f.t=0;f.pit=0;this.pay(f);this.emit('change')}if(f.st==='climb'){f.pit=min(.2,f.pit+dt*.06);f.y+=max(0,f.pit-.05)*1.15*f.v*dt}put(P,P.head(f.s));if(f.st==='climb'&&f.t>34){this.flights.splice(this.flights.indexOf(f),1);f.vis=false;this.emit('gone',f);this.emit('change')}}}
}
