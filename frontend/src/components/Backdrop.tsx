/** Seating blocks behind the page, in darker shades of the cards. They give the frosted cards something to blur. */
export function Backdrop() {
  const block = (r: number, colour: string, from: number, length: number) => (
    <circle key={`${r}-${from}`} cx="800" cy="120" r={r} fill="none" stroke={colour} strokeWidth="104" pathLength="360"
      strokeDasharray={`${length} ${360 - length}`} strokeDashoffset={-from} />
  );
  return (
    <svg className="backdrop" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="1000" fill="#160a19" />
      {/* Terraces: each step has a dark riser under its lit edge. */}
      {[360, 600, 840, 1080].map((r) => <circle key={`riser${r}`} cx="800" cy="142" r={r} fill="none" stroke="#0c040e" strokeWidth="104" />)}
      {[360, 600, 840, 1080].map((r) => <circle key={r} cx="800" cy="120" r={r} fill="none" stroke="#200f24" strokeWidth="104" />)}
      {block(480, '#4a1f4c', 20, 34)}
      {block(720, '#5c2350', 8, 26)}
      {block(720, '#6b2747', 122, 30)}
      {block(960, '#43204f', 92, 24)}
      {block(960, '#5c2350', 142, 22)}
      {block(1080, '#4a1f4c', 14, 24)}
    </svg>
  );
}
