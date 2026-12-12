// package.json và package-lock.json phải khớp, nếu không `npm ci` trên GitHub sẽ lỗi ngay ở bước cài gói.
const assert = require('assert'), p = require('../package.json'), l = require('../package-lock.json').packages;
for (const [name, ver] of Object.entries({ ...p.dependencies, ...p.devDependencies })) {
  assert.strictEqual(l['node_modules/' + name]?.version, ver, `${name}: package.json ghi ${ver}, lock ghi ${l['node_modules/' + name]?.version}`);
}
console.log('lock test: OK');
