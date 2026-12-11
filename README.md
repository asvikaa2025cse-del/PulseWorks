# PulseWorks AI

PulseWorks is a team task workspace. This stage follows the first two build days in the project blueprint: reliable local setup and a responsive React dashboard shell.

## What is included in this stage

- A setup guide and safe `.env.example` for local development (Day 1).
- A dynamic application/environment banner (Day 1).
- A responsive React workspace with a navbar, sidebar, task cards, status filters, search, and a small task creation panel (Day 2).
- The existing Express API, MongoDB models, and login/signup flow. The dashboard reads and writes tasks through the API.
- User-provided task text is rendered as React text, so it is not interpreted as HTML.

Analytics, settings, live activity, file uploads, and AI are later blueprint steps and are shown as not-yet-active areas where relevant.

## Requirements

- Node.js 20.19+ or 22.12+ (Vite 8 requirement)
- MongoDB Atlas connection string, database username and password

## First-time setup

1. Open a terminal in the `backend` folder.
2. Install the packages with `npm install`.
3. Copy `.env.example` to `.env` and fill in `MONGODB_URI` and a private random `JWT_SECRET`.
4. Start the API in one terminal with `npm run server`.
5. In a second terminal, start the website with `npm run dev`.
6. Open the local address Vite prints (usually `http://localhost:5173`). Create an account or log in; both take you to the task board.

Do not share `.env` or commit it to Git. If your database password contains URL-reserved characters, URL-encode them in the connection string. In Atlas, allow your current development IP address in Network Access and make sure the database user has access to the selected database.

## Useful commands

Run these from `backend`:

```sh
npm run dev       # Start the React/Vite website
npm run server    # Start the local Express API with automatic restart
npm run build     # Build the website for production
npm start         # Start the API without the development watcher
```

The website uses `VITE_API_URL` (default `http://localhost:3000/api`). The API uses `PORT` (default `3000`) and allows the origin in `FRONTEND_URL` (default `http://localhost:5173`). Restart the API after changing `.env`.

## First two build days

### Day 1 — Platform foundation

- Clone/open the project and install its dependencies.
- Configure private values through `.env`; `.env.example` lists the required keys without real credentials.
- The header shows `PulseWorks AI` and the current Vite environment (`development` or `production`).

### Day 2 — React and UI security

- The dashboard is built from React components and adapts to phone, tablet, and desktop widths.
- The navbar identifies the app and current user; the sidebar provides workspace navigation; task cards show status, priority and due date.
- Login and signup lead into the task board. Task data is fetched from the Express API.
- React renders names and task descriptions as text. No raw HTML injection is used for user content.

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
