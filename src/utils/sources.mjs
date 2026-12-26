const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function normaliseSources(input) {
  if (!Array.isArray(input)) throw new Error('Sources must be a list');
  if (input.length > 200) throw new Error('Too many sources (maximum 200)');
  return input.map((source, index) => {
    const url = text(source?.url, 2000);
    if (url && !/^https?:\/\//i.test(url)) throw new Error('Source links must start with http:// or https://');
    return {
      id: text(source?.id, 64) || `s${index + 1}`,
      title: text(source?.title, 300),
      url,
      note: text(source?.note, 2000),
      include: source?.include !== false,
    };
  });
}

export function normaliseDialogue(value) {
  if (typeof value !== 'string') throw new Error('Dialogue must be text');
  if (value.length > 500000) throw new Error('Dialogue is too long (maximum 500,000 characters)');
  return value.replace(/\r\n?/g, '\n');
}
