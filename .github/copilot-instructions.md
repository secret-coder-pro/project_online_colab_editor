## Repository snapshot for AI coding assistants

This repo is a small real-time collaborative code editor (Node + Socket.io backend, React + Monaco frontend). The file below documents the minimal, actionable knowledge an AI agent needs to make productive changes.

### Big picture
- Backend: `server.js` (Express + Socket.io). In-memory session store: `sessions` (Map). State is volatile — restarting the server resets documents.
- Frontend: `client/` is a Create React App. Entry points: `client/src/index.js`, `client/src/App.js`. Main UI pieces: `client/src/components/CodeEditor.js`, `CodeCell.js`, `NotebookEditor.js`, `ChatPanel.js`.
- Dataflow: clients connect to the Socket.io server (default `http://localhost:3001`). Clients emit events (e.g. `content-change`, `execute-code`, `chat-message`) and receive broadcast events (e.g. `document-updated`, `code-executed`, `new-message`).

### Where to look for specific behaviors
- Real-time sync & session model: `server.js` — session lifecycle, history tracking, `sessions.set('default', ...)`.
- Code execution flow (unsafe/untrusted execution is done locally): `server.js` handles `execute-code`, writes temp files in `./temp`, executes via `python3|python` or `javac`/`java` and cleans up.
- Client socket usage and UI wiring: `client/src/App.js` and `client/src/components/*`.
- Editor behavior and network traffic: `client/src/components/CodeEditor.js` — debounce (300ms) and changed-lines calculation.

### Useful commands / developer workflow
- Install server deps: `npm install` (root)
- Install client deps: `cd client && npm install`
- Start server: `npm start` (runs `node server.js`) — for live reload: `npm run dev` (nodemon)
- Start client (dev): `cd client && npm start` (CRA on `localhost:3000` proxy -> server)
- Start both (Windows): `start.bat` launches two cmd windows; Unix helper: `start.sh`.
- Build client: `npm run build` (root script runs `cd client && npm run build`)

Example (dev):
```powershell
npm install; cd client; npm install; cd ..; npm start  # server
cd client; npm start                                    # client in another shell
```

### Important project-specific conventions (do not change lightly)
- Session ID default: server uses `sessionId = 'default'` when not provided. Many client emissions omit `sessionId`.
- Document shape (refer to `server.js` defaultDocument): `id, name, content, language, output, history[], chat[], createdAt, lastModified`.
- History entries created by server on `content-change` include: `{id, userId, username, timestamp, oldContent, newContent, lines, userColor}`. Preserve this shape when modifying history logic.
- The code execution path assumes system `python3` or `python`, and `javac`/`java` on PATH. Execution has timeouts and a 1MB maxBuffer in `exec` calls — long-running or large-output code may be truncated.
- Client uses `socket.io-client` and CRA proxy (`client/package.json` has `proxy: "http://localhost:3001"`). In dev, use `localhost:3001` for server.
- Editor shortcuts: Monaco/CtrlCmd+Enter triggers execution (added in `CodeEditor` on mount).

### Socket events and example payloads (canonical)
- join-session -> payload: `{ username: string, sessionId?: string }`. Server responds with `session-data` + emits `users-list`, `user-joined`.
- content-change -> payload: `{ content: string, changedLines: number[], language?: string, sessionId?: string }`. Server: records history, updates `sessions`, emits `document-updated` (to others) and `history-updated` (to all).
- execute-code -> payload: `{ code: string, language: string, sessionId?: string }`. Server: runs code, writes temp files under `./temp`, emits `code-executed` with `{ output, language, user }`.
- chat-message -> payload: `{ message: string, sessionId?: string }`. Server appends to `session.chat` and emits `new-message`.

Do not change event names unless client/server both updated.

### Security and runtime notes (must call out)
- Code execution is run locally using system interpreters — this is unsafe for untrusted code (shell/OS access). Any changes to `execute-code` should explicitly consider sandboxing (containers, restricted interpreters) before enabling in shared or production deployments.
- Temporary files are written to `./temp`. The server attempts to clean them up after execution but race/permissions can leave artifacts.

### Debugging hints
- Server logs are verbose and include emoji markers (`console.log` lines in `server.js`) — search logs for `document-updated`, `execute-code`, and `session-data` to trace flows.
- Client logs many lifecycle messages in `client/src/App.js` (connect, document-updated, code-executed). Use browser console and server console together when reproducing issues.
- Common problems: missing `python`/`java` on PATH, port conflicts (default server port `3001`), or CRA proxy misconfiguration.

### When changing data shapes or events
- Update both `server.js` and `client/src/App.js` (and any component consuming the shape). Grep for event names in `client/src` and `server.js` before renaming.

### Files to read first when onboarding
- `server.js`, `package.json`, `client/package.json`, `client/src/App.js`, `client/src/components/CodeEditor.js`, `CodeCell.js`, `NotebookEditor.js`, `ChatPanel.js`, `DEMO.md`, `README.md`.

If anything in this file is unclear or you need more examples (payloads, tests, or a quick harness), tell me which area and I will expand with exact call/response examples or add a small test harness. 
