// The weathers of the Maldives as numbers, and the nakaiy.
const D=Math.PI/180;
// cu: metres added to the radius of every small cloud (more: more and bigger), base and top (height of the tallest small cloud above its base) in m;
// tw: the same for towers (-9999 none), twt their height, anvil its reach, twr rain under them; st: closed layer 0 none, .5 broken, 1+ closed, stb base, stt thickness; rain: steady rain; sq: squall line; ci: high ice cloud
// from: where the wind comes from (rad), spd m/s, gust, turb (up and down, m/s); hs waves m, chop, swell (direction off the wind), foam; vis km, visr km in the rain, ha height of the haze km, alb share of light the haze swallows, fwd glow round the sun
// under: light left in the air under closed cloud, dim: light in the rain, flash: lightnings a minute, reach: how far clouds are drawn, m
const P={cu:0,base:620,top:1500,tw:-9999,twt:9500,anvil:5000,twr:0,st:0,stb:520,stt:500,rain:0,sq:0,ci:.26,from:60*D,spd:5,gust:.2,turb:.7,hs:.45,chop:.35,swell:.5,foam:.06,vis:42,visr:4,ha:1.25,alb:.03,fwd:.52,under:1,dim:.8,flash:0,reach:95000};
const p=o=>({...P,...o});
export const PRESETS={
 iruvai:p({cu:-150,base:680,top:900,ci:.22,from:50*D,spd:5.5,gust:.18,turb:.5,hs:.5,chop:.4,foam:.07,vis:58,ha:1.15}),
 fair:p({}),
 towers:p({cu:20,top:1700,tw:0,twr:1,twt:11000,anvil:8000,ci:.42,from:255*D,spd:6,gust:.3,turb:1,hs:.7,chop:.45,foam:.1,vis:40,flash:.5,reach:110000}),
 hulhangu:p({cu:230,base:450,top:1700,tw:-500,twr:.8,twt:7500,anvil:1,st:.66,stb:1900,stt:600,ci:.4,from:260*D,spd:10.5,gust:.45,turb:1.5,hs:1.7,chop:.75,swell:.25,foam:.55,vis:32,ha:1.4,under:.9,flash:.15}),
 squall:p({cu:-60,base:420,top:1200,tw:-9999,twt:10500,anvil:4000,twr:1,st:.35,stb:900,stt:400,sq:1,ci:.5,from:275*D,spd:12.5,gust:.5,turb:2.6,hs:2.1,chop:1,swell:.1,foam:.9,vis:60,visr:2.6,ha:1.5,under:.62,dim:.5,flash:9}),
 rain:p({cu:-200,base:360,top:900,st:1.35,stb:360,stt:1900,rain:.6,ci:0,from:250*D,spd:6.5,gust:.3,turb:.9,hs:.9,chop:.6,foam:.12,vis:16,visr:4.5,ha:1.6,under:.55,dim:.8,fwd:.3}),
 calm:p({cu:-120,base:640,top:1100,tw:-1300,twr:.6,twt:9000,anvil:4000,ci:.55,from:20*D,spd:1.1,gust:.1,turb:.35,hs:.1,chop:.02,swell:.2,foam:0,vis:48,ha:1.1})};

