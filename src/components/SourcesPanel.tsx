import {useEffect, useRef, useState} from 'react';
import {workspaceClient} from '../utils/workspace-client.mjs';
import type {Version} from './WorkspaceHeader';
import {ui} from './workspace-ui';

type Source = {id: string; title: string; url: string; note: string; include: boolean};
const api = workspaceClient();
const describe = (error: unknown) => error instanceof Error ? error.message : 'Request failed';

export function SourcesPanel({version}: {version?: Version}) {
  const [sources, setSources] = useState<Source[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(sources);
  const dirty = useRef(false);
  latest.current = sources;
  const versionKey = version ? [version.projectId, version.episodeId, version.versionId].join('/') : '';

  useEffect(() => {
    setLoaded(false); setError(''); setStatus(''); setSources([]); dirty.current = false;
    if (!version) return;
    let cancelled = false;
    void api.readContent(version).then((content: {sources: Source[]}) => {
      if (cancelled) return;
      setSources(content.sources); setLoaded(true); setStatus('Saved');
    }).catch((err: unknown) => { if (!cancelled) setError(describe(err)); });
    return () => {
      cancelled = true;
      if (dirty.current && version) void api.writeContent(version, {sources: latest.current}).catch(() => undefined);
    };
  }, [versionKey]);

  function edit(update: (rows: Source[]) => Source[]) { setSources(update); dirty.current = true; setStatus('Unsaved changes'); }

  useEffect(() => {
    if (!version || !loaded || !dirty.current) return;
    const timer = setTimeout(() => {
      setStatus('Saving…');
      void api.writeContent(version, {sources: latest.current})
        .then(() => { dirty.current = false; setError(''); setStatus('Saved'); })
        .catch((err: unknown) => { setError(describe(err)); setStatus('Not saved'); });
    }, 800);
    return () => clearTimeout(timer);
  }, [sources, loaded, versionKey]);

  const patch = (id: string, change: Partial<Source>) => edit(rows => rows.map(row => row.id === id ? {...row, ...change} : row));
  const add = () => edit(rows => [...rows, {id: crypto.randomUUID(), title: '', url: '', note: '', include: true}]);
  const remove = (id: string) => edit(rows => rows.filter(row => row.id !== id));

  if (!version) return <section aria-label="Sources" className={ui.panel}><p className={ui.muted}>Sources, audio, music cues and the final mix appear here once this project has been saved to disk.</p></section>;

  return <section aria-label="Sources" className={ui.panel}>
    <div className="flex flex-wrap items-center gap-3">
      <h2 className={ui.heading}>Sources</h2>
      <button type="button" className={ui.button} disabled={!loaded} onClick={add}>Add source</button>
      <span role="status" className={ui.muted}>{status}</span>
    </div>
    {error && <p role="alert" className={ui.error}>{error}</p>}
    {loaded && !sources.length && <p className={`mt-2 ${ui.muted}`}>No sources yet. Add citations and links; tick the ones to publish in show notes.</p>}
    <ul className="mt-2 space-y-2">
      {sources.map(source => <li key={source.id} className="flex flex-wrap items-center gap-2">
        <label className={ui.label}><input className={ui.check} type="checkbox" checked={source.include} onChange={event => patch(source.id, {include: event.target.checked})} /> In show notes</label>
        <input aria-label="Source title" placeholder="Title" className={ui.input} value={source.title} onChange={event => patch(source.id, {title: event.target.value})} />
        <input aria-label="Source link" placeholder="https://" className={ui.input} value={source.url} onChange={event => patch(source.id, {url: event.target.value})} />
        <input aria-label="Source note" placeholder="Note" className={ui.input} value={source.note} onChange={event => patch(source.id, {note: event.target.value})} />
        <button type="button" className={ui.button} onClick={() => remove(source.id)}>Remove</button>
      </li>)}
    </ul>
  </section>;
}
