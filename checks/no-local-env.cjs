// Preload for local checks/builds that must not load project secrets.
const fs = require('node:fs');
const path = require('node:path');
const { syncBuiltinESMExports } = require('node:module');
const secretFile = value => {
  if (value instanceof URL) value = require('node:url').fileURLToPath(value);
  return typeof value === 'string' && /^(?:\.env|\.dev\.vars)(?:\.|$)/.test(path.basename(value));
};
const missing = () => Object.assign(new Error('Local environment files disabled for this check'), { code: 'ENOENT' });
for (const name of ['statSync', 'lstatSync', 'readFileSync', 'openSync']) {
  const original = fs[name];
  fs[name] = function (file, ...args) {
    if (secretFile(file)) throw missing();
    return original.call(this, file, ...args);
  };
}
for (const name of ['stat', 'lstat', 'readFile', 'open']) {
  const original = fs.promises[name];
  fs.promises[name] = async function (file, ...args) {
    if (secretFile(file)) throw missing();
    return original.call(this, file, ...args);
  };
}
syncBuiltinESMExports();
