export interface OfficeMember {
  id: string;
  name: string;
  palette: number;
}

export interface OfficeTodo {
  text?: string;
  status?: 'pending' | 'in_progress' | 'completed' | string;
}

export interface OfficeSession {
  session_id: string;
  member_id: string;
  project: string | null;
  branch: string | null;
  state: 'active' | 'waiting' | 'idle' | 'ended';
  current_tool: string | null;
  current_tool_id: string | null;
  current_status: string | null;
  last_prompt: string | null;
  todos: OfficeTodo[] | null;
  last_summary: string | null;
  started_at: string;
  last_seen: string;
  ended_at: string | null;
}

export interface OfficeEvent {
  id: number;
  member_id: string;
  session_id: string;
  event: string;
  tool: string | null;
  status: string | null;
  detail: { prompt?: string; summary?: string; branch?: string; project?: string } | null;
  created_at: string;
}

export interface Snapshot {
  me: string;
  now: string;
  members: OfficeMember[];
  sessions: OfficeSession[];
  events: OfficeEvent[];
}

/** A session with no events for this long is treated as gone (crash, closed laptop). */
export const ONLINE_WINDOW_MS = 3 * 60 * 60 * 1000;

export function isSessionOnline(s: OfficeSession, now: number): boolean {
  return s.state !== 'ended' && now - Date.parse(s.last_seen) < ONLINE_WINDOW_MS;
}
