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

  window.FILE = { read, pdf };
})();
