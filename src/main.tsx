import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {LayoutResizer} from './components/LayoutResizer';
import {Workspace} from './components/Workspace';
import {hydrateFromDisk, installMirror} from './utils/disk-projects.mjs';
import './index.css';

installMirror();
void hydrateFromDisk().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <>
      <App />
      <Workspace />
      <LayoutResizer />
    </>,
  );
});
