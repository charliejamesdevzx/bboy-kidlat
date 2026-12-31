import './orchestra.css';
import { getLang } from '../i18n';
import { INSTRUMENTS_ORC, QUANT, SCALES, noteName, semitones, type SkyOrchestra, type Status } from '../modes/orchestra';
import { ORC, decodeSong } from '../share/orchestra-codec';
import { h, icon, share } from './dom';

type Row = readonly [en: string, fil: string, ceb: string];
const S = {
  title: ['Sky Orchestra', 'Orkestra ng Langit', 'Orkestra sa Langit'],
  hint: ['Tap the sky. Higher sounds higher.', 'Pindutin ang langit. Mas mataas, mas matinis.', 'Tuploka ang langit. Mas taas, mas tinis.'],
  instruments: ['Instruments', 'Mga instrumento', 'Mga instrumento'],
  record: ['Record', 'I-record', 'I-record'],
  waiting: ['Play a note', 'Tumugtog na', 'Pagtukar na'],
  finish: ['Finish', 'Tapusin', 'Humana'],
  layer: ['Add layer', 'Dagdag patong', 'Dugang patong'],
  play: ['Play', 'Patugtugin', 'Patukara'],
  stop: ['Stop', 'Ihinto', 'Hunonga'],
  undo: ['Undo', 'Bawiin', 'Bawia'],
  clear: ['Clear all', 'Burahin lahat', 'Papasa tanan'],
  replay: ['From the start', 'Mula simula', 'Gikan sa sugod'],
  more: ['More', 'Iba pa', 'Uban pa'],
  done: ['Done', 'Tapos na', 'Human na'],
  close: ['Close', 'Isara', 'Sirad-i'],
  scale: ['Mood (scale)', 'Timpla (scale)', 'Timpla (scale)'],
  happy: ['Happy', 'Masaya', 'Malipayon'],
  bright: ['Bright (major)', 'Maliwanag (major)', 'Hayag (major)'],
  wistful: ['Wistful (minor)', 'May lungkot (minor)', 'Mingaw (minor)'],
  garden: ['Quiet garden', 'Tahimik na hardin', 'Hilom nga tanaman'],
  desert: ['Desert', 'Disyerto', 'Disyerto'],
  gong: ['Gong circle', 'Kulintangan', 'Kulintang'],
  tempo: ['Tempo', 'Bilis', 'Kapaspason'],
  timing: ['Timing help', 'Alalay sa tiyempo', 'Tabang sa tiyempo'],
  free: ['Free', 'Malaya', 'Gawasnon'],
  light: ['Light', 'Bahagya', 'Gaan'],
  tight: ['Tight', 'Sakto', 'Sakto'],
  on: ['On', 'Bukas', 'Abli'],
  off: ['Off', 'Patay', 'Patay'],
  bed: ['Backing music', 'Saliw na musika', 'Saliw nga musika'],
  bedOff: ['Backing plays with Happy or Bright at 96.', 'May saliw sa Masaya o Maliwanag sa 96.', 'Naay saliw sa Malipayon o Hayag sa 96.'],
  piano: ['Piano keys (A W S E D…)', 'Teklado ng piano (A W S E D…)', 'Teklado sa piano (A W S E D…)'],
  buttons: ['Show note buttons', 'Ipakita ang mga nota', 'Ipakita ang mga nota'],
  notes: ['Notes', 'Mga nota', 'Mga nota'],
  note: ['Note', 'Nota', 'Nota'],
  song: ['Your song', 'Ang kanta mo', 'Imong kanta'],
  save: ['Save', 'I-save', 'I-save'],
  share: ['Share link', 'Ibahagi', 'Ipaambit'],
  wav: ['Download WAV', 'I-download ang WAV', 'I-download ang WAV'],
  wavBusy: ['Making the file…', 'Ginagawa ang file…', 'Gihimo ang file…'],
  wavFail: ['This browser could not make the file.', 'Hindi nagawa ng browser ang file.', 'Wala mahimo sa browser ang file.'],
  copied: ['Link copied.', 'Nakopya ang link.', 'Nakopya ang link.'],
  copyFail: ['Copy this link:', 'Kopyahin ang link na ito:', 'Kopyaha kini nga link:'],
  savedList: ['Saved on this device', 'Naka-save sa device na ito', 'Na-save niini nga device'],
  del: ['Delete', 'Burahin', 'Papasa'],
  bars: ['bars', 'bar', 'bar'],
  layers: ['layers', 'patong', 'patong'],
  armed: ['Ready. Your first note starts the loop.', 'Handa na. Sa unang nota magsisimula ang loop.', 'Andam na. Sa unang nota magsugod ang loop.'],
  recording: ['Recording.', 'Nagre-record.', 'Nag-record.'],
  looping: ['Looping. Add a layer on top.', 'Umiikot. Magdagdag ng patong.', 'Nagtuyok. Dugangi og patong.'],
  stopped: ['Stopped.', 'Nakahinto.', 'Mihunong.'],
  undone: ['Last layer removed.', 'Tinanggal ang huling patong.', 'Gikuha ang katapusang patong.'],
  cleared: ['Cleared.', 'Nabura na.', 'Napapas na.'],
  full: ['Four layers is the most. Undo one to add another.', 'Hanggang apat na patong lang. Bawiin ang isa.', 'Upat ra ka patong. Bawia ang usa.'],
  empty: ['Record something first.', 'Mag-record muna.', 'Pag-record sa.'],
  saved: ['Saved on this device.', 'Na-save sa device na ito.', 'Na-save niini nga device.'],
  nosave: ['This device would not keep it.', 'Hindi ma-save sa device na ito.', 'Dili ma-save niini nga device.'],
  loaded: ['Song loaded.', 'Nakarga ang kanta.', 'Nakarga ang kanta.'],
} satisfies Record<string, Row>;
type Word = keyof typeof S;
const tr = (k: Word): string => S[k][{ en: 0, fil: 1, ceb: 2 }[getLang()]];

