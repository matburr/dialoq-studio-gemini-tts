export function importDialogue(name, text) {
  if (!/\.(?:txt|md)$/i.test(name)) throw new Error('Choose a TXT or Markdown file');
  const dialogue = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!dialogue.trim()) throw new Error('The dialogue file is empty');
  return dialogue;
}
