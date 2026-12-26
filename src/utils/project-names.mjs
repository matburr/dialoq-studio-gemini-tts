const hash = text => {
  let value = 5381;
  for (const char of String(text)) value = ((value * 33) ^ char.codePointAt(0)) >>> 0;
  return value.toString(36);
};

export function slugify(text, fallback) {
  const slug = String(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return slug || `${fallback}-${hash(text)}`;
}

export function parseProjectName(name) {
  const parts = String(name ?? '').split('/').map(part => part.trim()).filter(Boolean);
  let versionId = null;
  const last = parts[parts.length - 1];
  if (parts.length >= 3 && /^v\d{1,14}$/i.test(last)) {
    versionId = `v${String(Number(last.slice(1))).padStart(3, '0')}`;
    parts.pop();
  }
  return {
    projectTitle: parts[0] ?? 'Untitled project',
    episodeTitle: parts.slice(1).join(' - ') || 'Episode 1',
    versionId,
  };
}
