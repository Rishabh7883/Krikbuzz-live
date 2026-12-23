import { useCallback, useEffect, useState } from 'react';
import { ApiError, messageOf } from '../lib/api';
import { ballsUntilLock, type MatchState } from '../lib/matchState';
import { useSession } from '../lib/session';
import type { Bucket, Prediction } from '../lib/types';
import type { OverResult } from '../lib/useMatch';

const BUCKETS: { value: Bucket; name: string }[] = [
  { value: '0-5', name: 'Quiet' }, { value: '6-10', name: 'Steady' }, { value: '11+', name: 'Big' },
];

export function Predict({ state, overResult, online }: { state: MatchState; overResult: OverResult | null; online: boolean }) {
  const { user, authed, openDialog } = useSession();
  const { id, openOver, game } = state.match;
  const [mine, setMine] = useState<Prediction[]>([]);
  const [sending, setSending] = useState<Bucket | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(() => {
    if (!user) return setMine([]);
    authed<{ predictions: Prediction[] }>(`/api/matches/${id}/predictions/me`).then((r) => setMine(r.predictions)).catch(() => {});
  }, [user, authed, id]);
  // Scores arrive with the end of an over, so that is when to look again.
  useEffect(refresh, [refresh, overResult]);
  useEffect(() => setError(''), [openOver.over, openOver.innings]);

  const current = mine.find((p) => p.game === openOver.game && p.innings === openOver.innings && p.over === openOver.over);
  const scored = overResult && mine.find((p) => p.game === overResult.game && p.innings === overResult.innings && p.over === overResult.over && p.status === 'scored');
  const left = ballsUntilLock(state.balls);
  const total = mine.filter((p) => p.game === game).reduce((sum, p) => sum + p.points, 0);

  const predict = async (bucket: Bucket) => {
    if (!user) return openDialog();
    setSending(bucket);
    setError('');
    try {
      const { prediction } = await authed<{ prediction: Prediction }>(`/api/matches/${id}/predictions`,
        { innings: openOver.innings, over: openOver.over, bucket });
      setMine((p) => [prediction, ...p]);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'already_predicted') refresh();
      setError(messageOf(e));
    } finally {
      setSending(null);
    }
  };

  return (
    <section className="predict glass" aria-labelledby="predict-title">
      <h2 id="predict-title">How many runs in over {openOver.over}?</h2>
      <p className="muted">
        {openOver.game !== game ? 'Opening over of the next match. ' : openOver.innings !== state.match.score.innings ? 'First over of the chase. ' : ''}
        {left > 0 ? `Locks in ${left} ball${left === 1 ? '' : 's'}.` : 'Locks when the over starts.'}
      </p>
      <div className="buckets" role="group" aria-label="Runs">
        {BUCKETS.map((b) => (
          <button key={b.value} aria-pressed={current?.bucket === b.value} disabled={!online || !!current || !!sending} onClick={() => predict(b.value)}>
            <b>{b.value}</b><span>{sending === b.value ? 'Saving…' : current?.bucket === b.value ? 'Your pick' : b.name}</span>
          </button>
        ))}
      </div>
      <p className="muted small">10 points for the right one, 3 for the one next to it.</p>
      <p role="alert" className="error">{error}</p>
      <div aria-live="polite">
        {scored && (
          <p key={scored.id} className={`verdict ${scored.points ? 'won' : ''}`}>
            <b>+{scored.points}</b> Over {scored.over} went for {scored.actualRuns}. You said {scored.bucket}.
          </p>
        )}
      </div>
      {user && mine.length > 0 && <p className="small">Your points this match: <b className="num">{total}</b></p>}
    </section>
  );
}
