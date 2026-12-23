/** Seating blocks in flat colour behind the page. They give the frosted cards something to blur. */
export function Backdrop() {
  const block = (r: number, colour: string, from: number, length: number) => (
    <circle key={`${r}-${from}`} cx="800" cy="120" r={r} fill="none" stroke={colour} strokeWidth="104" pathLength="360"
      strokeDasharray={`${length} ${360 - length}`} strokeDashoffset={-from} />
  );
  return (
    <svg className="backdrop" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="1000" fill="#1b181c" />
      {[360, 600, 840, 1080].map((r) => <circle key={r} cx="800" cy="120" r={r} fill="none" stroke="#272229" strokeWidth="104" />)}
      {block(480, '#8f3fe0', 20, 34)}
      {block(720, 'var(--team)', 8, 26)}
      {block(720, '#e6397f', 122, 30)}
      {block(840, '#ffc72c', 40, 14)}
      {block(960, '#0fa79c', 92, 24)}
      {block(960, '#ff5c4d', 142, 22)}
      {block(1080, '#5fae2e', 14, 24)}
    </svg>
  );
}
