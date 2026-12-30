// The wind over the atoll: which way it blows in each month, how strong a riding day is, and the calm behind islands.
export const KNOT=.514444;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Hanimaadhoo, the nearest weather station (6.75 N, just north of the atoll): the direction the wind came from most often, and its mean speed in mph.
// Maldives Meteorological Service in the Statistical Yearbook of Maldives, table 1.3: the years 2017, 2021, 2022 and 2025. VRB is no fixed direction.
const YEARS={
 2017:[['N',5],['E',5],['NNW',4],['WNW',5],['W',7],['W',7],['W',7],['W',8],['W',8],['W',7],['VRB',4],['E',5]],
 2021:[['E',5],['ENE',4],['E',5],['WSW',4],['W',9],['W',9],['W',9],['WNW',8],['W',8],['W',8],['W',7],['ENE',5]],
 2022:[['N',6],['N',5],['W',4],['WNW',4],['W',9],['WNW',7],['WNW',10],['W',9],['W',8],['W',8],['W',4],['W',6]],
 2025:[['E',7],['N',6],['NW',6],['W',5],['W',9],['W',9],['W',11],['W',10],['WNW',9],['W',9],['NW',5],['E',5]]};
const POINTS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
export const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
/** The swell that reaches the ocean side of the reef in a month: height (m) and where it comes from (compass degrees). An estimate from published wave climate, not a measurement at this atoll:
 *  south to south-east groundswell from the Southern Ocean is biggest in June to August; in the north-east monsoon the sea is smaller and from the east, India shading the far north. */
const PERIOD=[8,8,9,11,13,14,14,14,13,12,9,8];
const SWELL=[[1.1,95],[.9,100],[.9,115],[1.2,140],[1.5,155],[1.7,160],[1.7,160],[1.6,155],[1.4,150],[1.3,140],[1.0,110],[1.1,95]];
export const swellOf=m=>({m:SWELL[m][0],from:SWELL[m][1]*Math.PI/180,T:PERIOD[m]});
/** the sea of a day: the month's swell, a strong wind adding height, shortening it and turning it a little its own way. own: what was set by hand (m in metres, from in degrees, T in seconds) */
export const seaOf=(m,wind,own={})=>{const b=swellOf(m),over=Math.max(0,(wind.knots??0)-14),a=Math.min(.3,over*.02),x=Math.sin(b.from)*(1-a)+Math.sin(wind.from)*a,z=Math.cos(b.from)*(1-a)+Math.cos(wind.from)*a;
  return{m:own.m??b.m+over*.025,from:own.from!=null?own.from*Math.PI/180:Math.atan2(x,z),T:own.T??Math.max(6,b.T-over*.12)}};
/** what is normal in a month, in words: the wind at the station, the riding day the game makes of it, and the swell */
export const normalOf=m=>{const q=month(m),s=swellOf(m);return`Normal for ${MONTHS[m]}: wind from ${[...new Set(q.from.filter(p=>p!=='VRB'))].join(' or ')}, ${Math.round(q.mean)} knots on average day and night (a good riding day: about ${Math.round(q.mean+10.5)}). Swell ${s.m} m from the ${pointOf(s.from)} outside the reef (estimate).`};
/** the compass point of a heading in radians */
export const pointOf=h=>POINTS[Math.round((h/(2*Math.PI)*16+16)%16)%16];
/** How the lagoon is on such a day, for the card: the gusts give the word for the water. water: about how warm the sea is here in that month (C), a rough table, not a measurement */
const WATER=[28,28,29,30,30,29,29,29,28,29,29,28];
export const conditions=(day,m)=>({knots:Math.round(day.knots),low:Math.round(day.knots*(1-day.gust*.5)),high:Math.round(day.knots*(1+day.gust*.5)),point:pointOf(day.from),gusts:day.gust>.1,chop:day.knots<16.5?'Low':day.knots<21?'Medium':'High',water:WATER[m]});
export const STRENGTHS=['light','good','strong'];
/** what the four years say about a month (0 to 11): the directions, and the mean speed in knots over day and night */
export const month=m=>{const l=Object.values(YEARS).map(y=>y[m]);return{from:l.map(q=>q[0]),mean:l.reduce((a,q)=>a+q[1],0)/l.length*.868976}};
/** A day to ride on. The direction is that of one of the four years, give or take 12 degrees; a year that had it from the other side altogether (December 2022) is left out. Monthly means are far too light to ride in, nights and calms being in them,
 *  so a riding day is put 10.5 knots above the mean, 1.8 less when light (the biggest kite needs that much) and 6 more when strong: that step is a choice for the game, not a measurement. */
export function windDay(m,strength='good',rnd=Math.random){const q=month(m),at=p=>POINTS.indexOf(p)/8*Math.PI,all=q.from.filter(p=>p!=='VRB'),known=all.filter(p=>all.filter(o=>Math.abs(wrap(at(p)-at(o)))<1.8).length*2>=all.length),p=known[Math.floor(rnd()*known.length)];
  const knots=q.mean+10.5+(strength==='light'?-1.8:strength==='strong'?6:0)+(rnd()-.5)*1.5;
  // gust: the steady north-east trade against squally westerlies, as the sky's own seasons have it
  return{from:wrap(at(p)+(rnd()-.5)*24*Math.PI/180),knots,ms:knots*KNOT,gust:m<2||m===11?.24:m>3&&m<10?.36:.3,season:m<2||m===11?'North-east monsoon':m<4||m===10?'Between the monsoons':'South-west monsoon'}}
/** What is left of the wind behind land: 1 in the open, less within some 300 m downwind of trees. Bare sand is flat and takes none, and the thicker and wider the trees the more they take.
 *  at(X,Z) gives sd (above 0: land) and veg (0 bare, about .3 a few trees, 1 and more a wood). */
export function shelter(at,X,Z,from){const dx=Math.sin(from),dz=-Math.cos(from);let cut=0;
  for(const d of[12,30,55,85,120,165,220,290]){let thick=0,tall=0;
    // across the wind as well: one tree straight upwind is not a wood
    for(const side of[-18,0,18]){const g=at(X+dx*d-dz*side,Z+dz*d+dx*side);if(!(g.sd>2))continue;const t=Math.min(1,Math.max(0,(g.veg-.08)/.92));thick+=t/3;tall=Math.max(tall,t)}
    if(thick)cut=Math.max(cut,.62*thick*Math.exp(-d/((5+7*tall)*13)))}
  return 1-cut*.8}   // the kite flies above the trees and keeps some of its wind
/** Where to start for a wind: open water upwind and to both sides, and an island 120 to 250 m downwind. All round Funadhoo. */
export const LAGOONS={E:{X:-26330,Z:-218000},W:{X:-26550,Z:-219650},N:{X:-26650,Z:-218850}};
export const lagoonFor=from=>{const d=k=>Math.abs(wrap(from-{E:Math.PI/2,W:-Math.PI/2,N:0}[k]));return LAGOONS[Object.keys(LAGOONS).reduce((a,k)=>d(k)<d(a)?k:a)]};
