import {useState} from 'react';
import {DialogueAudio} from './DialogueAudio';
import {DialogueEditor} from './DialogueEditor';
import {MusicCues} from './MusicCues';
import {RenderPanel} from './RenderPanel';
import {WorkspaceHeader} from './WorkspaceHeader';
import type {Version} from './WorkspaceHeader';

export function Workspace() {
  const [version, setVersion] = useState<Version | undefined>();
  return <>
    <WorkspaceHeader onSelect={setVersion} />
    <DialogueEditor version={version} />
    <DialogueAudio version={version} />
    <MusicCues version={version} />
    <RenderPanel version={version} />
  </>;
}
