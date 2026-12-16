// Offline editorial inventory. Reads a public content export and never opens URLs.
import { readFile, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { detailLanguages } from '../src/lib/detailLanguages.mjs';
import { STATIC_ROUTES } from './seo-build-lib.mjs';

const [snapshot, output] = process.argv.slice(2);
if (!snapshot || !output) throw new Error('Usage: node scripts/audit-seo-content.mjs PUBLIC_EXPORT OUTPUT.csv');
const { tables } = JSON.parse((await readFile(snapshot,'utf8')).replace(/^\uFEFF/,''));
const mappings = JSON.parse(await readFile('docs/wordpress-redirects.json','utf8'));
const origin = 'https://visitigamedia.com';
const routes = new Set(STATIC_ROUTES.map(path => path.replace(/\/$/,'')));
const aliases = new Map(mappings.map(r => [r.source,r.target]));
const topics = [
  [/smart\s?(?:classroom|room)|ruang kelas|education/i,'Smart classroom'],
  [/interactive|interaktif/i,'Interactive LED'], [/rental|sewa/i,'Rental LED screen'],
  [/outdoor|luar ruang/i,'Videotron outdoor'], [/indoor|dalam ruang/i,'Videotron indoor'],
  [/digital signage/i,'Digital signage'], [/instal(lation|asi)|pemasangan/i,'LED installation'],
  [/advertising|periklanan|iklan/i,'Advertising display'], [/videotron/i,'Videotron Indonesia'], [/\bLED\b/i,'LED display'],
];
const rows = [];
const counts = {};
const count = label => { counts[label] = (counts[label] || 0) + 1; };
for (const [table,kind] of [['news','news'],['portfolios','portfolio']]) {
  for (const item of tables[table]) routes.add('/' + kind + '/' + item.slug);
}
for (const [table,kind] of [['news','news'],['portfolios','portfolio'],['products','product'],['service_landings','services']]) {
  for (const row of tables[table]) {
    const detail = kind === 'news' || kind === 'portfolio';
    const languages = detail ? detailLanguages(row) : ['id','en'];
    for (const lang of languages) {
      const copy = { ...row, ...row['content_' + lang] };
      const title = copy.title || copy.name || '';
      const path = '/' + lang + '/' + kind + '/' + (row.slug ? row.slug + '/' : '');
      const url = origin + path;
      const body = copy.content || copy.overview || copy.intro || copy.description || '';
      const fragment = JSDOM.fragment(body);
      fragment.querySelectorAll('script,style,template').forEach(node => node.remove());
      const text = (fragment.textContent || '').replace(/\s+/g,' ').trim();
      const topic = topics.find(([pattern]) => pattern.test(title)) || topics.find(([pattern]) => pattern.test(text));
      const manualTitle = (row['seo_title_' + lang] || copy.seo_title || '').trim();
      const manualDescription = (row['seo_description_' + lang] || copy.seo_description || '').trim();
      const desc = manualDescription || copy.excerpt || copy.description || text.slice(0,160);
      const cover = row.cover_image || row.image_url || row.hero_image_url;
      const missingAlt = [...fragment.querySelectorAll('img')].filter(img => !img.getAttribute('alt')?.trim()).length;
      const missing = [], redirects = [], media = [];
      for (const anchor of fragment.querySelectorAll('a[href]')) {
        let link;
        try { link = new URL(anchor.getAttribute('href'),url); } catch { missing.push('URL invalid'); continue; }
        if (!['visitigamedia.com','www.visitigamedia.com','staging.visitigamedia.com'].includes(link.hostname)) continue;
        const full = link.pathname + link.search;
        if (aliases.has(full) || aliases.has(link.pathname)) { redirects.push(full); continue; }
        const route = link.pathname.replace(/^\/(id|en)(?=\/|$)/,'').replace(/\/$/,'');
        if (routes.has(route)) continue;
        if (link.pathname.startsWith('/media/')) { media.push(full); continue; }
        try { await access(join('public',decodeURIComponent(link.pathname))); } catch { missing.push(full); }
      }
      const todo = [];
      if (kind === 'product') todo.push('Tinjau teks kartu pada katalog bersama.');
      else {
        if (!manualTitle) todo.push('Tinjau judul fallback dan beri penekanan pada topik spesifik.');
        if (!manualDescription) todo.push('Tulis deskripsi unik berdasarkan isi.');
        if (desc.length < 60) todo.push('Perjelas konteks snippet.');
        if (!cover) todo.push('Periksa ketersediaan cover.');
        if (cover && !copy.cover_alt) todo.push('Verifikasi deskripsi gambar dari visual aslinya.');
      }
      if (detail && languages.length === 1) todo.push('Verifikasi bahasa sumber dan review terjemahan sebelum publikasi.');
      if (missingAlt) todo.push('Tinjau gambar isi yang belum memiliki alt.');
      if (redirects.length || missing.length) todo.push('Periksa tautan internal dan gunakan URL tujuan akhir.');
      if (kind === 'news') {
        if (!manualTitle) count('article_missing_manual_title');
        if (!manualDescription) count('article_missing_manual_description');
        if (!cover) count('article_missing_cover');
      }
      if (detail && languages.length === 1) count(kind + '_single_language');
      if (kind === 'portfolio' && cover && !copy.cover_alt) count('portfolio_title_as_alt');
      if (missing.length) count('rows_unresolved_links');
      if (redirects.length) count('rows_redirected_links');
      rows.push({kind,lang,title,url,manualTitle,manualDescription,desc,topic:topic?.[1] || '',missingAlt,cover:!!cover, alt:copy.cover_alt || '',missing,redirects,media,todo,
        source:manualDescription ? 'manual' : copy.excerpt ? 'excerpt' : 'konten',translation:detail ? languages.join('+') : lang});
    }
  }
}
const headers = ['jenis','bahasa','judul','URL halaman','SEO title manual','SEO description manual','sumber deskripsi','bahasa tersedia','cover','alt cover khusus','gambar isi tanpa alt','tautan tanpa target lokal','tautan via redirect','media perlu cek HTTP','keyword untuk review','rekomendasi'];
const csv = [headers];
for (const r of rows) {
  for (const key of ['manualTitle','manualDescription']) {
    if (r[key] && rows.some(o => o !== r && o.lang === r.lang && o[key].toLowerCase() === r[key].toLowerCase())) {
      r.todo.push(key === 'manualTitle' ? 'Bedakan judul yang berulang.' : 'Bedakan deskripsi yang berulang.');
      count('duplicate_' + key);
    }
  }
  csv.push([r.kind,r.lang,r.title,r.url,!!r.manualTitle,!!r.manualDescription,r.source,r.translation,r.cover,!!r.alt,r.missingAlt,
    [...new Set(r.missing)].join(' | '),[...new Set(r.redirects)].join(' | '),[...new Set(r.media)].join(' | '),r.topic,r.todo.join(' ') || 'Tinjau akurasi metadata terhadap isi.']);
}
const quote = value => {
  const s = String(value);
  return '"' + (/^[=+@\-\t\r]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"';
};
await writeFile(output,'\uFEFF' + csv.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n');
console.log(JSON.stringify({records:rows.length, counts},null,2));
