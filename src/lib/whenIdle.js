/** Runs once the page has nothing better to do. Safari has no requestIdleCallback. */
export function whenIdle(run) {
  if (window.requestIdleCallback) {
    const id = requestIdleCallback(run, { timeout: 3000 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(run, 600);
  return () => clearTimeout(id);
}
