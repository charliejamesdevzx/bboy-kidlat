import { createRng, range, type Rng } from '../engine/rng';

/**
 * Hand-drawn (in code) barangay props. Each prop is painted twice: `a` is the
 * surface that firework light falls on, `g` is the light the prop emits itself.
 */
export type Ctx = CanvasRenderingContext2D;
export interface Painted { albedo: HTMLCanvasElement; glow: HTMLCanvasElement }

function paint(w: number, h: number, draw: (a: Ctx, g: Ctx) => void): Painted {
  const mk = (): [HTMLCanvasElement, Ctx] => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')!];
  };
  const [albedo, a] = mk();
  const [glow, g] = mk();
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  draw(a, g);
  return { albedo, glow };
}

const rr = (c: Ctx, x: number, y: number, w: number, h: number, r: number | number[], fill: string | CanvasGradient): void => {
  c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
};
const poly = (c: Ctx, pts: number[], fill: string | CanvasGradient): void => {
  c.fillStyle = fill; c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i]!, pts[i + 1]!);
  c.closePath(); c.fill();
};
const disc = (c: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient): void => {
  c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
};
const halo = (g: Ctx, x: number, y: number, r: number, color: string): void => {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, color); f.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'lighter'; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over';
};
const star = (c: Ctx, x: number, y: number, r: number, fill: string): void => {
  const p: number[] = [];
  for (let i = 0; i < 10; i++) { const an = (i * Math.PI) / 5 - Math.PI / 2; const k = i % 2 ? r * 0.42 : r; p.push(x + Math.cos(an) * k, y + Math.sin(an) * k); }
  poly(c, p, fill);
};
const sign = (c: Ctx, text: string, x: number, y: number, px: number, fill: string, shadow?: string, max?: number): void => {
  c.font = `${px}px Bungee, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (shadow) { c.fillStyle = shadow; c.fillText(text, x + px * 0.07, y + px * 0.08, max); }
  c.fillStyle = fill; c.fillText(text, x, y, max);
};

export function paintJeepney(): Painted {
  return paint(1024, 480, (a, g) => {
    const chrome = a.createLinearGradient(0, 150, 0, 400);
    chrome.addColorStop(0, '#e9eef6'); chrome.addColorStop(0.35, '#8d9bb3'); chrome.addColorStop(0.5, '#f6f8fc'); chrome.addColorStop(1, '#5c6880');
    // body, hood, roof
    rr(a, 250, 92, 726, 290, [26, 30, 12, 8], chrome);
    poly(a, [262, 230, 70, 246, 48, 268, 44, 382, 262, 382], chrome);
    rr(a, 226, 66, 766, 40, 14, '#c8102e');
    rr(a, 226, 98, 766, 9, 3, '#f7c325');
    // livery
    poly(a, [270, 262, 972, 262, 972, 356, 270, 356], '#1238a8');
    poly(a, [270, 356, 972, 300, 972, 378, 270, 378], '#c8102e');
    poly(a, [270, 346, 972, 288, 972, 300, 270, 358], '#f7c325');
    poly(a, [76, 262, 252, 246, 252, 300, 60, 316], '#1238a8');
    poly(a, [60, 316, 252, 300, 252, 316, 58, 332], '#f7c325');
    sign(a, 'KIDLAT', 604, 302, 74, '#ffffff', '#08133c');
    star(a, 330, 302, 30, '#f7c325'); star(a, 880, 296, 30, '#f7c325');
    // open windows with passengers
    const glowWin = g.createLinearGradient(0, 120, 0, 246);
    glowWin.addColorStop(0, '#ff9d3c'); glowWin.addColorStop(1, '#5a2408');
    for (let i = 0; i < 6; i++) {
      const x = 388 + i * 97;
      rr(a, x, 124, 84, 118, 10, '#1a1210'); rr(g, x, 124, 84, 118, 10, glowWin);
      if (i !== 3) for (const c of [a, g]) { disc(c, x + 42, 190, 19, '#0b0705'); rr(c, x + 14, 206, 56, 40, [20, 20, 0, 0], '#0b0705'); }
    }
    poly(a, [268, 124, 372, 124, 372, 242, 276, 242], '#16202c'); poly(g, [268, 124, 372, 124, 372, 242, 276, 242], '#2a1606');
    for (const c of [a, g]) { disc(c, 326, 186, 20, '#070505'); rr(c, 300, 204, 58, 40, [20, 20, 0, 0], '#070505'); }
    // roof board and rack
    rr(a, 300, 14, 330, 50, 8, '#fff3cf'); rr(g, 300, 14, 330, 50, 8, '#6e5320');
    sign(a, 'CEBU – MACTAN', 465, 41, 32, '#c8102e'); sign(g, 'CEBU – MACTAN', 465, 41, 32, '#200400');
    a.strokeStyle = '#aeb9cb'; a.lineWidth = 6; a.strokeRect(660, 34, 300, 32);
    rr(a, 690, 4, 92, 58, 6, '#a8713a'); rr(a, 792, 18, 80, 44, 6, '#8b5a2b'); // balikbayan boxes on top
    a.fillStyle = '#5d3a18'; a.fillRect(690, 28, 92, 7); a.fillRect(792, 36, 80, 6);
    // hood horse ornament, mirrors, grille
    for (const x of [110, 150, 190]) { star(a, x, 228, 15, '#dfe7f3'); a.fillStyle = '#8d9bb3'; a.fillRect(x - 2, 236, 4, 12); }
    for (let i = 0; i < 5; i++) rr(a, 46, 276 + i * 15, 30, 7, 3, '#2a3240');
    disc(a, 66, 286, 20, '#fff6d8'); disc(g, 66, 286, 20, '#fff0c0'); halo(g, 66, 286, 90, 'rgba(255,220,150,.75)');
    rr(a, 24, 352, 60, 24, 6, '#d7deea'); rr(a, 958, 352, 50, 22, 6, '#d7deea');
    rr(g, 966, 300, 12, 40, 4, '#ff2a1a'); halo(g, 972, 320, 46, 'rgba(255,40,20,.5)');
    // running lights
    const hues = ['#ff3b30', '#ffd23c', '#2f7bff', '#39e07a', '#ff5bd0'];
    for (let i = 0; i < 30; i++) { const x = 244 + i * 25; disc(g, x, 102, 5, hues[i % 5]!); }
    for (let i = 0; i < 9; i++) disc(g, 84 + i * 20, 330 - i * 1.6, 4, hues[i % 5]!);
    // wheels
    for (const x of [176, 846]) {
      disc(a, x, 388, 62, '#0b0d12'); disc(a, x, 388, 34, '#c9d3e2'); disc(a, x, 388, 14, '#c8102e');
      for (let i = 0; i < 6; i++) disc(a, x + Math.cos(i * 1.047) * 24, 388 + Math.sin(i * 1.047) * 24, 4, '#4a5568');
    }
    sign(a, 'BARYA LANG PO SA UMAGA', 512, 392, 20, '#1b2230', undefined, 420);
  });
}

export function paintStore(): Painted {
  return paint(900, 820, (a, g) => {
    // walls
    rr(a, 70, 230, 740, 590, 4, '#2f6e66');
    a.strokeStyle = 'rgba(0,0,0,.25)'; a.lineWidth = 3;
    for (let y = 262; y < 820; y += 32) { a.beginPath(); a.moveTo(70, y); a.lineTo(810, y); a.stroke(); }
    // corrugated roof
    poly(a, [30, 236, 90, 150, 800, 150, 868, 236], '#8c3b2a');
    for (let i = 0; i < 38; i++) { const t = i / 38; poly(a, [90 + t * 710, 150, 98 + t * 710, 150, 44 + t * 838, 236, 30 + t * 838, 236], i % 2 ? 'rgba(255,190,150,.18)' : 'rgba(0,0,0,.24)'); }
    // sign
    rr(a, 112, 40, 660, 124, 10, '#c8102e'); rr(a, 122, 50, 640, 104, 6, '#fff3cf');
    rr(g, 122, 50, 640, 104, 6, '#54401a');
    sign(a, 'TINDAHAN NI BBOY', 442, 88, 50, '#1238a8', '#f7c325', 600); sign(g, 'TINDAHAN NI BBOY', 442, 88, 50, '#050a20', undefined, 600);
    sign(a, 'BAWAL UTANG NGAYON · BUKAS PWEDE', 442, 134, 22, '#c8102e', undefined, 590);
    // opening
    const warm = g.createRadialGradient(440, 330, 20, 440, 420, 420);
    warm.addColorStop(0, '#ffcf7a'); warm.addColorStop(0.5, '#c86a1e'); warm.addColorStop(1, '#4a1e06');
    rr(a, 130, 262, 620, 330, 6, '#4a2c14'); rr(g, 130, 262, 620, 330, 6, warm);
    const pal = ['#e2231a', '#f7c325', '#1a57d6', '#2fae4d', '#ff7a1a', '#f2f2f2', '#a42bd1'];
    const rng = createRng(12);
    // shelves of goods
    for (const y of [470, 540]) {
      rr(a, 130, y + 42, 620, 8, 0, '#2a170a'); rr(g, 130, y + 42, 620, 8, 0, '#1c0c02');
      for (let x = 146; x < 730; x += 30) {
        const h = range(rng, 20, 40); const c = pal[Math.floor(rng() * 7)]!;
        rr(a, x, y + 42 - h, 24, h, 4, c); g.globalAlpha = 0.45; rr(g, x, y + 42 - h, 24, h, 4, c); g.globalAlpha = 1;
      }
    }
    // hanging sachet strips
    for (let i = 0; i < 13; i++) {
      const x = 146 + i * 47; const c = pal[i % 7]!; const n = 3 + Math.floor(rng() * 3);
      for (let k = 0; k < n; k++) { rr(a, x, 268 + k * 34, 34, 31, 3, c); g.globalAlpha = 0.55; rr(g, x, 268 + k * 34, 34, 31, 3, c); g.globalAlpha = 1; rr(a, x + 6, 278 + k * 34, 22, 8, 2, '#fff'); }
    }
    // tindera
    for (const c of [a, g]) { disc(c, 560, 440, 34, '#1a0d06'); disc(c, 560, 402, 16, '#1a0d06'); rr(c, 508, 470, 104, 122, [40, 40, 0, 0], '#1a0d06'); }
    // grille
    a.strokeStyle = '#d8dde6'; g.strokeStyle = '#120801';
    for (const c of [a, g]) { c.lineWidth = 4; for (let x = 130; x <= 750; x += 62) { c.beginPath(); c.moveTo(x, 262); c.lineTo(x, 592); c.stroke(); } c.beginPath(); c.moveTo(130, 420); c.lineTo(750, 420); c.stroke(); }
    // counter, bulb, posters, bench
    rr(a, 104, 590, 672, 30, 4, '#d9a441'); rr(g, 104, 590, 672, 5, 2, '#a05a18');
    disc(g, 300, 300, 13, '#fff4d0'); halo(g, 300, 300, 120, 'rgba(255,214,130,.8)');
    rr(a, 160, 650, 150, 120, 4, '#1a57d6'); sign(a, 'LOAD', 235, 694, 40, '#fff'); sign(a, 'NA DITO', 235, 736, 22, '#f7c325');
    rr(a, 340, 650, 170, 120, 4, '#f7c325'); sign(a, 'YELO', 425, 690, 40, '#c8102e'); sign(a, '₱3', 425, 736, 34, '#1238a8');
    rr(a, 560, 730, 230, 20, 4, '#7a4a22'); a.fillStyle = '#5d3a18'; a.fillRect(580, 750, 14, 70); a.fillRect(756, 750, 14, 70);
    // cat on the bench
    a.fillStyle = '#e39a45'; a.beginPath(); a.ellipse(680, 712, 44, 22, 0, 0, 7); a.fill(); disc(a, 722, 698, 17, '#e39a45');
    poly(a, [710, 690, 714, 672, 722, 686], '#e39a45'); poly(a, [724, 684, 734, 672, 736, 692], '#e39a45');
    // string lights on the eaves
    const hues = ['#ff3b30', '#ffd23c', '#2f7bff', '#39e07a'];
    for (let i = 0; i < 27; i++) { const x = 40 + i * 31.5; disc(g, x, 240 + Math.sin(i * 0.9) * 5, 6, hues[i % 4]!); }
  });
}

function person(a: Ctx, g: Ctx, r: Rng, x: number, base: number, h: number): void {
  const skin = '#5b3a28'; const hues = ['#d6203a', '#f3f0e6', '#1c4fc4', '#e8b21c', '#1d9e62', '#e85aa0'];
  const shirt = hues[Math.floor(r() * hues.length)]!; const w = h * 0.34; const top = base - h;
  rr(a, x - w / 2, top + h * 0.26, w, h, [w * 0.42, w * 0.42, 0, 0], shirt);
  // Polka dots: round shapes for a prosperous new year.
  if (r() > 0.35) for (let i = 0; i < 9; i++) disc(a, x - w * 0.32 + (i % 3) * w * 0.32, top + h * (0.4 + Math.floor(i / 3) * 0.13), h * 0.026, shirt === '#f3f0e6' ? '#d6203a' : '#f3f0e6');
  disc(a, x, top + h * 0.14, h * 0.115, '#120c0a');
  a.fillStyle = skin; a.fillRect(x - h * 0.03, top + h * 0.22, h * 0.06, h * 0.07);
  const k = r();
  a.strokeStyle = skin; a.lineWidth = h * 0.06; a.lineCap = 'round';
  if (k < 0.34) { // torotot
    a.beginPath(); a.moveTo(x + w * 0.4, top + h * 0.4); a.lineTo(x + w * 0.5, top + h * 0.12); a.stroke();
    poly(a, [x + h * 0.08, top + h * 0.14, x + h * 0.4, top - h * 0.1, x + h * 0.46, top + h * 0.06], '#f7c325');
  } else if (k < 0.6) { // arms up
    for (const s of [-1, 1]) { a.beginPath(); a.moveTo(x + s * w * 0.42, top + h * 0.36); a.lineTo(x + s * w * 0.75, top - h * 0.04); a.stroke(); }
  } else if (k < 0.8) { // phone out, recording everything
    a.beginPath(); a.moveTo(x + w * 0.42, top + h * 0.38); a.lineTo(x + w * 0.62, top + h * 0.02); a.stroke();
    rr(a, x + w * 0.42, top - h * 0.1, h * 0.17, h * 0.1, 3, '#0a0c12'); rr(g, x + w * 0.45, top - h * 0.088, h * 0.15, h * 0.076, 2, '#5f86c8');
  } else { // child on shoulders
    rr(a, x - h * 0.1, top - h * 0.2, h * 0.2, h * 0.26, h * 0.08, hues[Math.floor(r() * hues.length)]!); disc(a, x, top - h * 0.27, h * 0.085, '#120c0a');
  }
}

export function paintCrowd(): Painted {
  return paint(2048, 300, (a, g) => {
    const r = createRng(31);
    for (let x = 30; x < 2040; x += range(r, 40, 104)) person(a, g, r, x, 268, range(r, 92, 152));
    // baywalk balustrade
    rr(a, 0, 206, 2048, 20, 3, '#9aa3b5');
    for (let x = 6; x < 2048; x += 34) { rr(a, x, 226, 16, 40, 5, '#838da1'); }
    rr(a, 0, 262, 2048, 38, 0, '#5a6275');
  });
}

export function paintPalm(): Painted {
  return paint(640, 900, (a) => {
    a.strokeStyle = '#4a3826'; a.lineCap = 'round';
    for (let i = 0; i < 40; i++) { const t = i / 40; a.lineWidth = 30 - t * 14; a.beginPath(); a.moveTo(300 + Math.sin(t * 1.7) * 60, 900 - t * 640); a.lineTo(300 + Math.sin((t + 0.025) * 1.7) * 60, 900 - (t + 0.025) * 640); a.stroke(); }
    const cx = 360; const cy = 262;
    for (let f = 0; f < 11; f++) {
      const an = -Math.PI * 1.08 + (f / 10) * Math.PI * 1.16; const len = 250 + (f % 3) * 26; const droop = 150 + Math.abs(Math.cos(an)) * 80;
      for (let i = 0; i < 46; i++) {
        const t = i / 46; const x = cx + Math.cos(an) * len * t; const y = cy + Math.sin(an) * len * t * 0.8 + droop * t * t;
        const l = 62 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) + 8;
        a.strokeStyle = f % 2 ? '#1e5a36' : '#174a30'; a.lineWidth = 5;
        for (const s of [-1, 1]) { a.beginPath(); a.moveTo(x, y); a.lineTo(x + Math.cos(an) * l * 0.55 + s * 9, y + l * 0.75 + s * Math.cos(an) * 16); a.stroke(); }
      }
    }
    for (const [x, y] of [[340, 288], [376, 292], [358, 306]] as const) disc(a, x, y, 19, '#6b4a22');
  });
}

export function paintBanca(): Painted {
  return paint(512, 200, (a, g) => {
    poly(a, [20, 110, 60, 140, 440, 140, 500, 100, 440, 122, 80, 122], '#e9e4d6');
    poly(a, [60, 140, 440, 140, 400, 160, 100, 160], '#1c4fc4');
    a.strokeStyle = '#d9b26a'; a.lineWidth = 6;
    for (const x of [150, 340]) { a.beginPath(); a.moveTo(x, 122); a.quadraticCurveTo(x + 30, 96, x + 60, 170); a.stroke(); }
    a.beginPath(); a.moveTo(90, 172); a.lineTo(450, 172); a.stroke();
    a.fillStyle = '#d9b26a'; a.fillRect(238, 30, 5, 94); poly(a, [150, 78, 330, 78, 344, 92, 136, 92], '#c8102e');
    for (const c of [a, g]) { disc(c, 200, 100, 9, '#0a0808'); c.fillStyle = '#0a0808'; c.fillRect(190, 106, 22, 20); }
    disc(g, 240, 28, 8, '#ffe3a0'); halo(g, 240, 28, 60, 'rgba(255,200,110,.9)');
    const hues = ['#ff3b30', '#ffd23c', '#2f7bff', '#39e07a'];
    for (let i = 0; i < 16; i++) disc(g, 80 + i * 24, 118 - Math.abs(i - 8) * 1.2, 3.4, hues[i % 4]!);
  });
}

export function paintSugbo(): Painted {
  return paint(768, 190, (a, g) => {
    sign(a, 'SUGBO', 384, 96, 176, '#ffffff', '#33405e', 740);
    sign(g, 'SUGBO', 384, 96, 176, '#ffd98a', '#1b2c66', 740);
  });
}
