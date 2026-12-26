import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {LayoutResizer} from './components/LayoutResizer';
import {Workspace} from './components/Workspace';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <>
    <Workspace />
    <App />
    <LayoutResizer />
  </>,
);
