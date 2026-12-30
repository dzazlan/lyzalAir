// What a drone can fly into: every tree on the map, one by one, the houses and masts of the town, and the moored boats. Read from the same data that draws them. Test: node --test tests/drone.test.mjs
const {sin,cos,abs,min,hypot,floor}=Math;
/** the bodies of trees.js as simple forms, in their own metres. crown: middle x, y and how wide and high it reaches from there; trunk: how thick, how high, and how far it leans over by its top */
const BODY=[[.4,12.6,2.5,1.5,.32,12.4,.4],[4.1,12.6,2.5,1.5,.32,12.4,4.1],[.2,5.7,2.7,2.8,.32,4,0],[0,4.2,3.1,1.9,.25,3,0],[.1,6.2,1.7,3.6,.22,5,0],[.2,3.9,2.6,1.2,.18,3,0],[-.2,3.4,2.7,1.1,.18,3,0],[0,1.6,2.2,1.5,0,0,0],[0,1.6,1.9,1.6,0,0,0],[-.2,3.6,1.6,1.4,.2,2.6,0],[0,3.1,1.8,1.4,.2,2,0]];
/** p: {x, y, z, size, turn, body}, one plant. r: how large the thing is that flies */
export function inPlant(p,X,Y,Z,r=.18){const dx=X-p.x,dz=Z-p.z,k=1/p.size,c=cos(p.turn),s=sin(p.turn),x=(c*dx+s*dz)*k,z=(c*dz-s*dx)*k,y=(Y-p.y)*k,g=r*k,[cx,cy,w,h,t,top,lean]=BODY[p.body];
  if(((x-cx)/(w+g))**2+(z/(w+g))**2+((y-cy)/(h+g))**2<1)return true;
  return t>0&&y>-1&&y<top&&hypot(x-lean*(y>0?y/top:0)**1.6,z)<t+g}
/** plants(X,Z,r): the plants within r metres. town: {houses, masts}, or a function that gives them once they are there. ground(X,Z): height of the land. boats(X,Y,Z): is there one */
export function createSolids({plants=()=>[],town=()=>null,ground=()=>1.5,boats=()=>false}={}){
  const S=60,cells=new Map(),key=(X,Z)=>floor(X/S)+','+floor(Z/S);let from=null,near=[],at=null;
  const sort=d=>{from=d;cells.clear();for(const h of d.houses){const k=key(h[0],h[1]);(cells.get(k)||cells.set(k,[]).get(k)).push(h)}};
  const house=(X,Y,Z)=>{const d=town();if(!d)return false;if(d!==from)sort(d);
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const[x,z,a,w,l,kind,floors]of cells.get(key(X+i*S,Z+j*S))||[]){const dx=X-x,dz=Z-z,c=cos(a),s=sin(a),u=abs(c*dx+s*dz)-w/2-.35,v=abs(c*dz-s*dx)-l/2-.35;if(u>0||v>0)continue;
      // a flat roof has a low wall round it; the others rise from the walls to a ridge
      const g=ground(x,z)+.35+(kind===5?7:floors*3.05);if(Y<g+(kind===3?1.2:min(-u,-v)*.45+.25))return true}
    return(d.masts||[]).some(([x,z,h])=>Y<1.5+h&&hypot(X-x,Z-z)<(h>40?2.6:1.5)*(1-Y/h*.8)+.3)};
  return{/** what stands there: 'tree', 'house', 'boat' or null */
    hit(X,Y,Z){if(Y>62)return null;if(Y<20){if(!at||hypot(X-at[0],Z-at[1])>9){at=[X,Z];near=plants(X,Z,18)}for(const p of near)if(inPlant(p,X,Y,Z))return'tree'}return house(X,Y,Z)?'house':boats(X,Y,Z)?'boat':null},
    /** when the plants round about have changed */fresh(){at=null}}}
