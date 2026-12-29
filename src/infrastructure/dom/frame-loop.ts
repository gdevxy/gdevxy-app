export interface FrameLoop {
  /** Asks for one frame. Only needed when the loop is not continuous. */
  request(): void;
  stop(): void;
}

/** Calls `draw` with the seconds since the previous frame, or 0 after a pause. Rests while the tab is hidden. */
export function startFrameLoop(draw: (seconds: number) => void, continuous: boolean): FrameLoop {
  const listening = new AbortController();
  let waiting = 0;
  let last: number | null = null;

  const frame = (now: number) => {
    waiting = 0;
    const seconds = last === null ? 0 : Math.max(0, now - last) / 1000;
    last = now;
    if (continuous) request();
    draw(seconds);
    if (!waiting) last = null;
  };
  function request(): void {
    if (waiting || document.hidden || listening.signal.aborted) return;
    waiting = requestAnimationFrame(frame);
  }
  function pause(): void {
    cancelAnimationFrame(waiting);
    waiting = 0;
    last = null;
  }

  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : request()), {
    signal: listening.signal,
  });
  request();
  return {
    request,
    stop() {
      listening.abort();
      pause();
    },
  };
}
