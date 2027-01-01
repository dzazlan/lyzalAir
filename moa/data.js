// The rules of the game as plain tables. Change numbers here; tool/bot.mjs plays them through.
// mdl: 3D model used, k: its scale. size: R regional, N narrow, V VIP ramp, W wide, P pontoon. rwy: metres needed. rng: nautical miles.
export const AIRCRAFT={
  DHC6:{name:'DHC-6 Twin Otter',cat:'sea',size:'P',mdl:'TwinOtter',rwy:0,rng:400,pax:15,mvr:900,xp:11,level:1,sp:60},
  DH82:{name:'Dash 8-200',cat:'dom',size:'R',mdl:'Dash8-200',rwy:950,rng:900,pax:37,mvr:1500,xp:15,level:1,sp:90},
  AT42:{name:'ATR 42-600',cat:'dom',size:'R',mdl:'ATR42-600',rwy:1000,rng:700,pax:48,mvr:1700,xp:17,level:1,sp:110},
  DH83:{name:'Dash 8-300',cat:'dom',size:'R',mdl:'Dash8-300',rwy:1100,rng:850,pax:50,mvr:1900,xp:18,level:3,sp:130},
  AT72:{name:'ATR 72-600',cat:'dom',size:'R',mdl:'ATR72-600',rwy:1150,rng:800,pax:72,mvr:2300,xp:21,level:6,sp:180},
  C560:{name:'Citation Latitude',cat:'vip',size:'V',mdl:'Legacy650',k:.72,rwy:1200,rng:2700,pax:8,mvr:5200,xp:20,level:6,sp:320},
  G650:{name:'Gulfstream G650',cat:'vip',size:'V',mdl:'Legacy650',k:1.14,rwy:1750,rng:7000,pax:14,mvr:8600,xp:27,level:7,sp:700},
  GL7T:{name:'Global 7500',cat:'vip',size:'V',mdl:'Legacy650',k:1.27,rwy:1750,rng:7700,pax:16,mvr:9800,xp:30,level:9,sp:850},
  A320:{name:'Airbus A320',cat:'intl',size:'N',mdl:'A320',rwy:1800,rng:3300,pax:152,mvr:6400,xp:42,level:6,sp:600},
  B738:{name:'Boeing 737-800',cat:'intl',size:'N',mdl:'B737-10',k:.9,rwy:1900,rng:3100,pax:180,mvr:6900,xp:45,level:7,sp:640},
  A321:{name:'Airbus A321',cat:'intl',size:'N',mdl:'A321',rwy:2000,rng:3500,pax:186,mvr:7400,xp:48,level:9,sp:720},
  B38M:{name:'Boeing 737 MAX 8',cat:'intl',size:'N',mdl:'B737-10',k:.902,rwy:1900,rng:3400,pax:166,mvr:7000,xp:46,level:8,sp:660},
  A332:{name:'Airbus A330-200',cat:'intl',size:'W',mdl:'A330-200',rwy:2400,rng:7200,pax:260,mvr:13500,xp:86,level:11,sp:1500},
  A333:{name:'Airbus A330-300',cat:'intl',size:'W',mdl:'A330-200',k:1.08,rwy:2400,rng:6300,pax:300,mvr:14200,xp:89,level:12,sp:1600},
  A339:{name:'Airbus A330-900',cat:'intl',size:'W',mdl:'A330-200',k:1.08,rwy:2400,rng:7200,pax:310,mvr:14600,xp:91,level:13,sp:1700},
  B789:{name:'Boeing 787-9',cat:'intl',size:'W',mdl:'A350-1000',k:.85,rwy:2400,rng:7600,pax:290,mvr:14800,xp:92,level:13,sp:1750},
  A359:{name:'Airbus A350-900',cat:'intl',size:'W',mdl:'A350-1000',k:.905,rwy:2500,rng:8300,pax:315,mvr:16000,xp:98,level:14,sp:1950},
  A35K:{name:'Airbus A350-1000',cat:'intl',size:'W',mdl:'A350-1000',rwy:2600,rng:8700,pax:350,mvr:17500,xp:104,level:16,sp:2200},
  B77W:{name:'Boeing 777-300ER',cat:'intl',size:'W',mdl:'A350-1000',k:1,rwy:3000,rng:7400,pax:360,mvr:18200,xp:108,level:16,sp:2300}};
