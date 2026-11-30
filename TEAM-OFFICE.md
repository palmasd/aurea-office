# AURÈA Team Office

A fork of [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) (MIT, © Pablo De Lucca)
that shows the whole AURÈA team's Claude Code sessions in **one shared pixel-art office**.
Character art is based on [JIK-A-4's Metro City pack](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack).

## How it works

```
Claude Code (each teammate) ── .claude/hooks/team-office.mjs ──▶ Supabase RPC office_ingest
                                                                       │
GitHub Pages (this repo, built with VITE_TEAM_OFFICE=1) ◀── polls office_snapshot every 2.5 s
```

- The hook lives in the AURÈA app repo (`.claude/hooks/team-office.mjs`) and only sends short,
  truncated summaries: event type, tool name, file *name*, first words of shell commands, the
  prompt (200 chars), the AI's task list and its last message (300 chars). Never file contents.
- Supabase project **PixelAgents**: tables `office_members`, `office_sessions`, `office_events`
  are locked (RLS, no grants). The only entry points are the `office_ingest` / `office_snapshot`
  functions, which require a personal token (stored as a SHA-256 hash).
- The web app is the unmodified Pixel Agents office plus `webview-ui/src/team/`:
  `teamTransport.ts` (Supabase → office messages) and `teamPanel.ts` (team sidebar). It is
  read-only: viewers can't launch agents or change anything.

## The office layout

`scripts/team-office-layout.mjs` generates `webview-ui/public/assets/default-layout-1.json`: a 32×23 office with a
work area (6 desks + a shared table = 10 workstations), a meeting room, a lounge, a coffee corner,
decoration and three pets (Claudio and two Gitcats). Edit the script and run
`node scripts/team-office-layout.mjs`, then push. In the team build, carpets and pets are
pre-decoded at build time (`vite.config.ts` → `assets/decoded/`) because there is no server.

## Changes from upstream

- `webview-ui/src/team/*` — new.
- `webview-ui/public/assets/default-layout-1.json` + `scripts/team-office-layout.mjs` — the AURÈA office.
- `vite.config.ts` — team build also writes pre-decoded carpets and pets.
- `transport/index.ts`, `main.tsx`, `App.tsx`, `browserMock.ts` — use the team transport and the
  in-browser asset loader when `VITE_TEAM_OFFICE=1`.
- Upstream CI / publishing workflows removed; `team-office-pages.yml` deploys to GitHub Pages.

## Local preview

```bash
npm ci --ignore-scripts
cd webview-ui && VITE_TEAM_OFFICE=1 npx vite build --base ./ --outDir ../team-dist --emptyOutDir
npx http-server ../team-dist -p 4173   # open http://localhost:4173/#t=<your token>
```
