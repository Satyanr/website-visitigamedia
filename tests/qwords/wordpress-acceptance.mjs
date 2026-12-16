import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { STATIC_ROUTES } from '../../scripts/seo-build-lib.mjs';

const sourceOffline = await new Promise((done) => {
  const socket = connect({ host: '127.0.0.1', port: 43318 }, () => { socket.destroy(); done(false); });
  socket.once('error', () => done(true));
  socket.setTimeout(500, () => { socket.destroy(); done(true); });
});
assert.ok(sourceOffline, 'WordPress source database must be disconnected');
const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
const work = process.env.QWORDS_WP_MIGRATION_WORK;
const parent = process.env.QWORDS_WP_TARGET_PRIVATE;
const fixture = join(parent, 'http-fixture');
const pub = join(fixture, 'public');
await mkdir(join(pub,'admin'), { recursive: true });
await copyFile('artifacts/qwords/qwords-private/shell.html', join(fixture,'shell.html'));
await copyFile('artifacts/qwords/public_html/admin/index.html', join(pub,'admin/index.html'));
await copyFile('artifacts/qwords/public_html/404.html', join(pub,'404.html'));
const site = 'https://qwords-stage.example.test';
const base = 'http://127.0.0.1:4192';
await writeFile(join(fixture,'build.json'), JSON.stringify({ site_url:site, staging:true, static_routes:STATIC_ROUTES, legacy_apps:['smart-classroom','uai'] }));
const mapPath = resolve('artifacts/wordpress-migration-redirects.json').replaceAll('\\','/');
const mapping = await read(mapPath).catch((error) => { if (error.code === 'ENOENT') return []; throw error; });
for (const { target } of mapping) {
  if (!target || target.startsWith('/media/') || !/\.(?:jpeg|jpg|png|webp|pdf)$/.test(target)) continue;
  const path = decodeURIComponent(target.slice(1));
  assert.ok(!path.split('/').includes('..'));
  const file = join(pub,path);
  await mkdir(dirname(file),{recursive:true});
  await copyFile(join('public',path),file);
}
const configPath = join(parent,'config.php').replaceAll('\\','/');
await writeFile(join(fixture,'config.php'), `<?php $config=require '${configPath}'; if(is_file('${mapPath}')) $config['migration_routes']=json_decode(file_get_contents('${mapPath}'),true); return $config;`);
const { tables: old } = await read('artifacts/qwords-staging-snapshot-candidate.json');
const { tables: migrated } = await read('artifacts/qwords-wordpress-content-export.json');
const { files: media } = await read(join(work,'media-manifest.json'));
const inventory = await read(join(work,'source-inventory.json'));
const stable = (rows) => rows.toSorted((a,b) => String(a.id??a.slug).localeCompare(String(b.id??b.slug)));
for (const table of Object.keys(old)) {
  if (['news','portfolios'].includes(table)) continue;
  const copy = (rows) => rows.map((row) => {
    const value = {...row};
    if (table === 'homepage_content') delete value.featured_portfolio_ids;
    if (table === 'service_landings') delete value.service_landing_portfolios;
    return value;
  });
  assert.deepEqual(stable(copy(migrated[table])),stable(copy(old[table])),table);
}
for (const name of ['news','portfolios']) {
  const original = inventory.filter((row) => (row.type === 'post' ? 'news' : 'portfolios') === name);
  assert.deepEqual(migrated[name].map(row=>row.id).sort(),original.map(row=>row.id).sort());
  assert.ok(migrated[name].every(row=>!old[name].some(previous=>previous.id===row.id)));
}
const projectIds = new Set(migrated.portfolios.map(({id})=>id));
assert.ok(migrated.homepage_content[0].featured_portfolio_ids.every(id=>projectIds.has(id)));
assert.ok(migrated.service_landings.flatMap(row=>row.service_landing_portfolios).every(row=>projectIds.has(row.portfolio_id)));
const php = process.env.PHP_BINARY || 'php';
const account = JSON.parse(execFileSync(php,['tests/qwords/wordpress-test-admin.php',join(parent,'config.php')],{encoding:'utf8'}));
const server = spawn(php,['-S','127.0.0.1:4192','-t',pub,'tests/qwords/mysql-router.php'],{
  env:{...process.env,QWORDS_TEST_PUBLIC_ROOT:pub,QWORDS_TEST_PRIVATE_ROOT:fixture}, stdio:'ignore',windowsHide:true,
});
try {
  const http = (path,options) => fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(12000),...options});
  let ready=false;
  for(let i=0;i<50;i++){
    try { ready=(await http('/robots.txt')).ok; } catch { /* starting */ }
    if(ready) break;
    await setTimeout(100);
  }
  assert.ok(ready);
  const sitemap = await (await http('/sitemap.xml')).text();
  for (const row of inventory) {
    for (const locale of ['id','en']) {
      const path = row.target.replace(/^\/id\//,`/${locale}/`);
      const result = await http(path);
      assert.equal(result.status,200,path);
      const html = await result.text();
      const sourcePath = row.target.replace(/^\/(en|id)\//,'/id/');
      assert.ok(html.includes(`rel="canonical" href="${site+sourcePath}"`),path);
      assert.doesNotMatch(html,/wp-content\/uploads|staging\.visitigamedia\.com/i,path);
      assert.equal(sitemap.includes(`<loc>${site+path}</loc>`),locale === 'id',path);
      assert.equal((await http(path,{method:'HEAD'})).status,200,path);
    }
  }
  for (const row of media) {
    const path = '/media/'+row.target;
    const request=await http(path);
    assert.equal(request.status,200,path);
    const buffer=Buffer.from(await request.arrayBuffer());
    assert.equal(createHash('sha256').update(buffer).digest('hex'),row.sha256,path);
    assert.equal((await http(path,{method:'HEAD'})).status,200,path);
  }
  console.log(`Verified ${2*inventory.length} bilingual detail routes and ${media.length} stored media files.`);
  for (const row of mapping.filter(({target})=>/^\/(?:id|en)\/(?:news|portfolio)\/[^/]+\/$|^\/media\//.test(target??''))) {
    for (const method of ['GET','HEAD']) {
      const r=await http(row.source,{method});
      assert.equal(r.status,301,row.source);
      assert.equal(r.headers.get('location'),row.target,row.source);
      await r.arrayBuffer();
      const target = await http(row.target,{method});
      assert.equal(target.status,200,row.target);
      await target.arrayBuffer();
    }
  }
  console.log('GET and HEAD resolve the migrated content and managed media redirects.');
  const signedIn=await http('/api/session',{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(account)});
  assert.equal(signedIn.status,200);
  const credentials={Origin:site,'Content-Type':'application/json','Cookie':signedIn.headers.get('set-cookie').split(';')[0],
    'X-CSRF-Token':(await signedIn.json()).csrf};
  for (const table of ['news','portfolios']) {
    const sample=structuredClone(migrated[table][0]);
    delete sample.id;
    delete sample.created_at;
    delete sample.updated_at;
    sample.slug='wordpress-migration-crud-fixture';
    const post = await http('/api/admin/'+table,{method:'POST',headers:credentials,body:JSON.stringify(sample)});
    assert.equal(post.status,200,table);
    const created=(await post.json()).rows[0];
    const byId='/api/admin/'+table+'?filters='+encodeURIComponent(JSON.stringify([['id','eq',created.id]]));
    assert.equal((await http(byId,{headers:credentials})).status,200);
    const field=table==='news'?'content':'overview';
    const edited=await http(byId,{method:'PATCH',headers:credentials,body:JSON.stringify({[field]:'<p>Edited gallery <script>ignore()</script></p>'})});
    assert.equal(edited.status,200);
    assert.match((await edited.json()).rows[0][field], /^<p>Edited gallery\s*<\/p>$/);
    assert.equal((await http(byId,{method:'DELETE',headers:credentials})).status,200);
  }
  console.log({ sourceDatabaseOffline:sourceOffline, records:inventory.length, bilingualDetails:2*inventory.length, media:media.length, products:migrated.products.length, crud:['news','portfolios'] });
} finally {
  if (server.exitCode === null) {
    server.kill();
    await once(server,'exit');
  }
}
