import { useSession } from '../lib/session';
import type { Rank } from '../lib/types';

export function Leaderboard({ ranks }: { ranks: Rank[] }) {
  const { user } = useSession();
  return (
    <section className="panel glass leaderboard" aria-labelledby="board-title">
      <div className="panel-head"><h2 id="board-title">Leaderboard</h2></div>
      {ranks.length === 0 ? (
        <p className="empty">Nobody has predicted yet. Call the next over and you go top.</p>
      ) : (
        <ol>
          {ranks.slice(0, 10).map((r) => (
            <li key={r.userId} className={r.userId === user?.id ? 'me' : ''}>
              <span className="rank num">{r.rank}</span>
              <span className="name">{r.name}{r.userId === user?.id && ' (you)'}</span>
              <span className="muted small">{r.correct} of {r.predictions} right</span>
              <b className="num">{r.points}<span className="sr-only"> points</span></b>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
