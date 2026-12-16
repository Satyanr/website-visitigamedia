import { SeoPanel } from '@/components/admin/SeoPanel';
import { detailLanguages } from '@/lib/detailLanguages.mjs';
import { LocalizedEditor } from '@/components/admin/LocalizedEditor';
import { useEffect, useRef, useState } from 'react';
import { deletePortfolio, listPortfolios, savePortfolio } from '@/lib/adminApi';
import { ContentModal, InputField } from '@/components/admin/ContentModal';
import { ImageUploadField } from '@/components/admin/ImageUploadField';
import { RichTextEditor } from '@/components/admin/RichTextEditor';
import { api } from '@/lib/api';
import { AdminAlert, AdminPageHeader, AdminRowActions, AdminTableState } from '@/components/admin/AdminUi';
import { PORTFOLIO_SLUG_PATTERN, slugifyPortfolioTitle } from '@/lib/portfolioSlug';
import type { Portfolio, PortfolioInput } from '@/types/admin';


export default function PortfoliosPage() {
  const [items, setItems] = useState<Portfolio[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [editing, setEditing] = useState<Portfolio | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [overview, setOverview] = useState('');
  const [cover, setCover] = useState('');
  const [description, setDescription] = useState('');
  const sourceLanguage = editing ? detailLanguages(editing)[0] : 'en';
  const otherLanguage = sourceLanguage === 'en' ? 'id' : 'en';
  const [bodyUploading, setBodyUploading] = useState(false);
  const saving = useRef(false);
  const uploaded = useRef(new Set<string>());

  const load = async () => {
    setLoading(true);
    try { setItems(await listPortfolios()); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Portofolio tidak dapat dimuat.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const openEditor = (item?: Portfolio) => {
    setOverview(item?.overview || ''); setCover(item?.image_url || ''); setDescription(item?.description || '');
    setEditing(item ?? null); setCreating(!item);
    setTitle(item?.title ?? ''); setSlug(item?.slug ?? ''); setSlugEdited(Boolean(item)); setModalError('');
  };
  const closeEditor = () => {
    for (const path of uploaded.current) void api.media.remove([path]);
    uploaded.current.clear();
    setBodyUploading(false); setCreating(false); setEditing(null); setModalError('');
  };

  const submit = async (form: FormData) => {
    saving.current = true;
    try {
      if (bodyUploading) throw new Error('Tunggu hingga unggahan media selesai.');
      const input: PortfolioInput = {
        title: title.trim(), slug: slug.trim(), image_url: String(form.get('image_url') ?? '').trim(),
        client: String(form.get('client') ?? '').trim(), project_date: String(form.get('project_date') ?? '').trim(), category: String(form.get('category') ?? '').trim(),
        description: String(form.get('description') ?? '').trim(), overview: String(form.get('overview') ?? '').trim(),
        seo_title: String(form.get('seo_title') ?? '').trim(), seo_description: String(form.get('seo_description') ?? '').trim(),
      };
      if (!input.image_url) throw new Error('Silakan unggah gambar proyek terlebih dahulu.');
      if (!PORTFOLIO_SLUG_PATTERN.test(input.slug) || input.slug.length > 100) throw new Error('Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (maksimal 100 karakter).');
      if (items.some((item) => item.slug === input.slug && item.id !== editing?.id)) throw new Error('Slug sudah dipakai proyek lain.');
      await savePortfolio(input, editing, form);
      for (const path of uploaded.current) {
        if (input.overview.includes(api.media.getPublicUrl(path).data.publicUrl)) uploaded.current.delete(path);
      }
      closeEditor(); await load();
    } catch (reason) {
      const code = (reason as { code?: string } | null)?.code;
      setModalError(code === '23505' ? 'Slug sudah dipakai, termasuk oleh URL lama.' : reason instanceof Error ? reason.message : 'Proyek tidak dapat disimpan.');
    } finally {
      saving.current = false;
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Hapus proyek ini dari website?')) return;
    try { await deletePortfolio(id); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Proyek tidak dapat dihapus.'); }
  };

  return <div className="mx-auto max-w-7xl">
    <AdminPageHeader title="Portofolio" description="Kelola proyek, URL detail, dan metadata SEO halaman Portofolio." onAction={() => openEditor()} />
    {error && <AdminAlert>{error}</AdminAlert>}
    <div className="mt-8 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-6 py-4">Proyek</th><th className="px-6 py-4">Klien</th><th className="px-6 py-4">Diperbarui</th><th className="px-6 py-4 text-right">Aksi</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{loading ? <AdminTableState colSpan={4} loading>Memuat portofolio...</AdminTableState> : items.length === 0 ? <AdminTableState colSpan={4}>Belum ada proyek.</AdminTableState> : items.map((item) => <tr key={item.id}>
          <td className="px-6 py-4"><div className="flex items-center gap-3"><img src={item.image_url} alt="" className="size-11 rounded object-cover" /><div><p className="font-semibold">{item.title}</p><p className="max-w-64 truncate text-xs text-slate-500">/portfolio/{item.slug}/</p></div></div></td>
          <td className="px-6 py-4">{item.client}</td><td className="px-6 py-4 text-slate-500">{new Date(item.updated_at).toLocaleDateString('id-ID')}</td><AdminRowActions onEdit={() => openEditor(item)} onDelete={() => void remove(item.id)} />
        </tr>)}</tbody></table>
    </div>
    {(creating || editing) && <ContentModal title={editing ? 'Edit proyek' : 'Tambah proyek'} onClose={closeEditor} onSubmit={submit} submitDisabled={bodyUploading}>
      {modalError && <div className="sm:col-span-2"><AdminAlert>{modalError}</AdminAlert></div>}
      <label className="text-sm font-medium">Judul proyek<input required value={title} onChange={(event) => { setTitle(event.target.value); if (!slugEdited) setSlug(slugifyPortfolioTitle(event.target.value)); }} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2" /></label>
      <label className="text-sm font-medium">Slug URL<input required value={slug} maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(event) => { setSlug(event.target.value); setSlugEdited(true); }} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2" /><span className="mt-1 block text-xs text-slate-500">/portfolio/{slug || 'nama-proyek'}/</span></label>
      <InputField label="Klien" name="client" initial={editing?.client} /><label className="text-sm font-medium">Tanggal proyek (opsional)<input type="text" name="project_date" defaultValue={editing?.project_date ?? ''} placeholder="YYYY, YYYY-MM, atau YYYY-MM-DD" pattern="[0-9]{4}(-[0-9]{2})?(-[0-9]{2})?" className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2" /><span className="mt-1 block text-xs text-slate-500">Boleh diisi tahun saja atau dikosongkan.</span></label><InputField label="Kategori" name="category" initial={editing?.category} />
      <ImageUploadField onUrlChange={setCover} label="Gambar proyek" name="image_url" initial={editing?.image_url} folder="portfolios" />
      <label className="sm:col-span-2">Deskripsi singkat<textarea required name="description" className="mt-1 w-full rounded-lg border p-2" value={description} onChange={e => setDescription(e.target.value)} /></label>
      <RichTextEditor onContentChange={setOverview} name="overview" initial={editing?.overview} folder="portfolios"
        onUploadState={(value) => { if (value && saving.current) return false; setBodyUploading(value); }}
        onUploaded={(path) => uploaded.current.add(path)} />
      <SeoPanel kind="portfolio" language={sourceLanguage} slug={slug} title={title} content={overview} fallback={description} cover={cover} initial={editing ?? undefined} peers={items.filter(i => i.id !== editing?.id)} />
    <LocalizedEditor language={otherLanguage} name={'locale_' + otherLanguage} value={editing?.[`content_${otherLanguage}`]} /></ContentModal>}
  </div>;
}
