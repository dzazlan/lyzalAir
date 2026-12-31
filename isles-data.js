// Numbers shared by the ISLES module and its worker (no three.js in here).
export const TILE=10240,CELL=80,OCELL=320;
export const landY=sd=>sd<=0?0:1.7*(1-Math.exp(-sd/11)),bedY=(sd,depth)=>-Math.min(Math.max(depth,0),Math.max(0,-sd)*.14+Math.max(0,-sd-12)*.6);   // the same as in chart.js
// everything solid that stands somewhere, by number: name, natural width (x) and length (z, front towards -z), wall and roof height, roof (0 flat, 1 hip, 2 gable), distances where it changes from full to simple model and where the simple model ends (then the box takes over, if there is one)
const o=(name,w,l,hw,hr,roof,r0,r1,box=1)=>({name,w,l,hw,hr,roof,r0,r1,box});
export const OBJ=[
 o('water villa thatch',9,14,2.9,3.6,1,130,900),o('water villa pavilions',9.5,15,2.8,3.4,1,130,900),o('water villa shingle',9,14,2.9,2.6,1,130,900),o('water villa modern',9.5,14,3.3,.35,0,130,900),o('water villa gable',9,14,2.7,4.2,2,130,900),o('water villa round',10,13,2.8,4.3,1,130,900),
 o('beach villa thatch',9,12,2.8,3.4,1,110,700),o('beach villa shingle',9,12,2.8,2.6,1,110,700),o('beach villa modern',9,12,3.2,.35,0,110,700),o('beach villa gable',8.5,12,2.6,3.9,2,110,700),
 o('hall thatch',15,25,3.4,7.2,1,160,1100),o('hall shingle',15,25,3.6,4.6,1,160,1100),
 o('house gable',9,13,2.9,1.7,2,100,650),o('house hip',10,13,2.9,1.8,1,100,650),o('house flat',9,13,3.1,.5,0,100,650),o('shop',7,10,3.0,.9,2,90,600),
 o('block',14,24,3.1,.6,0,120,900),o('mosque',17,22,5.2,.8,0,180,1400),o('mosque small',12,16,4.2,1.6,1,150,1000),
 o('shed',13,20,4.6,1.6,2,120,800),o('tank',8,8,6,.6,0,120,900),o('hut thatch',6,6,2.4,2.7,1,110,700),o('canopy',8,12,3,.5,0,100,600),o('terminal',26,48,6,1.2,0,200,1600),
 // small things
 o('post',1,1,1,0,0,45,420,0),o('rail',1,2.4,1,0,0,60,320,0),o('lamp',1,1,1,0,0,60,420,0),o('rock a',2,2,1,0,0,90,750,0),o('rock b',2,2,1,0,0,90,750,0),o('loungers',3,3,2.6,0,0,80,520,0),
 o('dhoni',4.1,15.5,2.5,0,0,95,1900,0),o('speedboat',3.3,12.7,2.4,0,0,48,1600,0),o('safari boat',8.1,33.1,8.6,0,0,170,4200,0),o('fishing boat',6.4,25.7,5,0,0,130,2800,0),o('floodlight',1,1,1,0,0,80,900,0),
 // more villas, and what lies on their decks (isles-villa.js); from here on everything is a villa or belongs to one
 o('water villa tall',9,14,2.6,6.0,1,130,900),o('water villa curve',9.5,14,2.8,2.6,2,130,900),o('water villa two floors',9.5,15,5.75,2.7,1,130,900),o('water villa ring',13,14,3.1,.34,0,130,900),o('water villa cottage',8.5,13,2.7,2.5,2,130,900),o('beach villa two floors',9.5,14,5.75,2.7,1,110,700),
 o('set plain',9,14,1,0,0,80,520,0),o('set small pool',9,14,1,0,0,80,900,0),o('set long pool',9,14,1,0,0,80,900,0),o('net',9,14,1,0,0,80,420,0),o('slide',9,14,1,0,0,110,1100,0),o('guests a',9,14,1,0,0,45,150,0),o('guests b',9,14,1,0,0,45,150,0),o('rope',1,2.4,1,0,0,60,320,0),
 o('water villa tiered',9.5,14,2.7,3.6,1,130,900),o('water villa tent',9,14,2.6,3.9,1,130,900),o('water villa drum',12.5,13,3.2,.36,0,130,900),o('water villa twin',9.5,15,2.8,2.7,1,130,900),
 o('water villa two floors round',10,15,5.6,3.9,1,130,900),o('water villa two floors flat',9.5,15,6.1,.34,0,130,900),o('water villa two floors vault',9.5,15,5.3,2.3,2,130,900),o('water villa two floors gable',9.5,15,5.5,2.5,2,130,900),
 o('beach villa round',10,12,2.7,4.0,1,110,700),o('beach villa curve',9,12,2.6,2.5,2,110,700),
 o('hall flat',15,25,4.4,.5,0,160,1100),o('hall curve',15,25,3.4,5.4,2,160,1100),o('hall round',18,20,3.2,8.2,1,160,1100),
 o('set plain umbrella',9,14,1,0,0,80,520,0),o('set plain pergola',9,14,1,0,0,80,520,0),o('set plain daybed',9,14,1,0,0,80,520,0),o('set small pool umbrella',9,14,1,0,0,80,900,0),o('set small pool pergola',9,14,1,0,0,80,900,0),o('set small pool daybed',9,14,1,0,0,80,900,0),o('set long pool umbrella',9,14,1,0,0,80,900,0),o('set long pool pergola',9,14,1,0,0,80,900,0),o('set long pool daybed',9,14,1,0,0,80,900,0),
 // on the water by the villas (these three rock with the waves), and places everyone knows
 o('kayak',1,3.6,.5,0,0,45,300,0),o('swimmers',4,3,.3,0,0,40,170,0),o('paddle board',1,3.2,1.8,0,0,55,320,0),
 o('tavaru tower',14.5,14.5,21,0,0,260,4200,0),o('observatory',14,14,14,4.4,0,150,1500,0),o('water park',62,40,3,0,0,260,2600,0),o('slide low',9,14,1,0,0,110,900,0),
 // boats of Male and of the harbours (isles-boats.js, with the four above)
 o('ferry',5,20.7,3.3,0,0,110,2400,0),o('cargo',6.9,25,5,0,0,130,2800,0),o('ship',17,100.5,16,0,0,420,9500,0),o('landing',8.8,32.4,4,0,0,160,3200,0),o('safari plain',8.1,33.1,8.6,0,0,170,4200,0)];
