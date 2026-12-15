import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/space-mono/latin-400.css';
import '@fontsource/space-grotesk/latin-400.css';
import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-700.css';
import './styles.css';
import './citadel.css';
import './instrumentation.css';
import './garage.css';
import './command-terminal.css';
import './nexus/observatory.css';
import './art-direction.css';
import App from './App';
import { BackendProvider } from './backend';

const IllustrationGallery = import.meta.env.DEV && new URLSearchParams(location.search).has('illustrations')
  ? lazy(() => import('./illustrations/Gallery')) : null;
createRoot(document.getElementById('root')!).render(<StrictMode><MotionConfig reducedMotion="user">
  {IllustrationGallery?<Suspense fallback={<p>Loading illustration archive…</p>}><IllustrationGallery/></Suspense>:<BackendProvider><App/></BackendProvider>}
</MotionConfig></StrictMode>);
