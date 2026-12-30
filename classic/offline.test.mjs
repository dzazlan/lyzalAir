// the list for offline play must describe exactly the files that are published
import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
execFileSync(process.execPath,[fileURLToPath(new URL('../tools/stamp-cache.mjs',import.meta.url)),'--check'],{stdio:'inherit'});console.log('offline list is right');
