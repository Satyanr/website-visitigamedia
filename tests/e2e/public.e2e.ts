import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import fixtures from '../qwords/browser-data.json' with { type: 'json' };

const bilingualNews = {
  ...fixtures.news[0],
  content_id: { ...fixtures.news[0].content_id, source_language: 'id', content: '<p>Isi artikel untuk pengujian browser.</p>' },
  content_en: { ...fixtures.news[0].content_en, source_language: 'id', content: '<p>English article for browser testing.</p>' },
};

const publicRoutes = ['/id/', '/id/about/', '/id/services/', '/id/product/', '/id/portfolio/', '/id/video/', '/id/contact/', '/id/news/', '/id/faq/', '/id/privacy/', '/id/careers/'];
const navigation = { waitUntil: 'domcontentloaded' } as const;

function snapshot(route: string) {
  const html = readFileSync(new URL(`../../dist/id/${route}index.html`, import.meta.url), 'utf8');
  return JSON.parse(html.match(/<script[^>]*id="visitiga-prerender-data"[^>]*>([\s\S]*?)<\/script>/)![1]);
}

test.beforeEach(async ({ page }) => {
  // The static preview has no PHP process, so serve hydration data from the build's snapshots.
  const tables: Record<string, Record<string, unknown>[]> = {
    homepage_content: [snapshot('').homepage],
    about_content: [snapshot('about/').about],
    service_content: [snapshot('services/').serviceContent],
    news: snapshot('news/').news ?? [],
    portfolios: snapshot('portfolio/').portfolios ?? [],
    products: snapshot('product/').products ?? [],
    product_catalogue: [snapshot('product/').catalogue].filter(Boolean),
  };
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/content/')) return route.fulfill({ json: null });
    let rows = (tables[url.pathname.split('/').at(-1) ?? ''] ?? []).filter(Boolean);
    const filters = JSON.parse(url.searchParams.get('filters') ?? '[]');
    for (const [field, operator, value] of filters) {
      if (operator === 'eq') rows = rows.filter((row) => String(row[field]) === String(value));
      if (operator === 'not-null') rows = rows.filter((row) => row[field] != null);
    }
    return route.fulfill({ json: { rows } });
  });
});

test('all public routes activate without browser or network errors', async ({ page }) => {
  test.setTimeout(60_000);
  const problems: string[] = [];
  page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
  page.on('response', (response) => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`); });
  for (const route of publicRoutes) {
    await page.goto(route, navigation);
    await expect(page.locator('#main-content h1')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-app-ready', 'true');
  }
  expect(problems.filter((problem) => !problem.includes('favicon'))).toEqual([]);
});

test('canonical public URLs stay indexable after hydration', async ({ page }) => {
  test.setTimeout(60_000);
  for (const route of publicRoutes) {
    const canonicalPath = route;
    await page.goto(canonicalPath, navigation);
    await expect(page.locator('#root')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${canonicalPath}$`));
    expect(await page.title()).not.toContain('Halaman Tidak Ditemukan');
  }
});

