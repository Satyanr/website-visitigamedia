import { detailLanguages } from './detailLanguages.mjs';
import { seoText } from './seoText';
import { api } from '@/lib/api';
import { localize, translateContent } from '@/lib/translation';
import { normalizeArticleHeadings } from '@/lib/articleSeo';
import { appendMissingArticleMedia, sanitizeArticleHtml, translateArticleMedia } from '@/lib/articleMedia';
import type { AboutContent, AboutContentInput, AdminNotificationCounts, CareerJob, CareerJobInput, CareersPageContent, CareersPageContentInput, CareerSubmission, CareerSubmissionStatus, ContactLead, ContactSettings, ContactSettingsInput, HomepageContent, HomepageContentInput, LeadStatus, NewsInput, NewsRecord, Portfolio, PortfolioInput, PortfolioSlugAlias, Product, ProductCatalogue, ProductInput, ServiceContent, ServiceContentInput, ServiceLandingContent, ServiceLandingInput, ServiceLandingSlug } from '@/types/admin';

function client() {
  if (!api) throw new Error('Layanan website belum tersedia.');
  return api;
}

function assertSafeMediaUrl(value: string, label: string) {
  if (value.length > 2048) throw new Error(`${label} terlalu panjang.`);
  if (value.startsWith('/') && !value.startsWith('//')) return;
  try {
    if (new URL(value).protocol === 'https:') return;
  } catch {
    // Fall through to the user-facing validation error.
  }
  throw new Error(`${label} harus berupa path website atau URL HTTPS yang valid.`);
}

function assertSafeLink(value: string, label: string) {
  if (value.length > 2048) throw new Error(`${label} terlalu panjang.`);
  if (value.startsWith('/') && !value.startsWith('//')) return;
  try {
    if (['https:', 'mailto:', 'tel:'].includes(new URL(value).protocol)) return;
  } catch {
    // Fall through to the user-facing validation error.
  }
  throw new Error(`${label} tidak valid.`);
}

function validateContactSettings(input: ContactSettingsInput) {
  for (const [label, value] of [['Nomor WhatsApp Marketing', input.marketing_phone], ['Nomor WhatsApp Procurement', input.procurement_phone]] as const) {
    if (!/^\+?[\d\s().-]{7,30}$/.test(value.trim())) throw new Error(`${label} tidak valid.`);
  }
  for (const [label, value] of [['Email Marketing', input.marketing_email], ['Email Procurement', input.procurement_email]] as const) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || value.trim().length > 254) throw new Error(`${label} tidak valid.`);
  }
}

export async function listPortfolios(): Promise<Portfolio[]> {
  const { data, error } = await client().from('portfolios').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data as unknown as Portfolio[];
}

export async function listPublicPortfolios(): Promise<Portfolio[]> {
  return listPortfolios();
}

export async function getPublicPortfolioBySlug(slug: string): Promise<Portfolio | null> {
  const { data, error } = await client().from('portfolios').select('*').eq('slug', slug).maybeSingle();
  if (error) throw error;
  return data as unknown as Portfolio | null;
}

export async function getPublicPortfolioById(id: string): Promise<Portfolio | null> {
  const { data, error } = await client().from('portfolios').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as Portfolio | null;
}

export async function getPortfolioAlias(slug: string): Promise<PortfolioSlugAlias | null> {
  const { data, error } = await client().from('portfolio_slug_aliases').select('old_slug,portfolio_id').eq('old_slug', slug).maybeSingle();
  if (error) throw error;
  return data as unknown as PortfolioSlugAlias | null;
}

export async function listPortfolioAliases(): Promise<PortfolioSlugAlias[]> {
  const { data, error } = await client().from('portfolio_slug_aliases').select('old_slug,portfolio_id');
  if (error) throw error;
  return data as unknown as PortfolioSlugAlias[];
}

