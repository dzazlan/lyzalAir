// Writes the fingerprint of the big files into sw.js, and offline.json: every file of the game with its own fingerprint and size.
// Run it after ANY change, right before publishing. With --check it only says whether it is right.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)),src=fs.readFileSync(root+'sw.js','utf8'),big=new RegExp(src.match(/const big=\/(.*)\/;/)[1]),h=createHash('sha256');
const walk=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){if(f.name.startsWith('.')||f.name==='node_modules')continue;const p=path.join(d,f.name);if(f.isDirectory())walk(p);else{const u='/'+path.relative(root,p);if(big.test(u)){h.update(u);h.update(fs.readFileSync(p));}}}};walk(root);
const id='lz-heavy-'+h.digest('hex').slice(0,10),out=src.replace(/HEAVY='[^']*'/,`HEAVY='${id}'`);
const files={},skip=/^(sw\.js|offline\.json|release\.json|classic\/release\.json|tools\/.*|.*\.md|(aircraft|weather|graphics|graphics-style)-preview\.html|kandu\.html|tests\/.*|p\/(lz-.*|plane)\.png|.*\.test\.m?js|.*\.txt)$/;
const every=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){if(f.name.startsWith('.')||f.name==='node_modules')continue;const p=path.join(d,f.name);if(f.isDirectory())every(p);else{const u=path.relative(root,p).split(path.sep).join('/');if(skip.test(u))continue;const b=fs.readFileSync(p);files[u]=[createHash('sha256').update(b).digest('hex').slice(0,16),b.length];}}};every(root);
const list=JSON.stringify({version:JSON.parse(fs.readFileSync(root+'release.json','utf8')).version,files}),had=fs.existsSync(root+'offline.json')?fs.readFileSync(root+'offline.json','utf8'):'';
if(process.argv.includes('--check')){if(out!==src||list!==had){console.error('sw.js or offline.json is out of date: run node tools/stamp-cache.mjs');process.exit(1);}}else{fs.writeFileSync(root+'sw.js',out);fs.writeFileSync(root+'offline.json',list);}
console.log(id,Object.keys(files).length+' files',(Object.values(files).reduce((n,f)=>n+f[1],0)/1e6).toFixed(1)+' MB');