test('navigation, language, article, 404, and admin redirect remain functional', async ({ page }) => {
  await page.goto('/id/', navigation);
  await page.getByRole('link', { name: 'Tentang Kami', exact: true }).first().click();
  await expect(page).toHaveURL(/\/id\/about\/$/);
  await page.getByRole('button', { name: 'Ganti bahasa' }).first().click();
  await expect(page).toHaveURL(/\/en\/about\/$/);
  await expect(page.getByRole('link', { name: 'About Us', exact: true }).first()).toBeVisible();
  await page.goto('/id/news/', navigation);
  const article = page.getByRole('link', { name: /Baca selengkapnya|Read more/ }).first();
  if (await article.count()) {
    await article.click();
    await expect(page).toHaveURL(/\/id\/news\/[^/]+\/$/);
    await expect(page.locator('article h1')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/news\/[^/]+\/$/);
  }
  await page.goto('/id/route-tidak-ada/', navigation);
  await expect(page.getByRole('heading', { name: /Halaman tidak ditemukan|Page not found/ })).toBeVisible();
  await page.goto('/admin', navigation);
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test('article navigation keeps localized metadata out of the Summernote body', async ({ page }) => {
  const data = structuredClone(bilingualNews);
  const excerpts = {
    id: 'Indonesian fallback excerpt unique to this regression test.',
    en: 'English fallback excerpt unique to this regression test.',
  };
  data.excerpt = excerpts.id;
  data.seo_description = '';
  data.content_id = { ...data.content_id, excerpt: excerpts.id, seo_description: '' };
  data.content_en = { ...data.content_en, excerpt: excerpts.en, seo_description: '' };

  await page.route(/\/api\/content\/news(?:\?|$)/, async (route) => {
    const url = new URL(route.request().url());
    let rows = [data];
    const filters = JSON.parse(url.searchParams.get('filters') ?? '[]');
    for (const [field, operator, value] of filters) {
      if (operator === 'eq') rows = rows.filter((row) => String(row[field]) === String(value));
      if (operator === 'not-null') rows = rows.filter((row) => row[field] != null);
    }
    await route.fulfill({ json: { rows } });
  });

  for (const locale of ['id','en'] as const) {
    await page.goto('/' + locale + '/news/', navigation);
    await page.locator('#root a[href="/' + locale + '/news/' + data.slug + '/"]').first().click();
    const heading = page.locator('#root article h1');
    const copy = { ...data, ...data['content_' + locale] };
    await expect(heading).toHaveText(copy.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', excerpts[locale]);
    await expect(page.locator('#root article')).not.toContainText(excerpts[locale]);
    await expect(page.locator('[data-article-media]')).toContainText(copy.content.replace(/<[^>]*>/g,''));
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  }
});

test('CMS News SEO fields save and reload independently for English and Indonesian', async ({ page }) => {
  let saved: Record<string, unknown> = structuredClone(bilingualNews);
  let writes = 0;
  await page.route('**/api/session', route => route.fulfill({
    json: { user: { id: 'local-fixture', role: 'admin', email: 'fixture@example.test' }, csrf: 'local-csrf', translationEnabled: false },
  }));
  await page.route('**/api/admin/news?*', async route => {
    if (route.request().method() === 'PATCH') {
      saved = { ...saved, ...route.request().postDataJSON() as Record<string, unknown> };
      writes++;
    }
    await route.fulfill({ json: { rows: [saved] } });
  });

  await page.goto('/admin/news');
  await page.getByRole('button', { name: 'Edit' }).first().click();
  const translationDetails = page.locator('details').filter({ has: page.locator('textarea[name="article_translation"]') });
  await translationDetails.locator(':scope > summary').click();
  const english = page.getByRole('region', { name: 'SEO en', exact: true });
  await expect(english).toBeVisible();
  await english.getByLabel('SEO Title', { exact: true }).fill('English editorial SEO title | Visitiga Media');
  await english.getByLabel('SEO Description (Ringkasan Google)').fill('English manual description saved locally for this browser regression.');
  await expect(english.getByText(/karakter pada preview/)).toBeVisible();
  await expect(english.getByText(/\d+ karakter\./)).toBeVisible();
  await expect(english.getByText('English editorial SEO title | Visitiga Media', { exact: true })).toBeVisible();
  await expect(english.getByText('English manual description saved locally for this browser regression.', { exact: true }).last()).toBeVisible();
  await expect(english.getByText('Simulasi hasil pencarian. Google dapat memilih judul dan cuplikan berbeda.')).toBeVisible();
  page.once('dialog', dialog => dialog.dismiss());
  await english.getByRole('button', { name: 'Generate from Content' }).click();
  await expect(english.getByLabel('SEO Description (Ringkasan Google)')).toHaveValue('English manual description saved locally for this browser regression.');
  await expect(page.getByLabel('Judul artikel')).toHaveValue('Test news');

  const indonesian = page.getByRole('region', { name: 'SEO id', exact: true });
  await expect(indonesian).toBeVisible();
  await indonesian.getByLabel('SEO Title', { exact: true }).fill('Judul SEO editorial Indonesia | Visitiga Media');
  await indonesian.getByLabel('SEO Description (Ringkasan Google)').fill('Deskripsi manual bahasa Indonesia untuk pengujian penyimpanan lokal.');
  await expect(indonesian.getByText('Judul SEO editorial Indonesia | Visitiga Media', { exact: true })).toBeVisible();
  await expect(indonesian.getByText('Deskripsi manual bahasa Indonesia untuk pengujian penyimpanan lokal.', { exact: true }).last()).toBeVisible();

  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(writes).toBe(1);
  expect((saved.content_en as Record<string, unknown>).seo_title).toBe('English editorial SEO title | Visitiga Media');
  expect((saved.content_en as Record<string, unknown>).seo_description).toBe('English manual description saved locally for this browser regression.');
  expect((saved.content_id as Record<string, unknown>).seo_title).toBe('Judul SEO editorial Indonesia | Visitiga Media');
  expect((saved.content_id as Record<string, unknown>).seo_description).toBe('Deskripsi manual bahasa Indonesia untuk pengujian penyimpanan lokal.');

  await page.getByRole('button', { name: 'Edit' }).first().click();
  const reopenedTranslationDetails = page.locator('details').filter({ has: page.locator('textarea[name="article_translation"]') });
  await reopenedTranslationDetails.locator(':scope > summary').click();
  const reopenedEnglish = page.getByRole('region', { name: 'SEO en', exact: true });
  await expect(reopenedEnglish).toBeVisible();
  await expect(reopenedEnglish.getByLabel('SEO Title', { exact: true })).toHaveValue('English editorial SEO title | Visitiga Media');
  await expect(reopenedEnglish.getByLabel('SEO Description (Ringkasan Google)')).toHaveValue('English manual description saved locally for this browser regression.');
  await expect(reopenedEnglish.getByText('English editorial SEO title | Visitiga Media', { exact: true })).toBeVisible();
  await expect(reopenedEnglish.getByText('English manual description saved locally for this browser regression.', { exact: true }).last()).toBeVisible();
  const reopenedIndonesian = page.getByRole('region', { name: 'SEO id', exact: true });
  await expect(reopenedIndonesian).toBeVisible();
  await expect(reopenedIndonesian.getByLabel('SEO Title', { exact: true })).toHaveValue('Judul SEO editorial Indonesia | Visitiga Media');
  await expect(reopenedIndonesian.getByLabel('SEO Description (Ringkasan Google)')).toHaveValue('Deskripsi manual bahasa Indonesia untuk pengujian penyimpanan lokal.');
  await expect(reopenedIndonesian.getByText('Judul SEO editorial Indonesia | Visitiga Media', { exact: true })).toBeVisible();
  await expect(reopenedIndonesian.getByText('Deskripsi manual bahasa Indonesia untuk pengujian penyimpanan lokal.', { exact: true }).last()).toBeVisible();
});

test('contact form handles a successful RPC response', async ({ page }) => {
  const submitted = page.waitForRequest((request) =>
    new URL(request.url()).pathname === '/api/actions/submit_contact_message' && request.method() === 'POST');
  await page.route('**/api/actions/submit_contact_message', (route) => route.fulfill({ json: { ok: true } }));
  await page.goto('/id/contact/', navigation);
  await page.getByLabel('Nama').fill('Pengguna Test');
  await page.getByLabel('Email').fill('test@example.com');
  await page.getByLabel('Kebutuhan Anda').fill('Membutuhkan konsultasi LED untuk pengujian website.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Kirim Permintaan/ }).click();
  expect((await submitted).postDataJSON().p_name).toBe('Pengguna Test');
  await expect(page.getByText(/berhasil dikirim/i)).toBeVisible();
});

test('portfolio gallery and detail URLs work on desktop and mobile', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/id/portfolio/', navigation);
    const gallery = page.locator('#root #portfolio');
    await expect(gallery).toBeVisible();
    await expect(gallery.getByRole('heading', { name: /Proyek|Projects/ })).toBeVisible();
    await gallery.getByRole('button', { name: 'Lihat semua' }).click();
    const card = gallery.locator('.grid a[href^="/id/portfolio/"]').first();
    await expect(card).toBeVisible();
    const href = await card.getAttribute('href');
    await card.click();
    await expect(page).toHaveURL(/\/id\/portfolio\/[^/]+\/$/);
    await expect(page.locator('#main-content article h1')).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${href?.replaceAll('/', '\\/')}$`));
    await page.goto(href!, navigation);
    await expect(page.locator('#main-content article h1')).toBeVisible();
    await page.getByRole('link', { name: 'Kembali ke portofolio' }).click();
    await expect(page).toHaveURL(/\/id\/portfolio\/$/);
  }
});