export async function savePortfolio(input: PortfolioInput, project?: Portfolio | null, form?: FormData): Promise<void> {
  assertSafeMediaUrl(input.image_url, 'URL gambar project');
  const projectDate = input.project_date.trim();
    const validProjectDate = projectDate === ''
    || /^\d{4}$/.test(projectDate)
    || /^\d{4}-(0[1-9]|1[0-2])$/.test(projectDate)
      || (/^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(projectDate) && !Number.isNaN(new Date(`${projectDate}T00:00:00Z`).getTime()));
  if (!validProjectDate) throw new Error('Tanggal proyek harus kosong, tahun, tahun-bulan, atau tanggal lengkap.');
  const contentEn = { title: input.title, client: input.client, category: input.category, description: input.description, overview: input.overview, seo_title: input.seo_title, seo_description: input.seo_description };
  const language = project ? detailLanguages(project)[0] : 'en';
  const other = language === 'en' ? 'id' : 'en';
  const field = 'locale_' + other;
  const previous = project?.[`content_${other}`];
  const translated = form?.get(field) || form?.get('auto_' + field) === 'on'
    ? await localize(contentEn, previous, form, field) : previous || null;
  const source = { ...contentEn, source_language: language };
  const payload = { ...input, project_date: projectDate || null, content_en: language === 'en' ? source : translated, content_id: language === 'id' ? source : translated };
  const id = project?.id;
  const query = id ? client().from('portfolios').update(payload).eq('id', id) : client().from('portfolios').insert(payload);
  const { error } = await query;
  if (error) throw error;
}

export async function deletePortfolio(id: string): Promise<void> {
  const { error } = await client().from('portfolios').delete().eq('id', id);
  if (error) throw error;
}

export async function listNews(): Promise<NewsRecord[]> {
  const { data, error } = await client().adminFrom('news').select('*').order('published_at', { ascending: false, nullsFirst: false });
  if (error) throw error;
  return data as unknown as NewsRecord[];
}

export async function listPublicNews(): Promise<NewsRecord[]> {
  const { data, error } = await client().from('news').select('*').not('published_at', 'is', null).order('published_at', { ascending: false });
  if (error) throw error;
  return data as unknown as NewsRecord[];
}

export async function getPublicNews(slug: string): Promise<NewsRecord | null> {
  const { data, error } = await client().from('news').select('*').eq('slug', slug).not('published_at', 'is', null).maybeSingle();
  if (error) throw error;
  if (data) return data as unknown as NewsRecord;
  const alias = await client().from('news_slug_aliases').select('news_id').eq('old_slug', slug).maybeSingle();
  if (alias.error) throw alias.error;
  if (!alias.data) return null;
  const target = await client().from('news').select('*').eq('id', alias.data.news_id).not('published_at', 'is', null).maybeSingle();
  if (target.error) throw target.error;
  return target.data as unknown as NewsRecord | null;
}

