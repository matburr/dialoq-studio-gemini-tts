import {useState} from 'react';
import {DialogueEditor} from './DialogueEditor';
import {WorkspaceHeader} from './WorkspaceHeader';
import type {Version} from './WorkspaceHeader';

export function Workspace() {
  const [version, setVersion] = useState<Version | undefined>();
  return <>
    <WorkspaceHeader onSelect={setVersion} />
    <DialogueEditor version={version} />
  </>;
}
