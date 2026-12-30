// node classic/engines.test.mjs : engines one by one, and the tilt of the tablet
import assert from 'node:assert/strict';import {thrust,together,settle,START} from './engines.js';import {attitude,deflect,doorWords} from './glass-ui.js';
const mk=(...s)=>s.map(side=>({side,on:true,start:0,lever:1})),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' is not '+b);
{const e=mk('L','R');near(thrust(e).share,1);near(thrust(e).pull,0);e[0].on=false;near(thrust(e).share,.5);near(thrust(e).pull,1);}                    // the left one off: the right one pulls the nose to the left
{const e=mk('L','L','R','R');e[3].on=false;near(thrust(e).share,.75);near(thrust(e).pull,-.5);e[2].start=2;near(thrust(e).pull,-1);}                    // one that is starting gives nothing yet
{const e=mk('L','R');e[1].lever=.5;near(thrust(e,1,true).share,.75);near(thrust(e,1,false).share,1);}
{const e=mk('L','R'),st={engOff:false,engStart:0},seen={off:false,start:0};
 st.engOff=true;together(e,st,seen);assert.ok(e.every(q=>!q.on));                                                                                      // somebody switched all of them off
 st.engOff=false;st.engStart=START;together(e,st,seen);assert.ok(e.every(q=>q.on&&q.start===START));                                                  // and starts them again
 e[0].start=0;settle(e,st,seen);assert.equal(st.engStart,0);assert.equal(st.engOff,false);together(e,st,seen);assert.equal(e[1].start,START);       // the first one runs: the game says running, the second goes on starting
 e[0].on=false;e[1].on=false;settle(e,st,seen);assert.equal(st.engOff,true);}
{const up=attitude(0,9.8,0);near(up.turn,0);near(up.lean,0);near(attitude(0,0,9.8).lean,90);assert.ok(attitude(-3,9,0).turn>0);near(attitude(9.8,0,0,90).lean,0);near(attitude(9.8,0,0,90).turn,0);near(attitude(0,-9.8,0,0,true).lean,0);
 const r=attitude(9,3,0,90),l=attitude(-9,-3,0,270);assert.ok(r.turn>0&&l.turn>0);}                                                                     // turned to the right in both ways of holding it
near(deflect(1,2,26),0);near(deflect(26,2,26),1);near(deflect(-60,2,26),-1);
assert.equal(doorWords('Door_1L'),'Door 1 left');assert.equal(doorWords('Door_Main_L'),'Main door');assert.equal(doorWords('Door_Cargo_Fwd'),'Cargo front');
console.log('engines ok');
