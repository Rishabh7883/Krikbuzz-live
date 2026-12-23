# Krikbuzz Live

[Open the live app](https://krikbuzz-live-one-nu.vercel.app/) · [Watch the demo match](https://krikbuzz-live-one-nu.vercel.app/match/demo) · [API health](https://krikbuzz-api-uk28.onrender.com/api/health) · [Architecture](ARCHITECTURE.md)

Krikbuzz Live simulates T20 cricket with fictional teams and players. Follow each delivery on the scorecard, predict the next over, chat with fans or ask a question about the match.

## Test logins

These are **public demo accounts**. Anyone with the admin login can change the shared match by bowling deliveries. Keep production credentials separate.

| Role | Email | Password | Try it |
| --- | --- | --- | --- |
| Admin | `admin@gmail.com` | `Admin123` | Open [Exhibition](https://krikbuzz-live-one-nu.vercel.app/match/exhibition) and bowl a delivery with Match control. |
| Sample user (fan) | `exampleuser@gmail.com` | `Example123` | Open Demo, predict an upcoming over and ask “Who is the top scorer?” |

Both logins were verified against the deployed API. On a fresh local database, the backend creates the configured admin at startup. Use **Sign up** once with a display name and the sample user details to create the fan. Public sign-up always assigns the fan role.

## Feature status

| Feature | Status | What to expect |
| --- | --- | --- |
| Live score and commentary | Implemented | `demo` bowls automatically about every 2.5 seconds. `exhibition` waits for an admin. |
| Reconnect and replay | Implemented | The client resumes after its last sequence number. Replay covers the latest three games per match. |
| Predictions and leaderboard | Implemented | Choose `0-5`, `6-10` or `11+` before an over starts. Earn 10 points for the correct range, 3 for an adjacent range and 0 otherwise. |
| Chat | Implemented | Recent messages are public. Posting requires login and allows five messages per ten seconds per user per instance. |
| Ask, commentary and innings summaries | Implemented with fallbacks | Scorebook answers and built-in commentary and summaries work without a model. See [AI usage log](#ai-usage-log). |
| Multiple API instances | Optional | Configure Redis for cross-instance updates. A single server uses the local event bus by default. |

## Local setup

Use JDK 25, Maven and Node.js 24 with npm. From the repository root, open two PowerShell terminals.

**1. Start the Spring Boot API** with the demo admin credentials.

```powershell
cd backend
$env:ADMIN_EMAIL = "admin@gmail.com"
$env:ADMIN_PASSWORD = "Admin123"
mvn spring-boot:test-run
```

Leave `DATABASE_URL` unset to start embedded PostgreSQL on port 54329. Data persists in `backend/.localdb`. Flyway creates the tables and both matches. If you omit the admin variables, the local launcher defaults to `admin@krikbuzz.test` / `local-admin-only`.

**2. Start the React frontend** in the second terminal.

```powershell
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173) and check [API health](http://localhost:8080/api/health). The default API address already points to the local server.

## Environment configuration

### Frontend .env.example

The tracked [frontend/.env.example](frontend/.env.example) shows the only browser setting. To change it, put the following in `frontend/.env.local` and restart Vite. Use the API origin without a trailing slash. Vite exposes this value to browsers.

```dotenv
VITE_API_URL=http://localhost:8080
```

### Backend .env.example

This example documents process environment variables. Export them in the shell or set them on the hosting service. The backend does not automatically load a standalone `.env` file.

```dotenv
# Public demo only
ADMIN_EMAIL=admin@gmail.com
ADMIN_PASSWORD=Admin123
PORT=8080
CORS_ORIGINS=http://localhost:5173

# Replace the placeholders before enabling these settings
# DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<database>
# JWT_SECRET=<random-secret-at-least-32-characters-long>
# GROQ_API_KEY=<provider-key>
# REDIS_URL=redis://<host>:6379
# LLM_BASE_URL=https://api.groq.com/openai/v1
```

- Normal server startup requires PostgreSQL. Only the test launcher provides an embedded database.
- Without `JWT_SECRET`, a restart invalidates sessions. Use the same stable secret on all instances.
- Set `GROQ_API_KEY` to enable model calls. Override the comma-separated model lists with `LLM_ASK_MODELS`, `LLM_MODERATION_MODELS`, `LLM_COMMENTARY_MODELS` and `LLM_SUMMARY_MODELS`. See [application.yml](backend/src/main/resources/application.yml) for defaults.
- The admin email and password create or update that account on startup. There are no sample fan environment variables.

## API reference

The [live API](https://krikbuzz-api-uk28.onrender.com/api/matches) accepts `demo` or `exhibition` as `{id}`. Send JSON bodies and use `Authorization: Bearer <token>` for signed-in requests. API errors include `error` and `message`.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Returns `{"status":"ok"}`. |
| `POST /api/auth/signup` | Public | Send `name`, `email` and `password` to receive a token and fan profile. |
| `POST /api/auth/login` | Public | Send `email` and `password` to receive a token and user profile. |
| `GET /api/auth/me` | Signed in | Current account. |
| `GET /api/matches` | Public | Match list. |
| `GET /api/matches/{id}` | Public | Match, scorecard and latest summaries. |
| `GET /api/matches/{id}/balls?since=0` | Public | Retained deliveries with a sequence greater than `since`. |
| `WS /ws?matchId=demo&since=0` | Public | Receive `hello`, replay and live `ball` events, plus `pulse`, `chat`, `over_result` and `summary`. |
| `POST /api/matches/{id}/predictions` | Signed in | Send `{"innings":1,"over":4,"bucket":"6-10"}`. Late or duplicate predictions return 409. |
| `GET /api/matches/{id}/predictions/me` | Signed in | Your latest 20 predictions. |
| `GET /api/matches/{id}/leaderboard` | Public | Match rankings. |
| `GET /api/matches/{id}/chat` | Public | Latest 50 messages. |
| `POST /api/matches/{id}/chat` | Signed in | Send `{"text":"Great shot!"}`. Blocked messages return 422 and rate limits return 429. |
| `POST /api/matches/{id}/ask` | Signed in | Send `{"question":"Who is the top scorer?"}`. Returns `answer`, `source` and `facts`. |
| `POST /api/matches/{id}/simulate` | Admin | Optional body `{"balls":1,"outcome":"W"}`. Request 1–12 deliveries with optional outcome `0`–`4`, `6`, `W`, `WD` or `NB`. |

## AI usage log

| Task | Implementation | Validation and fallback |
| --- | --- | --- |
| Match questions | `ScorebookAnswers` handles common questions. `AskController` sends other questions and numbered match facts to `LlmClient`. | `Grounding` checks citations, numbers and players. The source is `scorebook`, `ai` or `refused`. |
| Ball commentary | `Commentator` prepares reusable lines in batches. | `PhraseKind` validates templates. The server fills in ball details and can use house phrases. |
| Innings recap | `InningsSummaries` builds highlights from innings facts. | The server can produce a house summary when a model call is skipped or fails. |
| Fan chat | `WordFilter` checks messages locally and `Moderator` adds model screening when available. | Local filtering remains active during provider outages. |

**Development log, 24 December 2026.** OpenAI Codex reviewed the source, migration and deployment configuration, checked the live API and demo roles, and drafted the README and architecture guide. This entry covers the documentation update only.

## Tests and deployment

| Directory | Command | Coverage |
| --- | --- | --- |
| `backend` | `mvn verify` | Scoring, API integration, concurrency, replay and AI checks. |
| `frontend` | `npm test` and `npm run build` | Match state tests, TypeScript checks and production build. |
| Repository root | `node scripts/contract-check.mjs http://localhost:8080` | Creates test accounts, predictions and chat messages. Also bowls a delivery if admin variables are set. |
| Repository root | `node scripts/realtime-check.mjs http://localhost:8080 50 30` | Checks ordering, latency and reconnection with 50 clients for 30 seconds. |

For a separate deployment, provision PostgreSQL, then deploy [render.yaml](render.yaml) with the database URL and your own admin and provider settings. The blueprint generates `JWT_SECRET`. Deploy `frontend` on Vercel with `VITE_API_URL` set to the HTTPS API origin. Set `CORS_ORIGINS` on the API to the frontend origin. Verify the health endpoint and open a match in a private window.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the data model and trade-offs and [the walkthrough](docs/WALKTHROUGH.md) for implementation details.
