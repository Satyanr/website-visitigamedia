import { LocalizedEditor } from '@/components/admin/LocalizedEditor';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { saveNews } from '@/lib/adminApi';
import { ContentModal, InputField } from '@/components/admin/ContentModal';
import { ImageUploadField } from '@/components/admin/ImageUploadField';
import { RichTextEditor } from '@/components/admin/RichTextEditor';
import { AdminAlert } from '@/components/admin/AdminUi';
import { NEWS_SLUG_PATTERN, slugifyNewsTitle } from '@/lib/newsSlug';
import type { NewsRecord } from '@/types/admin';

export function NewsEditor({ article, onClose, onSaved }: { article: NewsRecord | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(article?.title ?? '');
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
        excerpt: String(form.get('excerpt')).trim(), content,
        seo_title: String(form.get('seo_title')).trim(), seo_description: String(form.get('seo_description')).trim(),
        cover_alt: String(form.get('cover_alt')).trim(), target_keyword: String(form.get('target_keyword')).trim(),
        published_at: date ? (date === article?.published_at?.slice(0, 10) ? article.published_at : new Date(`${date}T00:00:00`).toISOString()) : null,
      }, article, form);
      for (const path of uploadedPaths.current) {
        const url = api.media.getPublicUrl(path).data.publicUrl;
        if (saved.content.includes(url) || saved.content_id.content.includes(url) || saved.cover_image === url) uploadedPaths.current.delete(path);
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
    <InputField label="Penulis" name="author" initial={article?.author} />
    <InputField label="Kategori" name="category" initial={article?.category} />
    <InputField label="Tanggal publikasi" name="published_at" type="date" required={false} initial={article?.published_at?.slice(0, 10)} />
    <ImageUploadField label="Cover berita" name="cover_image" initial={article?.cover_image} folder="news" onUploadState={(value) => updatePending('cover', value)} onUploaded={(path) => uploadedPaths.current.add(path)} />
    <label className="text-sm font-medium sm:col-span-2">Ringkasan
      <textarea name="excerpt" required={!article || !!article.excerpt} defaultValue={article?.excerpt ?? ''} rows={3} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-orange-500" />
    </label>
    <details className="sm:col-span-2">
      <summary className="cursor-pointer font-semibold">SEO artikel</summary>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <InputField label="SEO title (opsional)" name="seo_title" initial={article?.seo_title} required={false} maxLength={70} />
        <InputField label="Target keyword (internal)" name="target_keyword" initial={article?.target_keyword} required={false} maxLength={100} />
        <label className="text-sm font-medium sm:col-span-2">Meta description (opsional)<textarea name="seo_description" maxLength={180} defaultValue={article?.seo_description ?? ''} rows={3} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-orange-500" /></label>
        <label className="text-sm font-medium sm:col-span-2">Alt text cover (opsional)<input name="cover_alt" maxLength={180} defaultValue={article?.cover_alt ?? ''} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-orange-500" /></label>
      </div>
    </details>
    <RichTextEditor name="content" initial={article?.content_en?.content || article?.content} onUploadState={(value) => updatePending('body', value)} onUploaded={(path) => uploadedPaths.current.add(path)} />
  <LocalizedEditor value={article?.content_id} /></ContentModal>;
}
