import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  ARM_LENGTH,
  ARM_REST,
  LOUD_RATE,
  PIVOT,
  TONE_RATE,
  TURN,
  armAngle,
  discAngle,
  grooveAngle,
  grooveGap,
  grooveRadius,
  sample,
} from '../lib/record';
import { useSize } from '../lib/useSize';
import './Turntable.css';

// The drawing area in disc radii. It leaves room for the spectrum and the arm.
const VIEW = { left: 1.12, top: 1.12, width: 2.34, height: 2.24 };
const TICKS_PER_TURN = 360;
const BARS = 90; // each side
const LABEL = 0.33;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Low sounds take the first colour, bright ones the second. */
function mixer([low, high]) {
  const [a, b] = [rgb(low), rgb(high)];
  return (n, alpha = 1) => `rgba(${a.map((v, i) => Math.round(v + (b[i] - v) * n)).join()},${alpha})`;
}

/** Cuts ticks `from` to `to` into the disc. Each one is as long as that instant is loud. */
function cut(ctx, groove, mix, from, to, alpha) {
  const R = ctx.canvas.width / 2;
  const reach = grooveGap(groove.duration) * R * 0.47;
  const step = (Math.PI * 2) / TICKS_PER_TURN;

  ctx.save();
  ctx.translate(R, R);
  for (let i = from; i < to; i++) {
    const t = (i / TICKS_PER_TURN) * TURN;
    const r = grooveRadius(t, groove.duration) * R;
    // Eased so quiet passages can still be seen.
    const half = Math.max(0.06, sample(groove.loud, LOUD_RATE, t) ** 0.7) * reach;
    const angle = grooveAngle(t);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    ctx.strokeStyle = mix(sample(groove.tone, TONE_RATE, t), alpha);
    ctx.lineWidth = r * step * 0.5;
    ctx.beginPath();
    ctx.moveTo((r - half) * c, (r - half) * s);
    ctx.lineTo((r + half) * c, (r + half) * s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBlank(ctx) {
  const R = ctx.canvas.width / 2;
  ctx.fillStyle = '#121214';
  ctx.beginPath();
  ctx.arc(R, R, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  for (let r = LABEL * R; r < R; r += 4) {
    ctx.beginPath();
    ctx.arc(R, R, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** The live spectrum, bass at the bottom and treble at the top, mirrored left to right. */
function drawSpectrum(canvas, bins, sampleRate, mix) {
  const ctx = canvas.getContext('2d');
  const unit = canvas.width / VIEW.width;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!bins) return 0;

  ctx.save();
  ctx.translate(VIEW.left * unit, VIEW.top * unit);
  ctx.lineCap = 'round';
  ctx.lineWidth = unit * 0.013;
  const hzPerBin = sampleRate / 2 / bins.length;
  let total = 0;
  for (let i = 0; i < BARS; i++) {
    const n = i / (BARS - 1);
    const level = bins[Math.round((45 * (11000 / 45) ** n) / hzPerBin)] / 255;
    total += level;
    const r = 1.02 * unit;
    const end = r + level ** 2 * 0.09 * unit;
    const angle = ((i + 0.5) / BARS) * Math.PI;
    ctx.strokeStyle = mix(n);
    ctx.beginPath();
    for (const side of [1, -1]) {
      const [x, y] = [Math.sin(angle) * side, Math.cos(angle)];
      ctx.moveTo(x * r, y * r);
      ctx.lineTo(x * end, y * end);
    }
    ctx.globalAlpha = Math.min(1, level * 3);
    ctx.stroke();
  }
  ctx.restore();
  return total / BARS;
}

export default function Turntable({ track, groove, playing, reduce, analyser, getTime, seek, onToggle, onFrame }) {
  const stage = useRef(null);
  const disc = useRef(null);
  const base = useRef(null);
  const played = useRef(null);
  const ring = useRef(null);
  const glow = useRef(null);
  const arm = useRef(null);
  const armAt = useRef(ARM_REST);
  const drag = useRef(null);
  const wake = useRef(() => {});
  const { width } = useSize(stage);

  // Canvases are sized to real pixels, then the whole groove is cut faintly.
  useLayoutEffect(() => {
    if (!width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const across = Math.round((width / VIEW.width) * 2 * dpr);
    for (const c of [base.current, played.current]) c.width = c.height = across;
    ring.current.width = Math.round(width * dpr);
    ring.current.height = Math.round((width * VIEW.height * dpr) / VIEW.width);

    const ctx = base.current.getContext('2d');
    drawBlank(ctx);
    cut(ctx, groove, mixer(track.colors), 0, Math.floor((groove.duration / TURN) * TICKS_PER_TURN), 0.42);
  }, [width, groove, track]);

  useEffect(() => {
    if (!width) return;
    const mix = mixer(track.colors);
    const ink = played.current.getContext('2d');
    const bins = new Uint8Array(1024);
    let frame = 0;
    let last = performance.now();
    let cutTo = 0;
    let clock = getTime();
    ink.clearRect(0, 0, ink.canvas.width, ink.canvas.height);

    const draw = (now) => {
      frame = 0;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;

      // Audio clocks step. Run our own and only correct it when it strays.
      const real = drag.current ? drag.current.t : getTime();
      clock = playing && !drag.current && Math.abs(clock + dt - real) < 0.12 ? clock + dt : real;
      const t = Math.min(groove.duration, Math.max(0, clock));

      if (!reduce) disc.current.style.transform = `rotate(${discAngle(t, groove.duration)}rad)`;

      const tick = Math.floor((t / TURN) * TICKS_PER_TURN);
      if (tick < cutTo) {
        ink.clearRect(0, 0, ink.canvas.width, ink.canvas.height);
        cutTo = 0;
      }
      if (tick > cutTo) cut(ink, groove, mix, cutTo, tick, 1);
      cutTo = tick;

      const target = playing || t > 0 ? armAngle(grooveRadius(t, groove.duration)) : ARM_REST;
      const gap = target - armAt.current;
      armAt.current = reduce || Math.abs(gap) < 0.0005 ? target : armAt.current + gap * (1 - Math.exp(-dt * 9));
      arm.current.setAttribute('transform', `translate(${PIVOT.x} ${PIVOT.y}) rotate(${(armAt.current * 180) / Math.PI})`);

      let level = 0;
      if (!reduce) {
        const node = analyser.current;
        node?.getByteFrequencyData(bins);
        level = drawSpectrum(ring.current, node && bins, node?.context.sampleRate, mix);
        glow.current.style.opacity = 0.25 + level * 0.75;
        glow.current.style.transform = `scale(${1 + level * 0.12})`;
      }

      onFrame(t, groove.duration);
      if (playing || drag.current || armAt.current !== target || level > 0.004) wake.current();
    };

    wake.current = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    wake.current();
    return () => cancelAnimationFrame(frame);
  }, [width, groove, track, playing, reduce, analyser, getTime, onFrame]);

  const pointerAngle = (e) => {
    const box = base.current.parentElement.parentElement.getBoundingClientRect();
    return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2);
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { angle: pointerAngle(e), t: getTime(), moved: 0 };
    wake.current();
  };
  const onPointerMove = (e) => {
    const from = drag.current;
    if (!from) return;
    const angle = pointerAngle(e);
    // The short way round, so crossing the 180° line doesn't jump a turn.
    const by = Math.atan2(Math.sin(angle - from.angle), Math.cos(angle - from.angle));
    from.angle = angle;
    from.moved += Math.abs(by);
    from.t = Math.min(groove.duration - 0.05, Math.max(0, from.t + (by / (Math.PI * 2)) * TURN));
  };
  const onPointerUp = () => {
    const from = drag.current;
    if (!from) return;
    drag.current = null;
    if (from.moved < 0.03) onToggle();
    else seek(from.t);
    wake.current();
  };

  const pct = (n, of) => `${(n / of) * 100}%`;

  return (
    <div
      ref={stage}
      className={`turntable${playing ? ' is-playing' : ''}`}
      style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}`, '--low': track.colors[0], '--high': track.colors[1] }}
      aria-hidden="true"
    >
      <div ref={glow} className="turntable-glow" />
      <canvas ref={ring} className="turntable-ring" />
      <div
        key={track.deezerId}
        className="turntable-platter"
        style={{
          left: pct(VIEW.left - 1, VIEW.width),
          top: pct(VIEW.top - 1, VIEW.height),
          width: pct(2, VIEW.width),
          height: pct(2, VIEW.height),
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <div ref={disc} className="turntable-disc">
          <canvas ref={base} />
          <canvas ref={played} />
          <img src={track.cover.replace('1000x1000', '500x500')} alt="" draggable="false" />
        </div>
        <div className="turntable-sheen" />
        <svg className="turntable-play" viewBox="0 0 24 24">
          <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
        </svg>
      </div>
      <svg
        className="turntable-arm"
        viewBox={`${-VIEW.left} ${-VIEW.top} ${VIEW.width} ${VIEW.height}`}
      >
        <circle cx={PIVOT.x} cy={PIVOT.y} r="0.115" className="arm-base" />
        <g ref={arm} transform={`translate(${PIVOT.x} ${PIVOT.y}) rotate(${(ARM_REST * 180) / Math.PI})`}>
          <line x1="-0.13" x2={ARM_LENGTH - 0.1} y1="0" y2="0" className="arm-tube" />
          <rect x="-0.17" y="-0.045" width="0.12" height="0.09" rx="0.012" className="arm-weight" />
          <rect x={ARM_LENGTH - 0.13} y="-0.03" width="0.14" height="0.06" rx="0.01" className="arm-head" />
          <circle cx={ARM_LENGTH} cy="0" r="0.011" className="arm-needle" />
        </g>
        <circle cx={PIVOT.x} cy={PIVOT.y} r="0.045" className="arm-cap" />
      </svg>
    </div>
  );
}
