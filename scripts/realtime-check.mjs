// Connects many fans at once and checks that every ball reaches every one of them, quickly and in order.
//   node scripts/realtime-check.mjs https://your-api.onrender.com [clients=50] [seconds=30]
// Midway, a fifth of the fans drop for 6 seconds and return with their last seq.
const base = (process.argv[2] ?? 'http://localhost:8080').replace(/\/$/, '');
const clients = Number(process.argv[3] ?? 50), seconds = Number(process.argv[4] ?? 30);
const ws = base.replace(/^http/, 'ws') + '/ws?matchId=demo';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const local = /localhost|127\.0\.0\.1/.test(base);

const fans = Array.from({ length: clients }, () => ({ balls: [], seen: new Map(), dropped: false }));
const connect = (fan, since) => new Promise((resolve, reject) => {
  const socket = new WebSocket(ws + (since === undefined ? '' : `&since=${since}`));
  fan.socket = socket;
  socket.onopen = resolve;
  socket.onerror = () => reject(new Error('could not connect'));
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.type !== 'ball') return;
    fan.balls.push(m.seq);
    fan.seen.set(m.seq, { at: Date.now(), bowledAt: Date.parse(m.bowledAt), replay: fan.replaying && Date.now() - fan.replaying < 1000 });
  };
});

await Promise.all(fans.map((f) => connect(f)));
console.log(`${clients} fans connected to ${base}`);
await sleep((seconds * 1000) / 2 - 3000);

const leavers = fans.slice(0, Math.floor(clients / 5));
for (const f of leavers) { f.dropped = true; f.last = f.balls.at(-1); f.socket.onmessage = null; f.socket.close(); }
await sleep(6000);
await Promise.all(leavers.map((f) => { f.replaying = Date.now(); return connect(f, f.last); }));
await sleep((seconds * 1000) / 2 - 3000);
fans.forEach((f) => f.socket.close());

let gaps = 0, disorder = 0;
for (const f of fans) for (let i = 1; i < f.balls.length; i++) {
  if (f.balls[i] > f.balls[i - 1] + 1) gaps++;
  if (f.balls[i] <= f.balls[i - 1]) disorder++;
}
const steady = fans.filter((f) => !f.dropped);
const seqs = steady[0].balls.slice(1, -1);
const incomplete = seqs.filter((s) => !steady.every((f) => f.seen.has(s)));
const spreads = seqs.filter((s) => !incomplete.includes(s)).map((s) => {
  const at = steady.map((f) => f.seen.get(s).at);
  return Math.max(...at) - Math.min(...at);
});
const delays = steady.flatMap((f) => seqs.map((s) => f.seen.get(s)).filter(Boolean).map((x) => x.at - x.bowledAt)).sort((a, b) => a - b);
const pct = (list, p) => list[Math.min(list.length - 1, Math.floor(list.length * p))];

console.log(`balls checked: ${seqs.length}`);
console.log(`balls missing for at least one steady fan: ${incomplete.length}`);
console.log(`gaps: ${gaps}, out of order or repeated: ${disorder} (includes ${leavers.length} fans who dropped and came back)`);
console.log(`first fan to last fan, worst ball: ${Math.max(...spreads)} ms`);
console.log(`bowled to received: median ${pct(delays, 0.5)} ms, p99 ${pct(delays, 0.99)} ms, max ${delays.at(-1)} ms${local ? '' : ' (depends on both clocks being in sync)'}`);
const ok = seqs.length > 0 && !incomplete.length && !gaps && !disorder && Math.max(...spreads) < 1000 && (!local || delays.at(-1) < 1000);
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
