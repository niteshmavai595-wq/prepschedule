import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {SplashScreen} from './components/SplashScreen.tsx';
import './index.css';

if (import.meta.env.PROD) {
  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  document.addEventListener('keydown', (e) => {
    const key = e.key.toUpperCase();
    const isInspectShortcut =
      key === 'F12' ||
      ((e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        (key === 'I' || key === 'J' || key === 'C')) ||
      ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === 'U');

    if (isInspectShortcut) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
}

registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(
  <>
    <SplashScreen />
    <App />
  </>,
);
