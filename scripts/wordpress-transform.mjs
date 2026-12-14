import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { JSDOM } from 'jsdom';
import sharp from 'sharp';

const [mode, sourceFile, archiveIndex, workDir] = process.argv.slice(2);
if (!['plan', 'transform'].includes(mode) || !workDir) {
  throw new Error('Usage: wordpress-transform.mjs plan|transform SOURCE_JSON ARCHIVE_INDEX WORK_DIRECTORY');
}
const readText = async (file) => (await readFile(file, 'utf8')).replace(/^\uFEFF/, '');
const source = JSON.parse(await readText(sourceFile));
const archive = new Set((await readText(archiveIndex)).split(/\r?\n/));
const base = 'https://visitigamedia.com/';
const archivePrefix = 'public_html/wp-content/uploads/';
const workspace = await realpath('.');
const output = await realpath(workDir);
if (!output.startsWith(workspace + sep)) throw new Error('Use a work directory inside the repository.');
const backupRoot = join(output, 'uploads');
const issues = [], identifiers = [], categories = [];
const requested = new Set(), media = new Map(), mediaBySource = new Map(), safeFiles = new Map();
const attachments = new Map(source.files.map((row) => [String(row.ID), row]));
const dom = new JSDOM('');
const maxBytes = 2097152;

function sha(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function stableId(namespace, key) {
  const h = sha(`visitigamedia:wordpress:${namespace}:${key}`);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function plain(value) {
  return JSDOM.fragment(value ?? '').textContent.replace(/\s+/g, ' ').trim();
}

function esc(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function wpMedia(value, post) {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    const path = decodeURIComponent(url.pathname);
    if (['visitigamedia.com','www.visitigamedia.com','192.168.107.141'].includes(url.hostname)
      && /(?:^|\/)wp-content\/uploads\//i.test(path)) return path.split(/wp-content\/uploads\//i)[1];
    const name = path.split('/').at(-1);
    const candidates = source.files.filter((file) => file.post_parent === post.ID && file.file.split('/').at(-1) === name);
    if (candidates.length === 1) return candidates[0].file;
  } catch { /* invalid URL */ }
  return null;
}

const byFile = new Map(source.files.map((row) => [row.file, row]));
const rows = source.posts.map((post) => {
  const type = post.post_type === 'post' ? 'news' : 'portfolios';
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.post_name) && post.post_name.length <= 120
    ? post.post_name : `wordpress-${post.ID}`;
  return { post, type, slug, id: stableId(type, post.ID) };
});
const taken = new Set();
const links = new Map([['/', '/id/'], ['/about/', '/id/about/'], ['/services/', '/id/services/'],
  ['/contact/', '/id/contact/'], ['/news/', '/id/news/'], ['/project/', '/id/portfolio/'], ['/projects/', '/id/portfolio/']]);
for (const row of rows) {
  const key = `${row.type}/${row.slug}`;
  if (taken.has(key)) row.slug = `wordpress-${row.post.ID}`;
  if (taken.has(`${row.type}/${row.slug}`)) throw new Error('Unresolved slug collision.');
  taken.add(`${row.type}/${row.slug}`);
  row.target = `/id/${row.type === 'news' ? 'news' : 'portfolio'}/${row.slug}/`;
  const old = `${row.type === 'news' ? '/' : '/project/'}${row.post.post_name}/`;
  links.set(old, row.target);
  links.set(`/?p=${row.post.ID}`, row.target);
  links.set(`/index.php?p=${row.post.ID}`, row.target);
}

async function asset(path, post, usage) {
  const report = (reason) => {
    if (mode === 'transform') issues.push({ wp_id: post.ID, kind: 'media', usage, source: path ?? '', reason });
    return null;
  };
  if (!path || !/^\d{4}\/\d{2}\/[^\/\\\u0000-\u001f]+\.(?:jpg|jpeg|png|webp|gif|pdf|mp4|webm)$/i.test(path)) return report('Unsupported, external or unsafe media path');
  const entry = archivePrefix + path;
  if (!archive.has(entry)) return report('File absent from authorized backup');
  requested.add(entry);
  if (mode === 'plan') return { path: '/media/planned', ext: extname(path).slice(1).toLowerCase() };
  if (!safeFiles.has(path)) {
    const file = join(backupRoot, entry);
    try {
      const info = await lstat(file);
      if (!info.isFile() || info.isSymbolicLink() || !((await realpath(file)).startsWith(backupRoot + sep))) {
        return report('Archive member is not a safe, regular file');
      }
      let ext = extname(path).slice(1).toLowerCase();
      if (info.size > maxBytes && ['gif', 'pdf', 'mp4', 'webm'].includes(ext)) return report(`File exceeds CMS limit (${info.size} bytes)`);
      if (info.size > 48 * 1024 * 1024) return report('Image exceeds offline decoding limit');
      const original = await readFile(file);
      let data = original;
      if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) {
        const image = sharp(data, { limitInputPixels: 48_000_000 });
        const metadata = await image.metadata();
        if ((metadata.pages ?? 1) === 1 && (data.length > maxBytes || Math.max(metadata.width, metadata.height) > 1800)) {
          data = await image.autoOrient().resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 84 }).toBuffer();
          ext = 'webp';
        }
      }
      if (data.length > maxBytes) return report('File still exceeds CMS limit after optimization');
      const hash = sha(data);
      const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
        pdf: 'application/pdf', mp4: 'video/mp4', webm: 'video/webm' }[ext];
      if (!media.has(hash)) {
        const target = `imported/${stableId('media', hash)}.${ext}`;
        const relative = 'files/' + target.split('/')[1];
        await writeFile(join(output, relative), data);
        media.set(hash, { target, file: relative, sha256: hash, bytes: data.length, mime, visibility: 'public' });
      }
      const record = media.get(hash);
      const selected = { path: '/media/' + record.target, ext, original_sha256: sha(original), sha256: hash };
      mediaBySource.set(path, selected);
      safeFiles.set(path, selected);
    } catch {
      return report('Could not read or decode archive member');
    }
  }
  return safeFiles.get(path);
}

