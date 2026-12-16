// The WordPress import keeps Indonesian in the base columns. Older CMS
// records also support an English base with an Indonesian override.
export function detailLanguages(row) {
  const body = 'content' in row ? 'content' : (row.overview ? 'overview' : 'description');
  const en = row.content_en;
  const id = row.content_id;
  const explicit = en?.source_language || id?.source_language;
  const source = explicit === 'en' || explicit === 'id' ? explicit
    : (en?.title && en.title === row.title || id?.title && id.title !== row.title ? 'en' : 'id');
  const other = source === 'id' ? 'en' : 'id';
  const translated = row['content_' + other];
  const fields = body === 'content' ? ['content'] : ['overview', 'description'];
  const valid = translated?.title?.trim() && fields.some(key => typeof translated[key] === 'string' && translated[key].trim() &&
    translated[key].trim() !== (row['content_' + source]?.[key] || row[key] || '').trim());
  return valid ? [source, other] : [source];
}