export async function saveNews(input: NewsInput, article?: NewsRecord | null, form?: FormData) {
  if (input.cover_image) assertSafeMediaUrl(input.cover_image, 'URL cover berita');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug) || input.slug.length > 120) throw new Error('Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (maksimal 120 karakter).');
  if ((input.seo_title?.length ?? 0) > 70) throw new Error('SEO title maksimal 70 karakter.');
  if ((input.seo_description?.length ?? 0) > 180) throw new Error('Meta description maksimal 180 karakter.');
  if ((input.cover_alt?.length ?? 0) > 180) throw new Error('Alt text cover maksimal 180 karakter.');
  if ((input.target_keyword?.length ?? 0) > 100) throw new Error('Target keyword maksimal 100 karakter.');
  const content = normalizeArticleHeadings(sanitizeArticleHtml(input.content));
  if (!content.trim() || content === '<p><br></p>') throw new Error('Isi artikel tidak boleh kosong.');
  const selected = form?.get('source_language');
  const language = !article?.content_en?.title && !article?.content_id?.title && (selected === 'id' || selected === 'en')
    ? selected : article ? detailLanguages(article)[0] : 'en';
  const source = { ...article?.[`content_${language}`], title: input.title, content, author: input.author, category: input.category, excerpt: input.excerpt,
    seo_title: seoText(input.seo_title), seo_description: seoText(input.seo_description), cover_alt: input.cover_alt || '',
    target_keyword: input.target_keyword || '', social_image: String(form?.get('social_image') ?? article?.[`content_${language}`]?.social_image ?? '').trim(), source_language: language };
  if (source.social_image) assertSafeMediaUrl(source.social_image, 'Social Sharing Image');
  const other = language === 'en' ? 'id' : 'en';
  let translation = article?.[`content_${other}`] ?? null;
  const manual = form?.get('article_translation');
  const translationMetadata = ['seo_title','seo_description','cover_alt','target_keyword','social_image']
    .some(field => String(form?.get(field + '_translation') || '').trim());
  if (typeof manual === 'string' && (manual.trim() || translationMetadata)) {
    let values;
    try { values = manual.trim() ? JSON.parse(manual) : {}; } catch { throw new Error('Format JSON terjemahan tidak valid.'); }
    if (!values || Array.isArray(values) || typeof values !== 'object' ||
        Object.entries(values).some(([k,v]) => !['title','content','author','category'].includes(k) || typeof v !== 'string')) throw new Error('Periksa kolom terjemahan manual.');
    // Preserve older partial translations, including their editorial metadata.
    const oldBody = article?.[`content_${language}`]?.content || article?.content;
    const localizedBody = normalizeArticleHeadings(sanitizeArticleHtml(values.content ?? translation?.content ?? ''));
    const mirrored = oldBody && localizedBody === normalizeArticleHeadings(sanitizeArticleHtml(oldBody));
    translation = { ...translation, ...values, excerpt: translation?.excerpt || '',
      title: values.title ?? translation?.title ?? '', author: values.author ?? source.author, category: values.category ?? source.category,
      content: !localizedBody ? '' : mirrored ? source.content : appendMissingArticleMedia(localizedBody, source.content),
      seo_title: seoText(String(form?.get('seo_title_translation') ?? translation?.seo_title ?? '')),
      seo_description: seoText(String(form?.get('seo_description_translation') ?? translation?.seo_description ?? '')),
      cover_alt: String(form?.get('cover_alt_translation') ?? translation?.cover_alt ?? ''),
      social_image: String(form?.get('social_image_translation') ?? translation?.social_image ?? '').trim(),
      target_keyword: String(form?.get('target_keyword_translation') ?? translation?.target_keyword ?? '') };
    if (translation?.social_image) assertSafeMediaUrl(translation.social_image, 'Social Sharing Image');
  }
  if (form?.get('auto_locale_id') === 'on' && language === 'en') {
    let translated = source;
    const body = await translateArticleMedia(content, async masked => {
      translated = await translateContent({ ...source, content: masked });
      return translated.content;
    });
    translation = { ...translated, content: body, seo_title: translation?.seo_title || translated.seo_title,
      seo_description: translation?.seo_description || translated.seo_description };
  }
  const payload = { ...input, excerpt: article?.excerpt ?? input.excerpt, seo_title: source.seo_title, seo_description: source.seo_description, content,
    content_en: language === 'en' ? source : translation, content_id: language === 'id' ? source : translation };
  const query = article ? client().from('news').update(payload).eq('id', article.id) : client().from('news').insert(payload);
  const { error } = await query;
  if (error?.code === '23505') throw new Error('Slug sudah digunakan oleh berita lain. Pilih slug yang berbeda.');
  if (error) throw error;
  return payload;
}

export async function deleteNews(id: string): Promise<void> {
  const { error } = await client().from('news').delete().eq('id', id);
  if (error) throw error;
}

export async function listProducts(): Promise<Product[]> {
  const { data, error } = await client().from('products').select('*').order('sort_order').order('created_at');
  if (error) throw error;
  return data as unknown as Product[];
}

export async function listPublicProducts(): Promise<Product[]> {
  return listProducts();
}

export async function saveProduct(input: ProductInput, id?: string, previous?: Product["content_id"], form?: FormData): Promise<void> {
  assertSafeMediaUrl(input.image_url, 'URL gambar produk');
  const contentEn = { name: input.name, category: input.category, description: input.description, label: input.label };
  const contentId = await localize(contentEn, previous, form);
  const payload = { ...input, content_en: contentEn, content_id: contentId };
  const query = id ? client().from('products').update(payload).eq('id', id) : client().from('products').insert(payload);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await client().from('products').delete().eq('id', id);
  if (error) throw error;
}

