import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(process.argv[2]||new URL('./weather-preview-map.js',import.meta.url),'utf8');
const {initMap}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.handlers={};this.hidden=false;this.clientWidth=800;this.clientHeight=600;}
  set innerHTML(html){this.ids={};for(const m of html.matchAll(/<([\w-]+)[^>]*\bid="([^"]+)"([^>]*)>/g)){const e=new Element(m[1]);e.id=m[2];e.hidden=/\bhidden\b/.test(m[3]);this.ids[e.id]=e;}}
  querySelector(s){return this.ids[s.slice(1)];}
  appendChild(e){this.children.push(e);e.parent=this;return e;}
  append(...els){els.forEach(e=>this.appendChild(e));}
  get firstChild(){return this.children[0];}
  get lastChild(){return this.children.at(-1);}
  remove(){this.parent.children=this.parent.children.filter(e=>e!==this);}
  addEventListener(t,f){this.handlers[t]=f;}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getContext(){return new Proxy({canvas:this,createLinearGradient:()=>({addColorStop(){}})}, {get:(t,k)=>k in t?t[k]:()=>{}});}
}
globalThis.devicePixelRatio=2;
globalThis.addEventListener=()=>{};
globalThis.requestAnimationFrame=f=>{f();return 1;};
for(const picture of [null,{on:new Set(),draw:()=>false,release(){}}]){
  globalThis.document={createElement:t=>new Element(t),head:new Element('head'),body:new Element('body')};
  const airport={X:0,Y:0,name:'Test Airport',len:3000};
  const plane={X:0,Y:0,hdg:0};
  let fleet=[{id:'737',label:'Boeing 737 MAX 10',X:3000,Y:2000,hdg:45,loaded:true,status:'parked'},{id:'ATR',label:'ATR 72',X:-4000,Y:0,hdg:180,loaded:true,status:'airborne'}];
  let picked;
  const map=initMap({world:{atolls:[],sites:[]},airports:()=>[airport],planePos:()=>plane,datum:{X:0,Z:0},picture,fleetMarks:()=>fleet,onPick:a=>picked=a});
  const root=document.body.children[0],$=s=>root.querySelector('#'+s);
  map.open();assert.equal(map.isOpen,true);
  $('mvFleet').onclick();assert.equal($('mvFleetPanel').hidden,false);
  assert.equal($('mvFleetList').children.length,2);
  for(let i=0;i<60;i++)map.refreshFleet();
  $('mvFleetList').firstChild.onclick();assert.equal($('mvName').textContent,'Boeing 737 MAX 10');
  assert.equal($('mvFly').hidden,true);assert.equal($('mvSet').hidden,true);
  fleet[0].status='taxiing';map.refreshFleet();assert.match($('mvSub').textContent,/Taxiing/);
  const canvas=$('mvCan'),tap=(x,y)=>{const e={pointerId:1,offsetX:x,offsetY:y};canvas.handlers.pointerdown(e);canvas.handlers.pointerup(e);};
  tap(400,300);assert.equal($('mvName').textContent,'Boeing 737 MAX 10');
  map.setMini(true);map.drawMini();
  fleet=fleet.slice(1);map.refreshFleet();assert.equal($('mvFleetList').children.length,1);assert.equal($('mvInfo').hidden,true);
  $('mvFleet').onclick();assert.equal($('mvFleetPanel').hidden,true);
  $('mvPlane').onclick();tap(400,300);assert.equal($('mvName').textContent,'Test Airport');assert.equal($('mvSet').hidden,false);$('mvSet').onclick();assert.equal(picked,airport);
  map.close();map.refreshFleet();assert.equal(map.isOpen,false);
}
console.log('Fleet map regression passed (satellite and vector, refresh, list, marker, mini map, airport, close).');
