/** Each side's colour. It lights the page and the scoreboard while that side bats. */
const COLOURS: Record<string, string> = { MUM: '#38a0ff', CHE: '#ff8a2b', KOL: '#b18cff', JAI: '#ff6fb5' };

export const teamColour = (code: string) => COLOURS[code] ?? '#38a0ff';
