import { useCallback, useMemo, useRef } from 'react';
import SiteHeader from '../components/SiteHeader';
import Turntable from '../components/Turntable';
import { decodeGroove, waveform } from '../lib/record';
import { useReducedMotion } from '../lib/useReducedMotion';
import { usePlayer } from '../lib/usePlayer';
import content from '../../content/portfolio-content.json';
import grooves from '../../content/grooves.json';
import './Music.css';

const tracks = content.music.tracks
  .filter((t) => grooves[t.deezerId])
  .map((t) => ({ ...t, groove: decodeGroove(grooves[t.deezerId]) }));

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Average loudness over the preview, drawn twice so the part already played can be filled in. */
function Wave({ groove, bars }) {
  const path = useMemo(
    () =>
      waveform(groove.loud, bars)
        .map((v, i) => {
          const h = Math.max(0.05, v);
          return `M${i} ${(1 - h) / 2}h.6v${h}h-.6z`;
        })
        .join(''),
    [groove, bars]
  );

  return (
    <svg className="wave" viewBox={`0 0 ${bars} 1`} preserveAspectRatio="none" aria-hidden="true">
      <path d={path} />
      <path d={path} className="wave-played" />
    </svg>
  );
}

export default function Music({ theme, onToggleTheme }) {
  const reduce = useReducedMotion();
  const { index, status, error, analyser, play, toggle, getTime, seek } = usePlayer(tracks);
  const page = useRef(null);
  const slider = useRef(null);
  const elapsed = useRef(null);
  const track = tracks[index];
  const playing = status === 'playing';

  // Runs every frame, so it writes to the page directly.
  const onFrame = useCallback((t, duration) => {
    page.current.style.setProperty('--played', `${(t / duration) * 100}%`);
    if (document.activeElement !== slider.current || !slider.current.matches(':active')) {
      slider.current.value = t;
    }
    const now = clock(t);
    if (elapsed.current.textContent !== now) elapsed.current.textContent = now;
  }, []);

  return (
    <div ref={page} className="music" style={{ '--low': track.colors[0], '--high': track.colors[1] }}>
      <SiteHeader theme={theme} onToggleTheme={onToggleTheme} />
      <main className="music-main">
        <div className="music-stage">
          <Turntable
            track={track}
            groove={track.groove}
            playing={playing}
            reduce={reduce}
            analyser={analyser}
            getTime={getTime}
            seek={seek}
            onToggle={toggle}
            onFrame={onFrame}
          />
        </div>

        <div className="music-side">
          <section className="deck" aria-label="Player">
            <h1>{track.title}</h1>
            <p>{track.artist}</p>
            <div className="deck-scrub">
              <Wave groove={track.groove} bars={150} />
              <input
                ref={slider}
                type="range"
                min="0"
                max={track.groove.duration}
                step="0.1"
                defaultValue="0"
                aria-label="Position in preview, in seconds"
                onChange={(e) => {
                  seek(Number(e.target.value));
                  onFrame(Number(e.target.value), track.groove.duration);
                }}
              />
            </div>
            <p className="deck-time">
              <span ref={elapsed}>0:00</span>
              <span>{clock(Math.round(track.groove.duration))} preview</span>
            </p>
            <div className="deck-controls">
              <button type="button" className="deck-play" onClick={toggle} aria-busy={status === 'loading'}>
                {status === 'loading' ? 'Loading' : playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" onClick={() => play(index - 1)} disabled={index === 0}>
                Previous
              </button>
              <button type="button" onClick={() => play(index + 1)} disabled={index === tracks.length - 1}>
                Next
              </button>
              <a href={track.link} target="_blank" rel="noreferrer">
                Find on Spotify
              </a>
            </div>
            <p className="deck-error" role="status">
              {error}
            </p>
          </section>

          <ol className="records">
            {tracks.map((t, i) => (
              <li key={t.deezerId}>
                <button
                  type="button"
                  aria-current={i === index ? 'true' : undefined}
                  onClick={() => (i === index ? toggle() : play(i))}
                  style={{ '--low': t.colors[0], '--high': t.colors[1] }}
                >
                  <img src={t.cover.replace('1000x1000', '120x120')} alt="" width="40" height="40" />
                  <span className="records-name">
                    <span>{t.title}</span>
                    <span>{t.artist}</span>
                  </span>
                  <Wave groove={t.groove} bars={44} />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </main>
    </div>
  );
}
