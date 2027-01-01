import type { Greeting } from '../share/codec';

/** Whole visible characters, so that an emoji is never cut in two. */
const letters = (word: string): string[] => (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(word)].map((x) => x.segment) : [...word]);

/** Breaks between words, and inside a word only when it is wider than a line. */
export function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []; let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= width) { line = next; continue; }
    if (line) lines.push(line);
    line = '';
    for (const c of letters(word)) { if (line && g.measureText(line + c).width > width) { lines.push(line); line = ''; } line += c; }
  }
  if (line) lines.push(line);
  return lines;
}

/** A 1080x1350 greeting card over a live frame of the player's own sky. */
export async function greetingCard(sky: HTMLCanvasElement, m: Greeting, headline: string, toLabel: string, fromLabel: string): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts.load('60px Bungee', 'A₱'), document.fonts.load("700 40px 'Barlow SC'")]);
  const W = 1080; const H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const k = Math.max(W / sky.width, (H * 0.98) / sky.height);
  g.fillStyle = '#060a1c'; g.fillRect(0, 0, W, H);
  g.imageSmoothingQuality = 'high';
  g.drawImage(sky, (W - sky.width * k) / 2, 0, sky.width * k, sky.height * k);
  const shade = g.createLinearGradient(0, H * 0.45, 0, H);
  shade.addColorStop(0, 'rgba(5,8,24,0)'); shade.addColorStop(0.42, 'rgba(5,8,24,.86)'); shade.addColorStop(1, '#050818');
  g.fillStyle = shade; g.fillRect(0, 0, W, H);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let size = 84;
  g.font = `${size}px Bungee`;
  let head = wrap(g, headline.toUpperCase(), W - 140);
  while (head.length > 2 && size > 50) { size -= 6; g.font = `${size}px Bungee`; head = wrap(g, headline.toUpperCase(), W - 140); }
  g.font = "500 42px 'Barlow SC'";
  const body = wrap(g, m.message, W - 140);
  let y = H - 150 - (m.from ? 62 : 0) - body.length * 54 - head.length * size * 1.02 - (m.to ? 60 : 0);
  if (m.to) { g.font = "700 42px 'Barlow SC'"; g.fillStyle = '#fff3cf'; g.fillText(`${toLabel} ${m.to},`, 70, y); y += 30; }
  for (const l of head) {
    y += size * 0.98; g.font = `${size}px Bungee`;
    g.fillStyle = '#e0202f'; g.fillText(l, 75, y + 6); g.fillStyle = '#ffc83d'; g.fillText(l, 70, y);
  }
  y += 22; g.font = "500 42px 'Barlow SC'"; g.fillStyle = '#f6f1e2';
  for (const l of body) { y += 54; g.fillText(l, 70, y); }
  if (m.from) { y += 62; g.font = "700 42px 'Barlow SC'"; g.fillStyle = '#fff3cf'; g.fillText(`${fromLabel} ${m.from}`, 70, y); }
  g.fillStyle = '#ffc83d'; g.fillRect(70, H - 104, W - 140, 3);
  g.font = '26px Bungee'; g.fillText('BBOY KIDLAT 2027', 70, H - 54);
  g.textAlign = 'right'; g.font = "700 28px 'Barlow SC'"; g.fillStyle = '#b9c1de'; g.fillText('paputok.bboy.agency', W - 70, H - 54);
  return c;
}
