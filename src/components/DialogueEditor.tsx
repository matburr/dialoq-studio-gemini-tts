import {useEffect, useRef, useState} from 'react';
import type {ChangeEvent} from 'react';
import {workspaceClient} from '../utils/workspace-client.mjs';
import {importDialogue} from '../utils/dialogue-import.mjs';
import type {Version} from './WorkspaceHeader';
import {ui} from './workspace-ui';

type Source = {id: string; title: string; url: string; note: string; include: boolean};
const api = workspaceClient();
const describe = (error: unknown) => error instanceof Error ? error.message : 'Request failed';

export function DialogueEditor({version}: {version?: Version}) {
  const [dialogue, setDialogue] = useState('');
  const [sources, setSources] = useState<Source[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const latest = useRef({dialogue, sources});
  const dirty = useRef(false);
  latest.current = {dialogue, sources};
  const versionKey = version ? [version.projectId, version.episodeId, version.versionId].join('/') : '';

  useEffect(() => {
    setLoaded(false); setError(''); setStatus(''); dirty.current = false;
    if (!version) { setDialogue(''); setSources([]); return; }
    let cancelled = false;
    void api.readContent(version).then((content: {dialogue: string; sources: Source[]}) => {
      if (cancelled) return;
      setDialogue(content.dialogue); setSources(content.sources); setLoaded(true); setStatus('Saved');
    }).catch((err: unknown) => { if (!cancelled) setError(describe(err)); });
    return () => {
      cancelled = true;
      if (dirty.current && version) void api.writeContent(version, latest.current).catch(() => undefined);
    };
  }, [versionKey]);

  function edit(update: () => void) { update(); dirty.current = true; setStatus('Unsaved changes'); }

  useEffect(() => {
    if (!version || !loaded || !dirty.current) return;
    const timer = setTimeout(() => {
      setStatus('Saving…');
      void api.writeContent(version, latest.current)
        .then(() => { dirty.current = false; setError(''); setStatus('Saved'); })
        .catch((err: unknown) => { setError(describe(err)); setStatus('Not saved'); });
    }, 800);
    return () => clearTimeout(timer);
  }, [dialogue, sources, loaded, versionKey]);

  async function onImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = importDialogue(file.name, await file.text());
      if (dialogue.trim() && !window.confirm('Replace the current dialogue with the imported file?')) return;
      edit(() => setDialogue(text));
    } catch (err) { setError(describe(err)); }
  }

  const patch = (id: string, change: Partial<Source>) => edit(() => setSources(rows => rows.map(row => row.id === id ? {...row, ...change} : row)));
  const addSource = () => edit(() => setSources(rows => [...rows, {id: crypto.randomUUID(), title: '', url: '', note: '', include: true}]));
  const removeSource = (id: string) => edit(() => setSources(rows => rows.filter(row => row.id !== id)));

  if (!version) return <section aria-label="Script and sources" className={ui.panel}><p className={ui.muted}>Create or select an episode version to write dialogue and add sources.</p></section>;

  return <section aria-label="Script and sources" className={ui.panel}>
    <div className="flex flex-wrap items-center gap-3">
      <h2 className={ui.heading}>Script</h2>
      <label className={ui.label}>Import TXT or Markdown <input className={ui.file} type="file" accept=".txt,.md,text/plain,text/markdown" onChange={event => void onImport(event)} /></label>
      <span role="status" className={ui.muted}>{status}</span>
    </div>
    {error && <p role="alert" className={ui.error}>{error}</p>}
    <textarea aria-label="Dialogue" className={`${ui.input} mt-2 h-64 w-full resize-y font-mono`} disabled={!loaded} value={dialogue}
      placeholder={'Host: Welcome to the show.\nGuest: Thanks for having me.'}
      onChange={event => edit(() => setDialogue(event.target.value))} />
    <h2 className={`${ui.heading} mt-4`}>Sources</h2>
    {!sources.length && <p className={`mt-1 ${ui.muted}`}>No sources yet. Add citations and links; tick the ones to publish in show notes.</p>}
    <ul className="mt-2 space-y-2">
      {sources.map(source => <li key={source.id} className="flex flex-wrap items-center gap-2">
        <label className={ui.label}><input className={ui.check} type="checkbox" checked={source.include} onChange={event => patch(source.id, {include: event.target.checked})} /> In show notes</label>
        <input aria-label="Source title" placeholder="Title" className={ui.input} value={source.title} onChange={event => patch(source.id, {title: event.target.value})} />
        <input aria-label="Source link" placeholder="https://" className={ui.input} value={source.url} onChange={event => patch(source.id, {url: event.target.value})} />
        <input aria-label="Source note" placeholder="Note" className={ui.input} value={source.note} onChange={event => patch(source.id, {note: event.target.value})} />
        <button type="button" className={ui.button} onClick={() => removeSource(source.id)}>Remove</button>
      </li>)}
    </ul>
    <button type="button" className={`${ui.button} mt-2`} onClick={addSource}>Add source</button>
  </section>;
}
