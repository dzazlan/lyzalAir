// The seaplane terminal (Noovilu) from the inside: four floors round an open court, laid out after the airport's own map.
// Coordinates are those of the map's world (see terminals.js); the outside of the building is drawn there already.
import {C,rect} from './terminal-one.js?v=10.15.0';
export const SEA_LEVEL=[.46,5.52,9.82,14.12];
const [G,A,B,D]=SEA_LEVEL,COURT=rect(587.3,613.6,67.5,94),SW=rect(577,579.7,105.6,112.7),SE=rect(621.3,624,105.6,112.7);
export const SEA_OUT=[[558.1,38.1],[642.9,38.1],[642.9,121.9],[629.1,121.9],[629.1,113.1],[578.9,113.1],[578.9,121.9],[558.1,121.9]];
const TINT=[0xe6d7bd,0xc7dbd9,0xd9cfe0,0xd3dfc6,0xead1c6,0xcbd8e6],SOFA=[0xe9e2d3,0xb9a184,0xc9c2b6,0x9fb9b5,0xd8c4a4,0xb7c1cc],RUG=[0x8f8371,0x6f8f95,0xb39b7c,0x7f8a78,0x9a8f86,0x6d8791],DARKWOOD=0x6b4630;
const sofa=(k,x,z,y,c,f,l=1.9)=>{const b=f==='n'?-1:f==='s'?1:0,q=f==='w'?-1:f==='e'?1:0;   // f: where one looks when seated
 if(b){k.box(c,x-l/2,x+l/2,y+.1,y+.44,z-.42,z+.42);k.box(c,x-l/2,x+l/2,y+.44,y+.86,z-b*.42-.1,z-b*.42+.1,false);for(const s of [-1,1])k.box(c,x+s*l/2-.1,x+s*l/2+.1,y+.1,y+.62,z-.42,z+.42,false);}
 else{k.box(c,x-.42,x+.42,y+.1,y+.44,z-l/2,z+l/2);k.box(c,x-q*.42-.1,x-q*.42+.1,y+.44,y+.86,z-l/2,z+l/2,false);for(const s of [-1,1])k.box(c,x-.42,x+.42,y+.1,y+.62,z+s*l/2-.1,z+s*l/2+.1,false);}};
