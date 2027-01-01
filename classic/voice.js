// Talking to each other while flying online, the same way as in the kite game. Off until somebody turns it on. It goes over the connections that online.js has anyway, straight from one device to the other, and is kept nowhere.
// 1 near: one hears and is heard by those within RANGE who have voice on too. 2 everybody: also farther away, by those who chose the same. Who is out of reach is not sent anything: his sound is taken off the line, not only turned down.
export const CLOSE=500,RANGE=3000;
/** do these two hear each other? d: metres between them. was: they did a moment ago, then it lasts a little longer, so that it does not chop at the edge */
export const hears=(a,b,d,was=false)=>a>0&&b>0&&(a===2&&b===2||d<RANGE*(was?1.12:1));
/** how loud he is, 0 to 1. An iPhone does not let a page turn a voice down: there it is full until RANGE */
export const loudAt=(a,b,d)=>a===2&&b===2?1:Math.max(.06,Math.min(1,1-(d-CLOSE)/(RANGE-CLOSE)))**1.4;
// An iPhone needs more care than other devices. (1) When both put their sound on the line in the same moment, one of the two offers is taken back, and Safari may then stay silent (WebKit bugs 239882, 212669).
// So one goes first and the other waits until he hears him: tie, a number each draws by lot. (2) A sound that was silent when it was given to its player may stay so although all looks well, until it is given again
// (198545): that is done when the first sound arrives, when one's own microphone starts, and by hand (again()). (3) A player must have been started by a finger: every tap tries those that stand still.
// (4) Every player that starts or ends makes it start its microphone again, with a sound each time: so each voice has one player, which stays and is only muted while he is out of reach,
// and the phone is told once that this page talks and listens (audioSession), or it changes to and fro.
const PATIENCE=4000,session=t=>{try{if(globalThis.navigator?.audioSession)navigator.audioSession.type=t}catch{}};
/** room: from online.js. tie: my lot. context(): the game's AudioContext, the other way to play a voice. on(): something changed. mic: how to get the microphone, sound: makes what plays a stream */
export function createVoice({room,tie=Math.random(),context=()=>null,way='player',on=()=>{},mic=()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}),sound=()=>{const a=document.createElement('audio');a.hidden=true;a.setAttribute('playsinline','');document.body.append(a);return a},clock=()=>Date.now()}){
  const all=new Map();let mode=0,state='off',track=null,stream=null,muted=false,away=false,shut=false,turn=0,tries=0;const TAPS=['pointerdown','touchend','click','keydown'];
  const peer=id=>{let p=all.get(id);if(!p)all.set(id,p={live:false,line:null,busy:false,sent:undefined,stream:null,audio:null,given:null,node:null,since:0,first:true,loud:1});return p};
  const set=()=>{if(track)track.enabled=!muted&&!away},play=a=>a.play?.()?.catch?.(()=>{}),wake=()=>{const t=clock();for(const p of all.values())if(p.live&&p.audio?.paused&&t-(p.woke||0)>2500){p.woke=t;play(p.audio)}};for(const e of TAPS)globalThis.addEventListener?.(e,wake,true);
  const quiet=p=>{p.node?.forEach(n=>n.disconnect());p.node=null;if(!p.audio)return;p.audio.pause?.();p.audio.srcObject=null;p.audio.remove?.();p.audio=p.given=p.set=null},drop=()=>{for(const t of stream?.getTracks()||[]){t.onended=null;t.stop()}stream=track=null};
  // my sound on his line: put there the first time it is wanted, later only the track is taken off and put back, which needs no new agreement between the two
  const feed=async(id,p)=>{const want=p.live?track:null;if(p.busy||p.sent===want||!p.line&&!want)return;if(!p.line&&!p.first&&!p.stream&&clock()-p.since<PATIENCE)return;p.busy=true;try{if(p.line)await p.line.replaceTrack(want);else{await room.addStream(stream,{target:id});p.line=room.getPeers()[id]?.connection?.getSenders?.().find(s=>s.track===want)||null;if(!p.line){room.removeStream(stream,{target:id});throw Error('no line')}}p.sent=want}catch(e){console.warn('Voice',e?.name||e);p.since=clock();p.first=false}finally{p.busy=false}};
  const hear=p=>{if(!mode||!p.stream){quiet(p);return}if(!p.live){if(p.audio)p.audio.muted=true;if(p.node)p.node[1].gain.value=0;return}if(!p.audio||p.given!==p.stream){quiet(p);const a=p.audio=sound(),A=way==='context'?context():null;p.given=p.stream;a.autoplay=true;a.playsInline=true;a.muted=!!A;a.srcObject=p.stream;play(a);
      if(A)try{const s=A.createMediaStreamSource(p.stream),g=A.createGain();s.connect(g).connect(A.destination);p.node=[s,g];A.resume?.()}catch(e){console.warn('Voice',e?.name);p.node=null;a.muted=false}}
    if(p.node)p.node[1].gain.value=p.loud;else{if(p.audio.muted)p.audio.muted=false;if(p.set!==p.loud)try{p.audio.volume=p.set=p.loud}catch{}}};
  const anew=()=>{for(const p of all.values()){quiet(p);hear(p)}};
  room.onPeerStream((s,{peerId})=>{if(shut||!s.getAudioTracks().length)return;const p=peer(peerId);if(p.stream===s)return;p.stream=s;let late=s.getAudioTracks()[0]?.muted;hear(p);for(const t of s.getAudioTracks())t.addEventListener?.('unmute',()=>{if(shut||p.stream!==s||!late)return;late=false;if(p.audio){quiet(p);hear(p)}})});
  return{get mode(){return mode},get state(){return state},get muted(){return muted},get talking(){return[...all].filter(([,p])=>p.live).map(([id])=>id)},
    /** 0 off, 1 near, 2 everybody. Asks for the microphone when it is turned on; without one he can listen */
    async set(m){if(shut||m===mode)return;const was=mode;mode=m;if(!m){turn++;state='off';muted=false;session('auto');for(const p of all.values()){p.live=false;hear(p)}await Promise.all([...all].map(([id,p])=>feed(id,p)));if(!mode)drop();return on()}
      if(was)return on();const mine=++turn;state='starting';session('play-and-record');on();let s=null;try{s=await mic()}catch(e){console.warn('Microphone',e?.name)}
      if(shut||mine!==turn){for(const t of s?.getTracks()||[])t.stop();return}
      drop();stream=s;track=s?.getAudioTracks()[0]||null;if(track)track.onended=()=>{drop();state='listening';on()};set();state=track?'on':'listening';if(!track)session('playback');for(const p of all.values())if(p.audio)quiet(p);on()},
    mute(v){muted=v;set();on()},
    /** he taps because he hears nobody: everything that plays is made new, every second time the other way round (player or game sound) */
    again(){tries++;if(tries>1)way=way==='player'?'context':'player';context()?.resume?.();anew();return way},
    get way(){return way},
    /** what goes over the lines now: {mine: loudness of my microphone 0 to 1 or null, from: {id: {come: sound arrives, loud}}} */
    async listen(){const from={},there=room.getPeers();let mine=null;for(const[id,p]of all){if(!p.live)continue;const o=from[id]={come:false,loud:0};try{(await there[id]?.connection?.getStats?.())?.forEach(s=>{if(s.kind!=='audio')return;if(s.type==='inbound-rtp'){const n=s.packetsReceived||0;if(n>(p.packets||0))p.came=clock();p.packets=n;o.come=clock()-(p.came||0)<4000;o.loud=s.audioLevel||0;if(s.totalAudioEnergy!==undefined){o.loud=Math.max(o.loud,Math.sqrt(Math.max(0,s.totalAudioEnergy-(p.power||0))/3));p.power=s.totalAudioEnergy}}
      if(s.type==='media-source'&&s.audioLevel!==undefined)mine=Math.max(mine??0,s.audioLevel)})}catch{}}return{mine,from}},
    /** the page is not in front: nothing is sent */
    away(v){away=v;set();if(!v)wake()},
    /** a few times a second. list: people() of online.js: {id, voice, away} */
    step(list){if(shut)return;const now=new Set();let news=false;for(const q of list){now.add(q.id);if(!q.voice&&!all.has(q.id))continue;const p=peer(q.id),live=state!=='off'&&hears(mode,q.voice,q.away,p.live);if(live!==p.live){p.live=live;p.since=clock();p.first=tie>=(q.tie||0);news=true}p.loud=loudAt(mode,q.voice,q.away);hear(p);feed(q.id,p)}
      const there=room.getPeers();for(const[id,p]of all)if(!now.has(id)){if(p.live){p.live=false;news=true}hear(p);feed(id,p);if(!there[id])all.delete(id)}if(news)on()},
    leave(){if(shut)return;shut=true;if(mode)session('auto');turn++;mode=0;state='off';for(const e of TAPS)globalThis.removeEventListener?.(e,wake,true);for(const p of all.values())quiet(p);all.clear();drop()}}}
