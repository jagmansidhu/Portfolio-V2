// Tokens first: page styles (including print) override them.
import './index.css';
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import Books from './pages/Books';
import Home from './pages/Home';
import { stage } from './lib/library';
import { whenIdle } from './lib/whenIdle';
import { useTheme } from './theme';

// Enough covers to fill the first screen of the library.
const FIRST_COVERS = 14;

const Music = lazy(() => import('./pages/Music'));
const Work = lazy(() => import('./pages/Work'));

export default function App() {
  const { theme, toggle } = useTheme();

  // Have the library ready before anyone asks for it, unless they're saving data.
  useEffect(() => {
    if (navigator.connection?.saveData) return;
    return whenIdle(() => stage.warm(FIRST_COVERS));
  }, []);

  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Home theme={theme} onToggleTheme={toggle} />} />
          <Route path="/books" element={<Books theme={theme} onToggleTheme={toggle} />} />
          <Route path="/music" element={<Music theme={theme} onToggleTheme={toggle} />} />
          <Route path="/work/:slug" element={<Work theme={theme} onToggleTheme={toggle} />} />
          {/* Old folder pages now live as sections on the home page. */}
          <Route path="/experience" element={<Navigate to="/#experience" replace />} />
          <Route path="/projects" element={<Navigate to="/#projects" replace />} />
          <Route path="/data" element={<Navigate to="/#research" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Analytics />
    </BrowserRouter>
  );
}