export const CATS={sea:{name:'Seaplane',rounds:[5,6],gap:20,target:110},dom:{name:'Domestic',rounds:[3,4],gap:28,target:150},vip:{name:'Private jet',rounds:[1,2],gap:50,target:120},intl:{name:'International',rounds:[2,3],gap:45,target:260}};
// handling jobs: who does them, and seconds of work per size
export const TASKS={
  board:{name:'Passengers',res:'stairs',s:{P:13,R:24,N:42,W:66}},
  moor:{name:'Pontoon boarding',res:null,s:{P:12}},
  boat:{name:'Water taxi',res:'boat',s:{P:16}},
  bags:{name:'Baggage',res:'carts',s:{R:24,N:40,W:62}},
  fuel:{name:'Fuel',res:'fuel',s:{P:11,R:20,V:22,N:34,W:60}},
  cater:{name:'Catering',res:'cater',s:{V:18,N:30,W:46}},
  clean:{name:'Cleaning',res:null,s:{V:15,N:28,W:46}},
  cargo:{name:'Cargo',res:'loader',s:{N:30,W:58}},
  vip:{name:'VIP lounge',res:'lounge',s:{V:22}},
  water:{name:'Fresh water',res:null,s:{W:34}},toilet:{name:'Toilet service',res:null,s:{W:36}},
  // now and then
  lift:{name:'Wheelchair lift',res:null,s:{R:16,N:20,W:26}},tech:{name:'Technical check',res:null,s:{P:12,R:16,V:16,N:22,W:30}},
  wash:{name:'Wash',res:null,s:{P:14,R:20,V:18,N:28,W:40}}};
export const JOBS={sea:['moor','boat','fuel'],dom:['board','bags','fuel'],vip:['vip','cater','clean','fuel'],intl:['board','bags','cater','clean','cargo','fuel']};
// equipment an airport can own. start: how many it opens with
export const EQUIP={
  agents:{name:'Ramp agents',start:10,max:40,cost:1500,grow:1.15,step:2,note:'Every handling job needs one'},
  stairs:{name:'Stairs and boarding crew',start:2,max:12,cost:2000,grow:1.35,cats:['dom','intl']},
  carts:{name:'Baggage carts',start:2,max:12,cost:2000,grow:1.35,cats:['dom','intl']},
  fuel:{name:'Fuel bowsers',start:2,max:12,cost:2500,grow:1.35},
  boat:{name:'Water taxis',start:2,max:8,cost:2000,grow:1.35,cats:['sea']},
  cater:{name:'Catering trucks',start:2,max:9,cost:4000,grow:1.35,cats:['vip','intl']},
  loader:{name:'Cargo loaders',start:2,max:9,cost:5000,grow:1.35,cats:['intl']},
  lounge:{name:'VIP lounges',start:2,max:5,cost:8000,grow:1.5,cats:['vip']},
  skill:{name:'Crew training',start:0,max:5,cost:5000,grow:1.7,note:'Each step makes handling 10% faster'}};
export const STAND={P:{name:'Seaplane pontoon',cost:2500,grow:1.25,free:2},R:{name:'Regional stand',cost:4000,grow:1.3,free:3},V:{name:'VIP stand',cost:9000,grow:1.35,free:2},N:{name:'Narrowbody stand',cost:12000,grow:1.35,free:2},W:{name:'Widebody stand',cost:30000,grow:1.3,free:2}};
// helpers that do the clicking, for 10% less MVR on each flight they touch
export const STAFF={ramp:{name:'Ramp supervisor',does:'Sends crews as soon as an aircraft parks',level:1,cost:8000},ground:{name:'Ground controller',does:'Approves pushback when handling is done',level:1,cost:12000},tower:{name:'Tower controller',does:'Clears landings and take-offs in turn',level:1,cost:20000}};
export const AIRPORTS={
  FND:{name:'Funadhoo',atoll:'Shaviyani',lat:6.16,lon:73.29,level:1,sp:0,cats:['dom','sea'],tier:'Regional strip',max:800},
  HRF:{name:'Hoarafushi',atoll:'Haa Alifu',lat:6.98,lon:72.90,level:3,sp:30,cats:['dom','sea'],tier:'Regional strip',max:800},
  NMF:{name:'Maafaru',atoll:'Noonu',lat:5.82,lon:73.47,level:6,sp:90,cats:['dom','sea','vip','intl'],sizes:'RNVP',tier:'Tourism and charter hub',max:5200},
  IFU:{name:'Ifuru',atoll:'Raa',lat:5.71,lon:73.02,level:7,sp:120,cats:['dom','sea','vip'],tier:'Tourism and charter hub',max:2700},
  VAM:{name:'Villa Maamigili',atoll:'Alifu Dhaalu',lat:3.47,lon:72.84,level:8,sp:170,cats:['dom','sea','vip','intl'],sizes:'RNVP',tier:'Tourism and charter hub',max:5200},
  HAQ:{name:'Hanimaadhoo',atoll:'Haa Dhaalu',lat:6.75,lon:73.17,level:11,sp:420,cats:['dom','sea','vip','intl'],tier:'International gateway',max:5200},
  GAN:{name:'Gan',atoll:'Addu',lat:-.69,lon:73.16,level:12,sp:520,cats:['dom','sea','vip','intl'],tier:'International gateway',max:5200},
  MLE:{name:'Velana',atoll:'Hulhulé',lat:4.19,lon:73.53,level:16,sp:1400,cats:['dom','sea','vip','intl'],tier:'Main hub',max:9000}};
