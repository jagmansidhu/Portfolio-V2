import { NavLink } from 'react-router-dom';
import LocalTime from './LocalTime';
import { warmCovers } from '../lib/library';
import content from '../../content/portfolio-content.json';
import './SiteHeader.css';

const { person } = content;

// Reaching for a link starts loading what's behind it.
const reach = (run) => ({ onPointerEnter: run, onPointerDown: run, onFocus: run });
const toLibrary = reach(() => warmCovers());
const toMusic = reach(() => import('../pages/Music'));

export default function SiteHeader({ theme, onToggleTheme }) {
  return (
    <header className="site-top">
      <nav aria-label="Main">
        <NavLink to="/" end>
          Home
        </NavLink>
        <NavLink to="/books" {...toLibrary}>Library</NavLink>
        <NavLink to="/music" {...toMusic}>Music</NavLink>
      </nav>
      <p className="site-place">
        <span className="site-city">{person.location}</span>
        <LocalTime timeZone={person.timeZone} />
        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />
          </svg>
        </button>
      </p>
    </header>
  );
}
