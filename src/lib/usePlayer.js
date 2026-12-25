import { useCallback, useEffect, useRef, useState } from 'react';

// Deezer signs preview links for 15 minutes.
const LINKS_LAST = 10 * 60 * 1000;

async function fetchPreviews(ids) {
  const res = await fetch('/api/deezer-previews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) throw new Error('preview resolve failed');
  const data = await res.json();
  return Array.isArray(data.previews) ? data.previews : [];
}

/** Plays 30 second previews in order and exposes the live sound to draw with. */
export function usePlayer(tracks) {
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState('idle'); // idle, loading, playing, paused
  const [error, setError] = useState(null);
  const audio = useRef(null);
  const analyser = useRef(null);
  const links = useRef({ at: 0, urls: [] });
  const request = useRef(0);
  const loaded = useRef(-1); // the track the audio element holds
  const cued = useRef(0); // where to start a track that isn't loaded yet
  const playRef = useRef(null);

  const setUp = () => {
    if (audio.current) return;
    const el = new Audio();
    el.crossOrigin = 'anonymous'; // without it the analyser only hears silence
    audio.current = el;
    const context = new AudioContext();
    const node = context.createAnalyser();
    node.fftSize = 2048;
    node.smoothingTimeConstant = 0.8;
    context.createMediaElementSource(el).connect(node).connect(context.destination);
    analyser.current = node;
  };

  /** Plays a track, passing over any without a preview. `from` is in seconds. */
  const play = useCallback(
    async (start, from = 0) => {
      const mine = ++request.current;
      setUp();
      analyser.current.context.resume();
      const el = audio.current;
      el.pause();
      loaded.current = -1;
      cued.current = from;
      setError(null);
      setIndex(start);
      setStatus('loading');

      try {
        if (Date.now() - links.current.at > LINKS_LAST) {
          const urls = await fetchPreviews(tracks.map((t) => t.deezerId));
          links.current = { at: Date.now(), urls };
        }
      } catch {
        if (mine !== request.current) return;
        setStatus('idle');
        setError('The previews didn’t load. Check your connection and press play again.');
        return;
      }

      for (let i = start; i < tracks.length; i++) {
        if (mine !== request.current) return;
        const url = links.current.urls[i];
        if (!url) continue;
        setIndex(i);
        el.src = url;
        el.currentTime = i === start ? from : 0;
        loaded.current = i;
        try {
          await el.play();
          if (mine === request.current) setStatus('playing');
          return;
        } catch {
          // Unavailable preview: try the next one.
        }
      }
      if (mine !== request.current) return;
      links.current.at = 0;
      loaded.current = -1;
      setStatus('idle');
      setError('Deezer has no preview for this right now. Try another track.');
    },
    [tracks]
  );

  useEffect(() => {
    playRef.current = play;
  }, [play]);

  // Runs on from one record to the next, and stops after the last.
  useEffect(() => {
    if (status !== 'playing') return;
    const el = audio.current;
    const onEnded = () => {
      if (index + 1 < tracks.length) playRef.current(index + 1);
      else {
        loaded.current = -1;
        cued.current = 0;
        setStatus('idle');
      }
    };
    el.addEventListener('ended', onEnded);
    return () => el.removeEventListener('ended', onEnded);
  }, [status, index, tracks.length]);

  useEffect(
    () => () => {
      request.current++;
      audio.current?.pause();
      analyser.current?.context.close();
    },
    []
  );

  const toggle = async () => {
    if (status === 'playing' || status === 'loading') {
      request.current++;
      audio.current?.pause();
      setStatus('paused');
    } else if (status === 'paused' && loaded.current === index) {
      try {
        await audio.current.play();
        setStatus('playing');
      } catch {
        play(index, audio.current.currentTime);
      }
    } else {
      play(index, cued.current);
    }
  };

  const getTime = useCallback(
    () => (loaded.current === index ? audio.current.currentTime : cued.current),
    [index]
  );

  const seek = useCallback(
    (t) => {
      cued.current = t;
      if (loaded.current === index) audio.current.currentTime = t;
    },
    [index]
  );

  return { index, status, error, analyser, play, toggle, getTime, seek };
}
