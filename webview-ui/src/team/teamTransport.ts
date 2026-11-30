/**
 * Team Office transport — a read-only MessageTransport fed by Supabase instead of
 * a local Pixel Agents server. Each teammate's Claude Code hook reports events to
 * the `office_ingest` RPC; this polls `office_snapshot` and translates every live
 * session into the same ServerMessages the office already understands
 * (agentCreated, agentToolStart, agentToolPermission, agentStatus, agentClosed…),
 * so characters walk, type, read and wait exactly as in Pixel Agents.
 */
import type { ClientMessage, ServerMessage } from '../../../core/src/messages.js';
import type { MessageTransport, TransportState } from '../transport/types.js';
import { startAmbience } from './ambience.js';
import { renderTeamPanel } from './teamPanel.js';
import { showToast } from './toasts.js';
import { isSessionOnline } from './types.js';
import type { OfficeSession, Snapshot } from './types.js';

const SUPABASE_URL = 'https://mtsfzfgditkqzjahhzgq.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_j_BKmeEqBDxun2Gie3E4CQ_iM08yNVx';
const POLL_MS = 2500;
const TOKEN_KEY = 'aurea-office-token';
const READING_TOOLS = new Set(['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch']);

interface LiveAgent {
  id: number;
  state: OfficeSession['state'];
  toolId: string | null;
}

