import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from '@/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import { absoluteUrl, canonicalPublicPath, getStaticSeo, localizedAbsoluteUrl, normalizePublicPath } from '@/lib/seo';
import { isServiceLandingSlug } from '@/lib/serviceLanding';

export default function PageMeta() {
  const { pathname } = useLocation();
  const path = normalizePublicPath(pathname);
  const { lang, dict } = useTranslation();
  const serviceSlug = path.startsWith('/services/') ? path.slice('/services/'.length) : undefined;
  const isServiceLanding = isServiceLandingSlug(serviceSlug);
  const knownPaths = ['/', '/about', '/services', '/product', '/portfolio', '/video', '/contact', '/news', '/faq', '/privacy', '/careers'];
  const staticPath = path.startsWith('/news/') ? '/news' : path;
  const isNewsDetail = path.startsWith('/news/');
  const isCaseStudy = path.startsWith('/portfolio/');
  const notFound = !isNewsDetail && !isCaseStudy && !isServiceLanding && !knownPaths.includes(path);
  const meta = notFound
    ? { title: lang === 'id' ? 'Halaman Tidak Ditemukan — Visitiga' : 'Page Not Found — Visitiga', description: lang === 'id' ? 'Halaman yang Anda cari tidak ditemukan.' : 'The page you are looking for could not be found.' }
    : getStaticSeo(staticPath, lang);
  const structuredData = useMemo(() => {
    const breadcrumbNames: Record<string, string> = lang === 'en' ? { '/about':'About us','/services':'Services','/product':'Products','/portfolio':'Portfolio','/video':'Video','/contact':'Contact','/news':'News','/faq':'FAQ','/privacy':'Privacy','/careers':'Careers' } : { '/about': 'Tentang Kami', '/services': 'Layanan', '/product': 'Produk', '/portfolio': 'Portofolio', '/video': 'Video', '/contact': 'Kontak', '/news': 'Berita', '/faq': 'FAQ', '/privacy': 'Kebijakan Privasi', '/careers': 'Karier & Kemitraan' };
    const currentName = breadcrumbNames[path] || (isServiceLanding ? getStaticSeo(path, lang).title.split('|')[0].trim() : '');
    const breadcrumbs = path !== '/' && currentName ? {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: lang === 'en' ? 'Home' : 'Beranda', item: localizedAbsoluteUrl('/', lang) },
        ...(isServiceLanding ? [{ '@type': 'ListItem', position: 2, name: lang === 'en' ? 'Services' : 'Layanan', item: localizedAbsoluteUrl('/services/', lang) }] : []),
        { '@type': 'ListItem', position: isServiceLanding ? 3 : 2, name: currentName, item: localizedAbsoluteUrl(canonicalPublicPath(path), lang) },
      ],
    } : undefined;
    if (path === '/faq') {
      return [{
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: dict.faq.items.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
      }, breadcrumbs!];
    }
    if (path === '/') {
      return [
        { '@context': 'https://schema.org', '@type': 'Organization', '@id': `${localizedAbsoluteUrl('/', lang)}#organization`, name: 'Visitiga Media', url: localizedAbsoluteUrl('/', lang), logo: absoluteUrl('/visitiga-media-logo.png') },
        { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${localizedAbsoluteUrl('/', lang)}#website`, name: 'Visitiga Media', url: localizedAbsoluteUrl('/', lang), publisher: { '@id': `${localizedAbsoluteUrl('/', lang)}#organization` }, inLanguage: lang === 'en' ? 'en-US' : 'id-ID' },
      ];
    }
    if (path === '/contact') return [{ '@context': 'https://schema.org', '@type': 'ContactPage', inLanguage: lang, url: localizedAbsoluteUrl('/contact/', lang) }, breadcrumbs!];
    return breadcrumbs;
  }, [dict.faq.items, isServiceLanding, lang, path]);
  usePageMeta({ ...meta, pathname: canonicalPublicPath(path), structuredData, noIndex: notFound, availableLanguages: notFound ? [] : undefined, lang, disabled: isNewsDetail || isCaseStudy || isServiceLanding });
  return null;
}
