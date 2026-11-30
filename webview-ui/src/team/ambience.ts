/**
 * Day/night ambience for the Team Office: the office canvas is tinted by the time of day in
 * Madrid (bright morning, warm sunset, blue night). Only the canvas is filtered, so labels,
 * the panel and the toolbar keep their colours. `?time=night` (morning|day|sunset|evening|night)
 * forces a phase for testing.
 */
import { OFFICE_CANVAS_TEST_ID } from '../constants.js';

export type Phase = 'morning' | 'day' | 'sunset' | 'evening' | 'night';

const FILTERS: Record<Phase, string> = {
  morning: 'brightness(1.04) saturate(1.05) sepia(0.06)',
  day: 'none',
  sunset: 'sepia(0.28) saturate(1.2) brightness(0.96) hue-rotate(-10deg)',
  evening: 'brightness(0.8) saturate(0.85) hue-rotate(8deg)',
  night: 'brightness(0.6) saturate(0.7) hue-rotate(18deg) contrast(1.05)',
};

export const PHASE_ICON: Record<Phase, string> = {
  morning: '🌅',
  day: '☀️',
  sunset: '🌇',
  evening: '🌆',
  night: '🌙',
};

function madridHour(now: Date): number {
  const h = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: 'numeric', hour12: false }).format(now);
  return Number(h) % 24;
}

export function currentPhase(now = new Date()): Phase {
  const forced = new URLSearchParams(window.location.search).get('time') as Phase | null;
  if (forced && forced in FILTERS) return forced;
  const h = madridHour(now);
  if (h >= 7 && h < 10) return 'morning';
  if (h >= 10 && h < 18) return 'day';
  if (h >= 18 && h < 20) return 'sunset';
  if (h >= 20 && h < 23) return 'evening';
  return 'night';
}

let started = false;

export function startAmbience(): void {
  if (started) return;
  started = true;
  const apply = () => {
    const canvas = document.querySelector<HTMLCanvasElement>(`[data-testid="${OFFICE_CANVAS_TEST_ID}"]`);
    if (!canvas) return;
    canvas.style.transition = 'filter 4s ease';
    canvas.style.filter = FILTERS[currentPhase()];
  };
  apply();
  window.setInterval(apply, 60_000);
  // The canvas mounts after the first render: retry briefly until it exists.
  let tries = 0;
  const t = window.setInterval(() => {
    apply();
    if (++tries > 20) window.clearInterval(t);
  }, 500);
}
