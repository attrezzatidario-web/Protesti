/* Lettura dei file trascinati: PDF (pdf.js), .txt, .docx, .pro e .probundle (per riaprirli).
   FILE.read(File) → { text } oppure { groups, title } per i file ProPresenter. */
(() => {
  'use strict';
  const td = new TextDecoder();

  async function inflate(data) {
    if (!('DecompressionStream' in window)) throw new Error('questo browser non sa aprire file compressi');
    const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function zipFiles(u8) { const L = PRO.unzip(u8); for (const f of L) if (f.method === 8) f.data = await inflate(f.data); return L; }

  // PDF → righe ricostruite dalle posizioni; uno spazio più grande del solito tra due righe = riga vuota (nuovo blocco)
  async function pdf(u8) {
    if (!window.pdfjsLib) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib-pdfjs.js'; s.onload = ok; s.onerror = () => ko(new Error('lettore PDF non caricato: controlla la connessione')); document.head.appendChild(s); });
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib-pdfjs-worker.js';
    const doc = await pdfjsLib.getDocument({ data: u8.slice() }).promise, pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p), tc = await page.getTextContent(), rows = [];
      tc.items.forEach(i => { if (!String(i.str).trim()) return; const y = i.transform[5], h = Math.abs(i.transform[3]) || i.height || 10;
        let r = rows.find(r => Math.abs(r.y - y) <= Math.max(2, h * .35)); if (!r) { r = { y, h, it: [] }; rows.push(r); } r.it.push({ x: i.transform[4], w: i.width || 0, s: String(i.str) }); });
      rows.sort((a, b) => b.y - a.y);
      rows.forEach(r => { r.it.sort((a, b) => a.x - b.x); let t = '', end = null; r.it.forEach(i => { t += (end != null && i.x - end < 1 ? '' : ' ') + i.s; end = i.x + i.w; }); r.t = t.replace(/\s+/g, ' ').trim(); });
      const R = rows.filter(r => r.t && !/^(pagina\s*)?\d+(\s*(\/|di|din)\s*\d+)?$/i.test(r.t));   // niente numeri di pagina
      const gaps = R.slice(1).map((r, i) => R[i].y - r.y).filter(g => g > 0).sort((a, b) => a - b), med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
      const out = []; R.forEach((r, i) => { if (i && med && R[i - 1].y - r.y > med * 1.55) out.push(''); out.push(r.t); });
      pages.push(out.join('\n'));
    }
    return pages.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  async function docx(u8) {
    const f = (await zipFiles(u8)).find(x => x.name === 'word/document.xml'); if (!f) throw new Error('documento Word non valido');
    const xml = td.decode(f.data);
    return xml.split(/<w:p[ >]/).slice(1).map(p => (p.match(/<w:t[^>]*>[^<]*<\/w:t>|<w:br\/>|<w:tab\/>/g) || []).map(t => t === '<w:br/>' ? '\n' : t === '<w:tab/>' ? ' ' : t.replace(/<[^>]+>/g, '')).join(''))
      .join('\n').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();
  }

  async function read(file) {
    const name = file.name || '', ext = (name.split('.').pop() || '').toLowerCase(), u8 = new Uint8Array(await file.arrayBuffer());
    const base = name.replace(/\.[^.]+$/, '');
    if (ext === 'pdf' || (u8[0] === 0x25 && u8[1] === 0x50)) return { text: await pdf(u8), title: '' };
    if (ext === 'docx') return { text: await docx(u8), title: '' };
    if (ext === 'pro') return { groups: PRO.read(u8), title: base };
    if (ext === 'probundle' || ext === 'zip') {
      const L = await zipFiles(u8), p = L.find(f => /\.pro$/i.test(f.name) && !f.name.includes('/'))  || L.find(f => /\.pro$/i.test(f.name));
      if (!p) throw new Error('nel pacchetto non c\'è nessun file .pro');
      return { groups: PRO.read(p.data), title: p.name.replace(/^.*\//, '').replace(/\.pro$/i, '') };
    }
    return { text: td.decode(u8), title: '' };
  }

  // ---------- canzone da un link ----------
  // Un sito non si può leggere direttamente dal browser (CORS): passo da un lettore pubblico che restituisce il testo della pagina.
  const META = /^(autor|author|compozitor|compositore|text|textul|muzica|muzică|music|categorie|categoria|album|tonalitate|tonalità|ritm|vizualiz|adăugat|adaugat|data|sursa|source)\b[^:]{0,20}:/i;
  const isLyric = l => { const t = l.trim(); return !t.includes('\u0000') && !META.test(t) && t.length >= 2 && t.length <= 90 && !/https?:|www\.|\[|\]\(|\||©|cookie|javascript|^[#>*\-+]\s|^\d+\s*(vizualiz|views|comment|like)/i.test(t) && /\p{L}/u.test(t); };
  // il blocco più lungo di righe «da canto» (righe corte, righe vuote tra le strofe)
  function bestRun(lines) {
    let best = null, cur = null, gap = 0;
    const close = () => { if (cur && (!best || cur.score > best.score)) best = cur; cur = null; };
    lines.forEach(l => {
      const t = l.trim();
      if (!t) { if (cur) { gap++; if (gap > 2) close(); else cur.lines.push(''); } return; }
      if (TESTO.label(t) || isLyric(t)) { if (!cur) cur = { lines: [], score: 0 }; gap = 0; cur.lines.push(t); cur.score += t.length > 12 ? 1 : .4; }
      else close();
    });
    close();
    return best && best.score >= 3 ? best.lines.join('\n').trim() : '';
  }
  function fromMarkdown(md) {
    const title = (/^Title:\s*(.+)$/m.exec(md) || [])[1] || '';
    const body = md.split(/^Markdown Content:\s*$/m).pop().replace(/<br\s*\/?>/gi, '\n')
      .split('\n').map(l => /\]\(|^#{1,6}\s|^\s*[*+\-]\s|^\s*\d+\.\s+\[/.test(l) && !TESTO.label(l) ? '\u0000' : l).join('\n')   // link, titoli ed elenchi = menu del sito: interrompono il canto
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\*\*|__|\\(?=[\\*_\[\]()#+\-.!])/g, '').replace(/[ \t]+$/gm, '').replace(/ {2,}$/gm, '');
    const lines = body.split('\n').map(l => /^[=\-]{3,}$/.test(l.trim()) ? '\u0000' : l);
    return { title, text: bestRun(lines) };
  }
  function fromHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script, style, noscript, nav, header, footer, aside, form, iframe, svg, button, select').forEach(e => e.remove());
    const title = (doc.querySelector('meta[property="og:title"]') || {}).content || (doc.querySelector('h1') || {}).textContent || doc.title || '';
    const textOf = el => { const c = el.cloneNode(true); c.querySelectorAll('br').forEach(b => b.replaceWith('\n')); c.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, tr, pre').forEach(b => { b.prepend('\n'); b.append('\n'); }); return c.textContent.replace(/\r/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n'); };
    // il contenitore con più righe da canto e meno link
    let best = null;
    doc.querySelectorAll('pre, article, section, div, td, p').forEach(el => {
      const t = textOf(el), L = t.split('\n').filter(x => x.trim()); if (L.length < 4) return;
      const good = L.filter(isLyric).length, links = el.querySelectorAll('a').length, long = L.filter(x => x.length > 120).length;
      const score = good - links * 1.5 - long * 3 - (L.length - good) * .5;
      if (!best || score > best.score) best = { score, t };
    });
    return { title, text: best ? bestRun(best.t.split('\n')) : '' };
  }
  const cleanTitle = t => String(t || '').replace(/\s+/g, ' ').replace(/\s*[|–—-]\s*(resurse ?creștine|resurse ?crestine|versuri|lyrics|testo|cântări|cantari|www\.|youtube).*$/i, '').replace(/^(versuri|lyrics|testo)\s*[:\-–]\s*/i, '').trim().slice(0, 120);
  async function fromUrl(url) {
    url = String(url || '').trim(); if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    try { new URL(url); } catch { throw new Error('il link non è valido'); }
    const errs = [];
    // 1) lettore Jina: restituisce la pagina già come testo
    try {
      const r = await fetch('https://r.jina.ai/' + url, { headers: { Accept: 'text/plain' } });
      if (r.ok) { const x = fromMarkdown(await r.text()); if (x.text) return { title: cleanTitle(x.title), text: x.text }; errs.push('nessun testo trovato'); } else errs.push('lettore 1: ' + r.status);
    } catch (e) { errs.push('lettore 1 non raggiungibile'); }
    // 2) riserve: pagina HTML intera da due servizi diversi
    for (const [n, via] of [[2, 'https://api.allorigins.win/raw?url='], [3, 'https://api.codetabs.com/v1/proxy/?quest=']]) {
      try {
        const r = await fetch(via + encodeURIComponent(url));
        if (r.ok) { const x = fromHtml(await r.text()); if (x.text) return { title: cleanTitle(x.title), text: x.text }; errs.push('nessun testo trovato'); } else errs.push(`lettore ${n}: ${r.status}`);
      } catch (e) { errs.push(`lettore ${n} non raggiungibile`); }
    }
    throw new Error(errs.includes('nessun testo trovato') ? 'in quella pagina non trovo il testo del canto: copialo e incollalo' : 'non riesco ad aprire la pagina (' + errs.join(', ') + ')');
  }

  window.FILE = { read, pdf, fromUrl, fromHtml, fromMarkdown };
})();
