// Every word the game says. Plain language, one job per line. fly.js sends keys only; the wording depends on what is in the player's hands (touch, keys, pad).
const by=(d,t,k,p)=>d==='touch'?t:d==='pad'?(p??k):k;

// f: number formats of ui.js (f.alt(m), f.spd(m/s), f.hdg(rad)), n: ctx.fly.nav
export const HINT={
  undock:(d)=>by(d,'Push the power up a little to start the engines.','Tap Shift to start the engines.','Squeeze the right trigger to start the engines.'),
  clear:()=>'Right engine first, left once the crew is clear.',
  taxi_lane:(d)=>by(d,'Follow the dots out to the lane. Steer with your left thumb.','Follow the dots out to the lane. Steer with A and D.','Follow the dots out to the lane.'),
  line_up:()=>'Turn until you look straight down the lane.',
  full_power:(d)=>by(d,'All clear. Push the power all the way up.','All clear. Hold Shift for full power.','All clear. Full power.'),
  pull:(d)=>by(d,'Pull back gently and it will leave the water.','Hold S gently and it will leave the water.','Pull back gently and it will leave the water.'),
  climb:()=>'Airborne. Keep the wings level and let it climb.',
  flaps_up:(d)=>by(d,'Bring the flaps up.','Bring the flaps up with V.','Bring the flaps up with Y.'),
  on_course:()=>'On course.',
  turn_left:(d,f,n)=>`Turn left to ${f.hdg(n.turn??n.bearing)}.`,
  turn_right:(d,f,n)=>`Turn right to ${f.hdg(n.turn??n.bearing)}.`,
  climb_to:(d,f,n)=>by(d,'Pull back a little','Hold S','Pull back a little')+` and climb to ${f.alt(n.alt,50)}.`,
  descend:(d,f,n)=>by(d,'Ease the nose down','Hold W','Ease the nose down')+` and come down to ${f.alt(n.alt,50)}.`,
  flaps_down:(d)=>by(d,'Flaps down one step.','Flaps down one step with F.','Flaps down one step with X.'),
  slow_down:(d,f,n)=>`Take some power off and slow to ${f.spd(n.spd,5)}.`,
  speed_up:(d,f,n)=>`A little more power, up to ${f.spd(n.spd,5)}.`,
  // both levers in one line: in easy mode the stick alone sets the height, in real mode the power does
  too_high:(d)=>'A bit high. '+by(d,'Nose down','Hold W','Nose down')+', and some power off.',
  too_low:(d)=>'A bit low. '+by(d,'Pull back a little','Hold S','Pull back a little')+' and add power.',
  line_up_final:()=>'Line up with the lane ahead.',
  cut_power:(d)=>by(d,'Power down to idle.','Hold Ctrl until the power is at idle.','Power down to idle.'),
  hold_off:()=>'Hold the nose just above the horizon and let it settle.',
  taxi_dock:()=>'Follow the dots to the dock.',
  slow_dock:(d)=>by(d,'Power down to idle.','Hold Ctrl until the power is at idle.','Power down to idle.')+' The platform will be on your left.',
};
// for players who push to climb
const MIRROR={'Pull back':'Push forward','draw it towards you':'push it away from you','Draw it towards you':'Push it away from you','Draw the left stick towards you':'Push the left stick away from you','Hold S':'Hold W','Hold W':'Hold S','S pulls the nose up':'W brings the nose up'};
export const mirrored=t=>t.replace(new RegExp(Object.keys(MIRROR).join('|'),'g'),m=>MIRROR[m]);
export const AUTO=d=>'The autopilot is flying. '+by(d,'Tap Autopilot to take over.','Press X to take over.','Move the stick to take over.');
export const WARN={
  stall:()=>'Too slow. Nose down and add power.',sink:()=>'Sinking fast. Add power.',shallow:()=>'Shallow water ahead. Turn away.',land_ahead:()=>'Land ahead. Climb or turn.',
  bank:()=>'Too steep. Level the wings.',overspeed:()=>'Too fast. Take power off.',sunset:(d,f,n)=>`The light is going. The sun ${n.dark?'went down':'sets'} at ${f.clock(n.sunset)}.`,go_around:()=>'Too far down the lane. Full power and go round again.',wing:()=>'Wing close to the water.',
};
export const CRASH={hard:'Too hard for the floats. Back to the last safe place.',reef:'The floats struck the reef. Back to deep water.',land:'That was the beach, not the water. Back to the last safe place.',trees:'Into the palms. Back to the last safe place.',pier:'That was the jetty. Back to clear water.',wing:'A wing touched the water. Back to the last safe place.',nose:'The nose dug in. Back to the last safe place.',capsize:'Over she went. Back to the last safe place.',aground:'Aground. Back to deep water.',building:'Too close to the buildings. Back to clear water.',default:'That did not end well. Back to the last safe place.'};
// the first flight: what the step is called, and what to do
export const LESSON={
  power:['Power',(d)=>by(d,'Slide the handle on the right all the way up.','Hold Shift until the power is full.','Squeeze the right trigger all the way.')],
  step:['On the step',()=>'The nose comes up, then settles. Let it run; the floats are starting to skim.'],
  pull:['Lift off',(d)=>by(d,'Put your left thumb on the glass and draw it towards you, gently.','Hold S, gently.','Draw the left stick towards you, gently.')],
  climb:['Climb',(d,f,n)=>`You are flying. Keep it climbing to ${f.alt(183,50)}.`],
  level:['Level off',(d)=>by(d,'Lift your thumb. The aircraft holds its height by itself.','Let go of the keys. The aircraft holds its height by itself.','Let go of the stick. The aircraft holds its height by itself.')],
  turn:['Turn',(d)=>by(d,'Slide your left thumb to the side and hold it there.','Hold A or D.','Hold the left stick to the side.')],
  ring:['Fly through the ring',(d,f,n)=>n.ringRel>.4?'Turn right until you see the white ring, then fly through it.':n.ringRel<-.4?'Turn left until you see the white ring, then fly through it.':'Steer for the white ring.'],
  descend:['Come down',(d)=>by(d,'Bring the power down to about a third and let the nose drop a little.','Hold Ctrl until the power is about a third.','Ease the power back to about a third.')],
  flaps:['Flaps',(d)=>by(d,'Tap plus beside Flaps, twice. The wing lifts more and you can fly slowly.','Press F twice. The wing lifts more and you can fly slowly.','Press X twice. The wing lifts more and you can fly slowly.')],
  final:['Final approach',()=>'Follow the dots down to the lane.'],
  flare:['Touch down',()=>'Power to idle, hold the nose just above the horizon, and wait for the water.'],
  taxi:['Taxi',()=>'Follow the dots back to the dock. A little power is enough.'],
  dock:['Dock',()=>'Come alongside slowly, platform on your left.'],
  end:['That is all of it',()=>'You can fly anywhere in the country now.'],
};
// weather. a line each; the live world behind shows the rest. sky.js names the presets, words for unknown ones come from it
export const WEATHER_PICK=['calm','towers','squall'];   // what the start screen offers beside today's weather, from easy to hard; the rest comes up by itself with the season
export const WEATHER={
  calm:['Calm','Hardly a breath of wind. The lagoons lie flat as glass.'],
  fair:['Fair','Trade cumulus over the atolls and a light breeze.'],
  iruvai:['Iruvai','The dry north-east season. Clean air, small clouds, the reefs at their brightest.'],
  towers:['Showers','Tall clouds with rain under them, and sun between. Fly round them.'],
  rain:['Rain','Low grey cloud, wet windows and a short view.'],
  hulhangu:['Hulhangu','The south-west monsoon. A strong west wind, broken cloud and a rough sea outside the reefs.'],
  squall:['Storm','A wall of cloud with hard gusts, rain and lightning. For experienced hands.'],
};
