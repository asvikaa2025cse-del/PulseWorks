# PulseWorks AI

PulseWorks is a team task workspace with a Vite frontend and an Express/MongoDB backend. The two apps live in separate `frontend/` and `backend/` folders.

## What is included in this stage

- A setup guide and safe `.env.example` for local development (Day 1).
- A dynamic application/environment banner (Day 1).
- A responsive workspace with a navbar, sidebar, task cards, status filters, search, and a task creation panel.
- The existing Express API, MongoDB models, and login/signup flow. The dashboard reads and writes tasks through the API.
- User-provided task text is rendered as React text, so it is not interpreted as HTML.

Analytics, settings, live activity, file uploads, and AI are later blueprint steps and are shown as not-yet-active areas where relevant.

## Requirements

- Node.js 20.19+ or 22.12+ (Vite 8 requirement)
- MongoDB Atlas connection string, database username and password

## First-time setup

1. In a terminal, go to `backend/`, run `npm install`, and copy `backend/.env.example` to `backend/.env`.
2. Set `MONGODB_URI`, a private random `JWT_SECRET`, and `FRONTEND_URL=http://localhost:5173` in `backend/.env`.
3. Start the API from `backend/` with `npm run server`.
4. In a second terminal, go to `frontend/`, run `npm install`, and copy `frontend/.env.example` to `frontend/.env`.
5. Start the website from `frontend/` with `npm run dev`.
6. Open the local address Vite prints (usually `http://localhost:5173`).

Do not share `.env` or commit it to Git. If your database password contains URL-reserved characters, URL-encode them in the connection string. In Atlas, allow your current development IP address in Network Access and make sure the database user has access to the selected database.

## Useful commands

Run backend commands from `backend/`:

```sh
npm run server    # Start the local Express API with automatic restart
npm test          # Run backend Jest tests
npm start         # Start the API without the development watcher
```

Run frontend commands from `frontend/`:

```sh
npm run dev       # Start the Vite website
npm run build     # Build the website for production
npm run preview   # Preview the production build locally
```

The website reads `VITE_API_URL` (local value: `http://localhost:3000/api`). The API uses `PORT` (default `3000`) and allows the origin in `FRONTEND_URL` (local value: `http://localhost:5173`). Restart the API after changing its `.env` file; rebuild the frontend after changing its `.env` file.

## Deployment folders

- **Vercel frontend:** set Root Directory to `frontend/`, Build Command to `npm run build`, and Output Directory to `dist`. Set `VITE_API_URL` to the Render backend URL ending in `/api`.
- **Render backend:** set Root Directory to `backend/` and use its `Dockerfile`. Set `MONGODB_URI`, `JWT_SECRET`, and `FRONTEND_URL` in the Render environment.

## Frontend and UI safety

- The Vite website lives in `frontend/`; the Express API, MongoDB models, and sockets live in `backend/`.
- The interface adapts to phone, tablet, and desktop widths. Login and signup lead into the task board.
- User-provided text is escaped before it is inserted into the task interface.

## API routes used by this stage

- `POST /api/auth/register` — create an account
- `POST /api/auth/login` — receive a short-lived bearer token
- `GET /api/tasks` — load the signed-in user's tasks
- `POST /api/tasks` — create a task
- `PATCH /api/tasks/:id` — change an owned task's status

The API currently uses bearer tokens stored in the current browser tab, matching the existing server middleware. HttpOnly cookies and workspace roles are later blueprint work.

## Run with Docker Compose

1. Make sure Docker Desktop is open and running.
2. Create `backend/.env` from `backend/.env.example` and set a private `JWT_SECRET`. Compose starts a local MongoDB container for the backend.
3. From the project root, start both containers:

```sh
docker compose up --build
```

Open `http://localhost:5173` for the website. The API is available at `http://localhost:3000`. MongoDB data is stored in a persistent Docker volume. Stop the containers with `Ctrl+C`, or run `docker compose down` from another terminal. To also delete the local database contents, run `docker compose down -v`.
