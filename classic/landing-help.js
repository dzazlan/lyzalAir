// Landing guide: a small instrument and one plain sentence, built on the game's own ILS beams.
const D=Math.PI/180;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// The runway the pilot is lining up with, or null. course: ground track in radians, clockwise from north.
export function runwayAhead(list,X,Y,course,ilsDev){
 let best=null;
 for(const ils of list){
  const d=ilsDev(ils,X,Y),turn=wrap(course-ils.hdg*D);
  if(d.along<-150||d.along>13000||Math.abs(turn)>50*D||Math.abs(d.cross)>400+Math.max(0,d.along)*.35)continue;
  if(!best||d.along+Math.abs(d.cross)*3<best.d.along+Math.abs(best.d.cross)*3)best={ils,d,turn};
 }
 return best;
}

// f: along, cross (+ right of the line), turn, above (metres over the 3 degree path), agl, kt, vref, gear, flaps, sink (m/s down)
export function landingAdvice(f){
 const wide=25+Math.max(0,f.along)*.035,tall=12+Math.max(0,f.along)*.022;
 const x=Math.max(-1,Math.min(1,-f.cross/(wide*3))),y=Math.max(-1,Math.min(1,-f.above/(tall*3)));
 const say=(text,level='go')=>({text,level,x,y});
 if(!f.gear&&f.along<6000)return say('Wheels up! Tap GEAR','warn');
 if(f.agl<60&&f.sink>5)return say('Dropping too fast. Pull back gently','warn');
 if(f.agl<8)return say('Throttle to zero. Raise the nose a little','good');
 if(f.agl<60&&f.along<600&&Math.abs(f.cross)>45)return say('Not over the runway. Full power and go around','warn');
 // which way to steer: allow for the turn already being made
 const drift=f.cross+Math.sin(f.turn)*f.kt*.5144*9;
 if(Math.abs(drift)>wide)return say(drift>0?'Steer left a little':'Steer right a little');
 if(f.kt>f.vref*1.25&&f.along<9000)return say(f.flaps<3&&f.along<6000?'Too fast. Less power, more FLAPS':'Too fast. Less power');
 if(f.kt<f.vref*.92)return say('Too slow. Add power','warn');
 if(f.above>tall)return say('Too high. Nose down, less power');
 if(f.above<-tall)return say('Too low. Add power, nose up a little',f.agl<80?'warn':'go');
 if(f.flaps<3&&f.along<4000)return say('Tap FLAPS until FULL');
 return say(f.agl<40?'Looking good. Hold it there':'On the right path. Keep going','good');
}

export function createLandingHelp(root=document.body){
 const box=document.createElement('div');box.id='landingHelp';box.hidden=true;box.setAttribute('role','status');
 box.innerHTML='<div class="lhDial" aria-hidden="true"><i class="lhH"></i><i class="lhV"></i><b></b></div><div class="lhText"><small></small><strong></strong></div>';
 root.appendChild(box);
 const h=box.querySelector('.lhH'),v=box.querySelector('.lhV'),small=box.querySelector('small'),strong=box.querySelector('strong');
 let shown='',since=0;
 return {box,
  hide(){box.hidden=true;shown='';},
  // Always just under the instruments, however many lines they need.
  below(list){const y=Math.max(0,...list.map(e=>e.getBoundingClientRect().bottom));box.style.top=Math.round(y+8)+'px';},
  show(title,a,now=performance.now()){
   box.hidden=false;if(small.textContent!==title)small.textContent=title;
   v.style.transform='translateX('+(a.x*30).toFixed(1)+'px)';h.style.transform='translateY('+(-a.y*30).toFixed(1)+'px)';
   // A sentence stays long enough to read, unless something urgent comes up.
   if(a.text!==shown&&(a.level==='warn'||now-since>1300||!shown)){shown=a.text;since=now;strong.textContent=a.text;box.dataset.level=a.level;}
  }};
}
