/**
 * Team panel — a plain-DOM sidebar over the office: who is online, what each
 * teammate's Claude is doing right now, its task list, what it finished last and
 * a short history. Also the token login form. Kept outside React on purpose so
 * the Pixel Agents app itself stays untouched.
 */
import { officeRadio } from '../music/musicEngine.js';
import { currentPhase, PHASE_ICON } from './ambience.js';
import { isToastSoundOn, setToastSound } from './toasts.js';
import { isSessionOnline } from './types.js';
import type { OfficeMember, OfficeSession, Snapshot } from './types.js';

type PanelView =
  | { kind: 'login'; error?: string; onToken: (token: string) => void }
  | { kind: 'offline' }
  | {
      kind: 'office';
      snapshot: Snapshot;
      online: boolean;
      onLogout: () => void;
    };

const COLLAPSED_KEY = 'aurea-office-panel-collapsed';

const CSS = `
.team-panel{position:fixed;top:12px;right:88px;bottom:88px;width:360px;max-width:calc(100vw - 112px);z-index:60;
  display:flex;flex-direction:column;background:var(--color-bg);color:var(--color-text-solid);
  border:2px solid var(--color-border);box-shadow:2px 2px 0px #0a0a14;font-family:'FS Pixel Sans',monospace;font-size:16px;line-height:1.4}
.team-panel.collapsed{bottom:auto;width:auto}
.team-panel header{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:2px solid var(--color-border)}
.team-panel header h1{font-size:18px;margin:0;flex:1;font-weight:normal}
.team-panel button{font:inherit;color:inherit;background:var(--color-btn-bg);border:2px solid var(--color-border);padding:2px 8px;cursor:pointer}
.team-panel button:hover{border-color:var(--color-accent-bright)}
.team-panel .body{overflow:auto;padding:8px 10px;display:flex;flex-direction:column;gap:10px}
.team-panel.collapsed .body{display:none}
.tm{border:2px solid var(--color-border);background:var(--color-panel);padding:8px}
.tm-head{display:flex;align-items:center;gap:8px}
.team-panel a{color:var(--color-accent-bright)}
.tm-name{font-size:18px;flex:1}
.dot{width:10px;height:10px;display:inline-block;background:#5a5a6e}
.dot.on{background:#4ade80}.dot.busy{background:#facc15}.dot.wait{background:#fb923c}
.muted{opacity:.65}
.tm-now{margin-top:6px}
.tm-label{opacity:.65;font-size:13px;text-transform:uppercase;letter-spacing:.05em;margin-top:8px}
.tm ul{list-style:none;margin:4px 0 0;padding:0}
.tm li{margin:2px 0}
.todo-done{text-decoration:line-through;opacity:.6}
.todo-doing{color:var(--color-accent-bright)}
.team-login{display:flex;flex-direction:column;gap:8px}
.team-login input{font:inherit;padding:6px;background:transparent;color:inherit;border:2px solid var(--color-border)}
.team-err{color:#f87171}
@media (max-width:700px){.team-panel{top:auto;left:12px;right:12px;bottom:96px;width:auto;max-width:none;max-height:50vh}}
`;

let root: HTMLDivElement | null = null;

function ensureRoot(): HTMLDivElement {
  if (root) return root;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  root = document.createElement('div');
  root.className = 'team-panel';
  document.body.appendChild(root);
  return root;
}

function store(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}
function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

const esc = (s: string | null | undefined): string =>
  (s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0).toString()};`);

function ago(iso: string, now: number): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return 'ahora';
  if (s < 3600) return `hace ${Math.floor(s / 60).toString()} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600).toString()} h`;
  return `hace ${Math.floor(s / 86400).toString()} d`;
}

const ISSUES_URL = 'https://github.com/palmasd/AUREA/issues/';

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function duration(fromIso: string, toIso: string): string {
  const min = Math.max(1, Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 60000));
  return min < 60 ? `${min.toString()} min` : `${Math.floor(min / 60).toString()} h ${(min % 60).toString()} min`;
}

/** Branch `<name>/<N>-<task>` → link to issue #N (the full session log lives there). */
function issueLink(branch: string | null): string {
  const n = branch?.match(/^[^/]+\/(\d+)-/)?.[1];
  return n ? ` · <a href="${ISSUES_URL}${n}" target="_blank" rel="noopener">Issue #${n} ↗</a>` : '';
}

