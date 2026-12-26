import {useEffect, useRef, useState} from 'react';
import {workspaceClient} from '../utils/workspace-client.mjs';
import type {Version} from './WorkspaceHeader';
import {ui} from './workspace-ui';

type Info = {renderedAt: string; bytes: number; used: {id: string; label: string; trackId: string}[]; skipped: {id: string; label: string; reason: string}[]};
const api = workspaceClient();
const describe = (error: unknown) => error instanceof Error ? error.message : 'Request failed';

export function RenderPanel({version}: {version?: Version}) {
  const [info, setInfo] = useState<Info | null>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const urlRef = useRef('');
  const versionKey = version ? [version.projectId, version.episodeId, version.versionId].join('/') : '';

  function show(audioBase64: string | null, next: Info | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = audioBase64 ? URL.createObjectURL(new Blob([Uint8Array.from(atob(audioBase64), c => c.charCodeAt(0))], {type: 'audio/wav'})) : '';
    setUrl(urlRef.current);
    setInfo(next);
  }

  useEffect(() => {
    setError('');
    show(null, null);
    if (!version) return;
    let cancelled = false;
    void api.readRender(version)
      .then((result: {audioBase64: string | null; info: Info | null}) => { if (!cancelled) show(result.audioBase64, result.info); })
      .catch((err: unknown) => { if (!cancelled) setError(describe(err)); });
    return () => { cancelled = true; };
  }, [versionKey]);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  async function render() {
    if (!version) return;
    setBusy(true);
    setError('');
    try {
      await api.render(version);
      const result: {audioBase64: string | null; info: Info | null} = await api.readRender(version);
      show(result.audioBase64, result.info);
    } catch (err) { setError(describe(err)); }
    finally { setBusy(false); }
  }

  if (!version) return null;
  return <section aria-label="Final mix" className={ui.panel}>
    <div className="flex flex-wrap items-center gap-3">
      <h2 className={ui.heading}>Final mix</h2>
      <button type="button" className={ui.primary} disabled={busy} onClick={() => void render()}>Render final mix</button>
      {busy && <span role="status" className={ui.muted}>Rendering…</span>}
    </div>
    <p className={`mt-2 ${ui.muted}`}>Music files go in the <code>music</code> folder of the workspace. Set a cue's track to the file name, for example <code>calm.mp3</code>. Cues without a track are skipped.</p>
    {error && <p role="alert" className={ui.error}>{error}</p>}
    {info && url && <>
      <p className={`mt-2 ${ui.muted}`}>Rendered {new Date(info.renderedAt).toLocaleString()} · {(info.bytes / 1_000_000).toFixed(1)} MB · {info.used.length} cue(s) mixed</p>
      {info.skipped.length > 0 && <ul className={`mt-1 ${ui.muted}`}>{info.skipped.map(item => <li key={item.id}>Skipped {item.label || item.id}: {item.reason}</li>)}</ul>}
      <audio controls src={url} className="mt-2 w-full" />
    </>}
  </section>;
}
