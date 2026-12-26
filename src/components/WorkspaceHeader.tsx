import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import {workspaceClient} from '../utils/workspace-client.mjs';
import {ui} from './workspace-ui';

export type Version = {projectId: string; episodeId: string; versionId: string; projectTitle: string; episodeTitle: string};
const api = workspaceClient();
const key = (v: Version) => [v.projectId, v.episodeId, v.versionId].join('/');
const describe = (error: unknown) => error instanceof Error ? error.message : 'Workspace request failed';

export function WorkspaceHeader({onSelect}: {onSelect?: (version: Version | undefined) => void}) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [selected, setSelected] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const current = versions.find(v => key(v) === selected);

  function refresh() {
    setBusy(true);
    setError('');
    void api.list().then((items: Version[]) => {
      setVersions(items);
      setSelected(previous => items.some(v => key(v) === previous) ? previous : items[0] ? key(items[0]) : '');
    }).catch(err => setError(describe(err))).finally(() => setBusy(false));
  }
  useEffect(refresh, []);
  useEffect(() => { onSelect?.(current); }, [selected, versions.length]);

  async function save(action: () => Promise<Version>) {
    setBusy(true);
    setError('');
    try {
      const created = await action();
      setVersions(items => [...items.filter(v => key(v) !== key(created)), created]);
      setSelected(key(created));
    } catch (err) { setError(describe(err)); }
    finally { setBusy(false); }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectTitle.trim() || !episodeTitle.trim()) return;
    void save(() => api.create(projectTitle.trim(), episodeTitle.trim()));
  }

  return <header aria-label="Version selector" className="border-b border-white/5 bg-room-900 px-4 py-3 text-room-100">
    <div className="flex flex-wrap items-center gap-3">
      <label className={ui.label}>Project / Episode / Version
        <select className={ui.input} value={selected} onChange={event => setSelected(event.target.value)} disabled={busy || !versions.length}>
          {!versions.length && <option value="">No saved versions</option>}
          {versions.map(v => <option key={key(v)} value={key(v)}>{v.projectTitle} / {v.episodeTitle} / {v.versionId}</option>)}
        </select>
      </label>
      <button type="button" className={ui.button} disabled={busy || !current} onClick={() => current && void save(() => api.duplicate(current))}>Duplicate Version</button>
      <button type="button" className={ui.button} disabled={busy} onClick={refresh}>Refresh</button>
    </div>
    <form className="mt-3 flex flex-wrap items-center gap-3" onSubmit={create}>
      <label className={ui.label}>Project title <input className={ui.input} required value={projectTitle} onChange={event => setProjectTitle(event.target.value)} /></label>
      <label className={ui.label}>Episode title <input className={ui.input} required value={episodeTitle} onChange={event => setEpisodeTitle(event.target.value)} /></label>
      <button type="submit" className={ui.primary} disabled={busy || !projectTitle.trim() || !episodeTitle.trim()}>Create Episode</button>
    </form>
    {busy && <p role="status" className={`mt-2 ${ui.muted}`}>Working…</p>}
    {error && <p role="alert" className={ui.error}>{error}</p>}
  </header>;
}