function attachmentHtml(attachment) {
  if (!attachment?.file) return '';
  const path = '/wp-content/uploads/' + attachment.file.split('/').map(encodeURIComponent).join('/');
  const caption = plain(attachment.post_excerpt);
  const image = `<img src="${esc(path)}" alt="${esc(attachment.alt ?? '')}">`;
  return caption ? `<figure>${image}<figcaption>${esc(caption)}</figcaption></figure>` : image;
}

function shortcodeHtml(post) {
  const layout = ['vc_row', 'vc_column', 'vc_column_text', 'vc_column_teks', 'vc_row_inner', 'vc_column_inner'];
  return post.post_content.replace(/\[(\/?)([a-z_][\w-]*)(?=[\s\]])([^\]]*)\]/gi, (raw, close, name, input) => {
    if (layout.includes(name)) return '\n\n';
    const attributes = Object.fromEntries([...input.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
      .map(([, key, double, single]) => [key, double ?? single]));
    if (name === 'ultimate_heading') {
      return close ? '' : `<h3>${esc(plain(attributes.main_heading))}</h3>`;
    }
    if (name === 'vc_separator') return '<hr>';
    if (name === 'vc_video') return close ? '' : `<iframe src="${esc(attributes.link ?? '')}"></iframe>`;
    if (['vc_single_image', 'dt_fancy_image', 'gallery'].includes(name)) {
      if (close) return '';
      if (attributes.media) {
        const tag = /\.(?:mp4|webm)(?:$|\?)/i.test(attributes.media) ? 'video' : 'img';
        return `<${tag} src="${esc(attributes.media)}">${tag === 'video' ? '</video>' : ''}`;
      }
      const ids = (attributes.image_id ?? attributes.image ?? attributes.ids ?? '').split(/[\s,]+/).filter(Boolean);
      return ids.map((id) => {
        const file = attachments.get(id);
        if (!file && mode === 'transform') issues.push({ wp_id: post.ID, kind: 'media', usage: name, source: id, reason: 'Attachment unavailable or nonpublic' });
        return attachmentHtml(file);
      }).join('\n');
    }
    if (mode === 'transform') issues.push({ wp_id: post.ID, kind: 'markup', source: name, reason: 'Unsupported shortcode; inspect original content' });
    return '';
  });
}

