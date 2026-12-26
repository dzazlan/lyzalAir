// Terminal 2 (domestic) from the inside: arrivals, the concourse with its desks, check-in, security, gates 01 to 06 and the lounge upstairs,
// laid out after the airport's own map. Coordinates are those of the map's world (see terminals.js).
import {C,rect} from './terminal-one.js?v=10.15.0';
const G=.34,U=5.1,H=4.5;
export const ARRIVALS=[[-207.4,276],[-173.2,276],[-173.2,392.4],[-207.4,392.4]];
export const DEPARTURES=[[-302.4,401.6],[-229.8,401.6],[-229.8,393.4],[-197.9,393.4],[-197.9,399.8],[-170.2,399.8],[-170.2,455.6],[-188.6,455.6],[-188.6,441.6],[-302.4,441.6]];
export const DOM_DOORS={exit:334,apron:345,entry:[-271,-265,-259,-253],gates:[404.4,412.4,420.6,428.6,436.6,447.6]};
export function*planDom(k){
 // ================================================================ arrivals
 k.floor(ARRIVALS,G,C.floor,.3);k.tiles(ARRIVALS,G,0xa39d92);k.floor(ARRIVALS,G+6,C.white,.1,[],0xf2ead9);
 k.wall(-207.2,296,-173.4,296,G,6);k.wall(-207.2,350,-173.4,350,G,6);k.wave(0x1f9c97,-207.2,-203.4,296,350,G,1.1,20);
 [-196,-185.5].forEach((x,i)=>{k.box(C.steel,x-1.5,x-.5,G,G+.42,296.1,320);k.box(C.rubber,x-1.5,x-.5,G+.42,G+.46,296.1,320,false);k.box(C.steel,x+.5,x+1.5,G,G+.42,296.1,320);k.box(C.rubber,x+.5,x+1.5,G+.42,G+.46,296.1,320,false);k.box(C.steel,x-1.5,x+1.5,G,G+.42,320,321);k.box(C.rubber,x-1.5,x+1.5,G+.42,G+.46,320,321,false);k.box(C.white,x-.4,x+.4,G,G+.9,296.1,319.8);
  const cs=[C.red,C.sea,C.black,C.teal,C.orange,C.pink,C.navy,C.yellow];for(let j=0;j<10;j++)k.box(cs[(j+i*3)%8],x+(j%2?1:-1)-.24,x+(j%2?1:-1)+.24,G+.46,G+.72+.1*(j%3),298+j*2.1-.35,298+j*2.1+.35,false);
  k.box(C.black,x-.3,x+.3,G,G+4.2,321.6,322);k.sign('0'+(2-i),x,G+3.5,322.04,1.1,'s',3);k.hang('BAGGAGE CLAIM '+(2-i),x,G+3.9,324.5,4,['s','n'],0);for(const [a,b] of [[-2.4,304],[2.3,309],[-2.6,315]])k.people.push([x+a,G,b,a>0?-Math.PI/2:Math.PI/2]);
  k.act('dbag'+i,'TAKE YOUR SUITCASE',x,G,310,1e3,'You have your suitcase!\nThe exit is to the west',{box:[x-4,x+4,296,325]});});
 for(let i=0;i<6;i++)k.column(-203,300+i*9,G,G+6,.42);
 k.room(-178.4,-173.4,318,328,G,'','RESTROOMS',{h:H,door:'w'});k.room(-178.4,-173.4,328,333,G,'','BABY CARE',{h:H,door:'w'});k.room(-178.4,-173.4,333,341,G,'','RESTROOMS',{h:H,door:'w'});
 k.box(C.wood,-195,-189,G,G+1.05,348,348.7);k.sign('BAGGAGE SERVICE',-192,G+3,349.88,4,'n',2);k.hang('EXIT',-204.8,G+3.4,334,2.4,['e'],4);k.hang('ARRIVALS',-175.4,G+3.4,345,3,['e','w'],1);
 for(const z of [328,331,334])k.seatsX(-192,z,9,G,z===331?-1:1,C.teal);for(let x=-203;x<-176;x+=8)for(let z=300;z<348;z+=9)k.lamp(x,x+3,z,z+.3,G+5.85);k.act('dom-welcome','ASK FOR HELP',-192,G,346.4,3,'Welcome to Male!\nTake the exit to the shops and boats');
 // the row of small shops along its west side, open to the concourse
 for(const [a,b,t,c] of [[297,301,'POST OFFICE',C.navy],[301.4,305.4,'SIM CARDS',C.red],[305.8,309.8,'SIM CARDS',C.sea],[354,358,'BANK',C.navy],[358.4,361.4,'BANK',C.sea],[365,371,'ISLAND SHOP',C.teal],[371.4,376,'PHARMACY',C.leaf]]){const z=(a+b)/2;k.box(c,-208.2,-207.7,G+2.7,G+3.5,a,b,false);k.sign(t,-208.26,G+3.1,z,Math.min(3.4,(b-a)*.8),'w',0);k.box(C.white,-208.4,-207.7,G,G+1.05,a+.3,b-.3);k.box(C.dark,-207.75,-207.68,G+1.05,G+2.7,a,b,false);for(let q=0;q<3;q++)k.box([C.orange,C.sky,C.yellow][q],-207.98,-207.8,G+1.3+q*.42,G+1.55+q*.42,a+.6,b-.6,false);}
 k.act('dom-shop','BUY A POSTCARD',-210,G,368,3,'A postcard with a turtle!');for(const [z,t] of [[380,'PRAYER ROOM'],[384.4,'RESTROOMS'],[388.8,'RESTROOMS']]){k.box(C.teal,-207.72,-207.6,G,G+2.15,z-.55,z+.55,false);k.sign(t,-207.76,G+2.6,z,2.2,'w',2);}
 yield;
 // ================================================================ the concourse: desks of the islands and the travel shops, food
 const desk=(t,x,z,d,c)=>{const v=d==='e'||d==='w',s=d==='s'||d==='e'?1:-1;if(v){k.box(C.white,x-.3,x+.3,G,G+1.02,z-.7,z+.7);k.box(c,x-.34,x+.34,G+1.02,G+1.07,z-.74,z+.74,false);k.box(c,x-s*1.3-.05,x-s*1.3+.05,G,G+2.5,z-.74,z+.74);k.sign(t,x-s*1.3+s*.08,G+2.1,z,.7,d,3);}else{k.box(C.white,x-.7,x+.7,G,G+1.02,z-.3,z+.3);k.box(c,x-.74,x+.74,G+1.02,G+1.07,z-.34,z+.34,false);k.box(c,x-.74,x+.74,G,G+2.5,z-s*1.3-.05,z-s*1.3+.05);k.sign(t,x,G+2.1,z-s*1.3+s*.08,.7,d,3);}};
 const hue=[C.teal,C.sea,C.orange,C.leaf,C.pink,C.navy];let hi=0;const line=(L,a,b,x,z,dx,dz,d)=>{for(let i=a;i<=b;i++)desk(L+i,x+(i-a)*dx,z+(i-a)*dz,d,hue[hi++%6]);};
 line('B',1,9,-253,320,1.6,0,'s');line('C',1,9,-254,331,1.6,0,'n');line('C',10,18,-254,334,1.6,0,'s');line('D',1,11,-255.6,343.2,1.6,0,'n');line('D',12,22,-255.6,346.2,1.6,0,'s');line('E',1,10,-255,357.4,1.6,0,'n');line('E',11,20,-255,360.4,1.6,0,'s');line('A',1,10,-235,330,0,1.6,'e');line('A',11,19,-235,348,0,1.6,'e');
 for(const [t,x,z] of [['DESKS A',-235,328],['DESKS B',-246.6,320],['DESKS C',-247.6,332.5],['DESKS D',-247.6,344.7],['DESKS E',-247.8,358.9]])k.hang(t,x,G+3.3,z,2.6,['n','s'],0);
 for(const [i,x,z,t] of [[0,-251,326,'a boat trip'],[1,-248,338.4,'a diving day'],[2,-248,350.6,'an island picnic']])k.act('trip'+i,'BOOK '+t.toUpperCase().replace(/^AN? /,'A '),x,G,z,4,'You booked '+t+'!');
 [['PIZZA',-288,354.6,C.red,'ORDER A PIZZA','Pizza with extra cheese!'],['CHICKEN',-253,376,C.orange,'ORDER CHICKEN','Crispy chicken. Yum!'],['SNACKS',-245.4,376,C.leaf,'BUY A SNACK','Short eats: bajiya and gulha!'],['COFFEE',-237.8,376,C.navy,'BUY A HOT CHOCOLATE','Mmm! A hot chocolate'],['JUICE BAR',-230.2,376,C.pink,'BUY A JUICE','Fresh watermelon juice!']].forEach(([t,x,z,c,q,s],i)=>{const w=i?3.1:5;k.box(C.white,x-w,x+w,G,G+1.08,z-1.6,z-1);k.box(c,x-w,x+w,G+1.08,G+1.13,z-1.7,z-.9,false);k.box(C.white,x-w,x+w,G,G+3.4,z+1.7,z+1.85);k.box(c,x-w-.05,x+w+.05,G+2.75,G+3.5,z-1.75,z-1.55,false);for(const e of [-1,1])k.box(C.steel,x+e*w-.06,x+e*w+.06,G,G+3.4,z-1.7,z+1.8);k.sign(t,x,G+3.12,z-1.78,Math.min(3.2,w*1.2),'n',0);k.people.push([x+.6,G,z-.2,Math.PI]);k.act('dfood'+i,q,x,G,z-3,3.6,s);for(const e of [-1,1])k.table(x+e*2.2,z-4.6,G);});
 for(const z of [366.4,369.4])for(const x of [-262.6,-272])k.seatsX(x,z,9,G,z>368?1:-1,C.teal);for(const [x,z] of [[-258.4,326],[-258.4,352],[-232,358],[-264,374],[-286,374]])k.plant(x,z,G,1.25);k.box(C.white,-222.6,-219.4,G,G+1.05,377.6,378.4);k.hang('INFORMATION',-221,G+3,378,3,['n','s'],1);k.people.push([-221,G,379.2,Math.PI]);
 for(let i=0;i<14;i++)k.people.push([-256+((i*37)%26),G,[326.5,338.4,350.6,364.4][i%4]+(i%3)*.7,i]);
 yield;
 // ================================================================ departures: the way in, check-in hall
 k.floor(DEPARTURES,G,C.floor,.3);k.tiles(DEPARTURES,G,0xa39d92);
 // hall ceiling with bands of light, as in the big terminal
 k.floor(DEPARTURES,G+9.3,C.white,.1,[],0xe0bd8c);for(let i=0;i<9;i++){const x0=-296+i*12;const q=z=>[x0+2.6*Math.sin(z/7+i),G+9.1,z];for(let z=403;z<440;z+=3)k.bar(C.lamp,q(z),q(z+3),.45,.05,false);}
 k.wall(-276.4,401.8,-276.4,406.4,G,H);k.wall(-249.8,401.8,-249.8,406.4,G,H);k.box(C.white,-276.4,-249.8,G+3.4,G+4.2,406.2,406.5,false);k.sign('T2 DEPARTURES',-263,G+3.8,406.12,4.2,'n',0);k.sign('TERMINAL 2 · DOMESTIC',-263,G+6.6,401.38,9,'n',0);
 for(let i=0;i<4;i++){const x=DOM_DOORS.entry[i]+1.1;k.box(C.white,x+.9,x+1.15,G,G+2.3,403.6,404.4);k.box(C.white,x-1.15,x-.9,G,G+2.3,403.6,404.4);k.box(C.white,x-1.15,x+1.15,G+2.3,G+2.55,403.6,404.4,false);k.box(C.steel,x+1.6,x+2.4,G,G+.75,402.4,405.8);}
 k.room(-290,-276.6,401.9,405.6,G,'s','TICKETS',{h:3.4});for(const x of [-287.5,-283.4,-279.4]){k.box(C.white,x-1.5,x+1.5,G,G+1.05,404.9,405.5);k.people.push([x,G,404,0]);}k.act('ticket','BUY A TICKET',-283.4,G,407.4,6,'Your ticket to Maamigili. Now check in!');
 for(const [a,b,t] of [[-248,-242,'AIRPORT POLICE'],[-242,-236,'VISITOR PASS'],[-236,-230.4,'CASH DESK']]){k.box(C.teal,(a+b)/2-.55,(a+b)/2+.55,G,G+2.15,401.36,401.44,false);k.sign(t,(a+b)/2,G+2.6,401.3,2.6,'n',2);}
 k.room(-241.6,-236.4,404,409.4,G,'','',{h:3.4});k.sign('INFORMATION',-239,G+2.6,409.56,2.8,'s',1);
 let c0=0;for(const [a,n] of [[-285.6,10],[-268.8,9],[-250.6,9]])for(let i=0;i<n;i++){const x=a+i*1.55,num=28-c0++;k.box(C.white,x-.62,x+.36,G,G+1.05,434.4,435.1);k.box(C.teal,x-.66,x+.4,G+1.05,G+1.1,434.3,435.2,false);k.box(C.black,x-.4,x+.1,G+1.12,G+1.5,434.8,434.85,false);k.box(C.rubber,x+.42,x+.86,G,G+.32,434.2,436.6);k.box(C.black,x-.34,x+.34,G+2.95,G+3.5,434.55,434.62,false);k.sign(String(num).padStart(2,'0'),x,G+3.22,434.52,.62,'n',3);if(num%3===0)k.people.push([x-.1,G,435.7,Math.PI]);if(num%4===1)k.people.push([x,G,433.4,0],[x+.2,G,431.9,0]);}
 k.wall(-289,437.2,-232,437.2,G,6.2,C.oak);k.box(C.navy,-270,-250,G+4.4,G+5.6,437,437.08,false);k.sign('CHECK-IN 01 - 28',-260,G+5,436.95,6,'n',0);
 for(let x=-284;x<-238;x+=5)for(const z of [428,430])k.box(C.black,x-.04,x+.04,G,G+.95,z-.04,z+.04);for(let x=-284;x<-238;x+=5)k.box(C.sea,x-.02,x+.02,G+.88,G+.94,428,430);
 for(let i=0;i<8;i++){const z=409+i*3.2;k.box(C.white,-299.6,-298.9,G,G+1.05,z-1.1,z+.5);k.box(C.sea,-299.7,-298.8,G+1.05,G+1.1,z-1.15,z+.55,false);k.box(C.black,-300.6,-300.5,G+2.8,G+3.35,z-.6,z,false);k.sign(String(30+i),-300.45,G+3.07,z-.3,.62,'e',3);}
 for(let i=0;i<5;i++){const z=413+i*2.6;k.box(C.white,-292.3,-291.7,G,G+1.35,z-.3,z+.3);k.box(C.screen,-291.7,-291.67,G+.85,G+1.28,z-.24,z+.24,false);}k.hang('SELF CHECK-IN',-292,G+2.6,418.2,3,['e','w'],1);
 k.act('dcheckin','CHECK IN',-262,G,430,1e3,'',{box:[-291,-234,426,434],dom:1});k.act('dcheckin2','CHECK IN',-292,G,418,3.4,'',{dom:1});
 for(const z of [413,416.4])for(const x of [-262,-270])k.seatsX(x,z,9,G,z>415?1:-1);for(let x=-284;x<-232;x+=12.6)k.column(x,421.4,G,G+9.2,.5);for(const x of [-274,-246])k.plant(x,411.4,G,1.2);
 k.wall(-233.6,416,-233.6,437.2,G,6.2);k.room(-233.4,-219.2,416,434,G,'','',{h:H});k.wall(-229.6,401.6,-229.6,393.6,G,6.2);k.hang('SECURITY AND GATES →',-231,G+3.6,411,4.6,['w'],1);
 yield;
 // ================================================================ security, the waiting hall and the six gates
 k.wall(-218,393.6,-218,399,G,6.2);k.wall(-218,408.6,-218,416,G,6.2);k.wall(-218,416,-189.4,416,G,H);k.hang('SECURITY',-221,G+3.6,403.6,3.6,['w'],0);
 for(const z of [398.4,403.4,408.4]){k.box(C.steel,-213.4,-201,G,G+.75,z-.5,z+.5);k.box(C.rubber,-213.4,-201,G+.75,G+.78,z-.42,z+.42,false);k.box(C.white,-208.6,-205.6,G,G+1.75,z-.75,z+.75);k.box(C.sea,-208.7,-205.5,G+1.3,G+1.5,z-.76,z+.76,false);for(const q of [-211.6,-203.4])k.box(C.gray,q-.4,q+.4,G+.78,G+.9,z-.3,z+.3,false);
  for(const s of [1.5,2.75])k.box(C.white,-207.6,-206.8,G,G+2.25,z+s-.12,z+s+.12);k.box(C.white,-207.6,-206.8,G+2.25,G+2.5,z+1.4,z+2.85,false);k.people.push([-205.4,G,z+3.4,-Math.PI/2]);}
 k.act('dsecurity','PUT YOUR BAG ON THE BELT',-212,G,404,1e3,'Beep... all clear!\nGates 01 to 06 are ahead',{box:[-217.6,-208.8,394,414]});
 for(let q=0;q<3;q++){const x=-214.6+q*4.6;k.sign(['PRAYER ROOM','PRAYER ROOM','BABY CARE'][q],x,G+2.6,421.9,2.2,'s',2);k.box(C.teal,x-.5,x+.5,G,G+2.1,421.8,421.86,false);}k.wall(-217,421.7,-201,421.7,G,H);k.wall(-201,416,-201,421.7,G,H);k.wall(-217,416,-217,421.7,G,H);
 k.room(-213,-207,426,433.6,G,'','RESTROOMS',{h:H,door:'n'});
 for(const [a,b,t,c,q,s] of [[425.8,429,'COFFEE',C.navy,'BUY A WARM MILK','Warm milk with honey'],[429.6,433.4,'ICE CREAM',C.pink,'BUY ICE CREAM','Two scoops! Coconut and mango']]){const z=(a+b)/2;k.box(C.white,-206.8,-206.2,G,G+3.2,a,b);k.box(C.white,-204.9,-204.3,G,G+1.05,a,b);k.box(c,-204.4,-204.2,G+2.6,G+3.3,a,b,false);k.sign(t,-204.14,G+2.95,z,2.4,'e',0);k.act('gate-'+t,q,-202.8,G,z,2.6,s);k.people.push([-205.6,G,z,Math.PI/2]);}
 k.room(-206.6,-197,437.4,441.4,G,'n','GLORIOUS COFFEE',{h:H,floor:C.oak});k.box(C.wood,-205.6,-198,G,G+1.1,439,439.6);
 k.patch(C.carpet,-198,-187,421,436.6,G);for(const x of [-197,-193.6,-190.2])for(const z of [423,430])k.seats(x,z,8,G,x<-196?-1:1,C.teal);
 k.hang('GATES 01 - 06',-190.5,G+3.6,411,4,['w','e'],1);k.wall(-189.4,399.8,-189.4,405,G,H);
 DOM_DOORS.gates.forEach((z,i)=>{k.box(C.teal,-175.4,-174.4,G,G+1.1,z+1.8,z+3.6);k.box(C.white,-175.5,-174.3,G+1.1,G+1.16,z+1.7,z+3.7,false);k.people.push([-173.8,G,z+2.7,-Math.PI/2]);k.hang('GATE 0'+(i+1),-172,G+3.3,z,2.6,['w'],1);k.sign('GATE 0'+(i+1),-169.98,G+3.3,z,2.4,'e',1);if(i<5)k.box(C.steel,-184.6,-172.2,G,G+.95,z+4.3,z+4.36);for(const x of [-183,-180.6])k.seats(x,z-1.6,8,G,x<-182?-1:1);if(i%2)k.people.push([-182.95,G-.4,z,Math.PI/2],[-178,G,z+1,-1.4]);k.act('dgate'+i,'GO TO YOUR PLANE',-174.6,G,z,2.8,'',{gate:i});});
 for(let z=402;z<454;z+=6.4)k.lamp(-181,-174,z,z+.3,G+8.9);for(let x=-215;x<-190;x+=7)k.lamp(x,x+3.4,396,396.3,G+8.9);
 yield;
 // ================================================================ upstairs: the lounge
 const hole=rect(-218.8,-216.2,424,434.6);k.floor(rect(-219,-170.6,422.6,441.4),U,C.oak,.3,[hole]);k.stairs(-218.7,-216.3,434.4,424.2,G,U);k.hang('LOUNGE ↑ LEVEL 1',-215,G+3.2,435.4,2.8,['s','n'],1);k.act('stairs-info','',0,0,0,0,'');
 k.rails([rect(-219,-170.6,422.6,441.4)],U,1.3,(x,z)=>z>441.2);k.rails([hole],U,1.2,(x,z)=>z<424.3);k.glass(-188.6,441.3,-170.6,441.3,U,1.3);k.glass(-218.95,424.2,-218.95,434.5,G,U-G+1.2);k.patch(RUG,-212,-172,428,439,U);
 k.sign('MOONIMA LOUNGE',-200,U+2.9,441.4,5,'n',0);k.box(0x6b4630,-206,-198,U,U+1.08,438.6,439.4);k.box(C.white,-206.1,-197.9,U+1.08,U+1.14,438.5,439.5,false);for(let q=0;q<8;q++)k.box([C.orange,C.leaf,C.red,C.yellow][q%4],-205.4+q,-205.1+q,U+1.14,U+1.4,438.9,439.2,false);k.act('moonima','TAKE SOME FRUIT',-202,U,437,3.6,'A plate of papaya and banana!');
 for(let x=-192;x<-173;x+=5)for(const z of [426,434.4]){for(const [d,e] of [[0,1],[2.6,-1]]){k.box(SOFA,x-1,x+1,U+.1,U+.44,z+d-.42,z+d+.42);k.box(SOFA,x-1,x+1,U+.44,U+.88,z+d-e*.42-.1,z+d-e*.42+.1,false);}k.box(C.white,x-.5,x+.5,U,U+.38,z+1,z+1.6);}
 for(const [x,z] of [[-212,427],[-195,438],[-172,430]])k.plant(x,z,U,1);k.people.push([-201,U,440.2,Math.PI],[-187,U-.36,426.1,0]);
}
const RUG=0x8f8371,SOFA=0xd9ccb4;