// places flights come from. k: d domestic field, s seaplane lagoon, c city
export const PLACES={MLE:['Malé',4.19,73.53,'d'],FND:['Funadhoo',6.16,73.29,'d'],HRF:['Hoarafushi',6.98,72.9,'d'],HAQ:['Hanimaadhoo',6.75,73.17,'d'],NMF:['Maafaru',5.82,73.47,'d'],IFU:['Ifuru',5.71,73.02,'d'],DRV:['Dharavandhoo',5.16,73.13,'d'],VAM:['Maamigili',3.47,72.84,'d'],DDD:['Dhaalu',2.67,72.89,'d'],KDO:['Kadhdhoo',1.86,73.52,'d'],GKK:['Kooddoo',.73,73.43,'d'],KDM:['Kaadedhdhoo',.49,73.0,'d'],FVM:['Fuvahmulah',-.31,73.43,'d'],HDK:['Kulhudhuffushi',6.63,73.07,'d'],LMV:['Madivaru',5.45,73.36,'d'],GAN:['Gan',-.69,73.16,'d'],
  BAA:['Baa lagoon',5.2,73.0,'s'],LHA:['Lhaviyani lagoon',5.35,73.45,'s'],RAA:['Raa lagoon',5.6,72.9,'s'],NOO:['Noonu lagoon',5.85,73.35,'s'],ARI:['Ari lagoon',3.85,72.8,'s'],SHA:['Shaviyani lagoon',6.3,73.2,'s'],HDH:['Haa lagoon',6.9,73.0,'s'],MEE:['Meemu lagoon',2.95,73.55,'s'],ADD:['Huvadhu lagoon',.5,73.3,'s'],
  TRV:['Trivandrum',8.48,76.92,'c'],COK:['Kochi',10.15,76.4,'c'],CMB:['Colombo',7.18,79.88,'c'],BLR:['Bengaluru',13.2,77.7,'c'],BOM:['Mumbai',19.09,72.87,'c'],DEL:['Delhi',28.57,77.1,'c'],DXB:['Dubai',25.25,55.36,'c'],DOH:['Doha',25.27,51.61,'c'],JED:['Jeddah',21.68,39.16,'c'],SIN:['Singapore',1.36,103.99,'c'],KUL:['Kuala Lumpur',2.74,101.7,'c'],IST:['Istanbul',41.26,28.74,'c'],MXP:['Milan',45.63,8.72,'c'],ZRH:['Zurich',47.46,8.55,'c'],CDG:['Paris',49.01,2.55,'c'],LHR:['London',51.47,-.45,'c'],PVG:['Shanghai',31.14,121.8,'c'],NRT:['Tokyo',35.77,140.39,'c'],JFK:['New York',40.64,-73.78,'c'],AUH:['Abu Dhabi',24.43,54.65,'c'],SHJ:['Sharjah',25.33,55.52,'c'],VIE:['Vienna',48.11,16.57,'c'],SVO:['Moscow',55.97,37.41,'c'],VKO:['Moscow Vnukovo',55.6,37.27,'c'],FRA:['Frankfurt',50.03,8.57,'c'],FCO:['Rome',41.8,12.25,'c'],VRN:['Verona',45.4,10.89,'c'],ORY:['Paris Orly',48.72,2.38,'c'],ALA:['Almaty',43.35,77.04,'c'],CIT:['Shymkent',42.36,69.48,'c'],TAS:['Tashkent',41.26,69.28,'c'],GYD:['Baku',40.47,50.05,'c'],DAC:['Dhaka',23.84,90.4,'c'],HYD:['Hyderabad',17.24,78.43,'c'],DMK:['Bangkok Don Mueang',13.91,100.61,'c'],BAH:['Bahrain',26.27,50.63,'c'],OTP:['Bucharest',44.57,26.1,'c'],SGN:['Ho Chi Minh City',10.82,106.65,'c'],HKG:['Hong Kong',22.31,113.91,'c'],TFU:['Chengdu',30.31,104.44,'c'],OVB:['Novosibirsk',55.01,82.65,'c']};
export const RULES={startMVR:60000,startSP:200,slots:l=>Math.min(10,5+(l>>1)),contractMax:10,xpPerContractLevel:.18,onTime:.15,vipSpeed:{mvr:.5,sp:.5},fleetMVR:1.5,staffCut:.10,
  xpFor:l=>Math.round((20+26*(l-1)+5*(l-1)**2)/5)*5,   // from level l to l+1
  spFor:nm=>Math.max(1,Math.round(nm/60)),                // distance and nothing else
  levelGift:l=>4000+2000*l};
export const nm=(a,b)=>{const r=Math.PI/180,q=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return Math.round(3440.1*2*Math.asin(Math.sqrt(q)))};