/**
 * One compact bar: instruments, the looper, and everything else behind "More". The sky above it is the
 * instrument; the note buttons are the same notes for keyboard and screen reader players.
 */
export function orchestraBar(app: { endOrchestra(): void }, o: SkyOrchestra): HTMLElement {
  const button = (cls: string, id: string, label: Word, key: string | undefined, go: () => void): HTMLButtonElement =>
    h('button', { type: 'button', class: cls, id, title: key ? `${tr(label)} (${key})` : tr(label), 'aria-keyshortcuts': key, click: go }, tr(label));
  const pressed = (el: Element, on: boolean): void => el.setAttribute('aria-pressed', String(on));
  let showNotes = false;

  const instruments = INSTRUMENTS_ORC.map((m, i) => h('button', { type: 'button', class: 'orc-inst', id: `orc-i-${m.id}`, style: `--a:${m.colors[0]};--b:${m.colors[1]}`, 'aria-keyshortcuts': String(i + 1), title: `${m.name} (${i + 1})`, click: () => o.setInstrument(i) },
    h('i', { 'aria-hidden': 'true' }), h('span', {}, m.name)));
  const more = h('button', { type: 'button', class: 'orc-inst orc-more', id: 'orc-more', 'aria-expanded': 'false', 'aria-controls': 'orc-sheet', click: () => open(!!sheet.hidden) }, h('span', {}, `${tr('more')} ⋯`));

  const notes = Array.from({ length: 8 }, (_, d) => h('button', { type: 'button', class: 'toggle', id: `orc-n-${d}`, click: () => o.strike(d) }));
  const noteRow = h('div', { class: 'orc-notes strip', role: 'group', 'aria-label': tr('notes') }, ...notes);

  const dots = Array.from({ length: 4 }, () => h('i', {}));
  const beat = h('span', { class: 'orc-beat', 'aria-hidden': 'true' }, ...dots);
  const info = h('span', { class: 'orc-info', 'aria-hidden': 'true' });
  const say = h('p', { class: 'orc-say', role: 'status', 'aria-live': 'polite' }, tr('hint'));
  let quiet = 0;
  const tell = (text: string): void => { say.textContent = text; say.classList.remove('gone'); clearTimeout(quiet); quiet = window.setTimeout(() => say.classList.add('gone'), 4200); };

  const record = button('sign', 'orc-record', 'record', 'Space', () => o.record());
  const stop = button('toggle', 'orc-stop', 'stop', undefined, () => o.stop());
  const undo = button('toggle', 'orc-undo', 'undo', 'Z', () => o.undo());
  const done = button('sign quiet', 'orc-done', 'done', 'Escape', () => app.endOrchestra());

  /* ---------- the sheet ---------- */
  const scale = h('select', { id: 'orc-scale', change: () => o.setScale(Number(scale.value)) }, ...SCALES.map((s, i) => h('option', { value: i }, tr(s.id))));
  const tempoOut = h('output', { for: 'orc-tempo' });
  const tempo = h('input', { id: 'orc-tempo', type: 'range', min: ORC.tempoLo, max: ORC.tempoHi, step: 1, input: () => { tempoOut.textContent = tempo.value; }, change: () => o.setTempo(Number(tempo.value)) });
  const quants = QUANT.map((q, i) => button('toggle', `orc-q-${q}`, q, undefined, () => o.setQuant(i)));
  const bed = button('toggle', 'orc-bed', 'bed', undefined, () => o.muteBed(!o.bedMuted));
  const bedNote = h('small', {}, tr('bedOff'));
  const piano = button('toggle', 'orc-piano', 'piano', undefined, () => o.setChromatic(!o.chromatic));
  const showButtons = button('toggle', 'orc-buttons', 'buttons', undefined, () => { showNotes = !showNotes; if (showNotes) open(false); sync(); });
  const replay = button('toggle', 'orc-replay', 'replay', undefined, () => o.replay());
  const clear = button('toggle', 'orc-clear', 'clear', undefined, () => o.clear());
  const save = button('toggle', 'orc-save', 'save', undefined, () => void o.save());
  const link = h('input', { class: 'link', readonly: true, 'aria-label': tr('copyFail'), hidden: true });
  const shareIt = button('toggle', 'orc-share', 'share', undefined, () => void (async () => {
    const code = o.code(); if (!code) return tell(tr('empty'));
    const url = `${location.origin}${location.pathname}#o=${code}`;
    const r = await share(url, `BBOY KIDLAT 2027 · ${tr('title')}`);
    if (r === 'copied') tell(tr('copied'));
    else if (r === 'failed') { link.value = url; link.hidden = false; link.focus(); link.select(); tell(tr('copyFail')); }
  })());
  const wav = button('toggle', 'orc-wav', 'wav', undefined, () => void (async () => {
    wav.disabled = true; tell(tr('wavBusy'));
    const blob = await o.wav();
    wav.disabled = false;
    if (!blob) return tell(tr('wavFail'));
    const url = URL.createObjectURL(blob);
    h('a', { href: url, download: 'bboy-kidlat-orchestra.wav' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    tell('✓ WAV');
  })());
  const list = h('div', { class: 'orc-list' });
  const closer = h('button', { type: 'button', class: 'tool', id: 'orc-close', 'aria-label': tr('close'), title: tr('close'), click: () => { open(false); more.focus(); } }, icon('close'));
  const group = (label: Word, ...kids: (Node | string)[]): HTMLElement => h('div', { class: 'orc-group', role: 'group', 'aria-label': tr(label) }, h('b', {}, tr(label)), h('div', {}, ...kids));
  const sheet = h('div', { class: 'orc-sheet', id: 'orc-sheet', role: 'group', 'aria-label': tr('more'), hidden: true },
    h('header', {}, h('h2', {}, tr('title')), closer),
    group('scale', scale),
    group('tempo', tempo, tempoOut),
    group('timing', ...quants),
    group('bed', bed, bedNote),
    group('notes', showButtons, piano),
    group('song', replay, clear, save, shareIt, wav, link),
    list);

  // Escape closes the sheet before it leaves the orchestra.
  sheet.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; e.stopPropagation(); open(false); more.focus(); });
  function open(on: boolean): void {
    sheet.hidden = !on; more.setAttribute('aria-expanded', String(on));
    if (on) { sync(); closer.focus({ preventScroll: true }); }
  }

  function songs(): void {
    const kept = o.saved();
    list.replaceChildren(...(kept.length ? [h('b', {}, tr('savedList'))] : []), ...kept.map((code, k) => {
      const s = decodeSong(code)!;
      const who = [...new Set(s.layers.map((l) => INSTRUMENTS_ORC[l[0]!.i]!.name))].join(' + ');
      return h('div', {},
        h('button', { type: 'button', class: 'toggle', 'data-song': k, click: () => { o.load(code); open(false); record.focus(); } }, h('span', {}, `▶ ${who} · ${s.bars} ${tr('bars')}`)),
        h('button', { type: 'button', class: 'tool', 'aria-label': `${tr('del')}: ${who}`, title: tr('del'), click: () => { o.forget(code); closer.focus(); } }, icon('close')));
    }));
  }

  function sync(): void {
    const state = o.state; const l = o.loop;
    instruments.forEach((b, i) => pressed(b, i === o.instrument));
    record.textContent = tr(state === 'armed' ? (l.layers.length ? 'finish' : 'waiting') : state === 'recording' ? 'finish' : state === 'looping' ? 'layer' : state === 'stopped' ? 'play' : 'record');
    record.classList.toggle('rec', l.recording);
    record.disabled = state === 'looping' && l.full;
    stop.disabled = !l.playing && !l.recording;
    undo.disabled = clear.disabled = !l.layers.length && !l.recording;
    replay.disabled = save.disabled = shareIt.disabled = wav.disabled = !l.layers.length;
    scale.value = String(o.scale); tempo.value = tempoOut.textContent = String(o.tempo);
    quants.forEach((b, i) => pressed(b, i === o.quant));
    pressed(bed, o.bedFits && !o.bedMuted); bed.textContent = tr(o.bedFits && !o.bedMuted ? 'on' : 'off'); bed.disabled = !o.bedFits; bedNote.hidden = o.bedFits;
    pressed(piano, o.chromatic); pressed(showButtons, showNotes);
    noteRow.classList.toggle('show', showNotes);
    notes.forEach((b, d) => { b.textContent = noteName(o.scale, d); b.setAttribute('aria-label', `${tr('note')} ${d + 1}: ${noteName(o.scale, d)}${semitones(o.scale, d) >= 12 ? '²' : ''}`); });
    info.textContent = l.layers.length ? `${l.layers.length}/${ORC.layers} ${tr('layers')}` : '';
    if (!sheet.hidden) songs();
  }

  const bar = h('div', { class: 'orc-bar' },
    h('div', { class: 'orc-insts', role: 'group', 'aria-label': tr('instruments') }, ...instruments, more),
    h('div', { class: 'orc-loop' }, beat, info, record, stop, undo, done));
  const el = h('div', { class: 'orchestra', role: 'group', 'aria-label': tr('title') }, sheet, say, noteRow, bar);

  o.onChange = sync;
  o.onStatus = (s: Status) => { tell(tr(s)); };
  o.onBeat = (b, barNo) => {
    dots.forEach((d, i) => d.classList.toggle('on', i === b));
    if (o.loop.layers.length) info.textContent = barNo < 0 ? `${o.loop.layers.length}/${ORC.layers} ${tr('layers')}` : `${barNo + 1}/${o.loop.bars} · ${o.loop.layers.length} ${tr('layers')}`;
  };
  // Fireworks open where the sky ends and the controls begin.
  o.opts.floor = () => { const top = bar.getBoundingClientRect().top; return top > 0 ? top : innerHeight * 0.75; };
  quiet = window.setTimeout(() => say.classList.add('gone'), 6000);
  sync();
  return el;
}
