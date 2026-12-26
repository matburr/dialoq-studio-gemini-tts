import {ui} from './workspace-ui';

export type Version = {projectId: string; episodeId: string; versionId: string; projectTitle: string; episodeTitle: string};

export function LocationBar({version, status}: {version?: Version; status: {state: string; message: string}}) {
  return <header aria-label="Where this is saved" className="border-b border-white/5 bg-room-900 px-4 py-3 text-room-100">
    <p className={ui.heading}>{version ? `${version.projectTitle} / ${version.episodeTitle} / ${version.versionId}` : 'Not saved to disk yet'}</p>
    <p role="status" className={`mt-1 ${status.state === 'error' ? 'text-sm text-red-400' : ui.muted}`}>{status.message}</p>
    <p className={`mt-2 ${ui.muted}`}>Name a project "Show / Episode" to file it under that show and episode. A new project with the same show and episode becomes the next version. Deleting a project hides it from the list; its folder stays on disk.</p>
  </header>;
}