function memberCard(m: OfficeMember, sessions: OfficeSession[], now: number): string {
  const live = sessions.filter((s) => isSessionOnline(s, now));
  const latest = sessions[0]; // sessions arrive newest first
  const busy = live.find((s) => s.state === 'active');
  const waiting = live.find((s) => s.state === 'waiting');
  const focus = waiting ?? busy ?? live[0] ?? latest;

  let dot = 'dot';
  let headline = 'Sin actividad todavía';
  if (live.length) {
    const since = live.reduce((a, s) => (s.started_at < a ? s.started_at : a), live[0].started_at);
    dot = waiting ? 'dot wait' : busy ? 'dot busy' : 'dot on';
    headline = `Conectado desde las ${clock(since)}${live.length > 1 ? ` · ${live.length.toString()} sesiones` : ''}`;
  } else if (latest) {
    headline = `Desconectado · última sesión ${ago(latest.ended_at ?? latest.last_seen, now)} (${duration(latest.started_at, latest.ended_at ?? latest.last_seen)})`;
  }

  let html = `<div class="tm"><div class="tm-head"><span class="${dot}"></span><span class="tm-name">${esc(m.name)}</span></div>
    <div class="tm-now muted">${headline}</div>`;

  if (live.length) {
    const doing = waiting
      ? `Esperando a ${esc(m.name)}: ${esc(waiting.current_status ?? 'permiso')}`
      : busy
        ? esc(busy.current_status ?? 'Trabajando')
        : 'En pausa';
    html += `<div class="tm-now">${doing}</div>`;
  }

  if (focus) {
    const where = [focus.project, focus.branch].filter(Boolean).map((s) => esc(s)).join(' · ');
    if (where) html += `<div class="muted">${where}${issueLink(focus.branch)}</div>`;
    if (focus.last_prompt) html += `<div class="tm-label">${live.length ? 'Pidió' : 'Última tarea'}</div><div>${esc(focus.last_prompt)}</div>`;
    if (live.length && focus.todos?.length) {
      html += `<div class="tm-label">Checklist de la IA</div><ul>${focus.todos
        .map((t) => {
          const cls = t.status === 'completed' ? 'todo-done' : t.status === 'in_progress' ? 'todo-doing' : '';
          const mark = t.status === 'completed' ? '[x]' : t.status === 'in_progress' ? '[>]' : '[ ]';
          return `<li class="${cls}">${mark} ${esc(t.text)}</li>`;
        })
        .join('')}</ul>`;
    }
    if (focus.last_summary) html += `<div class="tm-label">${live.length ? 'Última respuesta' : 'Terminó'}</div><div>${esc(focus.last_summary)}</div>`;
  }
  return `${html}</div>`;
}

export function renderTeamPanel(view: PanelView): void {
  const el = ensureRoot();
  const collapsed = load(COLLAPSED_KEY) === '1' && view.kind === 'office';
  el.classList.toggle('collapsed', collapsed);

  if (view.kind === 'login') {
    el.innerHTML = `<header><h1>Oficina AURÈA</h1></header><div class="body"><form class="team-login">
      <div>Pega tu token personal de la oficina para ver al equipo.</div>
      <input name="token" type="password" autocomplete="off" placeholder="aof_..." required />
      ${view.error ? `<div class="team-err">${esc(view.error)}</div>` : ''}
      <button type="submit">Entrar</button></form></div>`;
    el.querySelector('form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = el.querySelector<HTMLInputElement>('input[name=token]');
      if (input?.value.trim()) view.onToken(input.value);
    });
    return;
  }

  if (view.kind === 'offline') {
    const status = el.querySelector('.team-status');
    if (status) status.textContent = 'Sin conexión, reintentando…';
    else el.innerHTML = `<header><h1>Oficina AURÈA</h1></header><div class="body muted team-status">Conectando…</div>`;
    return;
  }

  // Don't rebuild while the user is selecting text in the panel.
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed && el.contains(sel.anchorNode)) return;

  const { snapshot } = view;
  const now = Date.parse(snapshot.now);
  const scroll = el.querySelector('.body')?.scrollTop ?? 0;
  const onlineCount = snapshot.members.filter((m) =>
    snapshot.sessions.some((s) => s.member_id === m.id && isSessionOnline(s, now)),
  ).length;

  el.innerHTML = `<header><h1><span title="Hora de Madrid">${PHASE_ICON[currentPhase()]}</span> Equipo <span class="muted team-status">${onlineCount.toString()}/${snapshot.members.length.toString()} conectados</span></h1>
    <button data-act="sound" title="${isToastSoundOn() ? 'Silenciar' : 'Activar'} el sonido de los avisos">${isToastSoundOn() ? '🔔' : '🔕'}</button>
    <button data-act="music" title="${officeRadio.getState().hidden ? 'Mostrar' : 'Ocultar'} el reproductor de música">♪</button>
    <button data-act="toggle" title="Mostrar u ocultar">${collapsed ? '+' : '–'}</button>
    <button data-act="logout" title="Salir (${esc(snapshot.me)})">Salir</button></header>
    <div class="body">${snapshot.members
      .map((m) =>
        memberCard(m, snapshot.sessions.filter((s) => s.member_id === m.id), now),
      )
      .join('')}</div>`;
  const body = el.querySelector('.body');
  if (body) body.scrollTop = scroll;

  el.querySelector('[data-act=toggle]')?.addEventListener('click', () => {
    store(COLLAPSED_KEY, collapsed ? null : '1');
    renderTeamPanel(view);
  });
  // The read-only office has no Settings, so the radio's "hide" needs a way back here.
  el.querySelector('[data-act=sound]')?.addEventListener('click', () => {
    setToastSound(!isToastSoundOn());
    renderTeamPanel(view);
  });
  el.querySelector('[data-act=music]')?.addEventListener('click', () => {
    officeRadio.setHidden(!officeRadio.getState().hidden);
    renderTeamPanel(view);
  });
  el.querySelector('[data-act=logout]')?.addEventListener('click', () => view.onLogout());
}
