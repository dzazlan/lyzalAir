// People and their things for docks and beaches. The figures themselves come from folk.js. pose: stand, wave, sit, lie, walk
import {Geo,M,TAU,mix} from './isles-geo.js';import {onto} from './folk.js';
export function person(G,x,y,z,ry,{pose='stand',as=null,shirt=[.70,.70,.68],legs=[.06,.08,.13],skin=[.30,.17,.10],hair=[.02,.018,.016],hat=null,bag=[.30,.24,.15],dress=false,crew=false,h=1.7,lod=0}={}){
  const n=as||{wave:'m_wave',sit:'m_sit',lie:'m_lie',walk:dress?'f_stride':'m_stride'}[pose]||(crew?'m_akimbo':dress?'f_hat':'m_relax');
  onto(G,n,lod,x,y,z,ry,{1:shirt,2:legs,3:skin,4:hair,5:crew?[.10,.10,.11]:[.50,.48,.44],6:hat||bag},M,h/1.7)}
export function suitcase(G,x,y,z,ry,c,s=1){G.at(x,y,z,ry,()=>{G.set(M.flat,c,{rough:.45});G.box(0,.05,0,.44*s,.62*s,.26*s,'tnsewb');G.set(M.flat,c.map(v=>v*.5));for(const e of[-.12,0,.12])G.box(e*s,.08,0,.03,.56*s,.27*s,'nsew');G.set(M.flat,[.05,.05,.05]);for(const e of[-1,1]){G.box(e*.17*s,0,0,.05,.06,.2*s,'nsew');G.bar([e*.1*s,.66*s,.09],[e*.1*s,.92*s,.09],.01,3)}G.bar([-.1*s,.92*s,.09],[.1*s,.92*s,.09],.014,3)})}
