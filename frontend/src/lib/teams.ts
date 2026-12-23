/** Each side's colour. It lights the page and the scoreboard while that side bats. */
const COLOURS: Record<string, string> = { MUM: '#4aa8ff', CHE: '#ff8f3a', KOL: '#a97bff', JAI: '#ff6aa9' };

export const teamColour = (code: string) => COLOURS[code] ?? '#4aa8ff';
