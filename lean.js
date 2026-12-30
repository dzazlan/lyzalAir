// Memory on tablets. A tablet closes a page that holds too much, so pictures leave the memory as soon as the graphics card has its own copy,
// and the big ground textures are as large as the device can carry. step: 0 normal, 1 and 2 after the tablet had to stop the game once or twice.
const coarse=!!globalThis.matchMedia?.('(pointer:coarse)').matches;
let step=0;try{const s=JSON.parse(localStorage.getItem('lzsim_light2')||'null');if(s&&Date.now()-s[1]<6048e5)step=s[0];}catch{}
export const LEAN={coarse,step:coarse?step:0,
 chart:!coarse?2048:step?1024:1536,   // how far the finest satellite pictures reach round the aircraft; their sharpness stays the same
 open:coarse?2:3};
/** lets go of the picture behind a texture once it is on the graphics card */
export function slim(t){const was=t.onUpdate;t.onUpdate=x=>{was?.(x);const i=t.image;if(!i||!i.width)return;const d={width:i.width,height:i.height,depth:i.depth,data:null};t.source.data=d;t.onUpdate=was||null;i.close?.();if(i.getContext)i.width=i.height=0;};return t;}
/** the same for shapes that stand still: only the corners stay, for wheels and feet */
function gone(){this.array=null;}
export const slimShape=g=>{for(const k in g.attributes)if(k!=='position')g.attributes[k].onUpload(gone);return g;};
/** one after the other, so that their peaks do not add up */
let tail=Promise.resolve();export const single=f=>{const p=tail.then(f,f);tail=p.catch(()=>{});return p;};
