/* Creazione dei file ProPresenter (.pro e .probundle) direttamente nel browser.
   Uso: PRO.build({ title, groups:[{ name, slides:[{ text, tr }] }] }) → Uint8Array (.pro)
        PRO.bundle(title, proBytes) → Uint8Array (.probundle, zip)
   Il formato .pro è protobuf: si parte dalla diapositiva modello (modello.js) e si cambiano testi e identificativi. */
(() => {
  'use strict';
  const T = window.PP_TEMPLATE;
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  // ---------- protobuf minimo: messaggio = elenco di campi { f, t, v } ----------
  function readVarint(b, p) { let r = 0, m = 1, c; do { c = b[p.i++]; r += (c & 0x7f) * m; m *= 128; } while (c & 0x80); return r; }
  function decode(b) {
    const out = [], p = { i: 0 };
    while (p.i < b.length) {
      const k = readVarint(b, p), f = Math.floor(k / 8), t = k & 7; let v;
      if (t === 0) v = readVarint(b, p);
      else if (t === 1) { v = b.subarray(p.i, p.i + 8); p.i += 8; }
      else if (t === 5) { v = b.subarray(p.i, p.i + 4); p.i += 4; }
      else if (t === 2) { const l = readVarint(b, p); v = b.subarray(p.i, p.i + l); p.i += l; }
      else throw new Error('protobuf non valido');
      out.push({ f, t, v });
    }
    return out;
  }
  function varint(n, a) { while (n > 127) { a.push((n % 128) | 128); n = Math.floor(n / 128); } a.push(n); }
  function encode(fields) {
    const parts = []; let len = 0;
    for (const { f, t, v } of fields) {
      const h = []; varint(f * 8 + t, h);
      let body;
      if (t === 0) { const a = []; varint(v, a); body = Uint8Array.from(a); }
      else if (t === 2) { body = v instanceof Uint8Array ? v : (typeof v === 'string' ? te.encode(v) : encode(v)); const l = []; varint(body.length, l); h.push(...l); }
      else body = v;
      const hb = Uint8Array.from(h); parts.push(hb, body); len += hb.length + body.length;
    }
    const out = new Uint8Array(len); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
  }
  const f32 = x => { const b = new Uint8Array(4); new DataView(b.buffer).setFloat32(0, x, true); return b; };
  // modifica un sotto-messaggio: path = [campo, indice, campo, indice…]
  function edit(bytes, path, fn) {
    const fl = decode(bytes), [f, n, ...rest] = path;
    let k = -1; const i = fl.findIndex(x => x.f === f && ++k === n);
    if (i < 0) throw new Error('modello: campo ' + f + ' mancante');
    if (rest.length) fl[i] = { f, t: 2, v: edit(fl[i].v, rest, fn) }; else fl[i] = fn(fl[i]);
    return encode(fl);
  }
  const uuidMsg = u => encode([{ f: 1, t: 2, v: u }]);

  // ---------- identificativi ----------
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); })).toUpperCase();

  // ---------- RTF come lo scrive ProPresenter su Mac (cp1252 + \uc0\uNNNN) ----------
  const CP = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };
  function rtfText(s) {
    let o = '', prevU = false;
    for (const ch of s) {
      const c = ch.codePointAt(0); let piece;
      if (ch === '\n') piece = '\\\n';
      else if (ch === '\\' || ch === '{' || ch === '}') piece = '\\' + ch;
      else if (c < 0x80) piece = ch;
      else if (c >= 0xA0 && c <= 0xFF) piece = "\\'" + c.toString(16);
      else if (CP[c]) piece = "\\'" + CP[c].toString(16);
      else {
        const units = c > 0xFFFF ? [0xD800 + ((c - 0x10000) >> 10), 0xDC00 + ((c - 0x10000) & 0x3FF)] : [c];
        piece = units.map((u, k) => (prevU && k === 0 ? '' : '\\uc0') + '\\u' + (u > 32767 ? u - 65536 : u) + ' ').join('');
        // ProPresenter scrive «\uc0» solo davanti al primo carattere di una serie
        o += piece; prevU = true; continue;
      }
      prevU = false; o += piece;
    }
    return o;
  }
  function rtfDecode(r) {   // per leggere testi da un .pro esistente
    const i = r.indexOf('\\cf'), body = i < 0 ? r : r.slice(r.indexOf(' ', i) + 1);
    const inv = {}; for (const k in CP) inv[CP[k]] = +k;
    return body.replace(/\}\s*$/, '').replace(/\\uc0/g, '').replace(/\\u(-?\d+) ?/g, (m, n) => String.fromCharCode(+n < 0 ? +n + 65536 : +n))
      .replace(/\\'([0-9a-f]{2})/gi, (m, h) => { const c = parseInt(h, 16); return String.fromCharCode(inv[c] || c); })
      .replace(/\\\n/g, '\n').replace(/\\([\\{}])/g, '$1').replace(/\\[a-z]+-?\d* ?/gi, '').trim();
  }

  // ---------- diapositiva: copia del modello con testo, traduzione e identificativi nuovi ----------
  const CUE = b64(T.cue);
  const EL = i => [10, 0, 23, 0, 2, 0, 1, 0, 1, i, 1, 0];   // percorso dell'elemento di testo i (0 = Text, 1 = Traduzione)
  function setText(cue, i, text) {
    // testo RTF
    cue = edit(cue, [...EL(i), 13, 0], fl => {
      const sub = decode(fl.v).map(x => {
        if (x.f !== 5 || x.t !== 2) return x;
        const r = td.decode(x.v), k = r.lastIndexOf('\\cf2 ');
        return { f: 5, t: 2, v: r.slice(0, k + 5) + rtfText(text) + '}' };
      });
      // lunghezza delle zone di stile (campo 3 → 13 → 1 → 2) = caratteri del testo
      const L = text.length;
      const sub2 = sub.map(x => x.f !== 3 ? x : { f: 3, t: 2, v: encode(decode(x.v).map(y => y.f !== 13 ? y : { f: 13, t: 2, v: encode(decode(y.v).map(z => z.f !== 1 ? z : { f: 1, t: 2, v: encode([...decode(z.v).filter(w => w.f !== 2), ...(L ? [{ f: 2, t: 0, v: L }] : [])]) })) })) });
      return { f: fl.f, t: 2, v: encode(sub2) };
    });
    return edit(cue, [...EL(i), 1, 0], () => ({ f: 1, t: 2, v: uuidMsg(uuid()) }));
  }
  function makeCue(text, tr) {
    const id = uuid();
    let c = edit(CUE, [1, 0], () => ({ f: 1, t: 2, v: uuidMsg(id) }));
    c = edit(c, [10, 0, 1, 0], () => ({ f: 1, t: 2, v: uuidMsg(uuid()) }));
    c = edit(c, [10, 0, 23, 0, 2, 0, 1, 0, 7, 0], () => ({ f: 7, t: 2, v: uuidMsg(uuid()) }));
    c = setText(c, 0, text); c = setText(c, 1, tr || '');
    return { id, bytes: c };
  }

  // ---------- gruppi (colori come nei file di esempio) ----------
  const COLORS = { verse: [0, .46666666865348816, .800000011920929], chorus: [.800000011920929, 0, .30588236451148987], bridge: [.4, 0, .8], pre: [.9, .5, 0], tag: [.2, .6, .2], other: [.4, .4, .4] };
  function kindOf(name) { const n = name.toLowerCase(); if (n.startsWith('verse')) return 'verse'; if (n.startsWith('chorus')) return 'chorus'; if (n.startsWith('pre')) return 'pre'; if (n.startsWith('bridge')) return 'bridge'; if (/ending|tag|intro|outro/.test(n)) return 'tag'; return 'other'; }
  function groupMsg(name, cueIds) {
    const c = COLORS[kindOf(name)], col = [];
    c.forEach((x, k) => { if (x) col.push({ f: k + 1, t: 5, v: f32(x) }); }); col.push({ f: 4, t: 5, v: f32(1) });
    const g = [{ f: 1, t: 2, v: uuidMsg(uuid()) }, { f: 2, t: 2, v: name }, { f: 3, t: 2, v: encode(col) }, { f: 4, t: 2, v: '' }];
    if (T.groupIds[name]) g.push({ f: 5, t: 2, v: uuidMsg(T.groupIds[name]) });
    return encode([{ f: 1, t: 2, v: encode(g) }, ...cueIds.map(id => ({ f: 2, t: 2, v: uuidMsg(id) }))]);
  }

  // ---------- presentazione completa ----------
  function build(song) {
    const fields = [{ f: 2, t: 2, v: uuidMsg(uuid()) }, ...decode(b64(T.top8))], cues = [];
    for (const g of song.groups) {
      const ids = g.slides.map(s => { const c = makeCue(s.text, s.tr); cues.push(c.bytes); return c.id; });
      fields.push({ f: 12, t: 2, v: groupMsg(g.name, ids) });
    }
    cues.forEach(c => fields.push({ f: 13, t: 2, v: c }));
    fields.push({ f: 14, t: 2, v: '' }, ...decode(b64(T.top17)));
    return encode(fields);
  }

  // lettura di un .pro (per controllo e per riaprire file esistenti)
  function read(bytes) {
    const top = decode(bytes), byId = {};
    top.filter(x => x.f === 13).forEach(x => {
      const cue = decode(x.v), id = td.decode(decode(cue.find(y => y.f === 1).v)[0].v);
      const texts = [];
      try {
        let m = decode(cue.find(y => y.f === 10).v); m = decode(m.find(y => y.f === 23).v); m = decode(m.find(y => y.f === 2).v); m = decode(m.find(y => y.f === 1).v);
        m.filter(y => y.f === 1).forEach(el => { const e = decode(decode(el.v).find(z => z.f === 1).v), tx = e.find(z => z.f === 13); if (!tx) return; const r = decode(tx.v).find(z => z.f === 5); texts.push(r ? rtfDecode(td.decode(r.v)) : ''); });
      } catch { }
      byId[id] = texts;
    });
    return top.filter(x => x.f === 12).map(x => { const g = decode(x.v), info = decode(g.find(y => y.f === 1).v), name = td.decode(info.find(y => y.f === 2).v);
      return { name, slides: g.filter(y => y.f === 2).map(y => { const t = byId[td.decode(decode(y.v)[0].v)] || []; return { text: t[0] || '', tr: t[1] || '' }; }) }; });
  }

  // ---------- zip senza compressione (come i .probundle di ProPresenter) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const loc = [], cen = []; let off = 0;
    for (const { name, data } of files) {
      const nb = te.encode(name), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
      loc.push(new Uint8Array(h.buffer), nb, data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + data.length;
    }
    const cs = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    const all = [...loc, ...cen, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let o = 0; for (const p of all) { out.set(p, o); o += p.length; } return out;
  }
  function unzip(b) {   // solo file non compressi o «deflate» (con DecompressionStream)
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = []; let i = 0;
    while (i + 30 <= b.length && dv.getUint32(i, true) === 0x04034b50) {
      const m = dv.getUint16(i + 8, true), cs = dv.getUint32(i + 18, true), nl = dv.getUint16(i + 26, true), xl = dv.getUint16(i + 28, true);
      const name = td.decode(b.subarray(i + 30, i + 30 + nl)), s = i + 30 + nl + xl; out.push({ name, method: m, data: b.subarray(s, s + cs) }); i = s + cs;
    }
    return out;
  }

  // ---------- BLAKE3 (impronta richiesta dal manifesto del .probundle) ----------
  const IV = new Uint32Array([0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19]);
  const PERM = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
  function compress(cv, m, ctr, len, flags) {
    const s = new Uint32Array(16); s.set(cv); s.set(IV.subarray(0, 4), 8); s[12] = ctr >>> 0; s[13] = Math.floor(ctr / 4294967296) >>> 0; s[14] = len; s[15] = flags;
    let w = Uint32Array.from(m);
    const g = (a, b, c, d, x, y) => { s[a] = s[a] + s[b] + x; s[d] = ((s[d] ^ s[a]) >>> 16) | ((s[d] ^ s[a]) << 16); s[c] = s[c] + s[d]; s[b] = ((s[b] ^ s[c]) >>> 12) | ((s[b] ^ s[c]) << 20);
      s[a] = s[a] + s[b] + y; s[d] = ((s[d] ^ s[a]) >>> 8) | ((s[d] ^ s[a]) << 24); s[c] = s[c] + s[d]; s[b] = ((s[b] ^ s[c]) >>> 7) | ((s[b] ^ s[c]) << 25); };
    for (let r = 0; r < 7; r++) {
      g(0, 4, 8, 12, w[0], w[1]); g(1, 5, 9, 13, w[2], w[3]); g(2, 6, 10, 14, w[4], w[5]); g(3, 7, 11, 15, w[6], w[7]);
      g(0, 5, 10, 15, w[8], w[9]); g(1, 6, 11, 12, w[10], w[11]); g(2, 7, 8, 13, w[12], w[13]); g(3, 4, 9, 14, w[14], w[15]);
      if (r < 6) w = Uint32Array.from(PERM, p => w[p]);
    }
    for (let i = 0; i < 8; i++) { s[i] ^= s[i + 8]; s[i + 8] ^= cv[i]; }
    return s;
  }
  function words(b, o, n) { const w = new Uint32Array(16); for (let i = 0; i < n; i++) w[i >> 2] |= b[o + i] << ((i & 3) * 8); return w; }
  function blake3(data) {
    const CS = 1, CE = 2, PARENT = 4, ROOT = 8, stack = [];
    const n = Math.max(1, Math.ceil(data.length / 1024));
    // uscita «da finire» di un chunk: si comprime l'ultimo blocco solo alla fine, per sapere se è la radice
    const chunk = c => { const start = c * 1024, end = Math.min(data.length, start + 1024), nb = Math.max(1, Math.ceil((end - start) / 64)); let cv = IV;
      for (let k = 0; k < nb - 1; k++) cv = compress(cv, words(data, start + k * 64, 64), c, 64, k === 0 ? CS : 0).slice(0, 8);
      const o = start + (nb - 1) * 64, len = Math.max(0, end - o); return { cv, m: words(data, o, len), ctr: c, len, fl: (nb === 1 ? CS : 0) | CE }; };
    const parentOut = (l, r) => { const m = new Uint32Array(16); m.set(l); m.set(r, 8); return { cv: IV, m, ctr: 0, len: 64, fl: PARENT }; };
    const fin = (o, root) => compress(o.cv, o.m, o.ctr, o.len, o.fl | (root ? ROOT : 0));
    for (let c = 0; c < n - 1; c++) { let cv = fin(chunk(c), false).slice(0, 8), t = c + 1; while ((t & 1) === 0) { cv = fin(parentOut(stack.pop(), cv), false).slice(0, 8); t >>= 1; } stack.push(cv); }
    let out = chunk(n - 1);
    while (stack.length) out = parentOut(stack.pop(), fin(out, false).slice(0, 8));
    const r = fin(out, true), h = new Uint8Array(32); for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) h[i * 4 + k] = (r[i] >>> (k * 8)) & 255;
    return [...h].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  const safeName = t => (String(t || '').replace(/[\/\\:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() || 'Canto').slice(0, 120);
  function bundle(title, pro) {
    const name = safeName(title), id = uuid().toLowerCase();
    const manifest = { version: 1, target_contract: 'presentation_bundle', source_root: '', target_root: '',
      documents: [{ document_id: id, location: { type: 'collection', kind: 'presentation', core_path: 'Default/' + name }, output_path: name + '.pro', byte_count: pro.length, blake3: blake3(pro), reopened: true }],
      media: [], media_references: [], compatibility_warnings: [], elapsed_millis: 0 };
    return zip([{ name: '.procore/legacy-export-manifest.json', data: te.encode(JSON.stringify(manifest, null, 2)) }, { name: name + '.pro', data: pro }]);
  }

  window.PRO = { build, bundle, read, zip, unzip, blake3, rtfText, rtfDecode, decode, encode, safeName };
})();
