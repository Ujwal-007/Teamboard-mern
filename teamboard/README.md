# TeamBoard

A real-time Kanban workspace built with the MERN stack. Several people can work on the same board and see every change instantly: tasks appear, move and disappear live, with an activity feed and online presence.

**Live demo:** _add your deployed URL here_

## Features

- **Auth:** JWT access tokens (15 min) plus rotating refresh tokens in httpOnly cookies, with reuse detection that revokes all sessions if an old token is replayed
- **Roles:** owner / admin / member permissions enforced on the API (invite members, delete tasks, delete boards)
- **Real time:** Socket.IO rooms per board, authenticated and membership-checked; live task updates, activity log and online presence
- **Drag and drop** between To do / In progress / Done with optimistic updates and rollback on failure
- **Security:** helmet, CORS allow-list, rate-limited auth routes, bcrypt (cost 12), zod validation on every input
- **DevOps:** Docker + docker-compose, GitHub Actions CI (tests, build, image build)

## Architecture

```mermaid
flowchart LR
  Browser -->|HTTPS| Nginx[Nginx + React build]
  Nginx -->|/api| API[Express API]
  Nginx -->|/socket.io| API
  API --> Mongo[(MongoDB)]
```

## Run locally

With Docker (everything in one command):

```bash
docker compose up --build
# open http://localhost:8080
```

Without Docker (needs MongoDB running locally):

```bash
cd server && cp .env.example .env && npm install && npm run dev
cd client && npm install && npm run dev      # http://localhost:5173
```

Run tests: `cd server && npm test`

## API overview

| Method | Route | Notes |
| --- | --- | --- |
| POST | /api/auth/register, /login, /refresh, /logout | refresh token lives in an httpOnly cookie |
| GET / POST | /api/boards | list your boards / create one |
| GET / DELETE | /api/boards/:id | board with tasks and activity / delete (owner) |
| POST | /api/boards/:id/members | invite by email (owner, admin) |
| POST / PATCH / DELETE | /api/boards/:id/tasks[/:taskId] | emits `task:*` socket events |


## Next improvements

- Redis adapter so Socket.IO scales across several API instances
- Ordering of cards within a column, task assignees and due dates
- Integration tests with mongodb-memory-server

## Screenshots

### Boards and sign up

| Your boards | Sign up |
| --- | --- |
| ![Boards list](screenshots/boards.png) | ![Sign up page](screenshots/signup.png) | ![Board](screenshots/board.png) |****

### Runs anywhere with Docker

![Docker containers running](screenshots/docker.png)
