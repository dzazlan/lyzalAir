/* No service-worker or destructive cache reset: compare the running build to
   the deployed same-origin manifest, then reload only on explicit request. */
(function(root){
  function compareVersion(a,b){
    const parts=v=>String(v).split('.').map(Number);
    const x=parts(a),y=parts(b);
    for(let i=0;i<3;i++){const diff=x[i]-y[i];if(diff)return Math.sign(diff);}
    return 0;
  }
  function validVersion(v){return typeof v==='string' && /^\d+\.\d+\.\d+$/.test(v);}
  function updateURL(href,version){const url=new URL(href);url.searchParams.set('v',version);return url.href;}
  const api={compareVersion,validVersion,updateURL};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(!root.document)return;
  const buttons=[...root.document.querySelectorAll('[data-update]')],statuses=[...root.document.querySelectorAll('[data-update-status]')];
  const current=root.document.getElementById('buildVersion').textContent.trim().replace(/^v/,'');
  let available=null,busy=false;
  const status=msg=>statuses.forEach(el=>el.textContent=msg);
  const labels=label=>buttons.forEach(b=>b.textContent=label);
  async function check(){
    if(busy)return;
    if(available){
      if(!root.confirm('Reload LyzalAir to install v'+available+'? Your current flight will end. Saved preferences will be kept.'))return;
      const off=root.__OFFLINE;
      if(off&&await off.has().catch(()=>null)){busy=true;labels('Downloading…');await off.renew(true);busy=false;if(!off.ready){labels('Try update again');return;}}
      root.location.replace(updateURL(root.location.href,available));return;
    }
    busy=true;buttons.forEach(b=>b.disabled=true);labels('Checking…');status('Looking for a newer version.');
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),9000);
    try{
      const url=new URL('release.json',root.location.href);url.searchParams.set('_',Date.now());
      const response=await root.fetch(url.href,{cache:'no-store',signal:controller.signal});
      if(!response.ok)throw Error('Update server unavailable');
      const data=await response.json();
      if(!validVersion(data.version))throw Error('Invalid release manifest');
      if(compareVersion(data.version,current)>0){available=data.version;labels('Install v'+available);status('A new version is ready. Tap Install to reload.');}
      else {labels('Check for update');status('You’re up to date — v'+current+'.');}
    }catch(e){labels('Try update again');status('Could not check for updates. Check your connection and try again.');}
    finally{clearTimeout(timer);busy=false;buttons.forEach(b=>b.disabled=false);}
  }
  buttons.forEach(b=>b.addEventListener('click',check));
})(typeof window!=='undefined'?window:globalThis);
