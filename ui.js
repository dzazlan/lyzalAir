// Everything the player reads and touches: start screen, map, instruments, arrival, logbook, pause, photos. Plain DOM over the picture; the canvas below keeps running.
// Words are in ui-words.js, the map in ui-map.js, lines over the world in ui-guide.js, stamps in ui-stamp.js. What is flown comes from ctx.m.fly (API-fly.md).
import {atlas,mapView} from './ui-map.js';import {page as helpPage,flight as helpFlight} from './ui-help.js';import {guide} from './ui-guide.js';import {trace,stamp} from './ui-stamp.js';import {HINT,AUTO,WARN,CRASH,LESSON,WEATHER,WEATHER_PICK,mirrored} from './ui-words.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),DEG=Math.PI/180,KT=.514444,FT=.3048,NM=1852,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// h('button.fly.big',{onclick(){}},'Fly'): one element with what is in it
const h=(tag,p,...kids)=>{if(p&&(p.nodeType||typeof p!=='object'||Array.isArray(p))){kids.unshift(p);p=null}const[t,...c]=tag.split('.'),e=document.createElement(t||'div');if(c.length)e.className=c.join(' ');
  for(const k in p||{}){const v=p[k];if(v===undefined||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='html')e.innerHTML=v;else e.setAttribute(k,v===true?'':v)}for(const q of kids.flat())if(q!==null&&q!==undefined&&q!==false)e.append(q);return e};
