import { memo, useMemo } from 'react';
import { tone, type Tone } from '../lib/matchState';
import type { Ball } from '../lib/types';

// The ground from above, tilted. The striker stands at the top end and faces down the pitch, so for a
// right-hander the off side is on the left of the screen.
const CX = 600, CY = 300, RX = 560, RY = 262;
const BAT = { x: 600, y: 244 };

const ANGLES: Record<string, number> = {
  'square leg': -8, midwicket: 36, 'long-on': 68, 'long-off': 112, cover: 146, point: 186, third: 232, 'fine leg': 308,
};
const REACH: Record<number, number> = { 0: 0.3, 1: 0.55, 2: 0.7, 3: 0.86 };

/** Spreads shots to the same region a little, always the same way for the same ball. */
const jitter = (seq: number) => ((seq * 7919) % 17) - 8;

function shot(b: Ball) {
  const bowledPast = b.extra !== 'none' || (b.wicket !== null && b.wicket !== 'caught' && b.wicket !== 'run_out');
  if (bowledPast) return null;
  const angle = (((ANGLES[b.zone] ?? 90) + jitter(b.seq)) * Math.PI) / 180;
  const rope = { x: CX + RX * Math.cos(angle), y: CY + RY * Math.sin(angle) };
  const reach = b.runsBat >= 4 ? (b.runsBat === 6 ? 1.06 : 1) : b.wicket ? 0.72 : REACH[b.runsBat] ?? 0.3;
  const end = { x: BAT.x + (rope.x - BAT.x) * reach, y: BAT.y + (rope.y - BAT.y) * reach };
  // A six travels in an arc: lift the middle of the curve. Everything else runs along the ground.
  const lift = b.runsBat === 6 ? 150 : b.wicket === 'caught' ? 90 : 0;
  return `M${BAT.x} ${BAT.y} Q${(BAT.x + end.x) / 2} ${(BAT.y + end.y) / 2 - lift} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

const PAINT: Partial<Record<Tone, string>> = { four: 'FOUR', six: 'SIX', wicket: 'WICKET' };

export const Field = memo(function Field({ balls }: { balls: Ball[] }) {
  const last = balls.at(-1);
  const earlier = useMemo(() => {
    if (!last) return [];
    return balls.filter((b) => b.seq < last.seq && b.game === last.game && b.innings === last.innings && b.runsBat > 0)
      .map((b) => ({ seq: b.seq, tone: tone(b), d: shot(b) }));
  }, [balls, last]);
  const path = last ? shot(last) : null;
  const kind = last ? tone(last) : 'dot';

  return (
    <svg className="field" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid meet" role="img"
      aria-label={last ? `Wagon wheel. Last ball: ${last.commentary}` : 'The ground, before the first ball'}>
      <defs>
        <radialGradient id="turf" cx="50%" cy="42%" r="62%">
          <stop offset="0" stopColor="#3f9a5f" /><stop offset=".55" stopColor="#23764a" /><stop offset="1" stopColor="#114330" />
        </radialGradient>
        <pattern id="mown" width="110" height="600" patternUnits="userSpaceOnUse">
          <rect width="55" height="600" fill="#fff" opacity=".045" />
        </pattern>
        <clipPath id="oval"><ellipse cx={CX} cy={CY} rx={RX} ry={RY} /></clipPath>
      </defs>
      <ellipse cx={CX} cy={CY + 10} rx={RX + 34} ry={RY + 26} fill="#14123a" />
      <ellipse cx={CX} cy={CY} rx={RX} ry={RY} fill="url(#turf)" />
      <rect width="1200" height="600" fill="url(#mown)" clipPath="url(#oval)" />
      <ellipse cx={CX} cy={CY} rx={RX} ry={RY} className={`rope ${kind === 'four' || kind === 'six' ? 'struck' : ''}`} key={`rope${last?.seq}`} />
      <ellipse cx={CX} cy={CY} rx="270" ry="136" className="circle" />

      {last && PAINT[kind] && <text key={`paint${last.seq}`} x={CX} y="478" className={`paint ${kind}`}>{PAINT[kind]}</text>}

      <polygon points="585,232 615,232 621,372 579,372" fill="#cdb67f" />
      <path d="M580 246h40M576 358h48" stroke="#f1f4ea" strokeWidth="2" opacity=".8" />

      <g className="wheel">
        {earlier.map((s) => s.d && <path key={s.seq} d={s.d} className={s.tone} />)}
      </g>
      {last && path && (
        <g key={`shot${last.seq}`}>
          <path d={path} pathLength="1" className={`shot ${kind}`} />
          <circle r="7" className="ball" style={{ offsetPath: `path("${path}")` }} />
        </g>
      )}
      <g key={`stumps${last?.wicket ? last.seq : ''}`} className={last?.wicket ? 'stumps broken' : 'stumps'}>
        <path d="M593 236v-24" /><path d="M600 236v-24" /><path d="M607 236v-24" />
      </g>
    </svg>
  );
});
