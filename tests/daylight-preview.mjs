import assert from 'node:assert/strict';
import {daylightCamera} from '../kandu-colour-preview-post.js';
const srgb=y=>y<=.0031308?12.92*y:1.055*y**(1/2.4)-.055;
const previous=(l,eye)=>{const k=2**(Math.min(5,Math.max(-7,-eye-2.05))*.72+.76)*.67;return srgb((l*k/(l*k+.77))**1.11*.985);};
const current=(l,eye,brightness=.8)=>{const d=daylightCamera(.92,10,.7,.82,0,brightness);const old=2**(Math.min(5,Math.max(-7,-eye-2.05))*.72+.76)*.67;const k=Math.min(d.gain,old*.76*brightness/.8);return srgb((l*k/(l*k+.79))**1.24*.965);};
for(const eye of [-4,-2,0,2,4])for(const l of [.05,.18,.5,1,2,4,8,16,100]){
 const a=previous(l,eye),b=current(l,eye);
 assert(b<a,'default midday luminance must be lower than 10.0.3');
 assert(current(l,eye,.45)<b&&current(l,eye,1.25)>b);
}
assert.equal(daylightCamera(-.3,.02,.02,1,1).weight,0);
assert.equal(daylightCamera(.9,10,.7,.82,0).weight,1);
assert.equal(daylightCamera(.9,0,0,0,0).white,1.5);
console.log('Daylight grade: lower than previous across 45 representative luminance/meter combinations; slider monotonic; night unchanged.');
for(const l of [.18,1,3,8])console.log('Linear source',l,'10.0.3 display',previous(l,0).toFixed(3),'10.0.4 display',current(l,0).toFixed(3));
