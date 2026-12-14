import { createHash } from 'node:crypto';
import { readdir, readFile, lstat } from 'node:fs/promises';
import { join, relative } from 'node:path';

export function inlineScriptHashes(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attributes]) => !/\bsrc\s*=|application\/(?:ld\+)?json/i.test(attributes))
    .map(([, , source]) => `'sha256-${createHash('sha256').update(source).digest('base64')}'`);
}

export function assertBuildEnvironment(env) {
  for (const name of Object.keys(env)) {
    if (/^VITE_.*(?:SECRET|SERVICE_ROLE|DEEPL|AUTH_KEY|PRIVATE|PASSWORD|EXPORT_KEY)/i.test(name) && env[name]) throw new Error(`Variabel frontend terlarang: ${name}`);
  }
}

export function legacyApps(value = '') {
  const apps = value === '' ? [] : value.split(',').map((app) => app.trim());
  const candidates = ['beta', 'brochure', 'info', 'lms', 'smart-classroom', 'uai'];
  if (apps.some((app) => !candidates.includes(app)) || new Set(apps).size !== apps.length) {
    throw new Error('QWORDS_LEGACY_APPS harus berisi nama folder kandidat yang terverifikasi, tanpa duplikat.');
  }
  return apps.sort();
}

export function renderHtaccess(template, hashes, build) {
  const apps = legacyApps((build.legacy_apps ?? []).join(',')).join('|') || '(?!)';
  const verification = build.google_verification || '';
  if (verification && !/^google[A-Fa-f0-9]{16}\.html$/.test(verification)) {
    throw new Error('QWORDS_GOOGLE_VERIFICATION harus berupa nama file verifikasi Google yang valid.');
  }
  const verificationRule = verification
    ? `RewriteCond %{REQUEST_FILENAME} -f\nRewriteCond %{REQUEST_URI} ^/${verification.replace('.', '\\.')}\$\nRewriteRule ^ - [END]`
    : '';
  const dispatcherHandler = build.dispatcher_php84 || (build.staging && build.site_url === 'https://staging.visitigamedia.com');
  const scope = `"expr=%{REQUEST_URI} !~ m#^/(?:(?:${apps})(?:/|$)|\\.well-known/acme-challenge/)#"`;
  return template.replaceAll('__QWORDS_LEGACY_APPS__(?!)', apps)
    .replace('# QWORDS_GOOGLE_VERIFICATION', () => verificationRule)
    .replace(/script-src 'self'[^;]*;/, `script-src 'self' ${hashes.join(' ')};`)
    .replace(/^([ \t]+Header (?:always )?set .+)$/gm, `$1 ${scope}`)
    + (build.staging ? '\n<IfModule mod_headers.c>\n  Header always set X-Robots-Tag "noindex, nofollow"\n</IfModule>\n' : '')
    + (dispatcherHandler
      ? '\n<Files "_qwords.php">\n  <If "%{REQUEST_URI} == \'/_qwords.php\'">\n    SetHandler application/x-httpd-php84\n  </If>\n</Files>\n' : '');
}

export function assertNoSecrets(text, secrets = []) {
  if (/sb_secret_[A-Za-z0-9_-]+/.test(text)) throw new Error('Privileged key ditemukan pada artifact.');
  for (const token of text.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g) ?? []) {
    try {
      if (JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).role === 'service_role') throw new Error('privileged');
    } catch (error) { if (error.message === 'privileged') throw new Error('Service role JWT ditemukan pada artifact.'); }
  }
  if (secrets.some((secret) => secret && text.includes(secret))) throw new Error('Server secret ditemukan pada artifact.');
}

export async function listFiles(root) {
  const files = [];
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      const info = await lstat(path);
      if (info.isSymbolicLink()) throw new Error('Symlink tidak boleh masuk artifact.');
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile()) files.push(path);
    }
  }
  await walk(root);
  return files.sort();
}

export async function artifactManifest(root, secrets = []) {
  const files = await listFiles(root);
  const manifest = [];
  for (const path of files) {
    const body = await readFile(path);
    assertNoSecrets(body.toString('utf8'), secrets);
    manifest.push({ path: relative(root, path).replaceAll('\\', '/'), bytes: body.length, sha256: createHash('sha256').update(body).digest('hex') });
  }
  return manifest;
}