function embedHost(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /^(?:www\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be|vimeo\.com|player\.vimeo\.com)$/.test(url.hostname);
  } catch { return false; }
}

async function transformHtml(post) {
  const html = shortcodeHtml(post);
  const content = JSDOM.fragment(html);
  content.querySelectorAll('script,style,object,embed,template,form').forEach((n) => n.remove());
  for (const element of content.querySelectorAll('picture')) element.replaceWith(...element.querySelectorAll('img'));
  for (const element of content.querySelectorAll('img,video,iframe,a')) {
    const tag = element.tagName.toLowerCase();
    const attribute = tag === 'a' ? 'href' : 'src';
    const value = element.getAttribute(attribute) ?? element.querySelector('source[src]')?.getAttribute('src') ?? '';
    const path = wpMedia(value, post);
    element.removeAttribute('srcset');
    element.removeAttribute('poster');
    element.removeAttribute('data-src');
    if (path || ['img', 'video'].includes(tag)) {
      const stored = path ? await asset(path, post, tag) : null;
      const accepted = stored && (tag === 'a' || (tag === 'video' ? ['mp4','webm'].includes(stored.ext)
        : ['jpg','jpeg','png','webp','gif'].includes(stored.ext)));
      if (accepted) {
        element.setAttribute(attribute, stored.path);
        element.querySelectorAll('source').forEach((node) => node.remove());
        if (tag === 'img' && !element.hasAttribute('alt')) element.setAttribute('alt', byFile.get(path)?.alt ?? '');
      } else if (tag === 'a') element.replaceWith(...element.childNodes);
      else {
        if (!path && mode === 'transform' && value) issues.push({wp_id:post.ID,kind:'external_media',usage:tag,source:value,reason:'No matching attachment in authorized backup'});
        element.replaceWith(dom.window.document.createTextNode(element.getAttribute('alt') ?? ''));
      }
    } else if (tag === 'iframe') {
      if (!embedHost(value)) {
        if (mode === 'transform') issues.push({ wp_id: post.ID, kind: 'markup', source: 'iframe', reason: 'Unsupported embed' });
        element.remove();
      }
    } else if (tag === 'a') {
      try {
        const url = new URL(value, base);
        if (/(?:^|\.)visitigamedia\.com$/i.test(url.hostname)) {
          const target = links.get(url.pathname + url.search) ?? (!url.search && links.get(url.pathname.replace(/\/?$/, '/')));
          if (target) element.setAttribute('href', target + url.hash);
          else {
            if (mode === 'transform') issues.push({ wp_id: post.ID, kind: 'link', source: url.pathname, reason: 'No migrated equivalent for internal link' });
            element.replaceWith(...element.childNodes);
          }
        }
      } catch { element.replaceWith(...element.childNodes); }
    }
  }
  const blocks = new Set('ADDRESS ARTICLE ASIDE BLOCKQUOTE DIV FIGURE H1 H2 H3 H4 H5 H6 HR OL P PRE TABLE UL VIDEO IFRAME'.split(' '));
  const out = dom.window.document.createElement('div');
  let paragraph = dom.window.document.createElement('p');
  function flush() {
    if (paragraph.textContent.trim() || paragraph.querySelector('img, a, br')) out.append(paragraph);
    paragraph = dom.window.document.createElement('p');
  }
  for (const child of [...content.childNodes]) {
    if (child.nodeType === 8) continue; // Gutenberg block annotations are not content.
    if (blocks.has(child.nodeName)) { flush(); out.append(child); }
    else if (child.nodeType === 3 && /\n\s*\n/.test(child.textContent)) {
      const parts = child.textContent.split(/\n\s*\n/);
      for (const [index, part] of parts.entries()) {
        if (index) flush();
        if (part) paragraph.append(part);
      }
    } else paragraph.append(child);
  }
  flush();
  return out.innerHTML.trim();
}

