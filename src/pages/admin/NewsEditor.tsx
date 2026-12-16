import { useAuth } from '@/contexts/AuthContext';
import { SeoPanel } from '@/components/admin/SeoPanel';
import { detailLanguages } from '@/lib/detailLanguages.mjs';
import { localizedNews } from '@/lib/contentLocale';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { saveNews } from '@/lib/adminApi';
import { ContentModal, InputField } from '@/components/admin/ContentModal';
import { ImageUploadField } from '@/components/admin/ImageUploadField';
import { RichTextEditor } from '@/components/admin/RichTextEditor';
import { AdminAlert } from '@/components/admin/AdminUi';
import { NEWS_SLUG_PATTERN, slugifyNewsTitle } from '@/lib/newsSlug';
import type { NewsRecord } from '@/types/admin';

export function NewsEditor({ article, peers = [], onClose, onSaved }: { peers?: NewsRecord[]; article: NewsRecord | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const { session } = useAuth();
  const [language, setLanguage] = useState<'id' | 'en'>(article ? detailLanguages(article)[0] : 'en');
  const other = language === 'en' ? 'id' : 'en';
  const source = article ? localizedNews(article, language) : undefined;
  const translation = article?.[`content_${other}`];
  const [title, setTitle] = useState(source?.title ?? '');
  const [content, setContent] = useState(source?.content ?? '');
  const [cover, setCover] = useState(article?.cover_image ?? '');
  const [translationText, setTranslationText] = useState(() => translation ? JSON.stringify({
    title: translation.title, content: translation.content, author: translation.author, category: translation.category,
  }, null, 2) : '');
  let translated: { title?: string; content?: string } = {};
  try { translated = JSON.parse(translationText) || {}; } catch { /* Validation runs on save. */ }

  const [slug, setSlug] = useState(article?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(article));
  const [error, setError] = useState('');
  const [mediaPending, setMediaPending] = useState(false);
  const submitting = useRef(false);
  const pending = useRef({ cover: false, body: false });
  const uploadedPaths = useRef(new Set<string>());
  useEffect(() => {
    const paths = uploadedPaths.current;
    return () => {
      // Remove only files created by this editor. The API checks CMS references under its media lock.
      for (const path of paths) void api.media.remove([path]);
      paths.clear();
    };
  }, []);
  const updatePending = (field: 'cover' | 'body', value: boolean) => {
    if (value && submitting.current) return false;
    pending.current[field] = value;
    setMediaPending(pending.current.cover || pending.current.body);
  };

  const submit = async (form: FormData) => {
    submitting.current = true;
    try {
      if (pending.current.cover || pending.current.body) throw new Error('Tunggu hingga unggahan media selesai.');
      setError('');
      const coverImage = String(form.get('cover_image')).trim();
      const content = String(form.get('content')).trim();
      const date = String(form.get('published_at'));
      if (!NEWS_SLUG_PATTERN.test(slug) || slug.length > 120) throw new Error('Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (maksimal 120 karakter).');
      if (!coverImage && (!article || article.cover_image)) throw new Error('Silakan unggah cover berita terlebih dahulu.');
      if (!content || content === '<p><br></p>') throw new Error('Isi artikel tidak boleh kosong.');
      const saved = await saveNews({
        title: title.trim(), slug, author: String(form.get('author')).trim(),
        category: String(form.get('category')).trim(), cover_image: coverImage,
        excerpt: source?.excerpt ?? '', content,
        seo_title: String(form.get('seo_title')).trim(), seo_description: String(form.get('seo_description')).trim(),
        cover_alt: String(form.get('cover_alt')).trim(), target_keyword: String(form.get('target_keyword')).trim(),
        published_at: date ? (date === article?.published_at?.slice(0, 10) ? article.published_at : new Date(`${date}T00:00:00`).toISOString()) : null,
      }, article, form);
      for (const path of uploadedPaths.current) {
        const url = api.media.getPublicUrl(path).data.publicUrl;
        if (saved.content.includes(url) || saved.content_id?.content?.includes(url) || saved.content_en?.content?.includes(url) || saved.cover_image === url) uploadedPaths.current.delete(path);
      }
      await onSaved();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Berita tidak dapat disimpan.');
    } finally {
      submitting.current = false;
    }
  };

  return <ContentModal title={article ? 'Edit berita' : 'Tambah berita'} onClose={onClose} onSubmit={submit} submitDisabled={mediaPending}>
    {error && <div className="sm:col-span-2"><AdminAlert>{error}</AdminAlert></div>}
    <input type="hidden" name="source_language" value={language} />
    {!article?.content_en?.title && !article?.content_id?.title && <label className="text-sm font-medium">Bahasa sumber
      <select value={language} onChange={e => setLanguage(e.target.value as 'id' | 'en')} className="mt-2 block w-full rounded-xl border p-2">
        <option value="id">Bahasa Indonesia</option><option value="en">English</option>
      </select></label>}
    <label className="text-sm font-medium sm:col-span-2">Judul artikel
      <input name="title" required maxLength={200} value={title} onChange={(event) => {
        const nextTitle = event.target.value;
        setTitle(nextTitle);
        if (!slugEdited) setSlug(slugifyNewsTitle(nextTitle));
      }} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-orange-500" />
    </label>
    <label className="text-sm font-medium sm:col-span-2">URL berita
      <span className="mt-2 flex min-w-0 items-center rounded-xl border border-slate-300 focus-within:border-orange-500">
        <span className="shrink-0 border-r border-slate-300 px-3 py-2 text-slate-500">/news/</span>
        <input name="slug" required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(event) => { setSlug(event.target.value); setSlugEdited(true); }} className="min-w-0 flex-1 px-3 py-2 outline-none" />
      </span>
    </label>
    <InputField label="Penulis" name="author" initial={source?.author} />
    <InputField label="Kategori" name="category" initial={source?.category} />
    <InputField label="Tanggal publikasi" name="published_at" type="date" required={false} initial={article?.published_at?.slice(0, 10)} />
    <ImageUploadField onUrlChange={setCover} label="Cover berita" name="cover_image" initial={article?.cover_image} folder="news" onUploadState={(value) => updatePending('cover', value)} onUploaded={(path) => uploadedPaths.current.add(path)} />
    <RichTextEditor name="content" initial={source?.content} onContentChange={setContent} onUploadState={(value) => updatePending('body', value)} onUploaded={(path) => uploadedPaths.current.add(path)} />
    <SeoPanel kind="news" language={language} title={title} slug={slug} content={content} cover={cover} initial={source}
      peers={peers.filter(p => p.id !== article?.id).map(p => localizedNews(p, language))} />
    <details className="rounded-xl border p-4 sm:col-span-2"><summary className="cursor-pointer font-bold">{other === 'en' ? 'English translation' : 'Bahasa Indonesia'}</summary>
      <label className="my-3 block text-sm">Terjemahan manual (JSON)
        <textarea name="article_translation" value={translationText} onChange={e => setTranslationText(e.target.value)}
          placeholder={'{"title":"","content":"","author":"","category":""}'} rows={7} className="mt-1 w-full rounded-lg border p-2 font-mono" />
      </label>
      {other === 'id' && session?.translationEnabled && <label className="mb-3 flex gap-2"><input type="checkbox" name="auto_locale_id" />Buat ulang terjemahan isi dengan DeepL saat menyimpan</label>}
      <SeoPanel kind="news" suffix="_translation" language={other} title={typeof translated.title === 'string' ? translated.title : ''} slug={slug}
        content={typeof translated.content === 'string' ? translated.content : ''} cover={cover} initial={translation} />
    </details>
  </ContentModal>;
}
