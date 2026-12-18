import {readdirSync,readFileSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {localVars} from './local-vars.mjs';
const secrets=Object.entries(localVars()).filter(([k,v])=>/(?:KEY|TOKEN|SECRET|PASSWORD)/.test(k) && v.length>=12).map(([,v])=>v);
const files=execFileSync('git',['diff','--cached','--name-only','-z']).toString().split('\0').filter(Boolean);
function walk(dir){for(const name of readdirSync(dir)){const path=dir+'/'+name;if(statSync(path).isDirectory())walk(path);else files.push(path);}}
walk('dist');
let failed=false;
for(const path of files){const b=readFileSync(path);if(secrets.some(v=>b.includes(Buffer.from(v)))){console.log('Private value detected in '+path);failed=true;}}
console.log(JSON.stringify({scannedFiles:files.length,privateValuesChecked:secrets.length,passed:!failed}));
process.exit(failed?1:0);