function validateHomepageContent(input: HomepageContentInput) {
  if (input.content_id.stats.length > 4 || input.content_en.stats.length > 4) throw new Error('Maksimal empat statistik per bahasa.');
  if (input.content_id.services.cards.length > 4 || input.content_en.services.cards.length > 4) throw new Error('Maksimal enam kartu layanan per bahasa.');
  if (input.hero_slides.length < 1 || input.hero_slides.length > 12) throw new Error('Hero harus memiliki antara satu sampai dua belas slide.');
  if (input.featured_portfolio_ids.length > 3) throw new Error('Maksimal tiga proyek unggulan.');
  for (const [index, slide] of input.hero_slides.entries()) assertSafeMediaUrl(slide.image_url, `URL gambar slide ${index + 1}`);
  if (input.about_image_url) assertSafeMediaUrl(input.about_image_url, 'URL gambar tentang');
  for (const locale of [input.content_id, input.content_en]) {
    if (!locale.hero.title.trim() || !locale.hero.subtitle.trim() || !locale.hero.ctaLabel.trim()) throw new Error('Judul, deskripsi, dan tombol hero wajib diisi.');
    if (!locale.cta.emailInfo.includes('@')) throw new Error('Email CTA tidak valid.');
    if (locale.cta.phoneInfo.trim().length < 5) throw new Error('Nomor telepon CTA tidak valid.');
  }
}

export async function getHomepageContent(): Promise<HomepageContent | null> {
  const { data, error } = await client().from('homepage_content').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data as unknown as HomepageContent | null;
}

export async function getPublicHomepageContent(): Promise<HomepageContent | null> {
  return getHomepageContent();
}

export async function saveHomepageContent(input: HomepageContentInput): Promise<HomepageContent> {
  validateHomepageContent(input);
  const { data, error } = await client().from('homepage_content').upsert({ id: 1, ...input }).select('*').single();
  if (error) throw error;
  return data as unknown as HomepageContent;
}

