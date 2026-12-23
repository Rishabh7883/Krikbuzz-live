# Krikbuzz Live architecture

[README](README.md) · [Database migration](backend/src/main/resources/db/migration/V1__schema.sql) · [Implementation walkthrough](docs/WALKTHROUGH.md)

PostgreSQL stores every retained delivery. Spring Boot rebuilds the score from those deliveries and keeps a working copy in memory. A browser can therefore reconnect to a match using one value, the last delivery sequence it received.

## System diagram

```mermaid
flowchart LR
    UI["React 19 + TypeScript<br/>Vite on Vercel"]
    subgraph API["Spring Boot 4 on Render · Java 25"]
        HTTP["REST controllers<br/>Spring Security"]
        Tick["Scheduled tick"]
        Match["MatchService<br/>Simulator + Innings"]
        Hub["Hub + FanConnection"]
        AI["Ask, moderation,<br/>commentary and summaries"]
        Bus["LocalBus or RedisBus"]
    end
    DB[("PostgreSQL · Supabase<br/>krikbuzz schema")]
    Redis[("Optional Redis pub/sub")]
    Model["Groq or compatible API"]

    UI -->|HTTPS| HTTP
    HTTP -->|auth, chat, predictions| DB
    HTTP -->|match reads and simulation| Match
    Tick --> Match
    Match -->|transaction and replay| DB
    Match -->|committed deliveries| Hub
    Hub -->|WebSocket| UI
    Match -->|delivery notification| Bus
    Bus <--> Redis
    Bus -->|remote updates| Hub
    HTTP --> AI
    Match -->|commentary and recaps| AI
    AI -->|optional requests| Model
    AI -->|phrases and summaries| DB
```

The default deployment runs one API instance with an in-process bus. With Redis enabled, each instance serves its own WebSocket clients. A delivery notification tells other instances to read any missing balls from PostgreSQL.

## From delivery to scorecard

1. Every 2.5 seconds, `MatchService.tick` checks automatic matches. An admin can also call `POST /api/matches/{id}/simulate`. Both paths enter `MatchService.bowl`.
2. A per-match lock protects the in-memory game. Inside a transaction, `BallStore.lock` locks the database match row, then the service applies missing deliveries. A timed request skips the delivery if another instance has already advanced the schedule.
3. `Simulator` chooses the outcome and `Innings.apply` updates runs, wickets, strike and legal deliveries. A wide or no-ball advances `seq` without consuming a legal ball. `Commentator` fills a prepared template from the delivery.
4. The transaction saves the delivery and match position together. At an over boundary it scores predictions. At innings end it voids predictions for unplayed overs.
5. After commit, `Hub.ball` queues the update for local viewers. The service notifies peers, publishes any over result and triggers an innings recap when applicable.

If the transaction fails after the working copy changes, the service marks that copy stale and attempts to rebuild it from stored balls. If PostgreSQL is still unavailable, the next attempt retries recovery. The failed delivery is never broadcast as a committed ball.

## Reconnect and replay

```mermaid
sequenceDiagram
    participant C as Browser
    participant A as Match API
    participant H as WebSocket hub
    C->>A: GET /api/matches/demo
    A-->>C: Scorecard and lastSeq
    C->>H: /ws?matchId=demo&since=120
    H-->>C: hello with firstSeq and lastSeq
    H-->>C: Retained balls 121 and 122
    H-->>C: Live ball 123
    Note over C,H: Connection drops
    C->>H: /ws?matchId=demo&since=123
    H-->>C: hello, then any balls after 123
```

`Hub.join` queues the backlog and registers the viewer under the same channel lock used by live broadcasts. A delivery arriving during the join therefore lands in the backlog or the live queue. Each `FanConnection` writes from its own queue on a virtual thread.

[useMatch.ts](frontend/src/lib/useMatch.ts) opens the socket with the latest sequence. The client ignores duplicates and refreshes match state when it detects a gap. The REST balls endpoint and WebSocket replay use the same retained log. A client that missed more than three games may need a fresh scorecard.

## Data model

Flyway creates seven tables in the `krikbuzz` schema. The migration seeds two match IDs. `demo` runs automatically and `exhibition` advances manually. A match ID persists across games. The `game` number increments on a new game and `seq` continues increasing within the match.

```mermaid
erDiagram
    matches ||--o{ balls : records
    matches ||--o{ predictions : receives
    users ||--o{ predictions : submits
    matches ||--o{ chat_messages : hosts
    users ||--o{ chat_messages : writes
    matches ||--o{ innings_summaries : has
    matches {
        text id PK
        bigint last_seq
        int game
        int innings
        int over_started
        boolean finished
    }
    balls {
        text match_id PK, FK
        bigint seq PK
        int game
        int innings
        int over_no
        int ball_no
        int runs_bat
        int extra_runs
        text wicket
    }
    users {
        uuid id PK
        text email UK
        text password_hash
        text role
    }
    predictions {
        uuid id PK
        text match_id FK
        uuid user_id FK
        int game
        int innings
        int over_no
        text bucket
        text status
        int points
    }
    chat_messages {
        bigint id PK
        text match_id FK
        uuid user_id FK
        text text
    }
    innings_summaries {
        text match_id PK, FK
        int game PK
        int innings PK
        text headline
        text written_by
    }
    phrases {
        bigint id PK
        text kind
        text text
    }
```

The diagram shows selected columns. `phrases` is a shared library with a unique constraint on `(kind, text)`. Each ball stores its rendered commentary and origin so a replay keeps the original wording.

### Prediction integrity

A prediction takes a shared lock on the match row while checking whether the over has started. Bowling takes an exclusive row lock, so the over cannot begin between validation and insertion. A unique constraint on `(match_id, game, innings, over_no, user_id)` resolves simultaneous submissions from the same account.

A prediction moves from `open` to `scored` or `void`. The leaderboard aggregates non-void predictions by user for the match across games. Sharing a demo account also shares its predictions and points.

## Design trade-offs

| Decision | Benefit | Cost or limit |
| --- | --- | --- |
| SQL row locks and constraints | Multiple servers can coordinate the same match and enforce prediction deadlines. | Heavy prediction traffic can delay a delivery while the match row is locked. |
| In-memory replay of stored balls | Fast score reads and reconnects. A restart can reconstruct the score. | Each instance holds its own copy. Keeping three games bounds replay history. |
| Optional Redis notifications | A later notification can repair a missed delivery by reading PostgreSQL in sequence. | A peer can lag until its next catch-up. Redis adds another service to operate. |
| Per-viewer send queues | A slow socket does not block writes to other fans. | Memory and outgoing bandwidth grow with connected viewers. |
| BCrypt passwords and seven-day bearer JWTs | Separate frontend and API origins can use header-based authentication. | Browser storage exposes tokens to injected scripts. Instances need a shared signing secret. |
| Per-instance rate limits | Chat and question limits require no shared counter. | Requests spread across replicas can exceed a single instance's limit. |
| Prepared commentary and checked AI answers | Live deliveries avoid waiting for model calls. The scorebook still answers common questions during outages. | Phrases repeat. Citation checks can miss a correct number attached to the wrong statistic. |

For a concrete scaling estimate, a 1.2 KB delivery sent to 100,000 viewers every 2.5 seconds requires about 48 MB/s of outbound payload before protocol overhead. This is a capacity estimate. The [realtime check](scripts/realtime-check.mjs) measures delivery and replay with a configurable client count.
