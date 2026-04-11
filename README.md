# NumBattle

NumBattle is a real-time, two-team guessing game inspired by classic code-breaking puzzles. Each team picks a hidden **4-digit code** (digits 1–9 only, no repeats, no zero). Teams take turns guessing the opponent’s code; after each guess they receive a clue (**N** and **P**), earn **points**, and the first team to achieve **4P**—all four digits in the correct positions—wins.

---

## Live game

There is **no fixed public URL stored in this repository**. After you deploy:

- **Frontend:** use your static host URL (for example Vercel, Netlify, Cloudflare Pages, or the same origin as your app).
- **Backend:** set the frontend’s `VITE_BACKEND_URL` to your API base (for example `https://your-api.up.railway.app`).

**Local play (development):**

| Piece        | URL                          |
|-------------|------------------------------|
| Frontend    | http://localhost:5173        |
| Backend API | http://127.0.0.1:8000        |

---

## How it works

1. **Lobby** — Players join a room with a short room code. An admin assigns teams (or players pick sides). Each team designates a **team leader** who will submit guesses and secrets. With exactly two players (one per team), leaders are assigned automatically.
2. **Setup** — Teams agree on strategy in a timed discussion phase, then each leader enters a **secret** for their team. The game starts when both secrets are valid and different.
3. **Play** — Turns alternate. The active team’s leader submits a **4-digit guess** against the opponent’s secret. The server responds with a clue such as `3N 1P`:
   - **P** — digits that are correct **and** in the **right position**.
   - **N** — how many of the guessed digits appear **somewhere** in the opponent’s code (N includes P). Digits that are right but in the wrong slot contribute to **N − P**.
4. **Scoring** — Points depend on how strong the clue is (for example a full solve is worth 13 points). Teams can spend points to extend the guess timer in some configurations.
5. **Chat** — **Global** chat is always available for assigned players. **Team** chat appears only when your team has at least two members (pure 1v1 uses global chat only). Sharing your own team’s secret in global chat can end the game in a forfeit.
6. **Reconnecting** — Sessions can be restored after refresh. After leaving intentionally, a **last played game** card on the home screen can help you rejoin if the room is still active.

Full rules, N/P details, and the points table are also explained on the app’s **Home** screen under *How to play*.

---

## Tech stack

| Layer    | Technology                          |
|---------|--------------------------------------|
| Backend | Python 3, FastAPI, WebSockets, Uvicorn |
| Frontend| React (Vite)                         |
| Deploy  | `railway.json` targets the **backend** (Nixpacks + Uvicorn). Host the frontend separately and point it at the API. |

---

## Repository layout

```
numbattle/
├── backend/           # FastAPI app, game logic, timers, rooms (in-memory)
│   ├── main.py        # REST + WebSocket entry
│   ├── websocket_handler.py
│   ├── room_manager.py
│   ├── game_engine.py # validation, N/P, scoring, secret-leak heuristics
│   ├── timer_manager.py
│   └── models.py
├── frontend/          # Vite + React UI
│   └── src/
│       ├── GameContext.jsx
│       ├── components/   # Home, Lobby, Setup, Game, Result, ChatOverlay, …
│       └── …
├── railway.json       # Backend deploy config for Railway
└── README.md
```

---

## Local development

### Backend

```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
# macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

By default the client uses `http://127.0.0.1:8000`. To use another API base:

```bash
# frontend/.env.local (or .env)
VITE_BACKEND_URL=https://your-api.example.com
```

---

## Deployment notes

- **Backend:** Railway (see `railway.json`) runs Uvicorn from the `backend` directory. Set `PORT` as provided by the platform.
- **Frontend:** Build with `npm run build` and serve the `frontend/dist` output. **Must** define `VITE_BACKEND_URL` at build time so the browser can reach the API and WebSocket endpoint (same host, `ws` / `wss` derived from the HTTP URL in the app).

---

## License / contributing

Add your preferred license and contribution guidelines here if the project is open source.

When you have a stable public URL for the game, add it at the top of this file under **Live game** so new players can jump straight in.
