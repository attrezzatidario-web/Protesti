/* Dal testo incollato (o letto da un PDF) ai gruppi e alle diapositive di ProPresenter.
   TESTO.parse(testo) → { title, blocks:[{ kind, num, label, lines, ref }] }
   TESTO.song(originale, traduzione, opzioni) → { title, groups:[{ name, kind, slides:[{ text, tr }] }] } */
(() => {
  'use strict';
  // etichette riconosciute (rumeno, italiano, inglese)
  const KINDS = [
    ['pre', /^(pre[\s-]?refren(ul)?|pre[\s-]?chorus|pre[\s-]?ritornello|pre[\s-]?coro)/i],
    ['chorus', /^(refren(ul)?|ritornello|chorus|coro|rit\.?|ref\.?|r\.?)(?=[\s\d:.)\]-]|$)/i],
    ['verse', /^(strofa|strofă|strofe|strofele|vers(et)?|verse|verso|strofa|str\.)(?=[\s\d:.)\]-]|$)/i],
    ['bridge', /^(bridge|punte|ponte|interludio|interludiu)(?=[\s\d:.)\]-]|$)/i],
    ['ending', /^(final(ul)?|finale|ending|coda|outro|încheiere|incheiere)(?=[\s\d:.)\]-]|$)/i],
    ['intro', /^(intro|introducere|introduzione)(?=[\s\d:.)\]-]|$)/i],
    ['tag', /^(tag)(?=[\s\d:.)\]-]|$)/i],
  ];
  const NAMES = { verse: 'Verse', chorus: 'Chorus', pre: 'Pre-Chorus', bridge: 'Bridge', ending: 'Ending', intro: 'Intro', tag: 'Tag' };
  const IT = { verse: 'Strofa', chorus: 'Ritornello', pre: 'Pre-ritornello', bridge: 'Ponte', ending: 'Finale', intro: 'Intro', tag: 'Tag' };

  const CHORD = /^[A-H](#|b)?(m|maj|min|dim|aug|sus|add)?\d*(\/[A-H](#|b)?)?$/;
  const isChordLine = l => { const t = l.trim().split(/\s+/); return t.length > 0 && t.every(x => CHORD.test(x)) && !/^[A-H]$/.test(l.trim()) ? true : t.length > 1 && t.every(x => CHORD.test(x)); };
  // segni di ripetizione che non vanno sulle diapositive
  const clean = l => l.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ')
    .replace(/^\s*(\|\|:|\/:|\[:|:\/)\s*/, '').replace(/\s*(:\|\||:\/|:\]|\/:)\s*$/, '')
    .replace(/\s*[\(\[]\s*(bis|x\s?\d|\d\s?x|de \d ori|\d ori)\s*[\)\]]\s*$/i, '').replace(/\s+(x\d|\d+x)\s*$/i, '').trim();

  // riconosce «Refren:», «Strofa 2», «R:», «2.», «[Chorus]»… → { kind, num, rest }
  function label(line) {
    let l = line.trim().replace(/^[\[(]\s*/, '');
    for (const [kind, re] of KINDS) {
      const m = re.exec(l); if (!m) continue;
      let rest = l.slice(m[0].length), num = 0;
      const n = /^\s*(\d+)/.exec(rest); if (n) { num = +n[1]; rest = rest.slice(n[0].length); }
      rest = rest.replace(/^\s*[\])]?\s*/, '');
      const sep = /^[:.\-–)]/.test(rest); rest = rest.replace(/^[:.\-–)\]]+\s*/, '').replace(/^\s*[\(\[]?\s*(x\s?\d|\d\s?x|bis)\s*[\)\]]?\s*/i, '');
      // «R» e «Ref» da soli valgono solo con i due punti o su una riga da soli; una parola intera non è un'etichetta
      if (/^(r|ref|rit|str)\.?$/i.test(m[0].replace(/[.\s]/g, '')) && rest && !sep && !/[:.]$/.test(m[0])) continue;
      if (rest && !sep && !num && kind !== 'chorus' && kind !== 'verse') continue;
      if (rest && !sep && rest.length > 0 && /^[a-zăâîșțà-ù]/.test(rest)) continue;   // «Refrenul vieții mele…» è testo
      return { kind, num, rest: clean(rest) };
    }
    const m = /^(\d{1,2})\s*[.)]\s*(.*)$/.exec(l);
    if (m) return { kind: 'verse', num: +m[1], rest: clean(m[2]), numeric: true };
    return null;
  }

  // «Cu dragoste» / «m-ai ridicat» → un solo verso. Un verso nuovo inizia con la maiuscola (come nei canti);
  // una riga che inizia minuscola, dopo una riga senza punto finale, è il seguito del verso di sopra.
  function joinBroken(b) {
    const L = [], R = [];
    b.lines.forEach((l, i) => {
      const prev = L[L.length - 1];
      if (prev != null && /^[\p{Ll}]/u.test(l) && !/[.!?;:»"”)]$/.test(prev)) {
        // a capo con trattino: «o-» + «mplinesc» resta «o-mplinesc», «lu-» + «cra» diventa «lucra»
        L[L.length - 1] = !/[\p{L}]-$/u.test(prev) ? prev + ' ' + l : CLITIC.test(prev) ? prev + l : prev.slice(0, -1) + l;
      } else { L.push(l); R.push(b.src[i]); }
    });
    // più versi scritti di seguito sulla stessa riga: «…în zadar, Când pentru El…» → due versi
    const L2 = [], R2 = [];
    L.forEach((l, i) => { splitVerses(l).forEach(x => { L2.push(x); R2.push(R[i]); }); });
    b.lines = L2; b.src = R2;
  }
  const CLITIC = /(^|[\s\-])(o|s|n|m|l|i|v|c|ne|te|se|ți|mi|într|dintr|printr|nu|să|de|ce|că|la|pe|și|ca|dar|până)-$/i;
  const GOD = /^(Isus|Iisus|Gesù|Gesu|Jesus|Hristos|Cristo|Christ|Dumnezeu|Dumnezeul|Dio|God|Domnul|Domn|Doamne|Signore|Lord|Tată|Tatăl|Părinte|Padre|Father|Duhul|Spirito|Mântuitor|Salvatore|Mielul|Agnello|Emanuel|Emmanuele|Mesia|Messia|Rege|Re|Împărat|El|Lui|Tu|Te|Ta|Tău|Ți|Tine|Ti|Tuo|Tua|Tuoi|Sua|Suo|Egli|Lei|Voi|Vostru|Isuse)(?=[\s,;.!?:]|$)/u;
  function splitVerses(l) {
    if (l.length <= 50) return [l];
    // nomi e pronomi di Dio scritti con la maiuscola non iniziano un verso nuovo
    const pieces = l.split(/(?<=[,;.!?])\s+(?=[\p{Lu}])/u).reduce((r, p) => { if (r.length && GOD.test(p)) r[r.length - 1] += ' ' + p; else r.push(p); return r; }, []), out = [];
    pieces.forEach(p => { if (out.length && out[out.length - 1].length < 14) out[out.length - 1] += ' ' + p; else out.push(p); });
    if (out.length > 1 && out[out.length - 1].length < 14) out[out.length - 2] += ' ' + out.pop();
    return out;
  }

  function parse(text, opt = {}) {
    const raw = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const blocks = []; let cur = null;
    const close = () => { if (cur) blocks.push(cur); cur = null; };
    for (let li = 0; li < raw.length; li++) {
      const line = raw[li].replace(/\s+$/, '');
      if (!line.trim()) { if (cur && cur.labeled && !cur.lines.length) continue; close(); continue; }   // «Strofă 1» su una riga, poi riga vuota, poi i versi (siti)
      if (isChordLine(line)) continue;
      const lb = label(line);
      if (lb && !(lb.numeric && cur && cur.lines.length)) {
        close(); cur = { kind: lb.kind, num: lb.num, labeled: true, lines: [], src: [], at: li };
        if (lb.rest) { cur.lines.push(lb.rest); cur.src.push(li); }
        continue;
      }
      const c = clean(line); if (!c) continue;
      if (!cur) cur = { kind: null, num: 0, labeled: false, lines: [], src: [], at: li };
      cur.lines.push(c); cur.src.push(li);
    }
    close();
    if (opt.join !== false) blocks.forEach(joinBroken);
    // titolo: prima riga da sola, corta, senza punteggiatura finale, se dopo c'è altro
    let title = '';
    if (blocks.length > 1 && !blocks[0].labeled && blocks[0].lines.length === 1 && blocks[0].lines[0].length <= 60 && !/[,;.!?]$/.test(blocks[0].lines[0])) title = blocks.shift().lines[0];
    return { title, blocks };
  }

  const key = b => b.lines.join('\n').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  // dai blocchi ai gruppi con nome, ripetizioni risolte
  function structure(blocks) {
    const out = [], byKey = new Map(), lastOf = {}, verseNum = { n: 0 }, defs = [];
    const counts = {};
    for (const b of blocks) {
      if (b.lines.length === 0) {   // solo etichetta → ripeti l'ultimo dello stesso tipo (o quello col numero)
        const kind = b.kind || 'chorus'; out.push({ ref: { kind, num: b.num } }); continue;
      }
      let kind = b.kind, num = b.num;
      const k = key(b);
      if (byKey.has(k) && (!kind || byKey.get(k).kind === kind)) { out.push({ ref: { def: byKey.get(k) } }); continue; }   // strofa riscritta uguale: è una ripetizione
      if (!kind) kind = 'verse';
      if (kind === 'verse') { num = num || verseNum.n + 1; verseNum.n = Math.max(verseNum.n, num); }
      counts[kind] = (counts[kind] || 0) + 1;
      const d = { kind, num, lines: b.lines, src: b.src, idx: defs.length };
      defs.push(d); if (!byKey.has(k)) byKey.set(k, d); lastOf[kind] = d; lastOf[kind + num] = d;
      out.push({ def: d });
    }
    // nomi: «Verse 1…», «Chorus» (o «Chorus 1, 2» se diversi), ecc.
    const seen = {};
    defs.forEach(d => {
      if (d.kind === 'verse') d.name = 'Verse ' + d.num;
      else { seen[d.kind] = (seen[d.kind] || 0) + 1; d.name = NAMES[d.kind] + (counts[d.kind] > 1 ? ' ' + seen[d.kind] : ''); }
    });
    // risolvi i rimandi
    const items = [];
    let last = {};
    out.forEach(o => {
      if (o.def) { last[o.def.kind] = o.def; items.push(o.def); return; }
      const r = o.ref; let d = r.def;
      if (!d && r.num) d = defs.find(x => x.kind === r.kind && x.num === r.num);
      if (!d) d = last[r.kind] || defs.find(x => x.kind === r.kind);
      if (d) items.push(d);
    });
    return { defs, items };
  }

  // riga troppo lunga → più righe di lunghezza simile, tagliando sugli spazi (meglio dopo una virgola)
  function splitN(l, n) {
    const sp = []; for (let i = 1; i < l.length - 1; i++) if (l[i] === ' ') sp.push(i);
    if (n < 2 || !sp.length) return [l];
    const cuts = []; let from = 0;
    for (let k = 1; k < n; k++) {
      const target = from + (l.length - from) / (n - k + 1); let best = -1, score = 1e9;
      sp.forEach(i => { if (i <= from || cuts.includes(i)) return; const comma = /[,;:.!?]/.test(l[i - 1]) ? 0.45 : 1, d = Math.abs(i - target) * comma; if (d < score) { score = d; best = i; } });
      if (best < 0) break; cuts.push(best); from = best;
    }
    const out = []; let p = 0; cuts.forEach(c => { out.push(l.slice(p, c).trim()); p = c + 1; }); out.push(l.slice(p).trim());
    return out.filter(x => x);
  }
  // spezza finché ogni riga sta nel limite (se una parola da sola è più lunga, resta intera)
  function splitMax(l, max) {
    if (l.length <= max) return [l];
    for (let n = Math.ceil(l.length / max); n <= l.length; n++) { const r = splitN(l, n); if (r.every(x => x.length <= max) || r.length < n) return r; }
    return [l];
  }
  function shape(d, opt) {
    let L = d.lines.slice(), T = d.tr.slice(), R = d.src.slice(), C = L.map(() => false);
    const max = +opt.maxChars || 0;
    if (max > 10) {
      // il limite vale per il testo originale; la traduzione si divide nello stesso numero di righe, così resta sotto i suoi versi
      const nl = [], nt = [], nr = [], nc = [];
      L.forEach((o, i) => { const t = T[i] || '';
        const a = splitMax(o, max), b = a.length > 1 && t ? splitN(t, a.length) : [t];
        for (let k = 0; k < a.length; k++) { nl.push(a[k]); nt.push(k < a.length - 1 ? (b[k] || '') : b.slice(k).join(' ')); nr.push(R[i]); nc.push(k > 0); } });
      for (let i = L.length; i < T.length; i++) { nt.push(T[i]); nc.push(false); }   // righe di traduzione in più: restano, così l'avviso le conta
      L = nl; T = nt; R = nr; C = nc;
    }
    const fix = x => { if (!x) return x; if (opt.stripEnd) x = x.replace(/[\s,;:.]+$/, ''); if (opt.capFirst) x = x.replace(/^(["'«„“(\[]*)(\p{Ll})/u, (m, a, c) => a + c.toUpperCase()); return x; };
    // la seconda metà di un verso diviso resta minuscola: è lo stesso verso che continua
    const fix2 = x => opt.stripEnd ? x.replace(/[\s,;:.]+$/, '') : x;
    const fixC = (x, i) => !x ? x : C[i] ? fix2(x) : fix(x);
    return { L: L.map(fixC), T: T.map(fixC), R };
  }

  const chunk = (lines, n) => { const s = []; for (let i = 0; i < lines.length; i += n) s.push(lines.slice(i, i + n)); return s; };

  function song(orig, trans, opt = {}) {
    const per = Math.max(1, Math.min(6, +opt.perSlide || 2));
    const P = parse(orig, opt), S = structure(P.blocks);
    let T = null;
    if (trans && trans.trim()) { const tp = parse(trans, opt), ts = structure(tp.blocks); T = ts.defs; }
    // abbina le traduzioni: stesso ordine dei blocchi scritti
    S.defs.forEach((d, i) => { const t = T && T[i]; d.tr = t ? t.lines : []; });
    let items = S.items.slice();
    if (opt.chorusAfterVerse) {
      const ch = S.defs.find(d => d.kind === 'chorus');
      if (ch) { const r = []; items.forEach((d, i) => { r.push(d); if (d.kind === 'verse' && items[i + 1] !== ch && !(items[i + 1] && items[i + 1].kind === 'pre')) r.push(ch); if (d.kind === 'pre' && items[i + 1] !== ch) r.push(ch); }); items = r; }
    }
    const groups = items.map(d => {
      const sh = shape(d, opt), L = chunk(sh.L, per), RR = chunk(sh.R, per), T = sh.T.filter(x => x), n = L.length, m = T.length;
      const TR = m === sh.L.length || !m ? chunk(sh.T, per) : L.map((l, i) => T.slice(Math.round(i * m / n), Math.round((i + 1) * m / n)));
      // righe di traduzione diverse da quelle dell'originale: lo segnalo sul gruppo
      const miss = opt.noTr || !d.tr.length || d.tr.length === d.lines.length ? null : { o: d.lines.length, t: d.tr.length };
      return { name: d.name, kind: d.kind, def: d.idx, miss, slides: L.map((l, i) => ({ text: l.join('\n'), tr: opt.noTr ? '' : (TR[i] || []).join('\n').trim(), from: RR[i][0], to: RR[i][RR[i].length - 1] })) };
    });
    return { title: P.title, groups, defs: S.defs.length, missingTr: !opt.noTr && T ? Math.max(0, S.defs.length - T.length) : (opt.noTr ? 0 : S.defs.length) };
  }

  const LAB = { verse: 'Strofa', chorus: 'Ritornello', pre: 'Pre-ritornello', bridge: 'Bridge', ending: 'Finale', intro: 'Intro', tag: 'Tag' };
  function format(text, opt = {}) {
    const P = parse(text, opt), S = structure(P.blocks), cnt = {}, lab = new Map(), done = new Set(), out = [];
    S.defs.forEach(d => { cnt[d.kind] = (cnt[d.kind] || 0) + 1; });
    const seen = {};
    S.defs.forEach(d => { seen[d.kind] = (seen[d.kind] || 0) + 1; lab.set(d, LAB[d.kind] + (d.kind === 'verse' ? ' ' + d.num : cnt[d.kind] > 1 ? ' ' + seen[d.kind] : '') + ':'); });
    S.items.forEach(d => { if (done.has(d)) out.push(lab.get(d).slice(0, -1)); else { done.add(d); out.push(lab.get(d) + '\n' + d.lines.join('\n')); } });
    return { title: P.title, text: out.join('\n\n') };
  }

  // righe da tradurre: per ogni riga del testo dice se è testo, etichetta o vuota (serve a tenere la stessa forma nella traduzione)
  function lineParts(text) {
    return String(text || '').replace(/\r\n?/g, '\n').split('\n').map(r => {
      const line = r.trim();
      if (!line) return { pre: '', txt: '' };
      if (isChordLine(line)) return { pre: '', txt: '', skip: true };
      const lb = label(line);
      if (lb) { const i = lb.rest ? line.lastIndexOf(lb.rest) : -1; return i > 0 ? { pre: line.slice(0, i), txt: lb.rest } : { pre: line, txt: '' }; }
      return { pre: '', txt: clean(line) };
    });
  }

  // forma «pulita» del testo (etichette in italiano, righe vuote tra i blocchi): usata quando si riapre un .pro
  function fromGroups(groups) {
    const first = new Map(), o = [], t = [];
    groups.forEach(g => {
      const lab = labelFromName(g.name), d = first.get(g.name);
      if (d) { const k = Math.max(1, Math.round(g.slides.length / Math.max(1, d.slides.length))); for (let i = 0; i < k; i++) { o.push(lab); t.push(lab); } return; }
      first.set(g.name, g);
      o.push(lab + '\n' + g.slides.map(s => s.text).join('\n'));
      t.push(lab + '\n' + g.slides.map(s => s.tr).join('\n'));
    });
    const hasTr = groups.some(g => g.slides.some(s => s.tr.trim()));
    return { orig: o.join('\n\n'), tr: hasTr ? t.join('\n\n') : '' };
  }
  function labelFromName(n) {
    const m = /^(verse|chorus|pre-?chorus|bridge|ending|intro|tag)\s*(\d*)/i.exec(n || ''); if (!m) return (n || 'Strofa') + ':';
    const k = m[1].toLowerCase().replace('-', '') === 'prechorus' ? 'pre' : m[1].toLowerCase();
    return (IT[k] || n) + (m[2] ? ' ' + m[2] : '') + ':';
  }

  window.TESTO = { parse, song, lineParts, label, fromGroups, format, NAMES, IT };
})();
