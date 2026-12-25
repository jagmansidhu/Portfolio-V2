// Tokens first: page styles (including print) override them.
import './index.css';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import Home from './pages/Home';
import { useTheme } from './theme';

const Books = lazy(() => import('./pages/Books'));
const Music = lazy(() => import('./pages/Music'));

export default function App() {
  const { theme, toggle } = useTheme();

  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Home theme={theme} onToggleTheme={toggle} />} />
          <Route path="/books" element={<Books theme={theme} onToggleTheme={toggle} />} />
          <Route path="/music" element={<Music theme={theme} onToggleTheme={toggle} />} />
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