// the 27 nakaiy. name, first and last day, season, what it is known for, and the weathers that fit it (weights add up to 1). a, b: the same days as days of a common year.
// Dates agree in nakaiycam.app (after Nakaiy Nevi), maldivesroyalfamily.com, elysianmaldives.com, maldives.net.mv. Season: Hulhangu from Assidha to Dosha, as Nakaiy Nevi has it; some count only Kethi to Hey (6 May to 31 October) and call the rest the change of the monsoons.
const MD=[0,31,59,90,120,151,181,212,243,273,304,334],MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
const N=(name,d0,m0,d1,m1,season,note,wx)=>({name,from:`${d0} ${MN[m0-1]}`,to:`${d1} ${MN[m1-1]}`,season,note,a:MD[m0-1]+d0,b:MD[m1-1]+d1,wx:Object.entries(wx)}),I='Iruvai',H='Hulhangu';
export const NAKAIY=[
 N('Assidha',8,4,21,4,H,'Opens with a storm, then turns hot and dry. The winds begin to come from the west.',{fair:.35,calm:.35,squall:.12,towers:.18}),
 N('Burunu',22,4,5,5,H,'A blow and a storm at the start, quiet days after it.',{calm:.4,fair:.25,towers:.2,squall:.15}),
 N('Kethi',6,5,19,5,H,'Dark clouds and many showers: the south-west monsoon sets in.',{hulhangu:.4,rain:.3,towers:.2,squall:.1}),
 N('Roanu',20,5,2,6,H,'Storms, hard wind and high seas.',{hulhangu:.45,squall:.3,rain:.25}),
 N('Miyahelia',3,6,16,6,H,'Strong westerlies, rough water, storms.',{hulhangu:.55,squall:.25,rain:.2}),
 N('Adha',17,6,30,6,H,'South-west wind with light rain.',{hulhangu:.6,rain:.25,towers:.15}),
 N('Funoas',1,7,14,7,H,'Sudden gales over a rough sea.',{hulhangu:.45,squall:.4,rain:.15}),
 N('Fus',15,7,28,7,H,'Wet, under a closed sky.',{rain:.55,hulhangu:.35,towers:.1}),
 N('Ahuliha',29,7,10,8,H,'Storms grow rarer and calm days come between them.',{hulhangu:.35,fair:.3,towers:.25,calm:.1}),
 N('Maa',11,8,23,8,H,'Mostly quiet.',{fair:.45,towers:.25,calm:.15,hulhangu:.15}),
 N('Fura',24,8,6,9,H,'Dry for the most part, a shower here and there, light north-west wind.',{fair:.5,towers:.35,hulhangu:.15}),
 N('Uthura',7,9,20,9,H,'Fresh north-west wind and passing showers.',{hulhangu:.45,towers:.35,rain:.2}),
 N('Atha',21,9,3,10,H,'Clear and quiet as a rule, with single showers.',{fair:.5,towers:.3,calm:.2}),
 N('Hitha',4,10,17,10,H,'Light winds, single showers.',{towers:.4,fair:.35,calm:.25}),
 N('Hey',18,10,31,10,H,'Strong wind that may come from any side. Big tuna, good fishing.',{towers:.35,squall:.25,hulhangu:.3,fair:.1}),
 N('Viha',1,11,13,11,H,'Calm days between the monsoons.',{calm:.55,fair:.25,towers:.2}),
 N('Nora',14,11,26,11,H,'Light wind, sun and showers in turn, restless currents before the north-east monsoon.',{towers:.4,fair:.3,calm:.3}),
 N('Dosha',27,11,9,12,H,'A light wind from the north-east: the monsoon is about to change.',{fair:.45,calm:.25,towers:.3}),
 N('Mula',10,12,22,12,I,'The north-east monsoon begins with strong wind and rough seas.',{iruvai:.5,fair:.3,towers:.2}),
 N('Furahalha',23,12,5,1,I,'Strong north-easterlies raise the sea.',{iruvai:.6,fair:.3,towers:.1}),
 N('Uthurahalha',6,1,18,1,I,'Clear blue sky with a fresh wind.',{iruvai:.8,fair:.2}),
 N('Huvan',19,1,31,1,I,'Blue sky and a quiet sea.',{iruvai:.7,calm:.2,fair:.1}),
 N('Dhinasha',1,2,13,2,I,'Sun nearly every day, north-east wind, moderate sea.',{iruvai:.85,fair:.15}),
 N('Hiyaviha',14,2,26,2,I,'Hot days, hot nights, calm water.',{iruvai:.55,calm:.45}),
 N('Furabadhuruva',27,2,11,3,I,'Short sharp bursts of thunder and lightning.',{fair:.4,towers:.4,calm:.2}),
 N('Fasbadhuruva',12,3,25,3,I,'Clear as a rule. Thunder now is said to promise a good yam harvest.',{calm:.45,fair:.35,iruvai:.2}),
 N('Reyva',26,3,7,4,I,'The last dry days. A storm that does come can be a hard one.',{calm:.5,fair:.3,squall:.1,towers:.1})];
