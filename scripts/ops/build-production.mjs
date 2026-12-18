import {spawnSync} from 'node:child_process';
import {localVars} from './local-vars.mjs';
const id = localVars().NEXT_PUBLIC_CLARITY_PROJECT_ID;
if (!id || !/^[a-z0-9]+$/i.test(id)) throw Error('Missing public Clarity project ID');
// Only this public value crosses into the build process.
const result = spawnSync('npm.cmd', ['run','build'], {shell:true, stdio:'inherit', env:{...process.env,NEXT_PUBLIC_BUILD_ENV:'production',NEXT_PUBLIC_CLARITY_PROJECT_ID:id}});
process.exit(result.status ?? 1);