const slats=(k,x0,x1,z0,z1,y,h=2.5)=>{const l=Math.max(x1-x0,z1-z0),n=Math.round(l/.32),v=z1-z0>x1-x0;for(let i=0;i<=n;i++){const t=i/n*l,x=v?x0:x0+t,z=v?z0+t:z0;k.box(DARKWOOD,x-.05,x+.05,y,y+h,z-.05,z+.05,false);}k.box(DARKWOOD,x0-.07,x1+.07,y+h,y+h+.1,z0-.07,z1+.07,false);k.box(DARKWOOD,x0-.07,x1+.07,y,y+.12,z0-.07,z1+.07);};
/** one lounge: a glass front with a way in towards the corridor, windows and a door to the balcony, sofas, a bar */
function lounge(k,x0,x1,z0,z1,y,side,name,i,{bar=true,back=true}={}){
 const s=TINT[i%6],c=SOFA[i%6],mx=(x0+x1)/2,mz=(z0+z1)/2;k.patch(RUG[i%6],x0,x1,z0,z1,y);
 const front=side==='s'?[x0,z1,x1,z1]:side==='e'?[x1,z0,x1,z1]:[x0,z0,x0,z1],[a,b,d,e]=front,v=a===d,l=v?e-b:d-a,g=1.1,m=v?mz:mx;
 for(const [p,q] of [[v?b:a,m-g],[m+g,v?e:d]])v?k.glass(a,p,a,q,y,3):k.glass(p,b,q,b,y,3);
 const o=side==='s'?.09:side==='e'?.09:-.09;k.box(DARKWOOD,v?a-.12:a,v?a+.12:d,y+3,y+3.8,v?b:b-.12,v?e:b+.12,false);
 k.sign(name,v?a+o*1.5:m,y+3.4,v?m:b+.14,Math.min(3.4,l*.8),side,0);
 const u=side==='s'?z0+1.7:z1-1.4;
 if(bar){if(side==='s'){k.box(DARKWOOD,x0+1,Math.min(x1-1,x0+4.6),y,y+1.08,z1-3.2,z1-2.5);k.box(C.white,x0+.9,Math.min(x1-.9,x0+4.7),y+1.08,y+1.14,z1-3.3,z1-2.4,false);k.box(DARKWOOD,x0+.9,Math.min(x1-.9,x0+4.7),y+2.6,y+3.3,z1-3.3,z1-2.4,false);for(let q=0;q<4;q++)k.box([C.orange,C.leaf,C.red,C.yellow][q],x0+1.4+q*.7,x0+1.6+q*.7,y+1.14,y+1.36,z1-2.95,z1-2.75,false);}
  else{const w=side==='e'?x1-3.4:x0+2.7;k.box(DARKWOOD,w,w+.7,y,y+1.08,z0+.8,z0+3.6);k.box(C.white,w-.1,w+.8,y+1.08,y+1.14,z0+.7,z0+3.7,false);k.box(DARKWOOD,w-.1,w+.8,y+2.6,y+3.3,z0+.7,z0+3.7,false);for(let q=0;q<4;q++)k.box([C.orange,C.leaf,C.red,C.yellow][q],w+.25,w+.45,y+1.14,y+1.36,z0+1.1+q*.6,z0+1.3+q*.6,false);}}
 const zz=side==='s'?z1-4.6:z1-1.2,X0=side==='e'?x0+1.6:side==='w'?x0+4.6:x0+1.6,X1=side==='e'?x1-4.6:x1-1.6,nx=Math.max(1,Math.floor((X1-X0+.6)/4.1)),st=(X1-X0)/nx;
 for(let p=0;p<nx;p++)for(let z=z0+1.5,r=0;z+2.2<=zz;z+=4.3,r++){const x=X0+st*(p+.5);if(side==='s'&&Math.abs(x-mx)<1.2&&r===0)continue;sofa(k,x,z,y,c,'s');sofa(k,x,z+2.3,y,c,'n');k.box((p+r)%2?C.white:DARKWOOD,x-.5,x+.5,y,y+.38,z+.85,z+1.45);if((p*3+r+i)%4===0)k.people.push([x+.3,y-.36,z+.05,0]);}
 k.plant(side==='w'?x1-.8:x0+.7,z0+.8,y,.85);k.plant(side==='e'?x0+.7:x1-.8,z1-.8,y,.85);
 for(let q=x0+2;q<x1-1;q+=4.4)k.lamp(q-.12,q+.12,z0+1,z1-1,y+3.62);
}
export function*planSea(k){
 // ================================================================ ground floor: way in from the south, check-in 01 to 32, gates to the docks in the north
 k.floor(SEA_OUT.map(([x,z])=>[x,z]),G,0xcfc8bb,.05);k.tiles(SEA_OUT,G,0xb3aa9b);k.wave(0x1f9c97,590,600.5,95,113,G+.01,1.8,22,1);k.wave(0x1f9c97,633,636.4,42,80,G+.01,1.1,20);
 const H=4.2;
 // the closed parts: luggage in the west, workshops in the east
 for(const [a,b,c,d] of [[582.2,47.6,582.2,64.3],[561.4,43.4,582.2,43.4],[582.2,43.4,582.2,47.6],[582.2,64.3,582.2,67.3],[582.2,67.3,586,67.3],[586,67.3,586,95.2],[586,95.2,589.5,95.2],[589.5,95.2,589.5,100.4],[589.5,106.4,589.5,113],[614,66.6,614,82.4],[614,82.4,627.6,82.4],[627.6,82.4,627.6,84.2],[614.6,84.2,623,84.2],[614.6,84.2,614.6,93.2],[614.6,93.2,611.8,93.2],[611.8,93.2,611.8,100.4],[611.8,100.4,610.6,100.4],[610.6,100.4,610.6,108],[610.6,108,614.4,108],[614.4,108,614.4,113],[631.6,66.6,631.6,80],[631.6,80,640.4,80],[561.4,43.4,561.4,43.5]])k.wall(a,b,c,d,G,H);
 k.room(586.2,589.5,100.4,106.4,G,'','FIRST AID',{h:H,door:'e'});k.room(624,631.6,60,66.6,G,'','RESTROOMS',{h:H,door:'n'});k.wall(614,66.6,624,66.6,G,H);k.room(623,627.6,84.2,88,G,'','RESTROOMS',{h:H,door:'n'});
 k.box(C.wood,583,590,G,G+1.05,66.2,66.9);k.box(C.oak,582.3,590.2,G+2.9,G+3.6,66.7,67.2,false);k.sign('BAGGAGE STORAGE',586.4,G+3.25,67.24,3.2,'s',2);
 // the glass fronts: south with its doors, north towards the docks, east
 const front=(x0,x1,z,doors,n)=>{let c=x0;for(const d of doors){k.glass(c,z,d-1.4,z,G,3.6);k.box(C.red,d-1.55,d-1.4,G,G+3.6,z-.12,z+.12);k.box(C.red,d+1.4,d+1.55,G,G+3.6,z-.12,z+.12);k.box(C.navy,d-1.4,d+1.4,G+2.8,G+3.6,z-.1,z+.1,false);c=d+1.4;}k.glass(c,z,x1,z,G,3.6);k.box(C.white,x0,x1,G+3.6,G+4.3,z-.12,z+.12,false);};
 front(589.6,614.4,112.8,[594,601.6,609.2]);for(const d of [594,601.6,609.2]){k.sign('ENTRANCE',d,G+3.2,112.92,2.4,'s',1);k.sign('EXIT',d,G+3.2,112.68,1.8,'n',4);}k.sign('NOOVILU SEAPLANE TERMINAL',601.6,G+4.05,113.5,8,'s',0);
 front(561.4,640.4,41.3,[572,586,600.4,614,628]);[572,586,600.4,614,628].forEach((d,i)=>{k.sign('GATE '+(i+1),d,G+3.2,41.42,1.9,'s',1);k.sign('GATE '+(i+1),d,G+3.2,41.18,1.9,'n',1);k.act('dock'+i,'GO TO YOUR SEAPLANE',d,G,43.4,3.2,'',{fly:'sea'});});
 k.glass(640.3,41.3,640.3,80,G,3.6);k.wall(561.4,41.3,561.4,43.4,G,H);
 // check-in 01 to 32: three rows, two groups
 const row=(z,x,l,s)=>l.forEach((n,i)=>{const c=x+i*3.84*s+1.92*s;k.box(C.white,c-1.3,c+1.3,G,G+1.05,z,z+.7);k.box(C.teal,c-1.35,c+1.35,G+1.05,G+1.1,z-.05,z+.75,false);k.box(C.black,c-.3,c+.2,G+1.12,G+1.5,z+.2,z+.25,false);k.box(C.rubber,c+.9,c+1.6,G,G+.3,z+.1,z+2.4);k.box(C.oak,c-1.9,c+1.9,G,G+1.6,z-2.2,z-2.05);k.box(C.black,c-.03,c+.03,G+2.75,G+3.3,z-.2,z+.2,false);
  k.box(C.black,c-.32,c+.32,G+2.75,G+3.3,z+.3,z+.36,false);k.sign(String(n).padStart(2,'0'),c,G+3.02,z+.38,.62,'s',3);if((n*7)%3)k.people.push([c-.3,G,z-.7,0]);if((n*5)%4===0)k.people.push([c+.1,G,z+1.7,Math.PI]);});
 row(45.6,581.8,[26,25,24,23,22,21],1);row(45.6,608.3,[27,28,29,30,31,32],1);row(54.6,581.8,[10,9,8,6,4,2],1);row(54.6,608.3,[11,13,15,17,19,20],1);row(63,589.6,[7,5,3,1],1);row(63,608.3,[12,14,16,18],1);
 k.act('sea-checkin','CHECK IN FOR A SEAPLANE',601,G,56,1e3,'Your seaplane is ready!\nThe gates to the docks are at the back',{box:[583,632,46.2,66]});k.hang('CHECK-IN 01 - 32',606.4,G+3.6,68.4,4.4,['s'],0);k.hang('GATES TO THE DOCKS ↑',606.4,G+3.6,50,4.2,['s'],1);
 // the hall: planters, airline desks, moving stairs, lifts
 for(const [a,b] of [[76.6,83],[84.6,91.2]]){k.box(C.white,598.9,601.8,G,G+.55,a,b);k.box(C.soil,599.1,601.6,G+.55,G+.57,a+.2,b-.2,false);for(let z=a+1;z<b;z+=1.8)for(const x of [599.8,600.9]){k.plantAt?.(x,z);for(let i=0;i<6;i++){const u=i*1.05+z;k.bar(i%2?C.leaf:C.green,[x,G+.5,z],[x+Math.cos(u)*.8,G+1.5+.3*(i%3),z+Math.sin(u)*.8],.18,.05,false);}}}
 for(const [x,a,b,t,d] of [[589.5,85,93,'SEAPLANE DESK','e'],[612,84.8,88.4,'LYZAL AIR','w'],[612,89,92.6,'ISLAND FLIGHTS','w']]){k.box(C.white,x-.4,x+.4,G,G+1.05,a,b);k.box(C.red,x-.45,x+.45,G+1.05,G+1.1,a-.05,b+.05,false);const o=d==='e'?-2:1.6;k.box(C.navy,x+o,x+o+.12,G,G+3,a,b);k.sign(t,x+o+(d==='e'?.2:-.08),G+2.3,(a+b)/2,Math.min(4,(b-a)*.8),d,0);k.people.push([x+(d==='e'?-.9:.8),G,(a+b)/2,d==='e'?Math.PI/2:-Math.PI/2]);}
 for(const z of [97.4,100.6,103.8])for(const x of [592,604.2])k.seatsX(x,z,9,G,z===100.6?-1:1,C.teal);for(const [x,z] of [[593,70],[611.4,98],[596.4,109.8],[607,109.8]])k.plant(x,z,G,1.2);
 k.stairsX(600.3,588.7,70.5,71.8,G,A,.75);k.stairsX(600.3,588.7,72.5,73.7,G,A,-.75);k.hang('LOUNGES ↑ LEVELS 1 - 3',601.4,G+3.4,72,3.6,['e'],1);k.floor(rect(587.3,588.75,70.2,74),A,C.light,.28);
 for(let z=98;z<112;z+=4.6)for(const x of [594.5,601.6,608.7])k.lamp(x-1.4,x+1.4,z,z+.25,G+4.5);for(let z=43;z<66;z+=5.4)for(let x=585;x<638;x+=8)k.lamp(x,x+3,z,z+.25,G+4.5);
 for(const [x,z] of [[589,68.6],[612.2,68.6],[606.4,97],[596,97]])k.column(x,z,G,G+4.8,.45);
 yield;
 // ================================================================ three floors of lounges
 const names=[
  {n:[[561.2,605,'NEERI LOUNGE'],[605,614.3,'BAA ATOLL LOUNGE'],[614.3,623.8,'COCONUT LOUNGE'],[623.8,640.4,'ISLAND CAFE']],w:[[66.9,85.4,583.4,'VILU LOUNGE'],[85.4,104.2,577,'VILU LOUNGE']],e:['ARI ATOLL LOUNGE','LAGOON LOUNGE','SOUTH ARI LOUNGE','MANTA LOUNGE','PALM LOUNGE','CORAL LOUNGE']},
  {n:[[561.2,577,'SEAPLANE LOUNGE'],[577,586.3,'LILY LOUNGE'],[586.3,595.7,'REEF LOUNGE'],[595.7,605,'TURTLE LOUNGE'],[605,614.3,'SUNSET LOUNGE'],[614.3,623.8,'PEARL LOUNGE'],[623.8,640.4,'SUNRISE LOUNGE']],w:[[66.9,76,583.4,'DOLPHIN LOUNGE'],[76,85.4,583.4,'RASDHOO LOUNGE'],[85.4,94.8,577,'BREEZE LOUNGE'],[94.8,104.2,577,'SIX SHELLS LOUNGE']],e:['SAND BANK LOUNGE','STARFISH LOUNGE','INFINITY LOUNGE 1','INFINITY LOUNGE 2','INFINITY LOUNGE 3','RAA ATOLL LOUNGE']},
  {n:[[561.2,577,'SKY LOUNGE'],[577,586.3,'LHAVIYANI LOUNGE'],[586.3,595.7,'DHAALU LOUNGE'],[595.7,605,'NOONU LOUNGE'],[605,614.3,'KIHAA LOUNGE'],[614.3,623.8,'JOYFUL LOUNGE'],[623.8,640.4,'SAPPHIRE LOUNGE']],w:[[66.9,76,583.4,'COMFORT LOUNGE 1'],[76,85.4,583.4,'COMFORT LOUNGE 2'],[85.4,94.8,577,'WHALE SHARK LOUNGE'],[94.8,104.2,577,'PALM TREE LOUNGE']],e:['STAR LOUNGE','NORTH LOUNGE','NAUTILUS LOUNGE','VELA LOUNGE','OCEAN LOUNGE','HORIZON LOUNGE']}];
 for(let f=0;f<3;f++){const y=[A,B,D][f],N=names[f],up=[COURT,SW,SE];let i=f*2;
  k.floor(SEA_OUT,y,C.light,.3,f?up:[COURT],C.white);k.patch(0x1f9c97,583.5,584.3,66.9,85.3,y);k.patch(0x1f9c97,616.5,617.3,66.9,85.3,y);
  // the round of the balconies: a low rail outside, glass walls inside
  for(let q=0;q<8;q++){const a=SEA_OUT[q],b=SEA_OUT[(q+1)%8];k.glass(a[0]+(a[0]<600?.25:-.25),a[1]+(a[1]<80?.25:-.25),b[0]+(b[0]<600?.25:-.25),b[1]+(b[1]<80?.25:-.25),y,1.12);}
  const pane=(x,a,b)=>{const m=(a+b)/2;k.glass(x,a,x,m-.8,y,3.3);k.glass(x,m+.8,x,b,y,3.3);};
  for(const [a,b,n] of N.n){const m=(a+b)/2;k.glass(a,41.2,m-.8,41.2,y,3.3);k.glass(m+.8,41.2,b,41.2,y,3.3);if(n==='NEERI LOUNGE'){   // the big one, with a kiosk
    lounge(k,577.7,605,41.2,64.2,y,'s',n,i++);k.patch(RUG[0],561.2,577.7,41.2,47.4,y);k.wall(561.2,47.4,569.8,47.4,y,3.8);k.wall(569.8,47.4,569.8,57.4,y,3.8);k.room(569.8,577.6,57.4,62.4,y,'','RESTROOMS',{h:3.8,door:'n'});k.patch(RUG[0],569.8,577.7,47.4,57.4,y);k.box(C.oak,571,573,y,y+1.05,48.6,54.4);k.box(C.red,570.8,573.2,y+2.4,y+3.1,48.4,54.6,false);for(const z of [48.6,54.4])for(const x of [571.1,572.9])k.box(C.steel,x-.05,x+.05,y+1.05,y+2.4,z-.05,z+.05,false);k.sign('FOOD KIOSK',573.26,y+2.75,51.5,3,'e',5);for(const z of [49.4,52.6])k.table(575.4,z,y);for(const x of [564,567.4,571])sofa(k,x,44,y,SOFA[0],'n');k.act('kiosk','BUY A TUNA SANDWICH',574,y,51.5,3.4,'A tuna sandwich. Yum!');k.act('neeri','TAKE A COLD DRINK',580.6,y,60,4,'Cold coconut water!');}
   else lounge(k,a,b,41.2,(b>=640||a<562)?61.2:64.2,y,'s',n,i++);}
  for(let q=0;q<N.n.length-1;q++){const x=N.n[q][1];k.wall(x,41.2,x,64.2,y,3.8,TINT[(f*2+q)%6]);}
  if(f)k.wall(561.2,61.2,577,61.2,y,3.8);else k.wall(561.2,62.4,569.8,62.4,y,3.8);k.wall(630.8,61.2,640.4,61.2,y,3.8);k.wall(561.2,66.8,575.2,66.8,y,3.8);k.wall(625.4,66.8,640.4,66.8,y,3.8);if(f)k.wall(577,61.2,577,64.2,y,3.8);
  for(const [a,b,x,n] of N.w){lounge(k,561.2,x,a,b,y,'e',n,i++);pane(561.2,a,b);k.wall(561.2,b,583.4<=x&&b>85?583.4:x,b,y,3.8);}
  k.wall(577,85.4,583.4,85.4,y,3.8);
  const zs=[66.9,76,85.4,94.8,104.2,113.5,121.4];for(let q=0;q<6;q++){const a=zs[q],b=zs[q+1],x=q<2?617.4:q<4?624:625.6;lounge(k,x,640.4,a,b,y,'w',N.e[q],i++);pane(640.4,a,b);k.wall(q===1?617.4:x,b,640.4,b,y,3.8);}k.wall(625.6,104.2,625.6,104.3,y,3.8);
  for(const [a,b,q] of [[104.2,113.2,0],[113.2,121.4,1]]){lounge(k,561.2,q?574.8:575.4,a,b,y,'e',f===0&&!q?'VILU LOUNGE':['','STAFF','LAAMU LOUNGE'][f]||'QUIET LOUNGE',i++);pane(561.2,a,b);k.wall(561.2,b,575.2,b,y,3.8);}
  // the block south of the court, and the rail round the court
  k.wall(579.9,98,621.1,98,y,3.8);k.wall(579.9,98,579.9,112.9,y,3.8);k.wall(621.1,98,621.1,112.9,y,3.8);k.glass(575.4,113,579.9,113,y,3.3);k.glass(621.1,113,625.6,113,y,3.3);
  for(const z of f===2?[100,102.4,104.6,107]:[100,102.4]){k.box(C.teal,621.14,621.22,y,y+2.1,z-.5,z+.5,false);k.sign(z>104?'PRAYER ROOM':'RESTROOMS',621.26,y+2.6,z,1.9,'e',2);}
  for(let t=0;t<5;t++){const x=584+t*8;k.box(C.navy,x-1.2,x+1.2,y+1,y+2.4,97.86,97.92,false);k.sign(['WELCOME','LOUNGES','YOUR SEAPLANE','WILL BE CALLED','ENJOY MALDIVES'][t],x,y+1.7,97.82,2.2,'n',0);if(t%2)k.seatsX(x-2.4,96.9,8,y,-1,C.teal);}
  k.rails([COURT],y,1.2,(x,z)=>f===0&&x<587.5&&z>70.3&&z<73.9);
  for(const x of [587.3,611.2]){k.box(C.steel,x,x+2.4,G,y+3.4,76.6,76.7);k.box(C.steel,x,x+2.4,G,y+3.4,81.5,81.6);k.box(C.steel,x+1.1,x+1.2,G,y+3.4,76.7,81.5);const o=x<600?-.06:2.46;for(const z of [77.9,80.3])k.box(C.gray,x+o-.04,x+o+.04,y,y+2.3,z-.75,z+.75);k.hang('LIFT',x+(x<600?-.5:2.9),y+2.7,79.1,1.4,['n','s'],1);}
  yield;
 }
 for(const s of [SW,SE])k.well(s[0][0],s[1][0],s[0][1],s[2][1],[A,B,D]);
 for(const y of [B,D])for(const s of [SW,SE]){k.glass(s[0][0],s[2][1],s[1][0],s[2][1],y,1.2);k.glass(s[0][0]-.02,s[0][1],s[0][0]-.02,s[2][1],y,1.2);k.glass(s[1][0]+.02,s[0][1],s[1][0]+.02,s[2][1],y,1.2);}
 for(const s of [SW,SE])k.hang('STAIRS',(s[0][0]+s[1][0])/2,A+2.9,105.2,1.6,['n'],1);
 // the lifts: one button up, one down
 const L=[G,A,B,D];for(const x of [585.6,615.3])for(let f=0;f<4;f++){const X=f?x:x<600?591.4:609.6;if(f<3)k.act('up'+f+x,'LIFT UP TO LEVEL '+(f+1),X,L[f],79.1,2.6,'',{to:[x<600?585.8:615.1,L[f+1]+.05,79.1]});if(f)k.act('dn'+f+x,f>1?'LIFT DOWN TO LEVEL '+(f-1):'LIFT DOWN TO CHECK-IN',X,L[f],79.1,2.6,'',{to:[f>1?(x<600?585.8:615.1):x<600?591.6:609.4,L[f-1]+.05,79.1]});}
 for(const x of [589.8,611.1])k.hang('LIFT',x+(x<600?.8:-.8),G+2.8,79.1,1.4,['n','s'],1);
 // the roof over the last floor: a light ceiling, open above the court
 k.floor(SEA_OUT,D+4.02,C.white,.1,[rect(586.2,614.7,68,92)],0xf6e9d2);for(let x=588;x<614;x+=4.3)k.box(C.white,x-.12,x+.12,D+3.9,D+4.3,67.5,93,false);
}
