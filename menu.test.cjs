const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/menu-update.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),release=JSON.parse(fs.readFileSync(__dirname+'/release.json','utf8'));
const api=require('./menu-update.js');
assert.equal(api.compareVersion('4.10.0','4.2.0'),1);
assert.equal(api.compareVersion('4.2.0','4.2.0'),0);
assert.equal(api.compareVersion('4.1.9','4.2.0'),-1);
assert.equal(api.validVersion('4.2.0'),true);
assert.equal(api.validVersion('latest'),false);
assert.equal(api.updateURL('https://x.test/lyzalAir/?foo=1','4.3.0'),'https://x.test/lyzalAir/?foo=1&v=4.3.0');
assert.ok(html.includes('id="buildVersion">v'+release.version));
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
for(const k of ['start','launchHome','launchPlan','freeFlight','planBack','planeList','aptList','spawnList','go','resumeHome','homeSettings','loadCard','prog','loadTip','loadStage','loadPercent','bootMsg','menu','resume','missionsBtn','missionsBtn2','inspectFleet','explore','exploreTerminal','paintBtn','change'])assert.equal(ids.filter(x=>x===k).length,1,k);
assert.equal((html.match(/ data-update>/g)||[]).length,2);
function mock(version,fail=false,confirmed=true){
 const buttons=[{},{}],statuses=[{},{}];let replaced='',fetched='';
 buttons.forEach(b=>b.addEventListener=(event,handler)=>b.click=handler);
 const window={document:{querySelectorAll:key=>key==='[data-update]'?buttons:statuses,getElementById:()=>({textContent:'v4.2.0'})},location:{href:'https://x.test/lyzalAir/',replace:url=>replaced=url},confirm:()=>confirmed,fetch:async(url,opts)=>{fetched=url;assert.equal(opts.cache,'no-store');if(fail)throw Error('offline');return {ok:true,json:async()=>({version})};}};
 vm.runInNewContext(source,{window,URL,AbortController,Date,setTimeout,clearTimeout});
 return {buttons,statuses,get replaced(){return replaced},get fetched(){return fetched}};
}
(async()=>{
 let x=mock('4.2.0');await x.buttons[0].click();assert.match(x.statuses[1].textContent,/up to date/);assert.match(x.fetched,/release.json\?_/);
 x=mock('4.3.0');await x.buttons[1].click();assert.equal(x.buttons[0].textContent,'Install v4.3.0');await x.buttons[0].click();assert.match(x.replaced,/v=4.3.0/);
 x=mock('4.3.0',false,false);await x.buttons[0].click();await x.buttons[1].click();assert.equal(x.replaced,'');
 x=mock('4.2.0',true);await x.buttons[0].click();assert.match(x.statuses[0].textContent,/Could not check/);assert.equal(x.buttons[1].disabled,false);
 console.log('Menu: original controls, version, current/new/offline updates and reload confirmation passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