export async function getContactSettings(): Promise<ContactSettings | null> {
  const { data, error } = await client().from('contact_settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data as unknown as ContactSettings | null;
}

export async function saveContactSettings(input: ContactSettingsInput): Promise<ContactSettings> {
  const normalized = {
    marketing_phone: input.marketing_phone.trim(),
    marketing_email: input.marketing_email.trim(),
    procurement_phone: input.procurement_phone.trim(),
    procurement_email: input.procurement_email.trim(),
  };
  validateContactSettings(normalized);
  const { data, error } = await client().from('contact_settings').upsert({ id: 1, ...normalized }).select('*').single();
  if (error) throw error;
  return data as unknown as ContactSettings;
}

export async function getAboutContent(): Promise<AboutContent | null> {
  const { data, error } = await client().from('about_content').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data as unknown as AboutContent | null;
}

export async function saveAboutContent(input: AboutContentInput): Promise<AboutContent> {
  const { data, error } = await client().from('about_content').upsert({ id: 1, ...input }).select('*').single();
  if (error) throw error;
  return data as unknown as AboutContent;
}

export async function getProductCatalogue(): Promise<ProductCatalogue | null> {
  const { data, error } = await client().from('product_catalogue').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data as unknown as ProductCatalogue | null;
}

export async function saveProductCatalogue(title: string, fileUrl: string, titleId = title): Promise<void> {
  assertSafeMediaUrl(fileUrl, 'URL katalog');

  const { error } = await client().from('product_catalogue').upsert({ id: 1, title, title_en: title, title_id: titleId, file_url: fileUrl });
  if (error) throw error;
}

export async function getServiceContent(): Promise<ServiceContent | null> {
  const { data, error } = await client().from('service_content').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  return data as unknown as ServiceContent | null;
}

export async function saveServiceContent(input: ServiceContentInput, form?: FormData): Promise<ServiceContent> {
  if (input.cards.length !== 6) throw new Error('Layanan harus memiliki tepat enam kartu.');
  assertSafeLink(input.primary_button_url, 'URL tombol utama');
  assertSafeLink(input.secondary_button_url, 'URL tombol kedua');
  assertSafeMediaUrl(input.video_webm_url, 'URL video WebM');
  assertSafeMediaUrl(input.video_mp4_url, 'URL video MP4');
  assertSafeMediaUrl(input.video_poster_url, 'URL poster video');
  const databaseInput = { ...input };
  delete databaseInput.process_eyebrow;
  delete databaseInput.process_title;
  delete databaseInput.process;
  delete databaseInput.content_id;
  delete databaseInput.content_en;
  const contentEn = { eyebrow: input.eyebrow, heading: input.heading, heading_accent: input.heading_accent, cards: input.cards, showreel_eyebrow: input.showreel_eyebrow, showreel_heading: input.showreel_heading, showreel_accent: input.showreel_accent, showreel_description: input.showreel_description, primary_button_text: input.primary_button_text, secondary_button_text: input.secondary_button_text, process_eyebrow: input.process_eyebrow ?? 'Our process', process_title: input.process_title ?? 'From needs to real solutions', process: input.process?.length === 5 ? input.process : [] };
  const contentId = await localize(contentEn, input.content_id, form);
  const { data, error } = await client().from('service_content').upsert({ id: 1, ...databaseInput, content_en: contentEn, content_id: contentId }).select('*').single();
  if (error) throw error;
  return data as unknown as ServiceContent;
}

type ServiceLandingRow = Omit<ServiceLandingContent, 'related_portfolio_ids'> & {
  service_landing_portfolios?: { portfolio_id: string; position: number }[];
};

function mapServiceLanding(row: ServiceLandingRow): ServiceLandingContent {
  return {
    ...row,
    related_portfolio_ids: [...(row.service_landing_portfolios ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((item) => item.portfolio_id),
  };
}

const serviceLandingSelect = '*,service_landing_portfolios(portfolio_id,position)';

export async function listServiceLandings(): Promise<ServiceLandingContent[]> {
  const { data, error } = await client().from('service_landings').select(serviceLandingSelect).order('slug');
  if (error) throw error;
  return (data as unknown as ServiceLandingRow[]).map(mapServiceLanding);
}

export async function getServiceLanding(slug: ServiceLandingSlug): Promise<ServiceLandingContent | null> {
  const { data, error } = await client().from('service_landings').select(serviceLandingSelect).eq('slug', slug).maybeSingle();
  if (error) throw error;
  return data ? mapServiceLanding(data as unknown as ServiceLandingRow) : null;
}

export async function saveServiceLanding(input: ServiceLandingInput): Promise<ServiceLandingContent> {
  if (input.related_portfolio_ids.length > 3) throw new Error('Maksimal 3 portofolio terkait.');
  if (new Set(input.related_portfolio_ids).size !== input.related_portfolio_ids.length) throw new Error('Portofolio terkait tidak boleh duplikat.');
  if (input.hero_image_url) assertSafeMediaUrl(input.hero_image_url, 'URL gambar hero');
  const { error } = await client().rpc('save_service_landing', {
    p_slug: input.slug,
    p_hero_image_url: input.hero_image_url,
    p_content_id: input.content_id,
    p_content_en: input.content_en,
    p_seo_title_id: input.seo_title_id,
    p_seo_description_id: input.seo_description_id,
    p_seo_title_en: input.seo_title_en,
    p_seo_description_en: input.seo_description_en,
    p_portfolio_ids: input.related_portfolio_ids,
  });
  if (error) throw error;
  const saved = await getServiceLanding(input.slug);
  if (!saved) throw new Error('Konten detail layanan tidak ditemukan setelah disimpan.');
  return saved;
}

export async function listContactLeads(): Promise<ContactLead[]> {
  const { data, error } = await client().adminFrom('contact_messages').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data as unknown as ContactLead[];
}

export async function updateContactLead(id: number, input: { status: LeadStatus; notes: string }): Promise<void> {
  const { error } = await client().adminFrom('contact_messages').update(input).eq('id', id);
  if (error) throw error;
}

export async function deleteContactLead(id: number): Promise<void> {
  const { error } = await client().adminFrom('contact_messages').delete().eq('id', id);
  if (error) throw error;
}

export async function countNewContactLeads(): Promise<number> {
  const { count, error } = await client().adminFrom('contact_messages').select('id', { count: 'exact', head: true }).eq('status', 'new');
  if (error) throw error;
  return count ?? 0;
}

export async function getAdminNotificationCounts(): Promise<AdminNotificationCounts> {
  const database = client();
  const [contacts, partnerships, applications] = await Promise.all([
    database.adminFrom('contact_messages').select('id', { count: 'exact', head: true }).is('read_at', null),
    database.adminFrom('careers_submissions').select('id', { count: 'exact', head: true }).is('read_at', null).eq('submission_type', 'partnership'),
    database.adminFrom('careers_submissions').select('id', { count: 'exact', head: true }).is('read_at', null).eq('submission_type', 'job_application'),
  ]);
  const error = contacts.error ?? partnerships.error ?? applications.error;
  if (error) throw error;
  return { contacts: contacts.count ?? 0, partnerships: partnerships.count ?? 0, applications: applications.count ?? 0 };
}

export async function markContactMessagesRead(): Promise<void> { const { error } = await client().rpc('mark_contact_messages_read'); if (error) throw error; }
export async function markCareerSubmissionsRead(): Promise<void> { const { error } = await client().rpc('mark_careers_submissions_read'); if (error) throw error; }

export async function listCareerJobs(): Promise<CareerJob[]> {
  const { data, error } = await client().adminFrom('careers_jobs').select('*').order('sort_order').order('created_at', { ascending: false });
  if (error) throw error;
  return data as unknown as CareerJob[];
}

export async function saveCareerJob(input: CareerJobInput, id?: string): Promise<void> {
  for (const locale of [input.content_id, input.content_en]) {
    if (!locale.title.trim() || !locale.description.trim()) throw new Error('Judul dan deskripsi lowongan wajib diisi untuk setiap bahasa.');
  }
  const payload = { ...input, title: input.content_en.title, department: input.content_en.department, location: input.content_en.location, employment_type: input.content_en.employment_type, description: input.content_en.description, qualifications: input.content_en.qualifications, responsibilities: input.content_en.responsibilities };
  const query = id ? client().adminFrom('careers_jobs').update(payload).eq('id', id) : client().adminFrom('careers_jobs').insert(payload);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteCareerJob(id: string): Promise<void> { const { error } = await client().adminFrom('careers_jobs').delete().eq('id', id); if (error) throw error; }
export async function listCareerSubmissions(): Promise<CareerSubmission[]> { const { data, error } = await client().adminFrom('careers_submissions').select('*,job:careers_jobs(title)').order('created_at', { ascending: false }); if (error) throw error; return data as unknown as CareerSubmission[]; }
export async function updateCareerSubmission(id: number, input: { status: CareerSubmissionStatus; notes: string }): Promise<void> { const { error } = await client().adminFrom('careers_submissions').update(input).eq('id', id); if (error) throw error; }
export async function deleteCareerSubmission(id: number): Promise<void> { const { error } = await client().adminFrom('careers_submissions').delete().eq('id', id); if (error) throw error; }

export async function getCareersPageContent(): Promise<CareersPageContent | null> { const { data, error } = await client().from('careers_page_content').select('*').eq('id', 1).maybeSingle(); if (error) throw error; return data as unknown as CareersPageContent | null; }
export async function saveCareersPageContent(input: CareersPageContentInput): Promise<CareersPageContent> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.careers_email.trim())) throw new Error('Email Careers tidak valid.');
  for (const locale of [input.content_id, input.content_en]) {
    if (!locale.title.trim() || !locale.intro.trim() || !locale.form_title.trim() || !locale.submit_button.trim()) throw new Error('Judul, deskripsi pembuka, judul form, dan tombol kirim wajib diisi pada setiap bahasa.');
  }
  const { data, error } = await client().from('careers_page_content').upsert({ id: 1, ...input }).select('*').single();
  if (error) throw error;
  return data as unknown as CareersPageContent;
}
