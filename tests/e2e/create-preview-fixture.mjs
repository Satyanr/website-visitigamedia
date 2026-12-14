import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { offlineBuildContent } from '../../scripts/prerender-defaults.mjs';

const { tables } = await offlineBuildContent();
const samples = JSON.parse(await readFile(new URL('../qwords/browser-data.json', import.meta.url), 'utf8'));
const schema = JSON.parse(await readFile(new URL('../../server/qwords/app/schema.json', import.meta.url), 'utf8'));
Object.assign(tables, { products: [], product_catalogue: [], ...samples });

for (const [table, rows] of Object.entries(tables)) {
  tables[table] = rows.map((row) => {
    const record = Object.fromEntries(Object.entries(row).filter(([column]) => Object.hasOwn(schema[table], column)));
    if (table === 'service_landings') record.service_landing_portfolios = [];
    return record;
  });
}

await mkdir('artifacts', { recursive: true });
await writeFile('artifacts/spa-fixture-content.json', JSON.stringify({ version: 1, tables }, null, 2));
