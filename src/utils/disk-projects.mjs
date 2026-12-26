// Mirrors the old app's project list (localStorage) to the on-disk workspace.
// The app itself is untouched: every write it makes to the projects key is copied to disk,
// and on start-up the disk copy is loaded back into localStorage before the app renders.
const KEY = 'dialoq_projects_v1';
const originalSetItem = Storage.prototype.setItem;
const listeners = new Set();
const state = { hydrated: false, reachable: false, saving: false, error: '', activeId: '', locations: {} };
let timer = null;
let installed = false;

const emit = () => listeners.forEach(listener => listener());
export const subscribe = listener => { listeners.add(listener); return () => { listeners.delete(listener); }; };

async function post(path, body) {
  const response = await fetch(`/api/workspace/${path}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(path === 'app-projects-save' ? 60000 : 4000),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload === null) throw new Error(payload?.error ?? `Request failed (${response.status})`);
  return payload;
}

function readState(value) {
  try {
    const parsed = JSON.parse(value ?? 'null');
    return parsed && Array.isArray(parsed.projects) ? parsed : null;
  } catch { return null; }
}

async function flush(storage) {
  const current = readState(storage.getItem(KEY));
  if (!current) return;
  state.activeId = current.activeId;
  state.saving = true;
  emit();
  try {
    const result = await post('app-projects-save', {projects: current.projects, allowDelete: state.hydrated});
    state.locations = {...state.locations, ...result.locations};
    state.reachable = true;
    state.error = '';
  } catch (error) {
    state.error = error instanceof Error ? error.message : 'Save failed';
  }
  state.saving = false;
  emit();
}

function schedule(storage) {
  clearTimeout(timer);
  timer = setTimeout(() => void flush(storage), 1000);
}

export function installMirror() {
  if (installed) return;
  installed = true;
  Storage.prototype.setItem = function setItem(key, value) {
    originalSetItem.call(this, key, value);
    if (key === KEY && this === window.localStorage) {
      const parsed = readState(value);
      if (parsed?.activeId) state.activeId = parsed.activeId;
      emit();
      schedule(this);
    }
  };
}

export async function hydrateFromDisk(storage = window.localStorage) {
  try {
    const list = await post('app-projects-list', {});
    const local = readState(storage.getItem(KEY));
    const diskProjects = list.map(item => item.project);
    const diskIds = new Set(diskProjects.map(project => project.id));
    const localOnly = (local?.projects ?? []).filter(project => !diskIds.has(project.id));
    const projects = [...diskProjects, ...localOnly];
    if (projects.length) {
      const activeId = projects.some(project => project.id === local?.activeId) ? local.activeId : projects[0].id;
      originalSetItem.call(storage, KEY, JSON.stringify({version: 1, activeId, projects}));
      state.activeId = activeId;
    }
    for (const item of list) state.locations[item.project.id] = item.location;
    state.hydrated = true;
    state.reachable = true;
    if (localOnly.length) schedule(storage);
  } catch {
    state.hydrated = false;
  }
  emit();
}

export const currentVersion = () => state.locations[state.activeId];

export function diskStatus() {
  if (state.error) return {state: 'error', message: `Could not save to disk: ${state.error}`};
  if (!state.reachable) return {state: 'off', message: 'The workspace server is not reachable, so projects are saved in this browser only.'};
  if (state.saving) return {state: 'saving', message: 'Saving to disk…'};
  return {state: 'ready', message: 'Saved to disk.'};
}
