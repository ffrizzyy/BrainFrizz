import { useEffect, useState } from "react";
import type { Timer } from "../kit/timer";

export function useElapsedMs(timer: Timer, running: boolean): number {
  const [elapsed, setElapsed] = useState(() => timer.elapsedMs());

  useEffect(() => {
    setElapsed(timer.elapsedMs());
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsed(timer.elapsedMs());
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer, running]);

  return elapsed;
}
