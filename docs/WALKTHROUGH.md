# Walkthrough notes

Read this next to the code. Each answer names the file to open.

## The life of a ball

1. `MatchService.tick` runs every 2.5 seconds and calls `bowl`.
2. `bowl` opens a transaction and locks the match row (`BallStore.lock`). Only one ball can be bowled at a time, on any instance.
3. `Simulator` decides what happens. `Innings.apply` works out what it does to the score. These are separate on purpose: one knows the odds, the other knows the laws.
4. `Commentator.describe` adds the commentary line, from memory.
5. The ball, the new position and any prediction scores are saved in the same transaction, so they all happen or none do.
6. After the commit, `Hub.ball` puts the message in every fan's queue.

No total is stored anywhere. Every score is worked out by replaying the `balls` table, including after a restart.

## How does a reconnecting fan get the balls they missed?

Files: `realtime/Hub.java`, `realtime/FanConnection.java`, `frontend/src/lib/useMatch.ts`

- Every ball has a `seq` that goes up by one. The client remembers the last one and reconnects with `since=<seq>`.
- The danger is a ball bowled in the moment between sending the backlog and joining the live audience. `Hub.join` does both while holding the channel's lock, and `Hub.ball` needs the same lock. The new ball either lands in the backlog or goes into the queue after it.
- The lock is only held while adding to queues in memory. Each fan has their own virtual thread that writes to the network, so a slow phone delays nobody else.
- The client ignores a `seq` it has seen, and loads the match again if one is missing.
- Test: `ApiTest.aReturningFanGetsEveryMissedBallThenLiveOnes` reconnects while 24 balls are being bowled.

## How do you stop the AI from inventing stats?

Files: `ai/ScorebookAnswers.java`, `ai/AskController.java`, `ai/Grounding.java`, `ai/PhraseKind.java`

**Ask the match** has three steps:

1. Common questions are answered by code from the scorecard, with no LLM. It answers only when it knows every word in the question, so "top scorer in 2016" is not mistaken for "top scorer".
2. Otherwise the LLM gets the match as numbered facts and must return its answer with the ids of the facts it used.
3. `Grounding.holds` checks that every number and every player in the answer appears in the facts it cited. If not, the fan gets a refusal. Citing stops a real number from being given to the wrong player.

What it does not catch: a sentence with the right numbers and the wrong meaning, such as "43 fours" when the fact says 43 runs.

**Commentary.** The match bowls about 34,000 balls a day. When this was built, Groq's published table showed about 100 requests a day per model, so one call per ball was not possible for free. Instead the LLM writes lines with slots, like `{batter} finds the rope at {zone}`, and the server fills them from the ball. `PhraseKind.accepts` rejects any line with a number or a detail the ball does not have. The feed never waits for the LLM because it is not involved at that moment. Numbers such as "goes for 43 off 28" are added by code.

## Can two predictions get through, or a late one?

File: `prediction/PredictionStore.java`

- Doubles: a unique constraint on match, game, innings, over and fan. The database decides, so 8 simultaneous requests still store one.
- Late ones: `predict` reads the match row with `for share`, and bowling takes it with `for update`. One waits for the other, so an over cannot start halfway through a prediction.

## What breaks first at 100,000 fans?

One message is about 1.2 KB. At 100,000 fans that is about 120 MB per ball, or 48 MB every second.

1. **The single free instance.** It has 512 MB of memory and a tenth of a CPU. Memory for open connections and the time to write 100,000 messages run out long before anything else. This was tested with 50 fans, not thousands.
2. **The end of each over.** Every logged-in fan then asks for their own predictions at the same moment. The fix is to work out the points in the browser, because the over's runs are already in the message.
3. **Prediction writes.** Up to 100,000 inserts in the 15 seconds before an over, on the row the next ball needs. The fix is to queue them and insert in batches.

What to do, in order: more instances with Redis (`RedisBus`, already built and tested with two), a smaller message, then a managed fan-out service or CDN for the public feed. Only one instance bowls each ball however many there are, because of the row lock.

## Why these choices?

- **Postgres:** the hard rules here are "exactly one" and "not after", which constraints and row locks give directly.
- **SQL instead of JPA:** the locking queries are the important part, so they should be visible.
- **Redis carries "a ball was bowled", not the ball:** pub/sub can lose messages. The other instance reads what it missed from Postgres, so the next message repairs a lost one.
- **Token in localStorage:** the API and the site are on different domains, where cookies are unreliable. The cost is that a script injected into the page could read it. React escapes all text, and the app renders no raw HTML.
- **Own schema in Supabase:** tables in `public` can be reached through Supabase's automatic REST API. Ours are in `krikbuzz`.
