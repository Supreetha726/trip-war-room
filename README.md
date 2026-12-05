# Trip War Room – Collaborative Group Travel Planning Platform

Trip War Room is a full-stack web application for coordinating group trips in one shared workspace. Users can create trip rooms, invite other travellers, plan activities, explore seeded venues, chat with trip members, compare venue options, and calculate shared expenses.

## Features

- **User registration and login** – create an account and sign in.
- **Trip room creation** – set the destination, travel dates, total budget, and maximum number of participants.
- **Invite-code joining** – allow other travellers to join an existing trip using its invite code.
- **Shared itinerary board** – add venues as activities, change activity times, and lock itinerary items.
- **Venue exploration** – browse the venue dataset included with the backend (currently seeded with Lisbon venues).
- **Venue concierge** – find matching venues using budget, dietary tags, opening hours, and optional distance from an anchor venue. This is a deterministic filter over the local dataset; it does not call an external generative-AI service.
- **Room chat** – exchange messages inside a trip room.
- **Live room updates** – WebSocket events broadcast chat and itinerary updates.
- **Budget splitting** – calculate equal or weighted expense splits.
- **Group voting** – create venue votes and let trip members cast a choice.
- **Itinerary conflict detection** – detect overlapping activities scheduled on the same day.

## Technology stack

| Component | Technology |
|---|---|
| Frontend | React 18, JavaScript, HTML, CSS |
| Frontend tooling | Vite 6, npm |
| Backend | Java 21, Spring Boot 3.4.4 |
| Backend web framework | Spring WebFlux |
| API communication | REST |
| Real-time communication | WebSocket |
| Backend build | Maven |
| Optional database scaffold | PostgreSQL 16 with Docker Compose |

## Project structure

```text
airbnb-ai-trip-war-room/
├── backend/
│   ├── src/
│   │   ├── main/java/com/tripwarroom/
│   │   │   ├── config/
│   │   │   ├── controller/
│   │   │   ├── model/
│   │   │   └── service/
│   │   └── main/resources/
│   ├── .env.example
│   └── pom.xml
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── style.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Requirements

Install:

- Java JDK 21
- Maven 3.9 or later
- Node.js (20 or later recommended) and npm
- Git
- Docker Desktop only if you want to start the optional PostgreSQL service

Check your versions:

```powershell
java -version
mvn -version
node -v
npm -v
git --version
```

## Run locally

Run the backend and frontend in separate terminals.

### 1. Start the backend

In PowerShell:

```powershell
cd backend
mvn spring-boot:run
```

The backend uses port **8084** by default, configured in `backend/src/main/resources/application.yml`.

If Maven is not available in PowerShell, import the `backend` folder into Eclipse as an existing Maven project, then run the Maven goal:

```text
spring-boot:run
```

Wait for the Spring Boot application to report that it has started before opening the frontend.

### 2. Start the frontend

Open a second terminal from the project root:

```powershell
cd frontend
npm install
npm run dev
```

Vite is configured to use port **5173**. Open:

```text
http://localhost:5173
```

The frontend currently sends REST requests to `http://localhost:8084` and connects to the WebSocket endpoint at `ws://localhost:8084/ws`. If you change the backend port, update both URLs in `frontend/src/App.jsx` and update the backend CORS allowed origins to match the exact frontend address you use.

### 3. Optional PostgreSQL service

The repository includes a PostgreSQL Docker service and a schema file:

```powershell
docker compose up -d postgres
```

**Current implementation note:** the running application stores users, trips, itinerary items, chat messages, and votes in an in-memory store (`Store.java`). The PostgreSQL service and `schema.sql` are supplied as a database scaffold; the current backend does not yet connect its application data to PostgreSQL. Data in the in-memory store is reset when the backend restarts. Starting Docker is therefore not required to run the current application.

To stop the optional database container:

```powershell
docker compose down
```

## Typical user flow

1. Register a user account or sign in.
2. Create a trip room and set its destination, dates, budget, and participant limit.
3. Share the displayed invite code with other travellers.
4. Other travellers register/sign in and use the join-trip flow to enter the invite code.
5. Browse venues and pin activities to the shared itinerary.
6. Use the room chat to coordinate with other members.
7. Use the concierge, voting, and budget tools to support group decisions.

## API overview

The backend exposes REST endpoints including:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register an account |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/destinations/{destination}/venues` | List destination venues |
| POST | `/api/trips` | Create a trip |
| GET | `/api/trips` | List trips for the signed-in user |
| POST | `/api/trips/join` | Join a trip with an invite code |
| GET | `/api/trips/{id}` | Get trip details |
| POST | `/api/trips/{id}/items` | Add an itinerary item |
| POST | `/api/trips/{id}/chat` | Send a room chat message |
| POST | `/api/trips/{id}/ai/ask` | Request venue suggestions |
| POST | `/api/trips/{id}/budget/split` | Calculate budget splits |
| POST | `/api/trips/{id}/votes` | Create a group vote |

Protected endpoints use the `Authorization: Bearer <token>` header. The WebSocket endpoint is `/ws` and receives a `tripId` query parameter.

## Configuration and security

The backend reads its port and token secret from environment variables, with defaults in `application.yml`:

- `SERVER_PORT` (default: `8084`)
- `APP_TOKEN_SECRET` (default is a local-development placeholder)

For local setup, `backend/.env.example` documents the variables. Spring Boot does not automatically load a `.env` file by itself; set environment variables in your terminal or IDE run configuration when overriding them.

Before deploying or publishing a production service:

- Replace the development token secret with a long, random secret supplied through the hosting environment.
- Do not commit `.env` files, passwords, API keys, private keys, or production credentials.
- Replace the demo token/authentication implementation with a production-grade authentication and session strategy.
- Add persistent database integration and production-grade WebSocket authorization.
- Configure CORS for the actual deployed frontend domain rather than allowing development origins.

## Current scope and limitations

This repository is a working MVP. The main trip-planning flows are implemented, but it is not yet a production-hardened deployment:

- Application data is currently in memory; PostgreSQL persistence is not wired into the backend.
- The venue concierge uses deterministic filtering over the local seeded venue dataset; it does not invoke a hosted LLM or external AI API.
- Authentication and WebSocket authorization are demo-grade and need hardening before public production use.
- The included venue dataset is small and currently seeded for Lisbon, Portugal.
