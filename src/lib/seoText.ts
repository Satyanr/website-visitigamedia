/** Extract text from an inert template. Its images and embeds never load. */
export function seoText(value = '') {
  if (!value.includes('<') && !value.includes('&')) return value.replace(/\s+/gu, ' ').trim();
  const template = document.createElement('template');
  template.innerHTML = value;
  template.content.querySelectorAll('script,style,template,noscript,iframe,video').forEach(node => node.remove());
  template.content.querySelectorAll('br,p,div,li,section,blockquote,h1,h2,h3,h4,h5,h6,td,tr').forEach(node => node.after(' '));
  return (template.content.textContent || '').replace(/\s+/gu, ' ').trim();
}

export function contentSnippet(html: string, limit = 160) {
  const text = seoText(html);
  if ([...text].length <= limit) return text;
  const start = [...text].slice(0, limit - 1).join('');
  const words = start.replace(/\s+\S*$/u, '').trimEnd();
  return words === start && !start.includes(' ') ? text.split(' ')[0] : words + '…';
}

export function metaTitle(manual: string | undefined, title: string) {
  const value = seoText(manual) || seoText(title);
  return /\bvisitiga(?: media)?\s*$/i.test(value) ? value : `${value} | Visitiga Media`;
}

export function metaDescription(manual: string | undefined, excerpt: string | undefined, content: string) {
  return seoText(manual) || seoText(excerpt) || contentSnippet(content);
}
