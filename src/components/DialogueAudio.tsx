import {useEffect, useRef, useState} from 'react';
import type {ChangeEvent} from 'react';
import {workspaceClient} from '../utils/workspace-client.mjs';
import type {Version} from './WorkspaceHeader';
import {ui} from './workspace-ui';

type Timing = {durationMs: number; sampleRate: number; channels: number; bitsPerSample: number; bytes: number; measuredAt: string};
const api = workspaceClient();
const describe = (error: unknown) => error instanceof Error ? error.message : 'Request failed';
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(1).padStart(4, '0')}`;
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
  reader.onerror = () => reject(new Error('Could not read the file'));
  reader.readAsDataURL(file);
});

export function DialogueAudio({version}: {version?: Version}) {
  const [timing, setTiming] = useState<Timing | null>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const urlRef = useRef('');
  const versionKey = version ? [version.projectId, version.episodeId, version.versionId].join('/') : '';

  function show(audioBase64: string | null, next: Timing | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = audioBase64 ? URL.createObjectURL(new Blob([Uint8Array.from(atob(audioBase64), c => c.charCodeAt(0))], {type: 'audio/wav'})) : '';
    setUrl(urlRef.current);
    setTiming(next);
  }

  useEffect(() => {
    setError('');
    show(null, null);
    if (!version) return;
    let cancelled = false;
    void api.readAudio(version)
      .then((result: {audioBase64: string | null; timing: Timing | null}) => { if (!cancelled) show(result.audioBase64, result.timing); })
      .catch((err: unknown) => { if (!cancelled) setError(describe(err)); });
    return () => { cancelled = true; };
  }, [versionKey]);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  async function attach(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !version) return;
    if (!/\.wav$/i.test(file.name)) { setError('Choose a WAV file'); return; }
    setBusy(true);
    setError('');
    try {
      const audioBase64 = await toBase64(file);
      const saved: Timing = await api.writeAudio(version, audioBase64);
      show(audioBase64, saved);
    } catch (err) { setError(describe(err)); }
    finally { setBusy(false); }
  }

  if (!version) return null;
  return <section aria-label="Dialogue audio" className={ui.panel}>
    <div className="flex flex-wrap items-center gap-3">
      <h2 className={ui.heading}>Dialogue audio</h2>
      <label className={ui.label}>Attach dialogue WAV <input className={ui.file} type="file" accept=".wav,audio/wav" disabled={busy} onChange={event => void attach(event)} /></label>
      {busy && <span role="status" className={ui.muted}>Saving…</span>}
    </div>
    {error && <p role="alert" className={ui.error}>{error}</p>}
    {timing && url ? <>
      <p className={`mt-2 ${ui.muted}`}>Duration {clock(timing.durationMs)} · {timing.sampleRate} Hz · {timing.channels} ch · {timing.bitsPerSample}-bit · measured {new Date(timing.measuredAt).toLocaleString()}</p>
      <audio controls src={url} className="mt-2 w-full" />
    </> : <p className={`mt-2 ${ui.muted}`}>No dialogue audio saved for this version yet. Export the WAV from the generator, then attach it here.</p>}
  </section>;
}
