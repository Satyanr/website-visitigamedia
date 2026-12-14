import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { join } from 'node:path';

const [work, baselinePath, inventoryPath, outRules, outInventory] = process.argv.slice(2);
if (!outInventory) throw new Error('Usage: wordpress-redirects.mjs WORK BASELINE_RULES OLD_CSV OUTPUT_RULES OUTPUT_CSV');
const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
const known = await read(baselinePath);
const posts = await read(join(work,'source-inventory.json'));
const source = await read(join(work,'source.json'));
const { sources: assets } = await read(join(work,'media-manifest.json'));
const oldTarget = new Map(await read('docs/wordpress-dummy-portfolio-crosswalk.json').then(Object.entries));
const origin = 'https://visitigamedia.com';
const byId = new Map(posts.map((p) => [p.wp_id,p]));
const byPath = new Map();
const safe = (slug) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
const mediaPath = (path) => '/wp-content/uploads/' + path.split('/').map(encodeURIComponent).join('/');
const table = (await readFile(inventoryPath,'utf8')).trim().split(/\r?\n/).map((line) =>
  [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(([,value])=>value.replaceAll('""','"')));
const [head,...body] = table;
const inventory = body.map((row) => Object.fromEntries(head.map((key,i)=>[key,row[i]])));
const indexed = new Map(inventory.map((row) => [new URL(row.url).pathname + new URL(row.url).search,row]));
const rules = new Map();
const utm = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content'];
function add(old, target, evidence, kind, wpId = '') {
  assert.ok(old.startsWith('/') && target.startsWith('/'));
  rules.set(old, { source:old, target, status:301, evidence, preserve_query:utm });
  if (!indexed.has(old)) {
    const row = { kind,url:origin+old,last_modified:'',evidence,wp_id:String(wpId),candidate_target:'' };
    inventory.push(row);
    indexed.set(old,row);
  }
  const row=indexed.get(old);
  Object.assign(row,{ target,disposition:'mapped_301',review_group:'identical_content',
    decision_batch:'deploy_validated_301',replacement_evidence:'isolated_wordpress_etl' });
  if (wpId) row.wp_id=String(wpId);
}
for (const post of posts) {
  const id = post.wp_id;
  const kind = post.type === 'post' ? 'post' : 'dt_portfolio';
  const fromSite = inventory.find((row) => row.kind === kind && Number(row.wp_id) === id);
  const slug = post.old_slug;
  const fallback = slug && safe(slug) ? `/${kind === 'post' ? '' : 'project/'}${slug}/` : null;
  const path = fromSite ? new URL(fromSite.url).pathname : fallback;
  if (path) {
    if (byPath.has(path) && byPath.get(path) !== id) throw new Error('Conflicting documented legacy path for ' + id);
    byPath.set(path,id);
  }
}
for (const rule of known) {
  const currentPath = /^\/(id|en)\/(portfolio|news)\/([^/]+)\/$/.exec(rule.target ?? '');
  if (!currentPath) {
    rules.set(rule.source,rule);
    continue;
  }
  const selector = /[?&]p=(\d+)$/.exec(rule.source);
  const id = selector ? Number(selector[1]) : byPath.get(rule.source);
  const mapped = byId.get(id) ?? (currentPath[2] === 'portfolio'
    ? byId.get(oldTarget.get(currentPath[3])) ?? posts.find(p=>p.type==='dt_portfolio'&&p.slug===currentPath[3])
    : null);
  if (mapped) {
    const target = mapped.target.replace('/id/',`/${currentPath[1]}/`);
    add(rule.source,target,`Original WordPress record ${mapped.wp_id} migrated into Qwords. Historical evidence: ${rule.evidence}`,
      indexed.get(rule.source)?.kind ?? 'query_permalink',mapped.wp_id);
  }
}
for (const [old,id] of byPath) {
  const post = byId.get(id);
  if (!rules.has(old)) add(old,post.target,`Published record ${id} from the authorized WordPress database. Destination contains the migrated original.`,post.type,id);
}
for (const post of posts) {
  const old = '/?p=' + post.wp_id;
  if (!rules.has(old)) add(old,post.target,`WordPress post ID ${post.wp_id} belongs to the migrated original.`,'query_permalink',post.wp_id);
}
for (const asset of source.files) {
  const record = assets[asset.file];
  if (!record || record.sha256 !== record.original_sha256) continue;
  const old = mediaPath(asset.file);
  if (!rules.has(old)) add(old,record.path,'Public attachment copied byte-for-byte from the authorized uploads backup.','media',asset.ID);
  const alias = '/?attachment_id=' + asset.ID;
  if (!rules.has(alias)) add(alias,record.path,'Attachment ID resolves to the same byte-identical migrated media.','query_permalink',asset.ID);
}
for (const row of inventory) {
  const url=new URL(row.url);
  if (row.disposition==='mapped_301' && !rules.has(url.pathname+url.search)) {
    Object.assign(row,{target:'',disposition:'needs_review',decision_batch:'review_after_original_content_migration'});
  }
}
const csv = (row) => row.map((value) => '"' + String(value ?? '').replaceAll('"','""') + '"').join(',');
await writeFile(outRules,'[\n'+[...rules.values()].map((rule)=>'  '+JSON.stringify(rule)).join(',\n')+'\n]\n');
await writeFile(outInventory,[csv(head),...inventory.sort((a,b)=>a.kind.localeCompare(b.kind)||a.url.localeCompare(b.url)).map(row=>csv(head.map(key=>row[key])))].join('\n')+'\n');
console.log({ redirects:rules.size, indexedRows:inventory.length, originalArticlesAndProjects:posts.length });
