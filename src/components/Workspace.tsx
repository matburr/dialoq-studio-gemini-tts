import {useEffect, useState} from 'react';
import {currentVersion, diskStatus, subscribe} from '../utils/disk-projects.mjs';
import {DialogueAudio} from './DialogueAudio';
import {MusicCues} from './MusicCues';
import {RenderPanel} from './RenderPanel';
import {SourcesPanel} from './SourcesPanel';
import {LocationBar} from './WorkspaceHeader';
import type {Version} from './WorkspaceHeader';
import {ui} from './workspace-ui';

export function Workspace() {
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  useEffect(() => subscribe(() => setTick(count => count + 1)), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const version = currentVersion() as Version | undefined;

  return <>
    <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}
      className="fixed bottom-4 right-4 z-40 rounded-full bg-[#e8b84b] px-4 py-2 text-sm font-semibold text-room-950 shadow-lg hover:brightness-110">
      Episode workspace
    </button>
    <aside aria-label="Episode workspace" hidden={!open}
      className="fixed inset-y-0 right-0 z-50 w-[min(760px,100vw)] overflow-y-auto border-l border-white/10 bg-room-950 text-room-100 shadow-2xl">
      <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
        <h1 className="font-display text-base font-semibold text-room-50">Episode workspace</h1>
        <button type="button" className={ui.button} onClick={() => setOpen(false)}>Close</button>
      </div>
      <LocationBar version={version} status={diskStatus()} />
      <SourcesPanel version={version} />
      <DialogueAudio version={version} />
      <MusicCues version={version} />
      <RenderPanel version={version} />
    </aside>
  </>;
}
