/**
 * Team notices: pixel-styled cards at the top of the office ("👋 Lucas se ha conectado",
 * "🎉 Bardya ha abierto un PR") with a short two-note chime. The chime can be muted from the
 * team panel (🔔); browsers only play audio after the first click on the page.
 */
const SOUND_KEY = 'aurea-office-sound';
const SHOW_MS = 6000;

const CSS = `
.team-toasts{position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:70;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none}
.team-toast{background:var(--color-bg);color:var(--color-text-solid);border:2px solid var(--color-accent-bright);box-shadow:2px 2px 0px #0a0a14;
  font-family:'FS Pixel Sans',monospace;font-size:16px;padding:8px 14px;max-width:min(560px,calc(100vw - 32px));
  animation:team-toast-in .25s ease-out, team-toast-out .4s ease-in ${(SHOW_MS - 400).toString()}ms forwards}
@keyframes team-toast-in{from{transform:translateY(-12px);opacity:0}to{transform:none;opacity:1}}
@keyframes team-toast-out{to{transform:translateY(-12px);opacity:0}}
`;

let host: HTMLDivElement | null = null;
let audio: AudioContext | null = null;

export function isToastSoundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setToastSound(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    /* ignore */
  }
}

function chime(): void {
  if (!isToastSoundOn()) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') return; // no click on the page yet: stay silent
    const t = audio.currentTime;
    for (const [i, freq] of [659.25, 987.77].entries()) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'square';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.05, t + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.25);
      o.connect(g).connect(audio.destination);
      o.start(t + i * 0.12);
      o.stop(t + i * 0.12 + 0.3);
    }
  } catch {
    /* no audio */
  }
}

// Unlock audio on the first interaction, as browsers require.
window.addEventListener(
  'pointerdown',
  () => {
    try {
      audio ??= new AudioContext();
      void audio.resume();
    } catch {
      /* ignore */
    }
  },
  { once: true },
);

export function showToast(text: string): void {
  if (!host) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    host = document.createElement('div');
    host.className = 'team-toasts';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = 'team-toast';
  el.textContent = text;
  host.appendChild(el);
  while (host.children.length > 4) host.firstElementChild?.remove();
  window.setTimeout(() => el.remove(), SHOW_MS);
  chime();
}
