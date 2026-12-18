// Offline release audit. Reads only the supplied local copies.
import assert from 'node:assert/strict';
import { readFileSync, lstatSync, readdirSync, realpathSync } from 'node:fs';
import { resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = dirname(fileURLToPath(import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = name => readFileSync(resolve(root, name), 'utf8');
const json = name => JSON.parse(read(name + '.json'));
function list(base, prefix = '') {
  return readdirSync(resolve(base, prefix), {withFileTypes:true}).flatMap(item => {
    const name = prefix + item.name;
    assert(!item.isSymbolicLink(), name);
    if (item.isDirectory()) return list(base, name + '/');
    assert(item.isFile(), name);
    return [name];
  }).sort();
}
function verify(folder, name, digest, size) {
  const base = realpathSync(folder), file = resolve(base, name);
  assert(file.startsWith(base + sep) && lstatSync(file).isFile() && realpathSync(file).startsWith(base + sep), name);
  const bytes = readFileSync(file);
  if (size !== undefined) assert.equal(bytes.length, size, name);
  assert.equal(hash(bytes), digest, name);
}
for (const sub of ['', 'media/', 'legacy/']) {
  const base = resolve(root, sub);
  const files = read(sub + 'SHA256SUMS.txt').trim().split(/\r?\n/).map(line => {
    const [digest, name] = line.split('  ');
    verify(base, name, digest);
    return name;
  });
  assert.deepEqual(files.sort(), list(base).filter(x => x !== 'SHA256SUMS.txt'));
}
const delta = read('02-delta-production.sql');
assert(!/\b(?:DROP|TRUNCATE|DELETE|REPLACE\s+INTO|ALTER|CREATE|GRANT)\b/i.test(delta));
for (const statement of ['START TRANSACTION;', 'COMMIT;']) assert.equal(delta.split(statement).length, 2);
assert(delta.includes('ROLLBACK;') && delta.includes('RESIGNAL'));
assert.equal(delta.match(/WHERE (?:id='[a-f0-9-]+' AND )?cms_delta_authorized=1;/g)?.length, 237);
const cms = json('media/manifest'), legacy = json('legacy/manifest'), tables = json('snapshot').tables;
assert.deepEqual([cms.inventory.length, cms.files.length, cms.held.length, cms.storageExisting.length, cms.retained.length, legacy.files.length], [127,108,0,7,54,104]);
assert.deepEqual(cms.inventory.filter(x => x.decision === 'INSERT'), cms.files);
assert.equal(cms.inventory.filter(x => x.decision === 'RESERVE').length, 19);
for (const item of cms.inventory) {
  assert.equal(item.rights, 'CONFIRMED');
  assert.equal(hash(item.path), item.storage);
  assert.equal(legacy.originals.find(x => x.path === item.original)?.sha256, item.original_sha256);
}
for (const row of cms.verifiedRights) verify(resolve(root, 'media'), row.file, row.sha256, row.bytes);
const targets = new Map([...cms.files,...legacy.files].map(x => [x.url || '/media/' + x.path, x.sha256]));
assert.equal(new Set(targets.values()).size, 212);
for (const row of legacy.files) assert(/^\/wp-content\/uploads\/\d{4}\/\d{2}\/[a-z0-9_-][a-z0-9._-]*\.(jpe?g|png|webp|mp4)$/i.test(row.url));
const active = json('legacy/active-170');
assert.equal(active.length, 170);
for (const row of active) {
  assert.equal(targets.get(row.target), row.sha256);
  assert.equal(legacy.redirects.find(x => x.source === row.source)?.target || row.source, row.target);
}
const decisions = json('editorial');
for (const [t, count] of [['news',64],['portfolios',50]]) {
  const rows = tables[t];
  assert.equal(rows.length, count);
  for (const key of ['id','slug']) assert.equal(new Set(rows.map(y => y[key])).size, count);
  for (const y of decisions.filter(x => x.type === t)) {
    assert.equal(rows.some(x => x.id === y.sourceUUID), y.state === 'INSERT');
    if (y.state !== 'HOLD') assert(rows.some(x => x.id === y.uuid && x.slug === y.finalSlug));
  }
}
const approved = json('redirect-approved');
assert.equal(approved.length, 424);
const refs = v => new Set(JSON.stringify(v).match(/imported\/[\w.-]+/g) || []);
assert.equal(refs(tables).size, 79);
assert.equal(refs(approved.map(x => x.target)).size, 91);
assert.deepEqual(refs([tables,approved.map(x => x.target)]), new Set(cms.files.map(x => x.path)));
for (const [name, plan, counts] of [['simulation-redirects','redirect-review',[424,2,0]],['simulation-legacy','legacy-202',[122,74,6]]]) {
  const results = json(name), expected = json(plan);
  assert.equal(new Set(results.map(y => y.source)).size, expected.length);
  assert.deepEqual(['301','200','404'].map(s => results.filter(x => x.decision === s).length), counts);
  for (const {source,decision,target,checks,ok} of results) {
    const row = expected.find(x => x.source === source);
    assert(ok && row.decision === decision && row.target === target && row.reason);
    if (name === 'simulation-redirects') {
      const route = approved.find(y => y.source === source);
      if (decision === '301') assert.equal(route.target, target);
      else assert(!route);
    }
    if (decision === '301') assert(!approved.some(y => y.source === target) && target !== source);
    for (const key of ['GET','HEAD']) assert.deepEqual(checks[key],decision === '301' ? [301,target,200] : [+decision,'',0]);
  }
}
const report = json('validation');
for (const name of ['01-preflight.sql','02-delta-production.sql','03-verify.sql']) {
  for (const digest of Object.values(report.fingerprints)) assert(read(name).includes(digest));
}
const review = json('review-97');
assert.equal(new Set(review.map(x => x.source)).size, 97);
assert.equal(review.filter(x => x.before === '404' && x.decision === '301').length, 91);
const routes = [...json('redirect-review'), ...json('legacy-202')];
assert.equal(new Set(routes.map(x => x.source)).size, 628);
for (const row of review) assert.deepEqual(routes.find(x => x.source === row.source), row);
assert.deepEqual(routes.filter(x => x.decision === '404').map(x => x.source).sort(),
  ['/?p=184','/?page_id=54920','/author/administrator/','/dt_gallery/our-gallery/','/tag/c/','/test/'].sort());
assert.equal(routes.find(x => x.source === '/?page_id=363').target, '/en/');
const browser = json('browser-checks');
assert.equal(browser.length, 364);
assert(browser.every(x => x.ok && !x.errors.length && !x.broken.length));
for (const row of routes.filter(x => x.target?.includes('?'))) {
  const results = browser.filter(x => x.path === row.target);
  assert.equal(results.length, 2);
  assert(results.every(x => x.count > 0 && x.count === x.expect));
}
for (const row of tables.news) {
  assert(!/<(?:iframe|script|object|embed)\b|src="(?:https?:|data:|javascript:)/i.test(row.content));
}
assert.equal(decisions.filter(x => x.state === 'CONSOLIDATE').length,2);
assert.equal(decisions.filter(x => x.state === 'HOLD').length,0);
assert.equal(decisions.filter(x => x.type === 'news' && x.state === 'INSERT').length,59);
assert.equal(decisions.filter(x => x.type === 'portfolios' && x.state === 'INSERT').length,1);
for (const width of [390,1440]) assert.equal(new Set(browser.filter(x => x.width === width && x.ok).map(x => x.path)).size,182);
for (const row of cms.retained) verify(process.argv[2] || resolve(root,'../../public'), decodeURIComponent(row.path.slice(1)), row.sha256, row.bytes);
console.log('PASS | checksums, snapshot, SQL, HTTP evidence, browser, 54 static covers');
const [storage, archive, extracted] = process.argv.slice(3);
if (storage && storage !== '-') {
  for (const row of [...cms.storageExisting,...cms.files]) {
    assert.equal(hash(row.path),row.storage);
    verify(storage,row.storage,row.sha256,row.bytes);
  }
  console.log('PASS | local storage copy, 7 previous + 108 staged');
} else console.log('HOLD | combined private storage copy not supplied');
if (archive && archive !== '-') {
  const acl = 'wp-content/uploads/.htaccess';
  assert.deepEqual(list(archive),[acl,...legacy.files.map(x => x.url.slice(1))].sort());
  verify(archive,acl,hash(read('legacy/uploads-htaccess.txt')));
  for (const row of legacy.files) verify(archive,row.url.slice(1),row.sha256,row.bytes);
  console.log('PASS | isolated legacy tree, 104 media + .htaccess');
}
if (extracted && extracted !== '-') {
  assert.deepEqual(list(extracted),cms.files.map(x => x.storage).sort());
  for (const row of cms.files) verify(extracted,row.storage,row.sha256,row.bytes);
  console.log('PASS | isolated CMS tree, 108 media');
}