function readToken(): string | null {
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('t');
  if (fromHash) {
    try {
      localStorage.setItem(TOKEN_KEY, fromHash);
    } catch {
      /* private mode: keep it for this visit only */
    }
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return fromHash;
  }
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export class TeamTransport implements MessageTransport {
  private handlers: Array<(msg: ServerMessage) => void> = [];
  private stateHandlers: Array<(s: TransportState) => void> = [];
  private _state: TransportState = 'connected';
  readonly ready = Promise.resolve();

  private token: string | null = readToken();
  private timer: number | undefined;
  private started = false;
  private agents = new Map<string, LiveAgent>();
  /** Members online in the previous snapshot (null until the first one: no notices for the initial state). */
  private onlineMembers: Set<string> | null = null;
  private lastEventId = 0;
  private nextId = 1;

  constructor() {
    // browserMock injects the asset messages as window 'message' events.
    window.addEventListener('message', (e: MessageEvent) => {
      const data = e.data as { type?: unknown } | null;
      if (data && typeof data === 'object' && typeof data.type === 'string') {
        this.deliver(data as ServerMessage);
      }
    });
  }

  get state(): TransportState {
    return this._state;
  }

  /** The office is read-only: nothing a viewer does is sent anywhere. */
  send(_msg: ClientMessage): void {}

  onMessage(handler: (msg: ServerMessage) => void): () => void {
    this.handlers.push(handler);
    return () => {
      this.handlers = this.handlers.filter((h) => h !== handler);
    };
  }

  onStateChange(handler: (s: TransportState) => void): () => void {
    this.stateHandlers.push(handler);
    return () => {
      this.stateHandlers = this.stateHandlers.filter((h) => h !== handler);
    };
  }

  dispose(): void {
    window.clearTimeout(this.timer);
  }

  private deliver(msg: ServerMessage): void {
    for (const h of this.handlers) h(msg);
  }

  /** Called once the office has its assets and layout (after the mock dispatch). */
  start(): void {
    if (this.started) return;
    this.started = true;
    this.deliver({ type: 'officeAccess', readOnly: true });
    startAmbience();
    if (!this.token) {
      renderTeamPanel({ kind: 'login', onToken: (t) => this.login(t) });
      return;
    }
    void this.poll();
  }

  private login(token: string): void {
    this.token = token.trim();
    try {
      localStorage.setItem(TOKEN_KEY, this.token);
    } catch {
      /* ignore */
    }
    void this.poll();
  }

  private logout(error?: string): void {
    window.clearTimeout(this.timer);
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    this.token = null;
    for (const a of this.agents.values()) this.deliver({ type: 'agentClosed', id: a.id });
    this.agents.clear();
    this.onlineMembers = null;
    this.lastEventId = 0;
    renderTeamPanel({ kind: 'login', error, onToken: (t) => this.login(t) });
  }

  private async poll(): Promise<void> {
    window.clearTimeout(this.timer);
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/office_snapshot`, {
        method: 'POST',
        headers: { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_token: this.token, p_after_event: this.lastEventId }),
      });
      if (res.status === 403 || res.status === 401) {
        this.logout('Token no válido');
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status.toString()}`);
      const snap = (await res.json()) as Snapshot;
      this.apply(snap);
      renderTeamPanel({
        kind: 'office',
        snapshot: snap,
        online: true,
        onLogout: () => this.logout(),
      });
    } catch (err) {
      console.warn('[TeamOffice] poll failed', err);
      renderTeamPanel({ kind: 'offline' });
    }
    this.timer = window.setTimeout(() => void this.poll(), POLL_MS);
  }

  private apply(snap: Snapshot): void {
    const now = Date.parse(snap.now);
    const members = new Map(snap.members.map((m) => [m.id, m]));
    const live = snap.sessions.filter((s) => isSessionOnline(s, now));
    this.notify(snap, live, members);
    const liveIds = new Set(live.map((s) => s.session_id));

    // Gone: ended, stale, or no longer in the snapshot.
    for (const [sid, agent] of this.agents) {
      if (!liveIds.has(sid)) {
        this.deliver({ type: 'agentClosed', id: agent.id });
        this.agents.delete(sid);
      }
    }

    // Oldest first, so a member's first session keeps the plain look.
    const repeats = new Map<string, number>();
    for (const s of [...live].reverse()) {
      const member = members.get(s.member_id);
      if (!member) continue;
      const repeat = repeats.get(s.member_id) ?? 0;
      repeats.set(s.member_id, repeat + 1);

      let agent = this.agents.get(s.session_id);
      if (!agent) {
        agent = { id: this.nextId++, state: 'idle', toolId: null };
        this.agents.set(s.session_id, agent);
        this.deliver({
          type: 'agentCreated',
          id: agent.id,
          directoryName: s.branch ? `${member.name} · ${s.branch}` : member.name,
          isExternal: true,
          palette: member.palette,
          repeat,
        });
      }
      this.sync(agent, s);
    }
  }

  /** Team notices: someone came online, or their Claude committed / opened or merged a PR. */
  private notify(snap: Snapshot, live: OfficeSession[], members: Map<string, { name: string }>): void {
    const online = new Set(live.map((s) => s.member_id));
    const first = this.onlineMembers === null;
    if (!first) {
      for (const id of online) {
        if (!this.onlineMembers!.has(id)) showToast(`👋 ${members.get(id)?.name ?? 'Alguien'} se ha conectado`);
      }
      for (const e of snap.events) {
        if (e.id > this.lastEventId && e.event === 'Milestone' && e.status) {
          showToast(`🎉 ${members.get(e.member_id)?.name ?? 'Alguien'} ${e.status}`);
        }
      }
    }
    this.onlineMembers = online;
    for (const e of snap.events) this.lastEventId = Math.max(this.lastEventId, e.id);
  }

  private sync(agent: LiveAgent, s: OfficeSession): void {
    const { id } = agent;
    const nextTool = s.state === 'active' || s.state === 'waiting' ? s.current_tool_id : null;

    if (agent.state === 'waiting' && s.state !== 'waiting') {
      this.deliver({ type: 'agentToolPermissionClear', id });
    }
    if (agent.toolId && agent.toolId !== nextTool) {
      this.deliver({ type: 'agentToolDone', id, toolId: agent.toolId });
    }
    if (nextTool && nextTool !== agent.toolId) {
      const toolName = s.current_tool ?? undefined;
      this.deliver({
        type: 'agentToolStart',
        id,
        toolId: nextTool,
        status: s.current_status ?? (toolName && READING_TOOLS.has(toolName) ? 'Reading' : 'Working'),
        toolName,
      });
    }

    if (s.state !== agent.state) {
      if (s.state === 'active') {
        this.deliver({ type: 'agentStatus', id, status: 'active' });
      } else if (s.state === 'waiting') {
        this.deliver({ type: 'agentStatus', id, status: 'active' });
        this.deliver({ type: 'agentToolPermission', id });
      } else if (s.state === 'idle') {
        this.deliver({ type: 'agentToolsClear', id });
        this.deliver({ type: 'agentStatus', id, status: 'waiting' });
      }
    }

    agent.state = s.state;
    agent.toolId = nextTool;
  }
}

export const isTeamOffice = import.meta.env.VITE_TEAM_OFFICE === '1';
