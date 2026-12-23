import { mark, spoken, thisOver, tone } from '../lib/matchState';
import type { Ball } from '../lib/types';

export function BallMark({ ball }: { ball: Ball }) {
  return <span className={`mark ${tone(ball)}`}><span aria-hidden="true">{mark(ball)}</span><span className="sr-only">{spoken(ball)}</span></span>;
}

export function OverStrip({ balls }: { balls: Ball[] }) {
  const over = thisOver(balls);
  const last = over.at(-1);
  if (!last) return null;
  return (
    <section className="over-strip glass" aria-label={`Over ${last.over}`}>
      <h2>Over {last.over}</h2>
      <ol>{over.map((b) => <li key={b.seq}><BallMark ball={b} /></li>)}</ol>
      <span className="num">{last.score.overRuns.at(-1)} {last.score.overRuns.at(-1) === 1 ? 'run' : 'runs'}</span>
    </section>
  );
}
