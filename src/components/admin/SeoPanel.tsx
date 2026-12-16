import { api } from '@/lib/api';
import { useEffect, useMemo, useState } from 'react';
import { contentSnippet, metaDescription, metaTitle, seoText } from '@/lib/seoText';
import { NEWS_SLUG_PATTERN } from '@/lib/newsSlug';

type Fields = { seo_title?: string; seo_description?: string; excerpt?: string; target_keyword?: string; cover_alt?: string; social_image?: string };
type Peer = Fields & { slug: string; title: string; content?: string; overview?: string; description?: string };
type Props = {
  kind: 'news' | 'portfolio' | 'services'; language: 'id' | 'en'; title: string; slug: string; content: string;
  initial?: Fields; cover?: string; fallback?: string; suffix?: string; peers?: Peer[];
};

const field = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900';
const colors = { Good: 'text-green-800', 'Needs improvement': 'text-amber-800', 'Important issue': 'text-red-700', 'Not applicable': 'text-slate-500' };
type Status = keyof typeof colors;

export function SeoPanel({ kind, language, title, slug, content, initial, cover, fallback, suffix = '', peers = [] }: Props) {
  const [manual, setManual] = useState(initial?.seo_title ?? '');
  const [description, setDescription] = useState(initial?.seo_description ?? '');
  const [keyword, setKeyword] = useState(initial?.target_keyword ?? '');
  const [alt, setAlt] = useState(initial?.cover_alt ?? '');
  const [social, setSocial] = useState(initial?.social_image ?? '');
  const [folder, setFolder] = useState('');
  const [offset, setOffset] = useState(0);
  const [media, setMedia] = useState<{ name: string; bytes: number; mime: string }[]>([]);
  const [mediaError, setMediaError] = useState('');
  useEffect(() => {
    if (!folder) return;
    let active = true;
    setMedia([]); setMediaError('');
    void api.media.list(folder, { limit: 24, offset }).then(({data, error}) => {
      if (active) { setMedia(data ?? []); if (error) setMediaError('Daftar media gagal dimuat.'); }
    });
    return () => { active = false; };
  }, [folder, offset]);
  const [mobile, setMobile] = useState(false);
  const socialPreview = social || cover;
  const imageSrc = socialPreview && (/^https:\/\/[^\s<>"'\\]+$/i.test(socialPreview) || /^\/(?!\/)[^\s<>"'\\]*$/.test(socialPreview)) ? socialPreview : '';
  const text = useMemo(() => seoText(content), [content]);
  const previewTitle = metaTitle(manual, title);
  const previewDescription = metaDescription(description, fallback ?? initial?.excerpt, content);
  const url = `https://visitigamedia.com/${language}/${kind}/${slug}/`;
  const analysis = useMemo(() => {
    const fragment = document.createElement('template');
    fragment.innerHTML = content;
    const root = fragment.content;
    const headings = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => Number(h.tagName.slice(1)));
    const links = [...root.querySelectorAll('a[href]')].map(a => a.getAttribute('href')?.trim() || '');
    return {
      headingIssue: headings.some((h, i) => h === 1 || h > (headings[i - 1] || 1) + 1),
      missingAlt: [...root.querySelectorAll('img')].filter(img => !img.alt.trim()).length,
      longParagraph: [...root.querySelectorAll('p')].some(p => (p.textContent || '').split(/\s+/).length > 100),
      internal: links.some(href => { try { return new URL(href, url).origin === 'https://visitigamedia.com' && !!href && href !== '#'; } catch { return false; } }),
      emptyLink: links.some(href => !href || href === '#'),
    };
  }, [content, url]);
  const duplicate = useMemo(() => peers.some(p => metaTitle(p.seo_title, p.title) === previewTitle ||
    (!!previewDescription && metaDescription(p.seo_description, p.excerpt || p.description, p.content || p.overview || '') === previewDescription)), [peers, previewTitle, previewDescription]);
  const checks: [string, Status, string][] = [
    ['Metadata', !title || !previewDescription ? 'Important issue' : duplicate ? 'Needs improvement' : 'Good',
      duplicate ? 'Judul atau deskripsi cocok dengan konten lain dalam daftar CMS.' : 'Periksa judul dan deskripsi pada simulasi.'],
    ['Content', !text || !title ? 'Important issue' : analysis.headingIssue || (keyword && !text.toLocaleLowerCase().includes(keyword.toLocaleLowerCase())) ? 'Needs improvement' : 'Good',
      !text ? 'Isi konten masih kosong.' : analysis.headingIssue ? 'Periksa urutan heading setelah H1 halaman.' : keyword ? 'Tinjau relevansi focus keyword dengan isi.' : 'Judul halaman menjadi H1.'],
    ['Images', !cover && !social ? 'Important issue' : analysis.missingAlt || (kind === 'news' && cover && !alt.trim()) ? 'Needs improvement' : 'Good',
      `${analysis.missingAlt} gambar isi tanpa alt. ${cover && !alt && kind === 'news' ? 'Tambahkan deskripsi cover.' : ''}`],
    ['Internal links', analysis.emptyLink ? 'Important issue' : analysis.internal ? 'Good' : 'Needs improvement',
      analysis.emptyLink ? 'Ada tautan tanpa tujuan.' : analysis.internal ? 'Ada tautan internal. Status HTTP perlu diperiksa saat audit.' : 'Pertimbangkan tautan ke layanan atau proyek yang relevan.'],
    ['Readability', !text ? 'Not applicable' : analysis.longParagraph ? 'Needs improvement' : 'Good',
      analysis.longParagraph ? 'Pertimbangkan membagi paragraf panjang.' : 'Tidak terdeteksi paragraf di atas 100 kata.'],
    ['Technical SEO', NEWS_SLUG_PATTERN.test(slug) && slug.length <= 120 && !peers.some(p => p.slug === slug) ? 'Good' : 'Important issue',
      'Canonical otomatis mengikuti URL publik. Staging selalu noindex.'],
  ];
  return <section aria-label={`SEO ${language}`} className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:col-span-2">
    <h3 className="font-bold">SEO · {language === 'id' ? 'Bahasa Indonesia' : 'English'}</h3>
    <label className="block">SEO Title<input name={'seo_title' + suffix} maxLength={kind === 'news' ? 70 : undefined} value={manual} onChange={e => setManual(e.target.value)} className={field} /></label>
    <p>{[...previewTitle].length} karakter pada preview. Rekomendasi editorial 50–60.
      {' '}{previewTitle.length < 50 ? 'Judul pendek.' : previewTitle.length > 60 ? 'Pertimbangkan judul yang lebih ringkas.' : 'Dalam rentang rekomendasi.'}</p>
    <label className="block">SEO Description (Ringkasan Google)<textarea name={'seo_description' + suffix} rows={3} maxLength={kind === 'news' ? 180 : undefined} value={description} onChange={e => setDescription(e.target.value)} className={field} /></label>
    <p>Deskripsi ini digunakan sebagai metadata halaman. {[...description].length} karakter.
      {' '}{!description.trim() ? 'Kosong. Preview menggunakan fallback.' : description.length < 120 ? 'Pendek. Pertimbangkan menambahkan detail.' : description.length > 160 ? 'Panjang. Tinjau agar tetap ringkas.' : 'Dalam rekomendasi 120–160 karakter.'}</p>
    <button type="button" disabled={!text} className="rounded-lg border bg-white px-3 py-2 disabled:opacity-50" onClick={() => {
      if (!description.trim() || window.confirm('Ganti SEO Description manual dengan ringkasan dari konten?')) setDescription(contentSnippet(content));
    }}>Generate from Content</button>
    {kind === 'news' && <div className="grid gap-4 sm:grid-cols-2">
      <label>Focus Keyword (internal)<input name={'target_keyword' + suffix} maxLength={100} value={keyword} onChange={e => setKeyword(e.target.value)} className={field} /></label>
      <label>Cover Alt Text<input name={'cover_alt' + suffix} maxLength={180} value={alt} onChange={e => setAlt(e.target.value)} className={field} /></label>
      <label className="sm:col-span-2">Social Sharing Image<input name={'social_image' + suffix} value={social} placeholder="Gunakan cover atau masukkan path media yang sudah ada" onChange={e => setSocial(e.target.value)} className={field} /></label>
      <label>Media tersimpan<select className={field} value={folder} onChange={e => { setFolder(e.target.value); setOffset(0); }}>
        <option value="">Pilih folder</option>{['news','imported','portfolios','services','homepage','products'].map(f => <option key={f}>{f}</option>)}
      </select></label>
      {folder && <div><label>Gunakan gambar<select className={field} value="" onChange={e => setSocial(api.media.getPublicUrl(folder + '/' + e.target.value).data.publicUrl)}>
        <option value="">Pilih media</option>{media.filter(m => m.mime.startsWith('image/')).map(m => <option key={m.name} value={m.name}>{m.name} · {Math.ceil(m.bytes / 1024)} KiB</option>)}
      </select></label><div className="flex gap-3"><button type="button" disabled={!offset} onClick={() => setOffset(offset - 24)}>Sebelumnya</button>
      <button type="button" disabled={media.length < 24} onClick={() => setOffset(offset + 24)}>Berikutnya</button></div>{mediaError && <p role="alert">{mediaError}</p>}</div>}
      {imageSrc && <img src={imageSrc} alt={alt || 'Preview gambar berbagi'} className="max-h-28 max-w-full rounded object-contain" />}
    </div>}
    <div className="flex flex-wrap items-center gap-2"><strong>Search preview</strong>{['Desktop','Mobile'].map((mode, i) =>
      <button key={mode} type="button" aria-pressed={mobile === Boolean(i)} onClick={() => setMobile(Boolean(i))} className="rounded border bg-white px-3 py-1 aria-pressed:border-orange-600">{mode}</button>)}</div>
    <div className={`min-w-0 rounded-xl border bg-white p-4 ${mobile ? 'max-w-[360px]' : 'max-w-2xl'}`}>
      <div>Visitiga Media</div><div className="break-all text-xs text-slate-600">{url}</div>
      <div className="mt-2 break-words text-xl text-blue-800">{previewTitle}</div><p className="mt-1 break-words text-slate-700">{previewDescription}</p>
    </div>
    <p>Simulasi hasil pencarian. Google dapat memilih judul dan cuplikan berbeda.</p>
    <details><summary className="cursor-pointer font-semibold">Analisis konten</summary>
      <ul className="mt-2 space-y-2">{checks.map(([group, status, detail]) => <li key={group}><strong>{group}</strong> · <span className={colors[status]}>{status}</span><br />{detail}</li>)}</ul>
    </details>
  </section>;
}
