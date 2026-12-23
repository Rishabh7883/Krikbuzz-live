import { useState } from 'react';
import type { InningsCard, Match, Summary } from '../lib/types';

export function Scorecard({ match, cards, summaries }: { match: Match; cards: InningsCard[]; summaries: Summary[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const card = cards.find((c) => c.innings === picked) ?? cards.at(-1);
  if (!card) return null;
  const summary = summaries.find((s) => s.game === match.game && s.innings === card.innings);
  const squad = (match.home.code === card.batting ? match.home : match.away).players;
  const toBat = squad.filter((p) => !card.batters.some((b) => b.name === p.name)).map((p) => p.name);

  return (
    <section className="panel glass scorecard" aria-labelledby="card-title">
      <div className="panel-head">
        <h2 id="card-title">Scorecard</h2>
        {cards.length > 1 && (
          <div className="switch" role="group" aria-label="Innings">
            {cards.map((c) => (
              <button key={c.innings} aria-pressed={c === card} onClick={() => setPicked(c.innings)}>{c.batting}</button>
            ))}
          </div>
        )}
      </div>
      <div className="scroll" tabIndex={0} aria-label="Scorecard tables">
        {summary && (
          <div className="summary">
            <h3>{summary.headline}</h3>
            <ul>{summary.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
            {summary.writtenBy === 'ai' && <p className="muted small">Written by AI from the scorecard, with every number checked.</p>}
          </div>
        )}
        <table>
          <thead><tr><th scope="col">Batter</th><th scope="col"><abbr title="Runs">R</abbr></th><th scope="col"><abbr title="Balls">B</abbr></th><th scope="col"><abbr title="Fours">4s</abbr></th><th scope="col"><abbr title="Sixes">6s</abbr></th></tr></thead>
          <tbody>
            {card.batters.map((b) => (
              <tr key={b.name} className={b.out ? '' : 'in'}>
                <th scope="row">{b.name}<small>{b.howOut}</small></th><td><b>{b.runs}</b></td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th scope="row">Extras</th><td>{card.extras}</td><td colSpan={3} /></tr>
            <tr><th scope="row">Total</th><td><b>{card.runs}/{card.wickets}</b></td><td colSpan={3}>{card.overs} ov, {card.runRate}</td></tr>
          </tfoot>
        </table>
        {toBat.length > 0 && <p className="muted small">Yet to bat: {toBat.join(', ')}</p>}
        <table>
          <thead><tr><th scope="col">Bowler</th><th scope="col"><abbr title="Overs">O</abbr></th><th scope="col"><abbr title="Runs">R</abbr></th><th scope="col"><abbr title="Wickets">W</abbr></th><th scope="col"><abbr title="Economy">Econ</abbr></th></tr></thead>
          <tbody>
            {card.bowlers.map((b) => (
              <tr key={b.name}><th scope="row">{b.name}</th><td>{b.overs}</td><td>{b.runs}</td><td><b>{b.wickets}</b></td><td>{b.economy}</td></tr>
            ))}
          </tbody>
        </table>
        {card.falls.length > 0 && (
          <p className="muted small">Fall of wickets: {card.falls.map((f) => `${f.runs}/${f.wicket} (${f.batter}, ${f.over})`).join(', ')}</p>
        )}
      </div>
    </section>
  );
}
