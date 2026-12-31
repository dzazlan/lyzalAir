// Talking to each other while flying online. Off until somebody turns it on, and only between those who typed the same family word: the word is the key (Trystero encrypts the introductions with it),
// so without it nobody gets a connection, and no sound goes out. The sound goes straight from one device to the other and is kept nowhere.
export const SHORTEST=6,TOGETHER=8;
/** the word as it counts: big or small letters and extra spaces make no difference; null if it is too short */
export const cleanWord=t=>{const w=String(t??'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();return[...w].length>=SHORTEST&&w.length<=60?w:null};
/** Families meet in one of 256 rooms, so that they seldom knock at each other's door. That number says next to nothing about the word */
async function door(word){const c=crypto.subtle,k=await c.importKey('raw',new TextEncoder().encode(word),'PBKDF2',false,['deriveBits']);return new Uint8Array(await c.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode('lyzal air voice door'),iterations:300000},k,256))[0]}
/** join: joinRoom of Trystero. clean: checks a name. on(): something changed. mic: how to get the microphone, sound: makes what plays a stream */
export function createVoice({join,name,word,relays,clean,on,mic=()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}),sound=()=>new Audio()}){
  const all=new Map();let room=null,stream=null,shut=false,muted=false,away=false,state='starting';
  const set=()=>{for(const t of stream?.getAudioTracks()||[])t.enabled=!muted&&!away},stop=s=>{for(const t of s?.getTracks()||[])t.stop()};
  const play=a=>a.play?.()?.catch?.(()=>{}),wake=()=>{for(const p of all.values())if(p.audio?.paused)play(p.audio)};globalThis.addEventListener?.('pointerdown',wake);
  const quiet=p=>{if(!p?.audio)return;p.audio.pause?.();p.audio.srcObject=null;p.audio=null};
  const ready=(async()=>{
    let s=null;try{s=await mic()}catch(e){console.warn('Microphone',e?.name)}if(shut)return stop(s);stream=s;set();
    for(const t of s?.getAudioTracks()||[])t.onended=()=>{if(shut)return;stream=null;state='listening';on()};
    const id=await door(word);if(shut)return;
    room=join({appId:'dzazlan.github.io/lyzalAir/voice',identity:'none',password:word,maxUsers:TOGETHER,relayConfig:{warnOnRelayFailure:false,...relays&&{urls:relays}}},'door-'+id);
    const hi=room.makeAction('hi');hi.onMessage((m,{peerId})=>{const p=all.get(peerId),n=clean(m);if(p&&n){p.name=n;on()}});
    room.onError(()=>{});   // another family at the same door
    room.onPeerJoin(({peerId})=>{if(shut)return;all.set(peerId,{name:'',audio:null});hi.send(name,{target:peerId}).catch(()=>{});if(stream)Promise.resolve(room.addStream(stream,{target:peerId})).catch(()=>{});on()});
    room.onPeerLeave(({peerId})=>{quiet(all.get(peerId));all.delete(peerId);if(!shut)on()});
    room.onPeerStream((s,{peerId})=>{const p=all.get(peerId);if(shut||!p||!s.getAudioTracks().length)return;quiet(p);const a=p.audio=sound();a.autoplay=true;a.playsInline=true;a.srcObject=s;play(a)});
    state=s?'on':'listening';on()})().catch(e=>{console.warn('Voice',e);if(!shut){state='failed';on()}});
  return{word,ready,get state(){return state},get muted(){return muted},get names(){return[...all.values()].map(p=>p.name).filter(Boolean)},get heard(){return[...all.values()].filter(p=>p.audio).map(p=>p.audio.srcObject)},
    mute(v){muted=v;set();on()},
    /** the page is not in front: nothing is sent */
    away(v){away=v;set();if(!v)wake()},
    leave(){if(shut)return;shut=true;globalThis.removeEventListener?.('pointerdown',wake);stop(stream);stream=null;for(const p of all.values())quiet(p);all.clear();return room?.leave()?.catch?.(()=>{})}}}
