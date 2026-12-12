import { createRoot } from 'react-dom/client';
import App from './App';
// Bundled with the app: the Even app blocks requests to origins app.json does not allow.
import '@fontsource/dm-serif-display/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import './app.css';
// Bootstrap the glasses/HUD layer as a side-effect import. Vite bundles
// both entries into a single module graph via this import — the glasses
// layer does NOT import from React nor vice versa; the shared state lives
// in `./app/store`.
import './glasses-main';

createRoot(document.getElementById('root')!).render(<App />);
