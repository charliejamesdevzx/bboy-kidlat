type Attrs = Record<string, string | number | boolean | EventListener | undefined>;
export type Child = Node | string | null | undefined | false;

/** Builds elements from data. Text always goes in as text nodes, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k, v);
    else if (k === 'style') el.style.cssText = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c || c === '') el.append(c);
  return el;
}

const ICONS = {
  sound: 'M4 9v6h4l5 4V5L8 9H4z M16 8.5a5 5 0 0 1 0 7 M18.5 6a8.5 8.5 0 0 1 0 12', mute: 'M4 9v6h4l5 4V5L8 9H4z M16 9l6 6 M22 9l-6 6',
  pause: 'M8 5v14 M16 5v14', play: 'M7 4l13 8-13 8z', photo: 'M4 8h3l2-3h6l2 3h3v11H4z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  music: 'M9 18V5l11-2v13 M9 18a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0z M20 16a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0z',
  menu: 'M4 7h16 M4 12h16 M4 17h16', close: 'M6 6l12 12 M18 6L6 18', back: 'M14 5l-7 7 7 7', full: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5', next: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', up: 'M5 15l7-7 7 7', hand: 'M9 12V5.5a1.6 1.6 0 0 1 3.2 0V11 M12.2 10.5a1.6 1.6 0 0 1 3.2 0V12 M15.4 11.5a1.6 1.6 0 0 1 3.2 0V15a6 6 0 0 1-6 6h-1c-2 0-3.3-1-4.3-2.6L4.6 14.5a1.6 1.6 0 0 1 2.6-1.8L9 15', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c5 5 5 13 0 18 M12 3c-5 5-5 13 0 18',
} as const;

export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICONS[name]); s.append(p);
  return s;
}

export async function share(url: string, title: string): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, url }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'shared'; }
  }
  try { await navigator.clipboard.writeText(url); return 'copied'; } catch { return 'failed'; }
}

export function download(canvas: HTMLCanvasElement, name: string): Promise<boolean> {
  return new Promise((ok) => canvas.toBlob((b) => {
    if (!b) { ok(false); return; }
    const url = URL.createObjectURL(b);
    h('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    ok(true);
  }, 'image/jpeg', 0.92));
}
