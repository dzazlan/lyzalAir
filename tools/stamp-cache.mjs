// Writes the fingerprint of the big files into sw.js. With --check it only says whether it is right.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)),src=fs.readFileSync(root+'sw.js','utf8'),big=new RegExp(src.match(/const big=\/(.*)\/;/)[1]),h=createHash('sha256');
const walk=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){if(f.name.startsWith('.')||f.name==='node_modules')continue;const p=path.join(d,f.name);if(f.isDirectory())walk(p);else{const u='/'+path.relative(root,p);if(big.test(u)){h.update(u);h.update(fs.readFileSync(p));}}}};walk(root);
const id='lz-heavy-'+h.digest('hex').slice(0,10),out=src.replace(/HEAVY='[^']*'/,`HEAVY='${id}'`);
if(process.argv.includes('--check')){if(out!==src){console.error('sw.js is out of date: run node tools/stamp-cache.mjs');process.exit(1);}}else fs.writeFileSync(root+'sw.js',out);console.log(id);