function projectFacts(html) {
  const text = plain(html.replace(/<\/(?:p|h[1-6]|div)>/gi, '$& '));
  const client = /\b(?:Client|Klien)\s*:\s*(.+?)(?=\s+(?:Category|Kategori|Date|Tanggal)\s*:|$)/i.exec(text)?.[1] ?? '';
  const months = ['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
  const date = new RegExp(`\\b(?:Date|Tanggal)\\s*:\\s*(${months.join('|')})\\s+(\\d{4})\\b`, 'i').exec(text);
  return { client, project_date: date ? `${date[2]}-${String(months.indexOf(date[1].toLowerCase()) + 1).padStart(2,'0')}` : null };
}

const tables = { news: [], portfolios: [] };
await mkdir(join(output, 'files'), { recursive: true });
for (const row of rows) {
  const { post, type, id, slug, target } = row;
  const metadata = Object.fromEntries(source.metadata.filter((x) => x.ID === post.ID).map((m) => [m.meta_key, m.meta_value]));
  const taxonomy = type === 'news' ? 'category' : 'dt_portfolio_category';
  const names = source.terms.filter((term) => term.ID === post.ID && term.taxonomy === taxonomy);
  const preferred = String(metadata[`_yoast_wpseo_primary_${taxonomy}`] ?? '');
  const category = names.find((term) => String(term.term_id) === preferred)?.name ?? names[0]?.name ?? '';
  const featured = attachments.get(String(metadata._thumbnail_id));
  const body = await transformHtml(post);
  const cover = featured ? await asset(featured.file, post, 'featured') : null;
  const inline = JSDOM.fragment(body).querySelector('img[src]')?.getAttribute('src');
  const image = cover?.path ?? inline ?? '';
  const excerpt = plain(post.post_excerpt);
  const firstParagraph = plain(JSDOM.fragment(body).querySelector('p')?.innerHTML).slice(0, 600);
  const common = { id, slug, title: plain(post.post_title), category: plain(category),
    seo_title: plain(metadata._yoast_wpseo_title ?? metadata.rank_math_title).replace(/%%[^%]+%%/g, '').trim(),
    seo_description: plain(metadata._yoast_wpseo_metadesc ?? metadata.rank_math_description),
    content_id: null, content_en: null, created_at: post.post_date_gmt, updated_at: post.post_modified_gmt };
  common.seo_title = common.seo_title.slice(0, 70);
  common.seo_description = common.seo_description.slice(0, 180);
  if (type === 'news') {
    tables.news.push({ ...common, cover_image: image, content: body, author: post.author ?? '', excerpt,
      cover_alt: (featured?.alt ?? '').slice(0, 180), target_keyword: plain(metadata._yoast_wpseo_focuskw ?? metadata.rank_math_focus_keyword).slice(0, 100),
      published_at: post.post_date_gmt });
  } else {
    tables.portfolios.push({ ...common, image_url: image, ...projectFacts(body), description: excerpt || firstParagraph, overview: body });
  }
  identifiers.push({ wp_id: post.ID, type: post.post_type, id, slug, old_slug: post.post_name, target, title: common.title,
    publication_utc: post.post_date_gmt, author: post.author, had_featured_attachment: !!featured, has_cover: !!image,
    original_seo: { title: metadata._yoast_wpseo_title ?? '', description: metadata._yoast_wpseo_metadesc ?? '', keyword: metadata._yoast_wpseo_focuskw ?? '' } });
  categories.push({ wp_id: post.ID, taxonomy, source: names.map((x) => x.name), selected: common.category });
}

if (mode === 'plan') {
  await writeFile(join(output, 'requested-files.txt'), [...requested].sort().join('\n') + '\n');
  console.log(`Selected ${requested.size} archive members for ${rows.length} published records.`);
} else {
  const write = (file, data) => writeFile(join(output, file), JSON.stringify(data, null, 2) + '\n');
  await write('migration.json', { version: 1, tables, media: [...media.values()] });
  await write('source-inventory.json', identifiers);
  await write('categories.json', categories);
  await write('missing-or-unsupported.json', issues);
  await write('media-manifest.json', { files: [...media.values()], sources: Object.fromEntries(mediaBySource) });
  await write('translation-review.json', identifiers.map(({ wp_id, id, title, target }) => ({
    wp_id, id, title, target, status: 'source_fallback_translation_pending_review',
  })));
  console.log({ news: tables.news.length, projects: tables.portfolios.length, media: media.size, issues: issues.length });
}
dom.window.close();