const svg=(d,o={})=>`<svg viewBox="0 0 24 24" width="${o.s||24}" height="${o.s||24}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON={pause:svg('<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.4"/>'),map:svg('<path d="M9 4.5 3.5 6.6v13L9 17.4l6 2.1 5.5-2.1v-13L15 6.6 9 4.5zM9 4.5v12.9M15 6.6v12.9"/>'),
  view:svg('<path d="M3.5 7.5a1.5 1.5 0 0 1 1.5-1.5h8.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5zM15 10.3l5.5-2.8v9L15 13.7"/>'),
  photo:svg('<path d="M4.5 7.5h3l1.5-2.5h6l1.5 2.5h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.7"/>'),
  close:svg('<path d="M6 6l12 12M18 6L6 18" stroke-width="2"/>'),find:svg('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',{s:20}),back:svg('<path d="M14.5 5.5 8 12l6.5 6.5" stroke-width="2"/>'),
  plus:svg('<path d="M12 6v12M6 12h12" stroke-width="2"/>'),minus:svg('<path d="M6 12h12" stroke-width="2"/>'),all:svg('<path d="M12 4v16M8.5 7.5 12 4l3.5 3.5M8.5 16.5 12 20l3.5-3.5"/>'),down:svg('<path d="M6 9.5l6 6 6-6" stroke-width="2"/>',{s:18}),
  swap:svg('<path d="M8 19V5M8 5 4.500 8.500M8 5l3.500 3.500M16 5v14M16 19l-3.500-3.500M16 19l3.500-3.500"/>'),help:svg('<circle cx="12" cy="12" r="8.500"/><path d="M9.600 9.700a2.500 2.500 0 1 1 3.600 2.250c-.8.4-1.200.95-1.200 1.750"/><path d="M12 16.600v.01" stroke-width="2.300"/>'),
  plane:'<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="M27.500 16c0-1-1.300-1.750-3.400-1.900l-4.300-.2L16.700 3.600h-2.300l1 10.100-6.300-.1-2-3.300H5.500l.9 5.700-.9 5.700h1.600l2-3.300 6.300-.1-1 10.100h2.300l3.100-10.300 4.300-.2c2.100-.150 3.400-.900 3.400-1.900z"/><path stroke="currentColor" stroke-width="1.500" stroke-linecap="round" d="M12 10.300h11M12 21.700h11"/></svg>',
  wind:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 21V6M12 3l-4.2 6.2M12 3l4.2 6.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'};

// ---------- what is kept between visits. version 1: {v,stamps:{code:{t,n,best,fpm,o}},last,flights,opt}
// only what is sound is taken over: a damaged entry must not cost the player the game, nor the other stamps
const KEY='kandu-v1',load=sites=>{const d={v:1,stamps:{},last:'VRMM',flights:0,lesson:false,opt:{km:true,units:'metric',level:'easy',sound:true,lane:true,names:true,quality:'auto',invertY:false,fps:false}};try{const j=JSON.parse(localStorage.getItem(KEY)||'null'),o=v=>v&&typeof v==='object'?v:{};if(j?.v===1){const s=o(j.stamps),p=o(j.opt),ok={units:/^(aviation|metric)$/,level:/^(easy|real)$/,quality:/^(auto|[0-3])$/};
    for(const c in s){const e=o(s[c]);if(+e.t>0&&sites.some(q=>q.code===c)){d.stamps[c]={...e,t:+e.t,n:+e.n||1,best:+e.best||0};if(!Array.isArray(e.o?.l))delete d.stamps[c].o}}for(const k in d.opt)if(typeof p[k]===typeof d.opt[k]&&(!ok[k]||ok[k].test(p[k]))&&(k!=='units'||p.km))d.opt[k]=p[k];   // km: knots used to be what one got without choosing, so an old note of them is no choice
   
    if(p.hints===false)d.opt.hints=false;d.lesson=j.lesson===true;d.flights=+j.flights||0;if(sites.some(q=>q.code===j.last))d.last=j.last}}catch(e){}return d};

// ---------- the sun over Velana. hour: local time, UTC+5
const sunAt=(day,hour)=>{const B=2*Math.PI*(day-81)/364,eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B),dec=23.44*DEG*Math.sin(2*Math.PI*(284+day)/365),lat=4.19*DEG,H=((hour-12)*15+(73.53-75)+eot/4)*DEG;return Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H))};
const crossing=(day,alt,a,b)=>{const s=Math.sign(sunAt(day,a)-alt);for(let i=0;i<30;i++){const m=(a+b)/2;if(Math.sign(sunAt(day,m)-alt)===s)a=m;else b=m}return(a+b)/2};
const partOf=(H,rise,set)=>H<rise-.05?'First light':H<rise+1?'Sunrise':H<11?'Morning':H<13.5?'Midday':H<set-1.4?'Afternoon':H<set-.35?'Late afternoon':H<set+.12?'Sunset':'Dusk';

export async function make(ctx){
  const save=load(ctx.sites),opt=save.opt,keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}};
  const fly=()=>ctx.m.fly,sky=()=>ctx.m.sky,snd=()=>ctx.m.sound,g=ctx.game,wx=ctx.wx,ac=ctx.ac;
  // the island is what a place is called here, the resort on it comes second. tag: the code without its prefix
  // search: without accents, and by what people call the atolls
  const plain=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),ALSO={Kaafu:'male atoll','Alifu Alifu':'north ari','Alifu Dhaalu':'south ari',Seenu:'addu','Gaafu Alifu':'huvadhoo'};
  const sites=ctx.sites;for(const s of sites){s.title=s.kind==='hub'?'Velana':s.island||s.name;s.short=s.title;s.tag=s.code.replace(/^VR-/,'');s.host=s.kind==='hub'?'International airport, Hulhulé':s.name.replace(/\s*\(.*\)/,'')===s.title?'':s.name;s.key=plain([s.title,s.name,s.island,s.atoll,ALSO[s.atoll],s.kind==='hub'&&'male',s.dv,...(s.codes||[])].join(' '))}
  const hub=sites.find(s=>s.kind==='hub')||sites[0],site=c=>sites.find(s=>s.code===c);
  const AT=[...new Set(sites.map(s=>s.atoll))].map((name,i)=>{const l=sites.filter(s=>s.atoll===name),X=l.reduce((a,s)=>a+s.X,0)/l.length,Z=l.reduce((a,s)=>a+s.Z,0)/l.length;return{name,l,X,Z,r:Math.max(4000,...l.map(s=>Math.hypot(s.X-X,s.Z-Z))),w:Math.max(3000,...l.map(s=>Math.abs(s.X-X)))}}).sort((a,b)=>a.Z-b.Z);AT.forEach((a,i)=>a.i=i);

  // ---------- numbers as the player wants them
  const air=()=>opt.units==='aviation',num=n=>Math.round(n).toLocaleString('en-US'),to=(v,s)=>Math.round(v/s)*s;
  const f={spd:(v,s=1)=>num(to(air()?v/KT:v*3.6,s))+(air()?'\u00a0kt':'\u00a0km/h'),alt:(v,s=1)=>air()?num(to(v/FT,s*(s>1?2:1)))+'\u00a0ft':num(to(v,s))+'\u00a0m',hdg:a=>String(Math.round(((a/DEG)%360+360)%360)||360).padStart(3,'0')+'°',
    dist:d=>{const v=d/(air()?NM:1000);return(v<9.95?v.toFixed(1):num(v))+(air()?'\u00a0nm':'\u00a0km')},clock:H=>{const m=Math.round(((H%24+24)%24)*60);return Math.floor(m/60)%24+':'+String(m%60).padStart(2,'0')},
    time:s=>{const m=Math.max(1,Math.round(s/60));return m<60?m+'\u00a0min':Math.floor(m/60)+'\u00a0h'+(m%60?'\u00a0'+m%60+'\u00a0min':'')},date:t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})};
  const far=(a,b)=>Math.hypot(a.X-b.X,a.Z-b.Z),dur=d=>d/72+330;   // cruise, plus taxi and approach

  // ---------- the trip being planned
  const T={from:site(save.last)||hub,to:null,wx:null,free:false};
  const near=()=>{const out=[];for(const s of sites.filter(s=>s!==T.from).map(s=>[far(s,T.from),s]).filter(q=>q[0]>14000&&q[0]<85000).sort((a,b)=>a[0]-b[0])){if(out.every(q=>far(q,s[1])>13000))out.push(s[1]);if(out.length>5)break}return out.length?out:sites.filter(s=>s!==T.from).sort((a,b)=>far(a,T.from)-far(b,T.from)).slice(0,5)};
  T.to=near().find(s=>!save.stamps[s.code])||near()[0];
  const now=new Date,fixed=/[?&]day=/.test(location.search);if(!fixed)wx.day=Math.round((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.UTC(now.getFullYear(),0,0))/864e5);

  const root=h('div.ui'),guideCv=h('canvas.guide',{'aria-hidden':true});document.body.append(guideCv,root);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&scr!=='flight'){e.preventDefault();back()}e.stopPropagation()});
  let scr='',prev='home',dev=matchMedia('(pointer:coarse)').matches?'touch':'keys',A=null;
  const wide=()=>innerWidth>=860&&innerHeight>=600;
  const btn=(cls,label,on,...kids)=>h('button.'+cls,{type:'button','data-ui':true,'aria-label':kids.length?label:undefined,title:kids.length&&typeof kids[0]!=='string'?label:undefined,onclick:e=>{snd()?.ui?.('tap');on(e)}},kids.length?kids:label);
  const ico=(cls,name,label,on)=>{const b=btn(cls+'.ic',label,on,'');b.innerHTML=ICON[name];return b};
  const dv=(s,c='dv')=>s?.dv?h('span.'+c,{lang:'dv',dir:'rtl'},s.dv):null;

  // =================== start screen
  const rib=h('canvas'),ribBtn=btn('rib','Open the map',()=>openMap('to'),rib);
  const fromBtn=btn('stop.a','Choose where to take off',()=>openMap('from'),''),toBtn=btn('stop.b','Choose where to land',()=>openMap('to'),''),leg=h('div.leg'),rail=h('i.rail'),swapB=ico('swap','swap','Fly it the other way round',()=>{if(T.free||!T.to)return;[T.from,T.to]=[T.to,T.from];drawHome();goSee()}),route=h('div.route',rail,fromBtn,leg,toBtn,swapB),flyBtn=btn('fly','Fly',()=>takeOff()),lesBtn=btn('quiet.les','Take the first lesson',()=>takeOff({lesson:true}));
  const whenBtn=btn('sum','Time and weather',()=>{home.classList.toggle('open');drawWhen();drawSun()},''),sunSvg=h('div.arc'),sunIn=h('input',{type:'range',min:5,max:19,step:.05,'aria-label':'Time of day','data-ui':true,oninput:()=>{setHour(+sunIn.value)}});
  const track=h('div.track',{'data-ui':true},sunSvg,sunIn),aim=e=>{const r=track.getBoundingClientRect();setHour(dawn+clamp((e.clientX-r.left-12)/(r.width-24),0,1)*(dusk-dawn))};
  // the sun follows the finger wherever on the sky it is put; the slider itself is there for keys and screen readers
  track.addEventListener('pointerdown',e=>{track.setPointerCapture?.(e.pointerId);track._on=e.pointerId;aim(e)});track.addEventListener('pointermove',e=>{if(track._on===e.pointerId)aim(e)});for(const n of['pointerup','pointercancel'])track.addEventListener(n,()=>track._on=null);
  const sunTxt=h('p.stxt'),wxRow=h('div.wxs',{role:'radiogroup','aria-label':'Weather'}),wxTxt=h('p.wtxt');
  const by=t=>h('a.by',{href:'https://claude.ai/u/apo',target:'_blank',rel:'noopener','data-ui':true,'aria-label':'Kandu was made by apo. More at claude.ai/u/apo'},t);
  const home=h('section.home',{'aria-label':'Start'},h('header',h('div.ttl',h('h1','Lyzal Air'),by('Built on Kandu by apo')),h('p','Fly a seaplane across the Maldives, from reef to reef.')),ribBtn,
    h('div.plan',route,whenBtn,h('div.when',h('div.sun',sunTxt,track),h('div.wx',wxRow,wxTxt)),h('div.go',flyBtn,lesBtn)),
    h('nav.more',btn('quiet.lg','Logbook',()=>show('log')),btn('quiet','Controls',()=>show('help')),btn('quiet','Settings',()=>show('set')),btn('quiet','Credits',()=>show('credits'))));
  const drawHome=()=>{const s=T.to,d=s?far(s,T.from):0;const where=q=>q===hub?q.host:(q.host?q.host+', ':'')+q.atoll+' atoll';
    fromBtn.replaceChildren(h('small','Take off from'),h('b',T.from.title),h('span.hs',where(T.from)));fromBtn.setAttribute('aria-label',`Take off from ${T.from.title}. Choose another place`);
    toBtn.replaceChildren(...(T.free?[h('small','Then fly'),h('b.long','Wherever you like')]:[h('small','Land at'),h('b',{class:s.title.length>13?'long':''},s.title),dv(s)||'',h('span.hs',where(s))]));toBtn.setAttribute('aria-label',T.free?'Fly wherever you like. Choose a place to land':`Land at ${s.title}. Choose another place`);
    leg.replaceChildren(h('span',T.free?'':f.dist(d)+', about '+f.time(dur(d))),h('div.ln',h('i'),h('em',{html:ICON.plane}),h('i')));rail.innerHTML=ICON.plane;swapB.hidden=T.free;route.classList.toggle('free',T.free);layRoute();
    lesBtn.hidden=save.lesson;home.querySelector('.lg').textContent='Logbook '+Object.keys(save.stamps).filter(c=>c!==hub.code).length+'/'+(sites.length-1);drawRib();drawWhen()};
  // the dotted line runs from the middle of one name to the middle of the other, however they wrap
  const layRoute=()=>{const y=e=>{const b=e.querySelector('b');if(!b)return 0;const r=b.getBoundingClientRect();return r.top+parseFloat(getComputedStyle(b).lineHeight)/2-route.getBoundingClientRect().top};if(scr!=='home')return;const a=y(fromBtn),b=y(toBtn);route.style.setProperty('--y0',a.toFixed(1)+'px');route.style.setProperty('--y1',b.toFixed(1)+'px')};
  // the picture behind follows to where the trip starts, and the chart there is loaded before one boards
  let seeing=0;const goSee=()=>{clearTimeout(seeing);seeing=setTimeout(()=>{if(scr==='home'&&g.phase==='menu')fly()?.menu?.({site:T.from})},650)};
  // the whole country at the edge of the screen, with the trip on it
  const drawRib=()=>{if(!A||scr!=='home')return;const r=ribBtn.getBoundingClientRect();if(!r.width)return;const k=Math.min(devicePixelRatio||1,3),x=rib.getContext('2d');rib.width=r.width*k;rib.height=r.height*k;const I=A.info,s=Math.min(r.height/(I.h*I.mpp),r.width/1.32e5),X0=-36000-r.width/2/s,Z0=I.Z0+I.h*I.mpp/2-r.height/2/s;A.draw(x,r.width,r.height,X0,Z0,s,k);
    const P=q=>[(q.X-X0)*s,(q.Z-Z0)*s];x.fillStyle='#fff';for(const q of sites){const p=P(q);x.globalAlpha=save.stamps[q.code]?1:.62;x.beginPath();x.arc(p[0],p[1],save.stamps[q.code]?2:1.15,0,7);x.fill()}x.globalAlpha=1;
    const a=P(T.from),b=P(T.to);x.lineCap='round';if(!T.free){x.strokeStyle='#ff6b52';x.lineWidth=2;x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();x.fillStyle='#ff6b52';x.strokeStyle='#fff';x.lineWidth=1.5;x.beginPath();x.arc(...b,4,0,7);x.fill();x.stroke()}x.fillStyle='#fff';x.beginPath();x.arc(...a,3,0,7);x.fill()};
  // ---------- time of day: the sun on its true path
  let rise=6,set=18,dawn=5.6,dusk=18.4;const days=()=>{rise=crossing(wx.day,-.0145,0,12);set=crossing(wx.day,-.0145,12,24);dawn=crossing(wx.day,-6*DEG,0,12);dusk=crossing(wx.day,-6*DEG,12,24);sunIn.min=dawn.toFixed(2);sunIn.max=dusk.toFixed(2)};days();
  const setHour=H=>{wx.hour=clamp(H,dawn,dusk);drawWhen();drawSun()};
  const drawSun=()=>{const w=sunSvg.clientWidth||300,H=sunSvg.clientHeight||64,b=H-15,top=9,px=q=>12+(q-dawn)/(dusk-dawn)*(w-24),mx=sunAt(wx.day,12.1),py=q=>b-Math.sin(sunAt(wx.day,q))/Math.sin(mx)*(b-top);let d='';for(let i=0;i<=48;i++){const q=dawn+(dusk-dawn)*i/48;d+=(i?'L':'M')+px(q).toFixed(1)+' '+py(q).toFixed(1)}const X=px(wx.hour),Y=py(wx.hour);
    sunSvg.innerHTML=`<svg width="${w}" height="${H}" aria-hidden="true"><defs><clipPath id="up"><rect width="${w}" height="${b}"/></clipPath><clipPath id="dn"><rect y="${b}" width="${w}" height="${H}"/></clipPath></defs><path d="M0 ${b}H${w}" stroke="#fff" stroke-opacity=".45"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.6" stroke-opacity=".85" clip-path="url(#up)"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.6" stroke-opacity=".4" stroke-dasharray="1 5" stroke-linecap="round" clip-path="url(#dn)"/><circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="9" fill="${wx.hour<rise||wx.hour>set?'#8fb3c4':'#fff'}"/></svg>`};
  // ---------- weather: what the season brings today, or one of the presets of sky.js
  const season=()=>{try{return sky()?.nakaiy?.(wx.day)||null}catch(e){return null}};
  // golden is only an hour, and the sun has its own control
  const presets=()=>{const l=sky()?.presets||['calm','fair'],o=Object.keys(WEATHER);return l.filter(id=>id!=='golden').sort((a,b)=>(o.indexOf(a)+99)%99-(o.indexOf(b)+99)%99).map(id=>({id,name:WEATHER[id]?.[0]||id[0].toUpperCase()+id.slice(1),text:WEATHER[id]?.[1]||''}))};
  const presetOf=id=>{try{return id==='today'?sky()?.forDay?.(wx.day)||'fair':id||'fair'}catch(e){return'fair'}};
  const setWx=id=>{T.wx=id;const p=presetOf(id);try{sky()?.set?sky().set(p):wx.preset=p}catch(e){console.warn('weather',e)}drawWhen()};
  const wxNow=()=>{const s=season();if(T.wx==='today'&&s)return{name:'Today, '+s.name,text:`${s.name} nakaiy${s.from?`, ${s.from} to ${s.to}`:''}. ${s.note||''}`.trim()};return presets().find(p=>p.id===T.wx)||{name:WEATHER.fair[0],text:WEATHER.fair[1]}};
  const drawWhen=()=>{const w=wxNow(),part=partOf(wx.hour,rise,set);sunIn.value=wx.hour;sunTxt.replaceChildren(h('b',f.clock(wx.hour)),' '+part,h('span','Sun up '+f.clock(rise)+', down '+f.clock(set)));wxTxt.textContent=w.text;whenBtn.replaceChildren(...(home.classList.contains('open')?[h('span',h('b','Time and weather'))]:[h('span',h('b',f.clock(wx.hour)),' '+part.toLowerCase()),h('span',w.name)]),h('i',{html:ICON.down}));
    const l=[...(season()?[{id:'today',name:'Today'}]:[{id:'fair',name:WEATHER.fair[0]}]),...presets().filter(p=>WEATHER_PICK.includes(p.id))];if(wxRow.childElementCount!==l.length)wxRow.replaceChildren(...l.map(p=>h('button.wxb',{type:'button','data-ui':true,role:'radio',id:'wx-'+p.id,onclick:()=>{snd()?.ui?.('tap');setWx(p.id)}},p.name)));for(const p of l){const e=wxRow.querySelector('#wx-'+p.id);e?.setAttribute('aria-checked',p.id===T.wx)}};

  // =================== map
  const mapCv=h('canvas',{tabindex:0,'aria-label':'Map of the Maldives. Drag to move, pinch or scroll to zoom.','data-ui':true}),find=h('input',{type:'search',placeholder:'Search places',autocomplete:'off',autocapitalize:'off',spellcheck:'false',enterkeyhint:'search','aria-label':'Search places','data-ui':true,oninput:()=>drawList(),onfocus:()=>map.classList.add('typing')});
  const atSel=h('select',{'aria-label':'Atoll','data-ui':true,onchange:()=>{map.classList.remove('typing');drawList();const a=AT.find(a=>a.name===atSel.value);a?M.go(a.X,a.Z,Math.min(innerWidth,innerHeight)*.4/Math.max(9000,a.r),900):M.all()}},h('option',{value:''},'All atolls'),AT.map(a=>h('option',{value:a.name},`${a.name} (${a.l.length})`)));
  const list=h('div.list',{'data-ui':true}),ends=h('div.ends',{role:'tablist'}),place=h('div.place'),sheet=h('div.sheet',{'data-ui':true},ends,h('div.find',h('label',{html:ICON.find},''),find,h('div.sel',atSel,h('i',{html:ICON.down}))),list,place);
  const map=h('section.map',{'aria-label':'Map'},mapCv,sheet,h('div.zoom',ico('z','plus','Zoom in',()=>M.zoomBy(2)),ico('z','minus','Zoom out',()=>M.zoomBy(.5)),ico('z','all','Whole country',()=>M.all())),ico('x','close','Close the map',()=>back()));
  let end='to',sel=null,M={open(){},close(){},size(){},go(){},all(){},fit(){},kick(){},zoomBy(){}};
  const pad=()=>{if(map.dataset.mode==='flight')return{t:70,r:10,b:20,l:10};const r=sheet.getBoundingClientRect();return innerWidth>innerHeight*1.02?{t:10,r:60,b:10,l:r.width+10}:{t:64,r:8,b:innerHeight-r.top+6,l:8}};
  const openMap=(e,mode='plan')=>{end=e;sel=null;map.dataset.mode=mode;map.classList.remove('typing');find.value='';atSel.value='';show('map');drawEnds();drawList();drawPlace();frameMap()};
  const frameMap=()=>{M.open();if(map.dataset.mode==='flight')M.fit([{X:ac.X,Z:ac.Z},g.to||g.from||hub],0,.02);else if(T.free||!T.to)M.all(0);else M.fit([T.from,T.to],0)};
  const drawEnds=()=>ends.replaceChildren(...['from','to'].map(k=>{const b=btn('end','Choose where '+(k==='from'?'to start':'to land'),()=>{end=k;sel=null;drawEnds();drawList();drawPlace()},h('small',k==='from'?'From':'To'),h('span',k==='to'&&T.free?'Anywhere':T[k].title));b.setAttribute('role','tab');b.setAttribute('aria-selected',end===k);return b}));
  const row=s=>{const o=end==='to'?T.from:null,d=o?far(s,o):0,st=save.stamps[s.code],b=btn('row',s.title,()=>pick(s),h('span.n',s.title,st?h('i.got',{title:'Stamp earned'}):null),dv(s)||h('span'),h('span.s',(s.host?s.host+', ':'')+s.atoll),h('span.d',o&&s!==o?f.dist(d)+', '+f.time(dur(d)):''));b.classList.toggle('on',T[end]===s&&!(end==='to'&&T.free));return b};
  const match=s=>(!atSel.value||s.atoll===atSel.value)&&plain(find.value).split(/\s+/).every(w=>s.key.includes(w));
  const drawList=()=>{const q=find.value.trim()||atSel.value,o=T.from,l=sites.filter(s=>match(s)&&!(end==='to'&&s===o)).sort((a,b)=>end==='to'?far(a,o)-far(b,o):a.kind==='hub'?-1:b.kind==='hub'?1:a.Z-b.Z),kids=[];
    if(!q&&end==='to'){kids.push(btn('row.free','Fly without a destination',()=>{T.free=true;snd()?.ui?.('pick');show('home')},h('span.n','Just fly'),h('span'),h('span.s',`From ${o.title} to wherever you like`),h('span.d','')),h('h3',Object.keys(save.stamps).length?'Good next trips':'Good first trips'),...near().map(row),h('h3','Everywhere, nearest first'))}
    kids.push(...l.map(row));if(!l.length)kids.push(h('p.none','No place by that name. Try the island, the resort or the three-letter code.'));list.replaceChildren(...kids);list.scrollTop=0;M.kick()};
  const pick=s=>{sel=s;map.classList.remove('typing');document.activeElement?.blur?.();drawPlace();snd()?.ui?.('tap');requestAnimationFrame(()=>end==='to'?s.kind==='hub'||far(s,T.from)<1?M.go(s.X,s.Z,.02,900):M.go(s.X,s.Z,.055,1100):M.go(s.X,s.Z,.055,1100))};
  const drawPlace=()=>{map.classList.toggle('picked',!!sel);if(!sel){place.replaceChildren();return}const s=sel,d=far(s,T.from),st=save.stamps[s.code],k=['','Hub','Fuel'][0];
    place.replaceChildren(h('div.pt',h('div',h('h2',s.title),h('p',(s.host?s.host+', ':'')+s.atoll+' atoll')),dv(s)),h('p.fact',(end==='to'&&s!==T.from?`${f.dist(d)}, about ${f.time(dur(d))}. `:'')+`Code ${s.tag}. `+(s.fuel?'Fuel here. ':'')+(st?.best?`Your best landing ${st.best} of 100.`:'')),
      h('div.go',btn('fly',end==='to'?'Fly here':'Start here',()=>{if(end==='to'){if(s===T.from){T.from=T.to!==s?T.to:hub}T.to=s;T.free=false}else{if(s===T.to)T.to=T.from;T.from=s;if(T.to===s)T.to=near()[0]}snd()?.ui?.('pick');const moved=end==='from';show('home');if(moved)goSee()}),btn('quiet','Back to the list',()=>{sel=null;drawPlace();M.fit([T.from,T.to],700)})))};

  // =================== in flight
  const T1=(c)=>{const e=h('b.'+c);let last;return{e,set(t){if(t!==last){last=t;e.textContent=t}}}},val={spd:T1('v'),alt:T1('v'),hdg:T1('v'),vs:T1('u'),pow:T1('u'),flp:T1('u')},uSpd=h('small'),uAlt=h('small'),windI=h('i.wind',{html:ICON.wind}),windT=T1('u');
  const tName=h('b.tn'),tDv=h('span'),tSub=T1('ts'),tBar=h('i'),trip=h('div.trip',h('div.t1',tName,tDv),tSub.e,h('div.bar',tBar));
  const say=h('p.say',{role:'status','aria-live':'polite'}),warn=h('p.warn',{role:'alert'}),lesT=h('b.lt'),autoB=btn('pill','Autopilot',()=>{const F=fly();if(F)F.auto=!F.auto}),skipB=btn('pill','Skip ahead',()=>fly()?.skip()),warpB=btn('pill','Faster',()=>{const F=fly();if(F)F.warp=F.warp>=4?1:F.warp*2}),retryB=btn('pill','Try again',()=>fly()?.retry?.()),endB=btn('pill','Finish the lesson',()=>show('home'));
  const talk=h('div.talk',lesT,say,warn,h('div.acts',autoB,skipB,warpB,retryB,endB));
  const thr=h('div.thr',{'aria-hidden':true},h('i.tr'),h('i.fill'),h('i.dt.idle'),h('i.dt.dmax'),h('i.kn')),thrFill=thr.children[1],thrKn=thr.children[4],thrIdle=thr.children[2],flpV=T1('fv'),flp=h('div.flp',ico('fb','minus','Less flap',()=>ctx.input?.flapStep(-1)),h('div',h('small','Flaps'),flpV.e),ico('fb','plus','More flap',()=>ctx.input?.flapStep(1)));
  // the rudder is held, not tapped. only shown on a tablet (ipad.css), a phone has no room for it
  const rudB=(d,label,path)=>{const b=h('button.ic',{type:'button','data-ui':true,'aria-label':label,html:svg(path)}),set=on=>{b.classList.toggle('on',on);ctx.input?.press?.(d,on)};b.addEventListener('pointerdown',e=>{try{b.setPointerCapture(e.pointerId)}catch(x){}set(true)});for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>set(false));return b};
  const rud=h('div.rud',rudB('rudL','Rudder left','<path d="M19 18.500c0-6-4-10-13-10M10 4.500l-4 4 4 4" stroke-width="2"/>'),h('small','Rudder'),rudB('rudR','Rudder right','<path d="M5 18.500c0-6 4-10 13-10M14 4.500l4 4-4 4" stroke-width="2"/>'));
  const stick=h('div.stk',{'aria-hidden':true},h('i')),toast=h('p.toast',{role:'status'}),veil=h('div.veil',h('p'));
  const fpsT=h('p.fps',{hidden:true});
  const hud=h('section.hud',{'aria-label':'Flight'},h('div.shade'),h('div.top',ico('b','pause','Pause',()=>show('pause')),trip,h('div.ics',ico('b.hq','help','Controls',()=>show('help')),ico('b','map','Map',()=>openMap('to','flight')),ico('b','view','Next view',()=>fly()?.nextCam?.()),ico('b','photo','Photo',()=>show('photo')))),
    h('div.ins',h('div.i1',val.spd.e,uSpd,val.pow.e),h('div.i2',val.hdg.e,h('span.w',windI,windT.e)),h('div.i3',val.alt.e,uAlt,val.vs.e)),talk,stick,thr,rud,flp,toast,fpsT);
  // a click must not leave the keyboard with the button: Space would press it again
  // and a finger must not have to wait for the thumbs: browsers make no click while another finger is down, so a touch counts when it is lifted, and the late click is left out
  const held=new Map;hud.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();if(e.pointerType==='touch')held.set(e.pointerId,b)});
  hud.addEventListener('pointerup',e=>{const b=held.get(e.pointerId);if(held.delete(e.pointerId)&&document.elementFromPoint(e.clientX,e.clientY)?.closest('button')===b)b.click()});hud.addEventListener('pointercancel',e=>held.delete(e.pointerId));
  hud.addEventListener('touchend',e=>{if(e.target.closest('button')&&e.cancelable)e.preventDefault()},{passive:false});hud.querySelectorAll('button').forEach(b=>b.tabIndex=-1);
  const G=guide(ctx,guideCv,f);

  // =================== sheets in the middle: pause, settings, logbook, credits, arrival
  const card=(name,title,...kids)=>h('section.over.'+name,{'aria-label':title},h('div.card',{'data-ui':true},...kids)),seg=(label,k,vals,on)=>{const b=vals.map(([v,t])=>h('button',{type:'button','data-ui':true,role:'radio',onclick:()=>{snd()?.ui?.('tap');opt[k]=v;keep();draw();on?.(v)}},t)),draw=()=>vals.forEach(([v],i)=>b[i].setAttribute('aria-checked',opt[k]===v));draw();return h('div.set',h('span',label),h('div.seg',{role:'radiogroup','aria-label':label},b))};
  const settings=()=>[seg('Handling','level',[['easy','Easy'],['real','Real']],apply),seg('Units','units',[['metric','km/h, m'],['aviation','kt, ft']],apply),seg('Sound','sound',[[true,'On'],[false,'Off']],apply),/iP(hone|ad|od)/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1?h('p.note','No sound? Silent mode on the iPhone or iPad mutes the game too.'):'',seg('Lanes and arrival path','lane',[[true,'Show'],[false,'Hide']],apply),seg('Names of islands','names',[[true,'Show'],[false,'Hide']],apply),seg('Frame rate','fps',[[true,'Show'],[false,'Hide']],apply),seg('Stick','invertY',[[false,'Pull to climb'],[true,'Push to climb']],apply),seg('Picture','quality',[['auto','Automatic'],['0','Light'],['1','Medium'],['2','High'],['3','Highest']],apply)];
  const hBody=h('div.hb'),hSteps=h('ol.steps'),hTabs=h('div.seg',{role:'radiogroup','aria-label':'What you play with'}),helpC=card('help','Controls',ico('x','close','Close',()=>back()),h('h2','Controls'),hTabs,hBody,h('h3.how','How a flight goes'),hSteps,h('div.hgo',btn('sec','Take the first lesson',()=>takeOff({lesson:true}))));
  const drawHelp=d=>{hTabs.replaceChildren(...[['keys','Keyboard'],['touch','Touch'],['pad','Gamepad']].map(([v,t])=>h('button',{type:'button','data-ui':true,role:'radio','aria-checked':String(v===d),onclick:()=>{snd()?.ui?.('tap');drawHelp(v)}},t)));hBody.innerHTML=helpPage(d,opt.invertY);if(Math.min(innerWidth,innerHeight)>=600)hBody.querySelector('.tch ol')?.append(h('li',h('b','Rudder'),' Hold left or right for tight turns on the water and to straighten up before you land. Autopilot, Skip ahead and Faster come up over the flaps.'));hSteps.replaceChildren(...helpFlight(d,opt.invertY,f).map(([a,b])=>h('li',h('b',a),' '+b)));helpC.querySelector('.hgo').hidden=g.phase!=='menu'};
  const pBody=h('div'),pause=card('pause','Paused',h('h2','Paused'),h('div.acts',btn('fly','Resume',()=>show('flight')),btn('sec','Controls',()=>show('help')),btn('sec','Start again from the lane',()=>again()),btn('sec','End this flight',()=>show('home'))),pBody);
  const sBody=h('div'),setC=card('set','Settings',ico('x','close','Close',()=>back()),h('h2','Settings'),sBody);
  const cBody=h('div'),credits=card('credits','Credits',ico('x','close','Close',()=>back()),h('h2','Credits'),cBody);
  const logBody=h('div.logb'),log=h('section.over.log',{'aria-label':'Logbook'},h('div.card.paper',{'data-ui':true},ico('x','close','Close',()=>back()),logBody));
  const arrB=h('div.arrb'),arr=h('section.over.arr',{'aria-label':'Arrival'},h('div.card.paper',{'data-ui':true},arrB));
  // photo mode: time stands still, the camera goes round the aircraft
  const phCv=h('div.catch',{'data-ui':true}),shot=h('div.shot',{'data-ui':true},btn('quiet','Close',()=>{shot.classList.remove('on')}),h('p','Hold the picture to save it'),h('img',{alt:'Photo of the flight'})),photo=h('section.photo',{'aria-label':'Photo'},phCv,h('div.pb',ico('b','close','Leave photo mode',()=>back()),h('button.shut',{type:'button','data-ui':true,'aria-label':'Take the picture',onclick:()=>snap()})),shot);
  const SC={home,map,flight:hud,pause,set:setC,help:helpC,credits,log,arr,photo};for(const k in SC){SC[k].hidden=true;root.append(SC[k])}root.append(veil);

  // =================== going from screen to screen
  const apply=()=>{const F=fly();if(F)F.level=opt.level;g.units=opt.units;if(ctx.input)ctx.input.invertY=!!opt.invertY;snd()?.mute?.(!opt.sound);G.lane=opt.lane;G.names=opt.names;uSpd.textContent=air()?'kt':'km/h';uAlt.textContent=air()?'ft':'m';{const n=opt.quality==='auto'?undefined:+opt.quality;if(n!==ctx.q.fixed){ctx.q.fixed=n;ctx.q.scale=1;ctx.q.set(n??(ctx.q.coarse?1:2));ctx.emit('ladder')}}};
  const STOP={pause:1,map:1,photo:1,help:1};
  function show(n){if(n===scr)return;if(n==='flight')requestAnimationFrame(()=>pads());const was=scr;if(SC[was])SC[was].hidden=true;if(was==='map')M.close();if(was==='photo')endPhoto();if(['set','credits','log','help'].includes(n)&&!['set','credits','log','help'].includes(was))prev=was;
    if(n==='home'){if(g.phase!=='menu'){T.from=arrived||(ac.moored&&g.to)||site(save.last)||hub;arrived=null;if(T.to===T.from)T.to=near().find(s=>!save.stamps[s.code])||near()[0];fly()?.menu?.({site:T.from});g.phase='menu'}}
    scr=n;root.dataset.scr=n;SC[n].hidden=false;g.paused=!!STOP[n]&&g.phase!=='menu';if(ctx.input){ctx.input.enabled=n==='flight';if(n!=='flight')ctx.input.clear?.()}snd()?.scene?.(n);
    if(n==='home'){drawHome();requestAnimationFrame(()=>{drawRib();drawSun();layRoute()})}if(n==='pause')pBody.replaceChildren(...settings());if(n==='set')sBody.replaceChildren(...settings());if(n==='help')drawHelp(dev);if(n==='log')drawLog();if(n==='credits')drawCredits();if(n==='photo'){phFrom=was;startPhoto()}if(n==='flight'){size();tick10(true)}
    if(n!=='flight'&&n!=='map')SC[n].querySelector('.card')?.scrollTo?.(0,0)}
  const back=()=>{if(scr==='map'){if(sel){sel=null;drawPlace();return}show(map.dataset.mode==='flight'?'flight':'home')}else if(scr==='photo'&&phFrom==='arr')show('arr');else if(scr==='pause'||scr==='photo')show('flight');else if(['set','credits','log','help'].includes(scr))show(prev==='arr'?'arr':prev||'home')};
  let arrived=null,busy=false,phFrom='';
  const curtain=async(t,p)=>{veil.firstChild.textContent=t;veil.classList.add('on');await new Promise(r=>setTimeout(r,340));try{await p()}catch(e){console.error(e)}veil.classList.remove('on')};
  // the first lesson goes to a place not far off that lies ahead when one takes off into the wind
  const school=()=>sites.filter(s=>s!==hub&&far(s,hub)>14000).map(s=>[far(s,hub)+Math.abs(wrap(Math.atan2(s.X-hub.X,hub.Z-s.Z)-wx.windFrom))*12000,s]).sort((a,b)=>a[0]-b[0])[0][1];
  const takeOff=async(o={})=>{if(busy)return;busy=true;const F=fly(),lesson=!!o.lesson,from=lesson?hub:T.from,dst=lesson?school():T.free?null:T.to;save.flights++;keep();
    await curtain(lesson?'Taking you to the lane at Velana':`Boarding at ${from.title}`,async()=>{await F?.start?.({from,to:dst||undefined,kind:dst?'charter':'free',weather:presetOf(T.wx),hour:wx.hour,at:lesson?'lane':'dock',auto:!!o.auto,lesson});if(!F){g.phase='board';g.from=from;g.to=dst}show('flight')});busy=false};
  const again=async()=>{if(busy)return;busy=true;await curtain('Back to the lane',async()=>{await fly()?.start?.({from:g.from||T.from,to:g.to||undefined,kind:g.to?'charter':'free',hour:wx.hour,at:'lane',lesson:!!fly()?.lesson?.on});show('flight')});busy=false};
  addEventListener('keydown',e=>{if(root.contains(e.target)&&e.target!==document.body)return;if(scr==='flight')return;if(e.key==='Escape'||(scr==='map'&&e.key==='m')||(scr==='pause'&&e.key==='p'))back();else if(e.key==='Enter'&&scr==='home')takeOff();else return e.stopImmediatePropagation();e.preventDefault();e.stopImmediatePropagation()},true);
  ctx.on('key',n=>{if(scr!=='flight')return;if(n==='pause')show('pause');else if(n==='help')show('help');else if(n==='map')openMap('to','flight');else if(n==='hints'){opt.hints=opt.hints===false;keep()}else if(n==='menu')show('pause')});

  // =================== instruments
  const pads=()=>{const z=ctx.input?.zones?.();if(!z?.thr)return;const[x0,y0,x1,y1]=z.thr,pb=flp.lastChild.getBoundingClientRect(),lx=pb.width&&pb.x+pb.width/2>x0?pb.x+pb.width/2:(x0+x1)/2;   // the lever stands over the button for more flap
    Object.assign(thr.style,{left:lx-(x1-x0)/2+'px',top:y0+'px',width:x1-x0+'px',height:y1-y0+'px'});thrIdle.style.bottom=(ctx.input.thrPos(0)*100)+'%'};
  const size=()=>{G.size();pads();M.size();if(scr==='home'){drawRib();drawSun();layRoute()}};addEventListener('resize',size);
  const STEP=[0,10,20,37];let acc=0,sub='',said='',tst=0,warned='';
  const flapDeg=v=>{const L=[0,.27,.54,1];let k=0;for(let i=1;i<4;i++)if(Math.abs(L[i]-v)<Math.abs(L[k]-v))k=i;return STEP[k]};
  const toggle=(e,c,on)=>{if(e['_'+c]!==on){e['_'+c]=on;e.classList.toggle(c,on)}},hide=(e,on)=>{if(e.hidden!==on)e.hidden=on};
  // ten times a second: numbers and words
  function tick10(all){const F=fly(),n=F?.nav,k=air();val.spd.set(num(Math.max(0,ac.onWater?ac.gs+(ac.ias-ac.gs)*clamp((ac.gs-6)/14,0,1):ac.ias)*(k?1/KT:3.6)));val.alt.set(num(k?to(Math.max(0,ac.alt-(ac.onWater?ac.alt:0))/FT,ac.alt>300?20:10):Math.max(0,ac.onWater?0:ac.alt)));val.hdg.set(f.hdg(ac.hdg));
    const vs=k?to(ac.vs/FT*60,50):Math.round(ac.vs*2)/2;val.vs.set(ac.onWater||!vs?'':(vs>0?'+':'\u2212')+(k?num(Math.abs(vs)):Math.abs(vs).toFixed(1)));val.pow.set(dev==='touch'?'':(ac.reverse>.02?'Reverse':'Power '+Math.round(ac.thr*100)+'%')+(ac.flaps>.02||(ctx.input?.flaps||0)>.02?', flaps '+flapDeg(ctx.input?.flaps??ac.flaps)+'°':''));
    windI.style.transform=`rotate(${(wrap(wx.windFrom+Math.PI-ac.hdg)/DEG).toFixed(0)}deg)`;windT.set(wx.windSpd<.6?'Calm':f.spd(wx.windSpd));flpV.set(flapDeg(ctx.input?.flaps??ac.flaps)+'°');
    const d=g.to;if(all||tName._s!==d){tName._s=d;tName.textContent=d?d.title:F?.lesson?.on?'First flight':'Just flying';tDv.replaceChildren(dv(d)||'')}
    if(d&&n){const out=g.phase==='board'||g.phase==='taxi'&&ac.gs>=0&&far(ac,d)>5000||g.phase==='takeoff',D=out?far(ac,d):n.dist||0,e=out?D/Math.max(1,ac.gs):n.eta;tSub.set(g.phase==='docking'||g.phase==='done'?'':f.dist(D)+(isFinite(e)&&e>0&&ac.gs>25?', '+f.time(e):''));const p=clamp(1-D/Math.max(1,g.from?far(g.from,d):n.total||1),0,1);tBar.style.transform=`scaleX(${p.toFixed(3)})`}else tSub.set(d?'':'From '+(g.from?.title||''));hide(tBar.parentNode,!d);
    if(hide(fpsT,!opt.fps),opt.fps){const p=ctx.perf;if(p&&p!==fpsT._p){fpsT._p=p;fpsT.textContent=`${p.fps.toFixed(0)} fps, ${(p.late*100).toFixed(0)}% late, ${ctx.main.width}\u00d7${ctx.main.height}, step ${p.step+1}/${p.of}`}}
    // words: a warning beats the lesson, the lesson beats a hint
    let t='',l='';const cr=!!F?.state?.crashed,W=n?.warn&&WARN[n.warn]?WARN[n.warn](dev,f,n):'',L=F?.lesson;if(L?.on&&LESSON[L.key]){l=LESSON[L.key][0];const up=/climb|level|turn|ring|descend|flaps|final/.test(L.key),q=n?.hint;t=(up&&HINT[q]&&(!ac.aloft||q==='speed_up'||q==='too_low')?HINT[q]:LESSON[L.key][1])(dev,f,n||{})}else if(n?.hint&&opt.hints!==false&&HINT[n.hint]&&!F?.auto)t=HINT[n.hint](dev,f,n);else if(F?.auto&&!ac.moored)t=opt.hints===false?'':AUTO(dev);
    // a hint that has been up for a while steps back, a changed one comes forward
    if(cr)t=l='';if(opt.invertY)t=mirrored(t);if(t!==said){said=t;tst=ctx.time;say.textContent=t}toggle(say,'old',!l&&ctx.time-tst>(innerWidth<520?6.5:9));if(lesT.textContent!==l)lesT.textContent=l;if(W!==warned){warned=W;warn.textContent=W}toggle(hud,'warned',!!W);
    const air_=!ac.onWater;hide(autoB,!F||cr||(!air_&&!F.auto&&!['board','taxi','takeoff'].includes(g.phase))||!!L?.on);toggle(autoB,'on',!!F?.auto);const c=F?.canSkip;hide(skipB,!c||!!L?.on&&c!=='dock');if(c)skipB.textContent='Skip ahead',skipB.title={lane:'To the lane',cruise:'To the arrival',dock:'To the dock'}[c]||'';hide(warpB,!F?.canWarp||!!L?.on);warpB.textContent=F?.warp>1?`Time \u00d7${F.warp}`:'Faster';toggle(warpB,'on',F?.warp>1);hide(retryB,!cr);hide(endB,!(L?.on&&L.key==='end'));G.clear=talk.getBoundingClientRect()}
  // every frame: what follows the fingers
  const frame=()=>{const I=ctx.input;if(!I)return;if(dev==='touch'){const p=I.thrPos?I.thrPos(I.thr):.18,i=I.thrPos?I.thrPos(0):.18,hh=thr.clientHeight;thrKn.style.transform=`translate(-50%,${(-p*hh).toFixed(1)}px)`;const lo=Math.min(p,i),hi=Math.max(p,i);thrFill.style.transform=`translate(-50%,${(-lo*hh).toFixed(1)}px) scaleY(${((hi-lo)*hh).toFixed(1)})`;toggle(thr,'on',!!I.thrOn);toggle(thr,'rev',I.thr<-.02);
      const s=I.stick||{},rest=!s.on&&!fly()?.auto&&!fly()?.state?.crashed;toggle(stick,'on',!!s.on);toggle(stick,'rest',rest);if(rest){const[x,y,r]=I.home();if(stick._h!==x+y*1e4){stick._h=x+y*1e4;stick.style.transform=`translate(${x-r}px,${y-r}px)`;stick.style.width=stick.style.height=2*r+'px';stick.firstChild.style.transform=''}}else stick._h=0;if(s.on){const r=s.r||60;stick.style.transform=`translate(${(s.cx-r).toFixed(1)}px,${(s.cy-r).toFixed(1)}px)`;stick.style.width=stick.style.height=2*r+'px';stick.firstChild.style.transform=`translate(${(s.x*r).toFixed(1)}px,${(s.y*r).toFixed(1)}px)`}}};
  const setDev=d=>{dev=d==='pad'?'pad':d==='touch'?'touch':'keys';root.dataset.dev=dev;pads()};ctx.on('input',setDev);setDev(dev);
  // the first finger or key tells what is in the player's hands, also before fly.js is there
  addEventListener('pointerdown',e=>{if(!ctx.input)setDev(e.pointerType==='touch'?'touch':'keys')},true);
  let toastT=0;const pop=(t,s=4.5)=>{toast.textContent=t;toast.classList.add('on');toastT=ctx.time+s};

  // =================== arrival
  const PART={vs:'Softness',centre:'Centreline',spot:'On the spot',align:'No drift',speed:'Speed',comfort:'Comfort',dock:'Docking',hands:'By hand'};let last=null;
  ctx.on('touchdown',t=>{const v=Math.abs(t.vs??0),n=fly()?.nav?.lane,fpm=air()?num(v/FT*60)+' ft/min':v.toFixed(1)+' m/s',dev_=n&&Math.abs(n.dev)<400?n.dev:null;last={v,ias:t.ias,dev:dev_,auto:!!fly()?.auto};if(ac.onWater||t.vs)pop(`Down at ${fpm}`+(dev_!==null?`, ${f.alt(Math.abs(dev_))} ${Math.abs(dev_)<1?'off':dev_>0?'right of':'left of'} the centreline`:''))});
  ctx.on('crash',w=>pop(CRASH[w]||CRASH.default,4));ctx.on('ring',r=>{if(r.hit)snd()?.ui?.('ring')});
  ctx.on('docked',(s,score)=>{if(g.phase==='menu'||scr==='home'||!s)return;arrive(s,score||fly()?.score||{})});
  const verdict=t=>t>=92?'As smooth as it gets':t>=80?'A lovely landing':t>=65?'A good landing':t>=45?'Down and dry':'Everybody walked away';
  async function arrive(s,sc){const first=!save.stamps[s.code],e=save.stamps[s.code]||={t:Date.now(),n:0,best:0};const total=Math.round(sc.total??0),auto=!!last?.auto;e.n++;if(!auto)e.best=Math.max(e.best,total);if(sc.vsFpm&&!auto)e.fpm=Math.min(e.fpm??1e9,Math.round(Math.abs(sc.vsFpm)));save.last=s.code;if(fly()?.lesson?.done?.length||s===hub&&fly()?.lesson?.on)save.lesson=true;arrived=s;keep();
    const tr=(e.o?Promise.resolve():trace(ctx,s).then(o=>{e.o=o;keep()})).catch(()=>{});await Promise.all([tr,new Promise(r=>setTimeout(r,scr==='flight'?1700:0))]);if(scr!=='flight'&&scr!=='arr')return;
    const vs=sc.vsFpm!==undefined?Math.abs(sc.vsFpm):last?last.v/FT*60:null,dv_=last?.dev,fact=(a,b)=>b===null||b===undefined?null:h('div',h('dt',a),h('dd',b)),n=Object.keys(save.stamps).filter(c=>c!==hub.code).length;
    arrB.replaceChildren(h('div.ah',h('div',h('h2'+(s.title.length>14?'.long.xl':s.title.length>10?'.long':''),s.title),dv(s),h('p',(s.host?s.host+', ':'')+s.atoll+' atoll')),h('div.st'+(first?'.press':''),{html:stamp(s,e,{size:176,date:f.date})})),
      h('div.sc',h('b',String(total)),h('div',h('strong',auto?'Landed by the autopilot':verdict(total)),h('p',first?(n===1?'The first stamp in your logbook.':`Stamp number ${n} of ${sites.length-1}.`):e.n===2?'Your second landing here.':`Landing number ${e.n} here.${e.best?` Your best is ${e.best}.`:''}`))),
      h('dl.facts',fact('Touchdown',vs===null?null:air()?num(vs)+' ft/min':(vs*FT/60).toFixed(1)+' m/s'),fact('Speed',sc.iasKt?f.spd(sc.iasKt*KT):null),fact('From the middle',dv_===null||dv_===undefined?null:Math.abs(dv_)<1?'None':f.alt(Math.abs(dv_))+(dv_>0?' right':' left'))),
      h('div.parts',Object.keys(PART).filter(k=>sc.parts?.[k]!==undefined&&!(auto&&k==='hands')).map(k=>h('div',h('span',PART[k]),h('i',h('u',{style:`transform:scaleX(${clamp(sc.parts[k],0,1).toFixed(3)})`}))))),
      h('div.go',btn('fly','Fly on from here',()=>{show('home');openMap('to')}),s===hub?null:btn('sec','Back to Velana',()=>{T.from=s;T.to=hub;T.free=false;arrived=null;takeOff()}),h('div.two',btn('quiet','Logbook',()=>{show('log')}),btn('quiet','Look around',()=>show('photo')))));
    show('arr');if(first)setTimeout(()=>snd()?.ui?.('stamp'),420)}

  // =================== logbook
  let logSel=null;const drawLog=()=>{const got=Object.keys(save.stamps).filter(c=>c!==hub.code).length,all=sites.length-1;logBody.replaceChildren(h('h2','Logbook'),h('p.lead',got?`${got} of ${all} places`:`${all} places to land. Each has its own stamp, drawn from its reef.`),h('div.prog',h('i',{style:`transform:scaleX(${got/all})`})),
      h('div.ats',AT.map(a=>{const l=a.l.filter(s=>s!==hub),n=l.filter(s=>save.stamps[s.code]).length;return h('section.at',{style:`--n:${l.length}`},h('h3',a.name,h('span',`${n} of ${l.length}`)),h('div.grid',l.slice().sort((p,q)=>(save.stamps[q.code]?1:0)-(save.stamps[p.code]?1:0)||p.Z-q.Z).map(s=>{const e=save.stamps[s.code],b=btn('sb'+(e?'.got':''),s.title,()=>{logSel=logSel===s?null:s;detail(s,b)},'');b.innerHTML=stamp(s,e,{size:112,date:f.date});b.append(h('span',s.title));return b})))})))};
  const detail=(s)=>{log.querySelector('.det')?.remove();const e=save.stamps[s.code];log.firstChild.append(h('div.det',{'data-ui':true},ico('x','close','Close',ev=>ev.target.closest('.det').remove()),h('div',{html:stamp(s,e,{size:220,date:f.date})}),h('h3',s.title,dv(s)),h('p',(s.host?s.host+', ':'')+s.atoll+' atoll'),h('p',e?`First landed ${f.date(e.t)}. ${e.n===1?'One landing':e.n+' landings'}${e.best?`, best ${e.best} of 100`:', by the autopilot'}${e.fpm&&e.fpm<1e8?`, softest touchdown ${num(e.fpm)} ft/min`:''}.`:'Not landed here yet.'),g.phase==='menu'||prev==='arr'?btn('fly','Fly here',()=>{T.to=s;T.free=false;if(s===T.from)T.from=hub;show('home')}):null))};
  const drawCredits=async()=>{if(cBody.childElementCount)return;cBody.append(h('p.lead.made','Lyzal Air is built on Kandu, a game made by apo. More at ',by('claude.ai/u/apo')),h('p.lead','Kandu shows the Maldives from open data and free recordings. Thank you to everyone who made them.'));try{const j=await ctx.json('data/credits.json');for(const s of j){cBody.append(h('h3',s.title),h('ul',s.items.map(c=>h('li',c.url&&/^https?:/.test(c.url)?h('a',{href:c.url,target:'_blank',rel:'noopener','data-ui':true},c.what):h('b',c.what),h('span',[c.by,c.licence].filter(Boolean).join(', '))))))}}catch(e){cBody.append(h('p','The list of sources could not be loaded. Open this page again in a moment.'))}};

  // =================== photos
  const PH={on:false,az:0,el:.15,d:40,p:new Map},place0=ctx.place;let pinch=0;
  const startPhoto=()=>{const w=ctx.view,dx=w.X-ac.X,dy=w.Y-ac.Y,dz=w.Z-ac.Z,d=Math.hypot(dx,dy,dz);PH.back={X:w.X,Y:w.Y,Z:w.Z,q:w.q.clone(),fov:w.fov};PH.on=true;PH.fov=42;if(d>8){PH.d=clamp(d,14,160);PH.az=Math.atan2(dx,-dz);PH.el=Math.asin(clamp(dy/d,-1,1))}else{PH.d=34;PH.az=ac.hdg+2.5;PH.el=.12}photo.classList.remove('bare')};
  const endPhoto=()=>{PH.on=false;const b=PH.back;if(b)Object.assign(ctx.view,{X:b.X,Y:b.Y,Z:b.Z,fov:b.fov}),ctx.view.q.copy(b.q);shot.classList.remove('on')};
  const euler=new ctx.THREE.Euler,photoView=()=>{const c=Math.cos(PH.el),X=ac.X+Math.sin(PH.az)*c*PH.d,Z=ac.Z-Math.cos(PH.az)*c*PH.d,o=ctx.chart?.at?.(X,Z,PH.o||={}),lo=Math.max(.7,(o?.y||0)+1.6),Y=Math.max(lo,ac.Y+Math.sin(PH.el)*PH.d),dx=ac.X-X,dy=ac.Y-Y,dz=ac.Z-Z;ctx.view.X=X;ctx.view.Y=Y;ctx.view.Z=Z;ctx.view.fov=PH.fov*(innerWidth<innerHeight?1.35:1);ctx.view.q.setFromEuler(euler.set(Math.atan2(dy,Math.hypot(dx,dz)),-Math.atan2(dx,-dz),0,'YXZ'))};
  phCv.addEventListener('pointerdown',e=>{phCv.setPointerCapture(e.pointerId);PH.p.set(e.pointerId,[e.clientX,e.clientY]);pinch=0;PH.moved=0});
  phCv.addEventListener('pointermove',e=>{const p=PH.p.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];PH.moved+=Math.abs(dx)+Math.abs(dy);if(PH.p.size===1){PH.az-=dx*.0052;PH.el=clamp(PH.el+dy*.0045,-.35,1.45)}p[0]=e.clientX;p[1]=e.clientY;if(PH.p.size===2){const[a,b]=[...PH.p.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)PH.d=clamp(PH.d*pinch/d,11,420);pinch=d}});
  for(const n of['pointerup','pointercancel'])phCv.addEventListener(n,e=>{if(PH.p.delete(e.pointerId)&&!PH.p.size&&PH.moved<6&&n==='pointerup')photo.classList.toggle('bare')});phCv.addEventListener('wheel',e=>{e.preventDefault();PH.d=clamp(PH.d*Math.exp(e.deltaY*.0015),11,420)},{passive:false});
  // the drawn picture is only there until the browser shows it, so draw and read in one go
  const snap=()=>{snd()?.ui?.('shutter');photoStep();ctx.render(1e-3);ctx.renderer.domElement.toBlob(async b=>{if(!b)return;const name='kandu-'+Date.now()+'.jpg',file=new File([b],name,{type:'image/jpeg'});if(dev==='touch'&&navigator.canShare?.({files:[file]}))try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}const u=URL.createObjectURL(b),im=shot.querySelector('img');if(im.src)URL.revokeObjectURL(im.src);im.src=u;shot.querySelector('p').textContent=dev==='touch'?'Hold the picture to save it':'Right-click the picture to save it';shot.classList.add('on')},'image/jpeg',.94)};
  const photoStep=()=>{photoView();place0();ctx.chart?.update?.();for(const n of['sea','isles','velana'])ctx.m[n]?.update?.(1e-4)};

  // =================== start
  T.wx=null;atlas(ctx).then(a=>{A=a;M=mapView(A,mapCv,{sites,atolls:AT,pad,pick:s=>{if(map.dataset.mode!=='flight')pick(s)},dim:s=>map.dataset.mode!=='flight'&&!sel&&(find.value||atSel.value)&&!match(s),unit:()=>air()?NM:1000,unitName:()=>air()?'nm':'km',state:()=>({from:map.dataset.mode==='flight'?null:end==='from'&&sel?sel:T.from,to:map.dataset.mode==='flight'?g.to:sel?(end==='to'?sel:T.to):T.free?null:T.to,plane:map.dataset.mode==='flight'?ac:null,has:c=>!!save.stamps[c],live:false})});drawRib();if(scr==='map')frameMap()});
  const go=()=>{const l=document.getElementById('load');if(l){l.classList.add('gone');setTimeout(()=>l.remove(),900)}};
  days();const s0=season();setWx(s0&&!/[?&]wx=/.test(location.search)?'today':presets().some(p=>p.id===wx.preset)?wx.preset:'fair');apply();
  // the address may put one straight into a flight (?fly=FROM,TO,dock|lane|air|final,auto)
  if(/[?&]fly=/.test(location.search))show('flight');else{fly()?.menu?.({site:T.from});show('home')}if(ctx.opt?.dev)go();else ctx.on('ready',go);document.fonts?.load?.('600 40px "Instrument Sans"').then(()=>{if(scr==='home')drawHome()});
  const U={show,arrive,save,trip:T,root,get screen(){return scr},pop,
    update(dt){if(PH.on){photoStep();G.draw(.03,false);return}   // the lines go, or they would stand still over the photo
      if(toastT&&ctx.time>toastT){toast.classList.remove('on');toastT=0}
      if(scr==='flight'){acc+=dt;if(acc>.1){acc=0;tick10()}frame()}G.draw(dt||.016,scr==='flight')}};
  return U}
