import { useCallback, useEffect, useState } from 'react';

const KEY = 'theme';
const PAGE = { light: '#f5f5f5', dark: '#191816' };
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)');

function readSaved() {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAGE[theme]);
}

/** Follows the system theme until the visitor picks one. index.html sets the first paint. */
export function useTheme() {
  const [saved, setSaved] = useState(readSaved);
  const [system, setSystem] = useState(() => (systemDark().matches ? 'dark' : 'light'));
  const theme = saved ?? system;

  useEffect(() => {
    const mq = systemDark();
    const onChange = () => setSystem(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => apply(theme), [theme]);

  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode: the choice just lasts for this visit.
    }
    setSaved(next);
  }, [theme]);

  return { theme, toggle };
}
