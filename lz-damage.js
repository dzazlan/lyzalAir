// How much a blow breaks: from damage.js of Lyzal Air, unchanged.
const strength = {nose:18,body:25,wingL:10,wingR:10,engineL:13,engineR:13,gear:9,tail:11};
export function impactDamage(key,energy,mass) {
  const speed2 = 2*energy/mass;
  return Math.min(1,Math.max(0,(speed2-9)/(strength[key]**2-9)));
}

export function landingLoads(sink,up,pitch,belly,groundSpeed=0){
  const hard=Math.max(0,sink-3.5);
  const unsafeAttitude=Math.max(0,.85-up)*Math.min(1,groundSpeed/25);
  const noseFirst=Math.max(0,-pitch-.10);
  return {
    gear:belly?0:Math.min(1,(hard/6)**2),
    nose:Math.min(1,noseFirst*(2+Math.min(2,groundSpeed/25))),
    body:Math.min(1,(belly?.24:0)+(Math.max(0,sink-(belly?3:7))/6)**2+Math.max(0,.8-up)*2+unsafeAttitude*.7)
  };
}

