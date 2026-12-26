import {useEffect, useRef, useState} from 'react';
import {workspaceClient} from '../utils/workspace-client.mjs';
import type {Version} from './WorkspaceHeader';
import {ui} from './workspace-ui';

type Cue = {id: string; label: string; mood: string; trackId: string; startMs: number; endMs: number; volumeDb: number; fadeInMs: number; fadeOutMs: number; note: string};
const api = workspaceClient();
const describe = (error: unknown) => error instanceof Error ? error.message : 'Request failed';
const seconds = (ms: number) => Math.round(ms) / 1000;

export function MusicCues({version}: {version?: Version}) {
  const [cues, setCues] = useState<Cue[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(cues);
  const dirty = useRef(false);
  latest.current = cues;
  const versionKey = version ? [version.projectId, version.episodeId, version.versionId].join('/') : '';

  useEffect(() => {
    setLoaded(false); setError(''); setStatus(''); setCues([]); dirty.current = false;
    if (!version) return;
    let cancelled = false;
    void api.readCues(version)
      .then((rows: Cue[]) => { if (!cancelled) { setCues(rows); setLoaded(true); setStatus('Saved'); } })
      .catch((err: unknown) => { if (!cancelled) setError(describe(err)); });
    return () => {
      cancelled = true;
      if (dirty.current && version) void api.writeCues(version, latest.current).catch(() => undefined);
    };
  }, [versionKey]);

  function edit(update: (rows: Cue[]) => Cue[]) { setCues(update); dirty.current = true; setStatus('Unsaved changes'); }

  useEffect(() => {
    if (!version || !loaded || !dirty.current) return;
    const timer = setTimeout(() => {
      setStatus('Saving…');
      void api.writeCues(version, latest.current)
        .then(() => { dirty.current = false; setError(''); setStatus('Saved'); })
        .catch((err: unknown) => { setError(describe(err)); setStatus('Not saved'); });
    }, 800);
    return () => clearTimeout(timer);
  }, [cues, loaded, versionKey]);

  const patch = (id: string, change: Partial<Cue>) => edit(rows => rows.map(row => row.id === id ? {...row, ...change} : row));
  const add = () => edit(rows => {
    const start = rows.reduce((max, row) => Math.max(max, row.endMs), 0);
    return [...rows, {id: crypto.randomUUID(), label: '', mood: '', trackId: '', startMs: start, endMs: start + 30000, volumeDb: -18, fadeInMs: 1000, fadeOutMs: 1000, note: ''}];
  });
  const remove = (id: string) => edit(rows => rows.filter(row => row.id !== id));
  const num = (value: string) => Number(value) || 0;

  if (!version) return null;
  return <section aria-label="Music cues" className={ui.panel}>
    <div className="flex flex-wrap items-center gap-3">
      <h2 className={ui.heading}>Music cues</h2>
      <button type="button" className={ui.button} disabled={!loaded} onClick={add}>Add cue</button>
      <span role="status" className={ui.muted}>{status}</span>
    </div>
    {error && <p role="alert" className={ui.error}>{error}</p>}
    {loaded && !cues.length && <p className={`mt-2 ${ui.muted}`}>No cues yet. Music stays off until you add one; cues sit under the dialogue at the volume you set.</p>}
    <ul className="mt-3 space-y-3">
      {cues.map(cue => <li key={cue.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-white/5 bg-room-900 p-2">
        <input aria-label="Cue label" placeholder="Label" className={`${ui.input} w-32`} value={cue.label} onChange={event => patch(cue.id, {label: event.target.value})} />
        <input aria-label="Cue mood" placeholder="Mood" className={`${ui.input} w-28`} value={cue.mood} onChange={event => patch(cue.id, {mood: event.target.value})} />
        <input aria-label="Cue track file" placeholder="Track (calm.mp3)" className={`${ui.input} w-40`} value={cue.trackId} onChange={event => patch(cue.id, {trackId: event.target.value})} />
        <label className={ui.label}>Start (s) <input type="number" min={0} step={0.1} className={`${ui.input} w-20`} value={seconds(cue.startMs)} onChange={event => patch(cue.id, {startMs: Math.round(num(event.target.value) * 1000)})} /></label>
        <label className={ui.label}>End (s) <input type="number" min={0} step={0.1} className={`${ui.input} w-20`} value={seconds(cue.endMs)} onChange={event => patch(cue.id, {endMs: Math.round(num(event.target.value) * 1000)})} /></label>
        <label className={ui.label}>Volume (dB) <input type="number" min={-60} max={0} step={1} className={`${ui.input} w-16`} value={cue.volumeDb} onChange={event => patch(cue.id, {volumeDb: num(event.target.value)})} /></label>
        <label className={ui.label}>Fade in (s) <input type="number" min={0} step={0.1} className={`${ui.input} w-16`} value={seconds(cue.fadeInMs)} onChange={event => patch(cue.id, {fadeInMs: Math.round(num(event.target.value) * 1000)})} /></label>
        <label className={ui.label}>Fade out (s) <input type="number" min={0} step={0.1} className={`${ui.input} w-16`} value={seconds(cue.fadeOutMs)} onChange={event => patch(cue.id, {fadeOutMs: Math.round(num(event.target.value) * 1000)})} /></label>
        <input aria-label="Cue note" placeholder="Note" className={`${ui.input} min-w-32 flex-1`} value={cue.note} onChange={event => patch(cue.id, {note: event.target.value})} />
        <button type="button" className={ui.button} onClick={() => remove(cue.id)}>Remove</button>
      </li>)}
    </ul>
  </section>;
}
