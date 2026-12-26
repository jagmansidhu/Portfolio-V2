import { useEffect } from 'react';

/**
 * Keeps a 3D scene's vanishing point level with the middle of the window, so shelves you scroll past
 * show their tops and then their undersides. A mouse shifts it a little, like moving your head.
 */
export function useEye(ref, still) {
  useEffect(() => {
    if (still) return;
    const el = ref.current;
    const at = { x: 0, y: 0 }; // where the mouse has pulled the eye, eased
    const to = { x: 0, y: 0 };
    let frame = 0;

    const look = () => {
      frame = 0;
      at.x += (to.x - at.x) * 0.12;
      at.y += (to.y - at.y) * 0.12;
      const box = el.getBoundingClientRect();
      const x = box.width / 2 + at.x * box.width * 0.6;
      const y = window.innerHeight * (0.5 + at.y * 0.5) - box.top;
      el.style.perspectiveOrigin = `${x}px ${y}px`;
      if (Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.002) wake();
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(look);
    };
    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      to.x = e.clientX / window.innerWidth - 0.5;
      to.y = e.clientY / window.innerHeight - 0.5;
      wake();
    };

    look();
    const observer = new ResizeObserver(wake);
    observer.observe(el);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('pointermove', onMove);
    };
  }, [ref, still]);
}
