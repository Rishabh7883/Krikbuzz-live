# Krikbuzz Live

A live cricket match centre. Every ball reaches every fan in under a second, a fan who loses signal gets the balls they missed, and the AI cannot make up a number.

| | |
|---|---|
| Web | React 19, TypeScript, Vite. Hosted on Vercel |
| API and WebSocket hub | Java 25, Spring Boot 4. Hosted on Render |
| Database | Postgres on Supabase |
| LLM | Groq, or any OpenAI-compatible API |
| Scale-out (optional) | Redis pub/sub |

## Run it on your computer

You need Java 25, Maven and Node 24 or newer. You do not need Docker or a database: the first command starts its own Postgres.

```
cd backend
mvn spring-boot:test-run
```

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The local admin is `admin@krikbuzz.test` with password `local-admin-only`. Set `GROQ_API_KEY` before the first command to switch the AI on.

## Tests

| Command | What it covers |
|---|---|
| `mvn verify` in `backend` | Scoring rules, 300 simulated matches, AI guardrails against a lying stand-in LLM, and the whole contract on two instances with real Postgres and Redis |
| `npm test` in `frontend` | How the scorecard is updated ball by ball |
| `node scripts/contract-check.mjs <api-url>` | The hackathon contract on a live link |
| `node scripts/realtime-check.mjs <api-url> 50 30` | 50 fans for 30 seconds: delay, order, and replay after a drop |

## Deploy

1. **Supabase.** Create a project in the Asia-Pacific region (Singapore, if it lets you choose). Open Connect, choose **Session pooler**, and copy the connection string with your password in it. The direct connection does not work from Render because it is IPv6 only.
2. **Groq.** Create an API key at console.groq.com.
3. **GitHub.** Push this folder to a repository.
4. **Render.** New > Blueprint, pick the repository, and enter `DATABASE_URL`, `GROQ_API_KEY`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The tables are created on first start.
5. **Vercel.** Import the repository, set Root Directory to `frontend`, and add `VITE_API_URL` with the Render address, without a slash at the end.
6. Run both check scripts against the Render address.

## API

Errors are always `{ "error": "code", "message": "sentence" }`. Writing needs `Authorization: Bearer <token>`.

| Route | Notes |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `POST /api/auth/signup`, `/login` | `{ token, user }`. Sign-up always makes a fan |
| `GET /api/matches`, `/api/matches/:id` | All matches; one match with its scorecard |
| `GET /api/matches/:id/balls?since=` | `{ balls }`, every ball after that seq |
| `WS /ws?matchId=&since=` | Missed balls first, then live. Other messages: `hello`, `pulse`, `chat`, `over_result`, `summary` |
| `POST /api/matches/:id/predictions` | `{ innings, over, bucket }`. Overs are 1 to 20. 409 if the over has started or you already predicted it |
| `GET /api/matches/:id/leaderboard` | `{ leaderboard }` |
| `GET`, `POST /api/matches/:id/chat` | 422 for abuse, 429 after 5 messages in 10 seconds |
| `POST /api/matches/:id/ask` | `{ answer, source, facts }`. `source` is `scorebook`, `ai` or `refused` |
| `POST /api/matches/:id/simulate` | Admin only. Optional `{ balls: 1-12, outcome: "0"-"4", "6", "W", "WD", "NB" }` |

## Known limits

- The server keeps the last 3 games of the looping match, at least 20 minutes. A fan away for longer gets a fresh scorecard instead of a replay.
- Rate limits are counted in each instance's memory. With two instances a fan could send up to twice as much.
- On a free LLM plan, commentary lines are written in bulk and reused. [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) explains why.
- When the LLM is out of quota, chat is moderated by the word filter alone, and Ask answers common questions only.
- Teams and players are invented.
