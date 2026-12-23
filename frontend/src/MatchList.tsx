import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { api, messageOf } from './lib/api';
import { teamColour } from './lib/teams';
import type { Match } from './lib/types';

function line(m: Match) {
  if (m.status === 'upcoming') return 'Not started. An admin bowls this one.';
  if (m.score.result) return m.score.result;
  const s = m.score;
  return s.target === null ? `${s.batting} batting first` : `${s.batting} need ${s.runsNeeded} from ${s.ballsLeft}`;
}

export function MatchList() {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState('');
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const load = () => api<{ matches: Match[] }>('/api/matches')
      .then((r) => { setMatches(r.matches); setError(''); })
      .catch((e) => setError(messageOf(e)));
    load();
    const poll = setInterval(load, 5_000);
    const patience = setTimeout(() => setSlow(true), 4_000);
    return () => { clearInterval(poll); clearTimeout(patience); };
  }, []);

  return (
    <main className="list">
      <h1>Every ball, the second it is bowled.</h1>
      {!matches && !error && (
        <div role="status">
          <div className="match-card glass skeleton" /><div className="match-card glass skeleton" />
          <p className="muted">{slow ? 'The server is waking up. This can take a minute.' : 'Loading matches…'}</p>
        </div>
      )}
      {error && !matches && <p role="alert" className="notice glass">{error} Trying again every few seconds.</p>}
      {matches?.map((m) => (
        <Link key={m.id} to={`/match/${m.id}`} className="match-card glass" style={{ '--tint': teamColour(m.score.batting) } as CSSProperties}>
          <div>
            <p className={`state ${m.status}`}>{{ live: 'Live', upcoming: 'Upcoming', finished: 'Finished' }[m.status]}</p>
            <h2>{m.home.name} v {m.away.name}</h2>
            <p className="muted">{m.venue}</p>
          </div>
          <div className="match-score">
            {m.status !== 'upcoming' && <p className="big num">{m.score.batting} {m.score.runs}/{m.score.wickets} <small>({m.score.overs})</small></p>}
            <p>{line(m)}</p>
          </div>
        </Link>
      ))}
    </main>
  );
}