// wood of decks and walks, linear light. 0: as the model has it
export const DECK=[[.34,.31,.275],[.41,.285,.185],[.35,.25,.17],[.28,.20,.145],[.35,.29,.23],[.39,.365,.33],[.30,.285,.27],[.20,.155,.125],[.47,.405,.32],[.54,.525,.49]];
export const ID=Object.fromEntries(OBJ.map((q,i)=>[q.name,i]));
// how boats are painted, linear light: hull, trim (stem, rail, stripe)
const W=[.72,.72,.70],NAVY=[.013,.027,.075],BLUE=[.022,.085,.24],SKY=[.22,.42,.56],TURQ=[.05,.31,.36],TEAK=[.23,.105,.045],GREEN=[.035,.20,.11],RED=[.36,.045,.035],GREY=[.33,.35,.37],CREAM=[.66,.61,.48],INK=[.012,.014,.02],AQUA=[.13,.50,.74];
export const PAINT={dhoni:[[W,NAVY],[W,TEAK],[NAVY,TEAK],[NAVY,W],[W,BLUE],[TURQ,W],[TEAK,TEAK],[BLUE,W],[CREAM,TEAK],[W,TURQ],[W,GREEN]],speedboat:[[W,NAVY],[W,GREY],[W,BLUE],[W,W],[W,TURQ],[W,RED],[NAVY,W],[W,NAVY]],'safari boat':[[W,NAVY],[W,W],[W,TEAK],[W,BLUE],[W,W],[W,TURQ],[W,GREY],[CREAM,TEAK]],'fishing boat':[[INK,AQUA],[INK,AQUA],[W,AQUA],[NAVY,AQUA],[BLUE,W],[INK,W],[W,TURQ],[INK,TURQ]],   // topsides, then belly and deck
 ferry:[[BLUE,SKY],[NAVY,SKY],[BLUE,W]],cargo:[[BLUE,W],[W,BLUE],[W,GREEN],[GREEN,W],[W,NAVY],[NAVY,W],[SKY,BLUE],[CREAM,RED],[W,RED]],ship:[[NAVY,[.70,.30,.04]],[[.27,.04,.03],W],[[.03,.035,.04],BLUE],[GREY,RED]],landing:[[BLUE,W],[GREY,W],[RED,W],[GREEN,W]]};PAINT['safari plain']=PAINT['safari boat'];
