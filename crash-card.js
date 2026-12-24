// What happened, what broke and what to do next, after a crash.
export const PARTS={nose:'Nose',body:'Cabin',wingL:'Left wing',wingR:'Right wing',engineL:'Left engine',engineR:'Right engine',gear:'Landing gear',tail:'Tail'};
export function damageLines(damage){
 return Object.keys(PARTS).filter(k=>damage[k]>=.05).sort((a,b)=>damage[b]-damage[a]).map(k=>({key:k,broken:damage[k]>=1,text:PARTS[k]+(damage[k]>=1?' broken':' damaged '+Math.round(damage[k]*100)+'%')}));
}
export function crashTip(c){
 if(c.water&&!c.sea)return ['Down in the sea','This plane has wheels, so it needs a runway.'];
 if(c.water)return ['Hard water landing','Come down slower and keep the nose up a little.'];
 if(c.gearUp)return ['Landed without wheels','Tap GEAR and check it says DOWN before you land.'];
 if(/wing/i.test(c.msg))return ['A wing hit the ground','Keep the wings level when you are close to the ground.'];
 if(/collision|building|struct/i.test(c.msg))return ['That hit something','Stay higher until you are clear of buildings and other planes.'];
 if(c.sink>7)return ['That was too hard','Pull back gently just before the wheels touch.'];
 return ['The plane is badly damaged','Slow down early and keep the wings level.'];
}
export function createCrashCard(actions,root=document.body){
 const el=(t,c,x='')=>{const e=document.createElement(t);if(c)e.className=c;e.textContent=x;return e;};
 const box=el('div','crashCard');box.id='crashCard';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-label','Crash report');
 const title=el('h2'),tip=el('p'),list=el('ul'),row=el('div','crashActions');
 const button=(label,fn,c='')=>{const b=el('button',c,label);b.type='button';b.onclick=async()=>{for(const x of row.children)x.disabled=true;try{await fn();}finally{for(const x of row.children)x.disabled=false;}};row.appendChild(b);return b;};
 const again=button('Try the landing again',()=>actions.landing(),'main'),retry=button('Start this flight again',()=>actions.retry());
 button('Look at the wreck',()=>{box.hidden=true;});button('Main menu',()=>actions.menu());
 box.append(title,tip,list,row);root.appendChild(box);
 return {box,hide(){box.hidden=true;},
  show(info,damage,canLand){const [t,p]=crashTip(info);title.textContent=t;tip.textContent=p;
   list.replaceChildren(...damageLines(damage).map(d=>el('li',d.broken?'broken':'',d.text)));again.hidden=!canLand;retry.className=canLand?'':'main';box.hidden=false;}};
}
