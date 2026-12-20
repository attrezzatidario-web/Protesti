/* ProTesti: incolla un testo o trascina un PDF → presentazione ProPresenter (.probundle) con traduzione. */
(() => {
  'use strict';
  const { $, $$, esc, words } = KIT;
  const KEY = 'protesti_v1';
  const LANGS = [['it', 'Italiano'], ['ro', 'Rumeno'], ['en', 'Inglese'], ['es', 'Spagnolo'], ['fr', 'Francese'], ['de', 'Tedesco'], ['uk', 'Ucraino'], ['ru', 'Russo']];
  const S = Object.assign({ title: '', orig: '', tr: '' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ title: S.title, orig: S.orig, tr: S.tr })); } catch { } };
  // impostazioni fisse: l'app le rispetta sempre (si cambiano nella pagina Impostazioni)
  const KEY_I = 'protesti_impostazioni', DEF = { per: 2, maxChars: 0, capFirst: true, stripEnd: false, chorusAfter: false, autoTr: true, tl: 'it', main: 'tr' };
  const I = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY_I) || 'null') || { per: S.per || 2, tl: S.tl || 'it' });
  const saveI = () => { try { localStorage.setItem(KEY_I, JSON.stringify(I)); } catch { } };

  const EXAMPLE = {
    title: 'Doamne vreau să Te slujesc',
    orig: `1. Când nu Te cunoșteam, Tu m-ai chemat,\nCu dragoste M-ai ridicat,\nPrin Jertfa Ta, Isus, am fost sfințit\nȘi haine noi mi-ai dăruit.\n\nRefren:\nDoamne, vreau să Te slujesc cât voi trăi,\nDrumul Tău să îl urmez în fiecare zi,\nPână-n ziua când la cer mă vei chema,\nSunt aici, Isus, la dispoziția Ta.\n\n2. Părinte, mare har mi-ai dăruit,\nCa să-Ți slujesc, Domn infinit,\nEu doar un simplu rob neînsemnat,\nTu - Domn al Vieții, Împărat!\n\nRefren`,
    tr: `1. Quando non Ti conoscevo, Tu mi hai chiamato,\nCon amore mi hai rialzato,\nPer il Tuo sacrificio, Gesù, sono stato santificato\nE mi hai donato vesti nuove.\n\nRitornello:\nSignore, voglio servirTi finché vivrò,\nSeguire la Tua via ogni giorno,\nFino al giorno in cui mi chiamerai in cielo,\nEccomi, Gesù, a Tua disposizione.\n\n2. Padre, mi hai donato una grande grazia,\nDi servire Te, Signore infinito,\nIo, solo un semplice servo insignificante,\nTu, Signore della Vita, Re!\n\nRitornello`,
  };

  const ICON = {
    up: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    paste: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    dl: '<svg viewBox="0 0 24 24"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
  };

  // ---------- pagine ----------
  const PAGES = {
    conv: () => `
      <section class="phead"><p class="eyebrow">Incolla, trascina, scarica</p><h1>${words('Da testo a ProPresenter')}</h1>
        <p class="psub">Incolla il canto o trascina un PDF: ottieni le diapositive con testo e traduzione, pronte da importare.</p></section>
      <div class="pc-grid">
        <div class="pc-col">
          <div class="card rv pc-ed">
            <div class="card-h"><h3>Testo del canto</h3><span class="muted small" id="pc-count"></span></div>
            <button type="button" class="pc-drop" data-act="open">
              <span class="pc-drop-ic">${ICON.up}</span>
              <span><b>Trascina qui un PDF</b> o un file di testo<small>oppure tocca per sceglierlo · anche .docx, .pro, .probundle</small></span>
            </button>
            <label class="fld pc-title"><small>Titolo (diventa il nome del file)</small><input id="pc-t" maxlength="120" placeholder="Es. Doamne vreau să Te slujesc" value="${esc(S.title)}"></label>
            <div class="pc-ta">
              <div class="pc-ta-h"><b>Testo originale</b><span class="pc-acts">
                <button type="button" class="btn sm" data-act="paste" title="Incolla dagli appunti">${ICON.paste}<span>Incolla</span></button>
                <button type="button" class="btn sm" data-act="clear" title="Svuota tutto">${ICON.trash}<span>Svuota</span></button></span></div>
              <textarea id="pc-o" spellcheck="false" placeholder="Strofa 1:&#10;Prima riga&#10;Seconda riga&#10;&#10;Refren:&#10;…">${esc(S.orig)}</textarea>
            </div>
            <div class="pc-ta" id="pc-trbox">
              <div class="pc-ta-h"><b>Traduzione</b><span class="pc-acts">
                <select id="pc-tl" title="Lingua della traduzione">${LANGS.map(([k, n]) => `<option value="${k}" ${k === I.tl ? 'selected' : ''}>${n}</option>`).join('')}</select>
                <button type="button" class="btn sm pc-ai" data-act="translate">${ICON.spark}<span>Traduci in automatico</span></button></span></div>
              <textarea id="pc-r" spellcheck="false" placeholder="Stessa forma del testo originale: una riga tradotta per ogni riga, righe vuote tra le strofe.&#10;Oppure tocca «Traduci in automatico».">${esc(S.tr)}</textarea>
            </div>
            <p class="pc-hint muted small">Una riga vuota separa le strofe. Etichette riconosciute: <b>Strofa 1</b>, <b>1.</b>, <b>Refren</b>, <b>R:</b>, <b>Ritornello</b>, <b>Bridge</b>, <b>Final</b>… Una riga con solo «Refren» ripete il ritornello.</p>
          </div>
          <div class="card rv pc-set">
            <div class="card-h"><h3>Impostazioni in uso</h3><button type="button" class="btn sm" data-p="imp">Modifica</button></div>
            <div class="pc-chips">${setChips()}</div>
          </div>
        </div>
        <div class="pc-col pc-right">
          <div class="card rv pc-pv">
            <div class="card-h"><h3>Anteprima</h3><span class="pc-sum" id="pc-sum"></span></div>
            <div id="pc-warn"></div>
            <div id="pc-slides" class="pc-slides"></div>
            <div class="pc-exp">
              <button type="button" class="btn primary pc-go" data-act="dl" data-tr="1">${ICON.dl}<span>Scarica con traduzione</span></button>
              <button type="button" class="btn white pc-go2" data-act="dl" data-tr="0">${ICON.dl}<span>Scarica senza traduzione</span></button>
              <p class="pc-exp-n muted small">File <b>.probundle</b> da importare in ProPresenter · <button type="button" class="pc-lnk" data-act="dlpro" data-tr="1">solo .pro con traduzione</button> · <button type="button" class="pc-lnk" data-act="dlpro" data-tr="0">solo .pro senza</button></p>
            </div>
          </div>
        </div>
      </div>`,
    imp: () => `
      <section class="phead"><p class="eyebrow">Valgono per ogni canto</p><h1>${words('Impostazioni')}</h1><p class="psub">L'app le rispetta sempre. Restano salvate su questo dispositivo.</p></section>
      <div class="grid2 pc-imp">
        <div class="card rv"><div class="card-h"><h3>Diapositive</h3></div><div class="pc-opts">
          <div class="pc-opt"><small>Righe per diapositiva</small><div class="pc-seg">${[1, 2, 3, 4].map(n => `<button type="button" class="chip-f ${I.per === n ? 'on' : ''}" data-set="per" data-v="${n}">${n}</button>`).join('')}</div>
            <p class="muted small">Se una strofa ha righe dispari, l'ultima diapositiva ne ha una sola (come nei tuoi canti).</p></div>
          <div class="pc-opt"><small>Righe troppo lunghe</small><div class="pc-seg">${[[0, 'Lascia così'], [32, 'Oltre 32'], [40, 'Oltre 40'], [50, 'Oltre 50']].map(([n, t]) => `<button type="button" class="chip-f ${I.maxChars === n ? 'on' : ''}" data-set="maxChars" data-v="${n}">${t}</button>`).join('')}</div>
            <p class="muted small">Divide in due le righe più lunghe di tanti caratteri, tagliando vicino al centro (meglio dopo una virgola).</p></div>
          ${tg('capFirst', 'Maiuscola a inizio riga', 'ogni riga inizia con la lettera maiuscola')}
          ${tg('stripEnd', 'Togli la punteggiatura a fine riga', 'virgole e punti finali spariscono dalle diapositive')}
        </div></div>
        <div class="card rv"><div class="card-h"><h3>Testo e traduzione</h3></div><div class="pc-opts">
          ${tg('chorusAfter', 'Ritornello dopo ogni strofa', 'lo aggiunge da solo se nel testo è scritto una volta')}
          ${tg('autoTr', 'Traduci da solo', 'quando incolli o apri un PDF e la traduzione è vuota')}
          <div class="pc-opt"><small>Lingua della traduzione</small><select class="pc-sel" data-set="tl">${LANGS.map(([k, n]) => `<option value="${k}" ${k === I.tl ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
          <div class="pc-opt"><small>Il pulsante «Scarica» in alto scarica</small><div class="pc-seg">${[['tr', 'Con traduzione'], ['no', 'Senza traduzione']].map(([k, t]) => `<button type="button" class="chip-f ${I.main === k ? 'on' : ''}" data-set="main" data-v="${k}">${t}</button>`).join('')}</div></div>
        </div></div>
      </div>
      <div class="pc-imp-f"><button type="button" class="btn white" data-act="reset">Ripristina le impostazioni iniziali</button></div>`,
    guida: () => `
      <section class="phead"><p class="eyebrow">Guida veloce</p><h1>${words('Come si usa')}</h1><p class="psub">Tre passaggi, poi il canto è in ProPresenter.</p></section>
      <div class="grid3 pc-steps">
        <div class="card rv"><span class="pc-n">1</span><h3>Metti il testo</h3><p>Incolla il canto (da un sito, da WhatsApp, da un documento) oppure trascina un <b>PDF</b> nella pagina. Controlla che tra una strofa e l'altra ci sia una <b>riga vuota</b>.</p></div>
        <div class="card rv"><span class="pc-n">2</span><h3>Aggiungi la traduzione</h3><p>Incolla la traduzione con la <b>stessa forma</b> (stesse strofe, una riga per riga) oppure tocca <b>Traduci in automatico</b> e correggi dove serve.</p></div>
        <div class="card rv"><span class="pc-n">3</span><h3>Scarica e importa</h3><p>Tocca <b>Scarica</b>. In ProPresenter: <b>File › Importa › File…</b> e scegli il file <b>.probundle</b> (oppure trascinalo nella Libreria).</p></div>
      </div>
      <div class="grid2">
        <div class="card rv"><div class="card-h"><h3>Etichette che capisco</h3></div>
          <table class="tbl"><thead><tr><th class="l">Scrivi</th><th class="l">Diventa in ProPresenter</th></tr></thead><tbody>
            <tr><td class="l"><b>Strofa 1:</b> · <b>1.</b> · <b>Verse 1</b></td><td class="l"><span class="chip blue">Verse 1</span></td></tr>
            <tr><td class="l"><b>Refren:</b> · <b>R:</b> · <b>Ritornello</b> · <b>Chorus</b></td><td class="l"><span class="chip bad">Chorus</span></td></tr>
            <tr><td class="l"><b>Pre-refren</b> · <b>Bridge</b> · <b>Punte</b> · <b>Final</b></td><td class="l"><span class="chip">Pre-Chorus · Bridge · Ending</span></td></tr>
            <tr><td class="l">blocco senza etichetta</td><td class="l">strofa successiva (o ritornello, se è uguale a uno già scritto)</td></tr>
            <tr><td class="l">riga con solo <b>Refren</b></td><td class="l">ripete il ritornello</td></tr>
          </tbody></table></div>
        <div class="card rv"><div class="card-h"><h3>Buono a sapersi</h3></div>
          <ul class="pc-list">
            <li>Le diapositive hanno <b>la stessa grafica</b> dei tuoi canti: testo in grassetto sopra, traduzione sotto, 1920×1080.</li>
            <li>I segni di ripetizione (<b>/: … :/</b>, <b>(x2)</b>, <b>bis</b>) e le righe di <b>accordi</b> vengono tolti.</li>
            <li>Se la prima riga è da sola, la uso come <b>titolo</b>.</li>
            <li>Il testo resta salvato su questo dispositivo finché non tocchi <b>Svuota</b>.</li>
            <li>Puoi trascinare anche un <b>.probundle</b> o un <b>.pro</b> già fatto per modificarlo.</li>
            <li>La traduzione automatica usa Google Traduttore: serve la connessione. Tutto il resto funziona anche senza.</li>
          </ul></div>
      </div>`,
  };

  // domanda sì/no con la finestra del kit
  const ask = (title, text, yes) => new Promise(res => { let done = false;
    const d = KIT.dialog(`<div class="box"><h3>${esc(title)}</h3><p class="muted">${esc(text)}</p><div class="row-btn"><button type="button" class="btn sm" data-x>Annulla</button><button type="button" class="btn primary" data-yes>${esc(yes)}</button></div></div>`,
      e => { if (e.target.closest('[data-yes]')) { done = true; d.remove(); res(true); } });
    new MutationObserver((m, o) => { if (!d.isConnected) { o.disconnect(); if (!done) res(false); } }).observe(document.body, { childList: true }); });

  const tg = (k, t, sub) => `<label class="pc-tg"><input type="checkbox" data-set="${k}" ${I[k] ? 'checked' : ''}><span></span><b>${t}<small>${sub}</small></b></label>`;
  function setChips() {
    const c = [`${I.per} ${I.per === 1 ? 'riga' : 'righe'} per diapositiva`, I.maxChars ? `righe lunghe divise oltre ${I.maxChars} caratteri` : '', I.capFirst ? 'maiuscola a inizio riga' : '', I.stripEnd ? 'senza punteggiatura finale' : '',
      I.chorusAfter ? 'ritornello dopo ogni strofa' : '', I.autoTr ? 'traduzione automatica in ' + (LANGS.find(l => l[0] === I.tl) || ['', I.tl])[1].toLowerCase() : 'traduzione a mano'];
    return c.filter(Boolean).map((x, i) => `<span class="chip ${i ? '' : 'blue'}">${esc(x)}</span>`).join('');
  }

  // ---------- canto attuale ----------
  const song = (noTr = false) => TESTO.song(S.orig, noTr ? '' : S.tr, { perSlide: I.per, chorusAfterVerse: I.chorusAfter, noTr, maxChars: I.maxChars, capFirst: I.capFirst, stripEnd: I.stripEnd });
  const titleOf = s => (S.title || s.title || '').trim();
  const kindClass = k => ({ verse: 'v', chorus: 'c', pre: 'p', bridge: 'b', ending: 'e', intro: 'e', tag: 'e' }[k] || 'v');

  let lastHtml = '';
  function preview() {
    const box = $('#pc-slides'); if (!box) return;
    const s = song(), n = s.groups.reduce((a, g) => a + g.slides.length, 0);
    const t = $('#pc-t'); if (t) t.placeholder = s.title ? s.title + ' (dal testo)' : 'Es. Doamne vreau să Te slujesc';
    $('#pc-sum').innerHTML = n ? `<span class="chip">${s.groups.length} ${s.groups.length === 1 ? 'gruppo' : 'gruppi'}</span><span class="chip blue">${n} ${n === 1 ? 'diapositiva' : 'diapositive'}</span>` : '';
    const lines = S.orig.split('\n').filter(l => l.trim()).length; $('#pc-count').textContent = lines ? lines + (lines === 1 ? ' riga' : ' righe') : '';
    const warn = [];
    if (n) {
      const empty = s.groups.reduce((a, g) => a + g.slides.filter(x => !x.tr.trim()).length, 0);
      if (empty === n) warn.push(['info', 'Manca la traduzione', 'Incollala nel secondo riquadro o tocca «Traduci in automatico». Se non serve, usa «Scarica senza traduzione».']);
      else if (empty) warn.push(['warn', `${empty} ${empty === 1 ? 'diapositiva senza' : 'diapositive senza'} traduzione`, 'Controlla che la traduzione abbia le stesse strofe e lo stesso numero di righe.']);
    }
    $('#pc-warn').innerHTML = warn.map(w => `<div class="alert ${w[0]} pc-al"><i></i><span><b>${esc(w[1])}</b><br><small class="muted">${esc(w[2])}</small></span></div>`).join('');
    let html;
    if (!n) html = `<div class="pc-empty"><div class="pc-empty-sl"><i></i><i></i></div><b>Qui vedrai le diapositive</b><span class="muted small">Incolla un testo o trascina un PDF</span><button type="button" class="btn sm" data-act="example">Prova con un esempio</button></div>`;
    else {
      let k = 0;
      html = s.groups.map((g, gi) => `<section class="pc-g ${kindClass(g.kind)}" style="--n:${Math.min(gi, 12)}"><h4><i></i>${esc(g.name)}<small>${g.slides.length}</small></h4><div class="pc-gs">${g.slides.map(sl => `<figure class="pc-sl" style="--n:${Math.min(k++, 24)}"><div class="pc-sl-in"><p class="o">${esc(sl.text).replace(/\n/g, '<br>')}</p><p class="t">${esc(sl.tr).replace(/\n/g, '<br>') || '<span class="pc-miss">traduzione mancante</span>'}</p></div></figure>`).join('')}</div></section>`).join('');
    }
    if (html !== lastHtml) { box.innerHTML = html; lastHtml = html; fit(box); }
    $$('[data-act="dl"], [data-act="dlpro"]').forEach(b => b.disabled = !n);
  }
  // testo che si restringe per stare nella diapositiva, come in ProPresenter
  function fit(root) { requestAnimationFrame(() => $$('.pc-sl-in', root).forEach(el => { el.style.setProperty('--k', 1); const H = el.clientHeight; let k = 1; while (el.scrollHeight > H + 1 && k > .4) { k -= .06; el.style.setProperty('--k', k.toFixed(2)); } })); }

  // ---------- scaricamento ----------
  function download(kind, withTr) {
    const noTr = withTr == null ? I.main === 'no' : !withTr, s = song(noTr); if (!s.groups.length) return KIT.toast('Prima metti un testo', true);
    if (!noTr && s.groups.every(g => g.slides.every(x => !x.tr.trim()))) return KIT.toast('Manca la traduzione: tocca «Traduci in automatico» oppure scarica senza traduzione', true);
    try {
      const title = (titleOf(s) || 'Canto') + (noTr && withTr != null && S.tr.trim() ? ' (senza traduzione)' : ''), pro = PRO.build({ title, groups: s.groups });
      const data = kind === 'pro' ? pro : PRO.bundle(title, pro), name = PRO.safeName(title).normalize('NFD').replace(/[\u0300-\u036f\u0326\u0327]/g, '') + (kind === 'pro' ? '.pro' : '.probundle');   // nome del file scaricato senza accenti (alcuni browser lo rifiutano); dentro resta il titolo vero
      const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      const b = $(noTr ? '.pc-go2' : '.pc-go'); if (b) { b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1600); }
      KIT.toast(`Scaricato «${name}»: aprilo con ProPresenter`);
    } catch (e) { console.error(e); KIT.toast('Non riesco a creare il file: ' + e.message, true); }
  }

  // ---------- traduzione automatica (Google Traduttore, senza chiave) ----------
  async function google(text, tl) {
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`);
    if (!r.ok) throw new Error(r.status === 429 ? 'Google: troppe richieste' : 'Google: errore ' + r.status);
    const j = await r.json(); return { text: (j[0] || []).map(x => x[0]).join(''), lang: j[2] };
  }
  async function mymemory(text, tl, sl) {   // riserva, una riga alla volta (max 500 caratteri)
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=${sl}|${tl}`);
    const j = await r.json(); if (!r.ok || j.responseStatus != 200) throw new Error('MyMemory: ' + (j.responseDetails || r.status)); return j.responseData.translatedText;
  }
  let srcLang = 'ro';
  async function gt(text, tl) {
    try { const r = await google(text, tl); if (r.lang) srcLang = r.lang; return r.text; }
    catch (e) {
      console.warn('Google Traduttore non risponde, uso MyMemory', e);
      const sl = srcLang === tl ? (tl === 'ro' ? 'it' : 'ro') : srcLang, out = [];
      for (const l of text.split('\n')) out.push(l.trim() ? await mymemory(l, tl, sl) : '');
      return out.join('\n');
    }
  }
  async function translate(auto) {
    if (!S.orig.trim()) return auto || KIT.toast('Prima metti il testo originale', true);
    if (auto && (S.tr.trim() || !I.autoTr)) return;
    if (S.tr.trim() && !(await ask('Sostituire la traduzione?', 'La traduzione che hai scritto verrà sostituita da quella automatica.', 'Sostituisci'))) return;
    const parts = TESTO.lineParts(S.orig), todo = parts.map((p, i) => [i, p.txt]).filter(x => x[1]);
    const btn = $('.pc-ai'); btn && btn.classList.add('busy-b'); KIT.busy('Traduco ' + todo.length + ' righe…');
    try {
      const out = {}, batches = []; let cur = [], len = 0;
      todo.forEach(x => { if (len + x[1].length > 1400 && cur.length) { batches.push(cur); cur = []; len = 0; } cur.push(x); len += x[1].length + 1; }); if (cur.length) batches.push(cur);
      for (const b of batches) {
        const res = (await gt(b.map(x => x[1]).join('\n'), I.tl)).split('\n');
        if (res.length === b.length) b.forEach((x, k) => out[x[0]] = res[k].trim());
        else for (const x of b) out[x[0]] = (await gt(x[1], I.tl)).trim();   // righe unite dal traduttore: una alla volta
      }
      S.tr = parts.map((p, i) => p.skip ? null : (p.pre + (out[i] || '')).trimEnd()).filter(x => x !== null).join('\n');
      $('#pc-r').value = S.tr; save(); preview(); KIT.toast('Traduzione pronta: controllala e correggi dove serve');
    } catch (e) { console.error(e); KIT.toast('Traduzione non riuscita (' + (e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'il traduttore è bloccato: controlla la connessione o un blocco pubblicità' : e.message) + ')', true); }
    finally { KIT.busy(); btn && btn.classList.remove('busy-b'); }
  }

  // ---------- file ----------
  async function openFiles(files) {
    files = [...files].filter(Boolean); if (!files.length) return;
    if (cur !== 'conv') go('conv');
    const f = files[0]; if (files.length > 1) KIT.toast('Apro solo il primo file: «' + f.name + '»');
    KIT.busy('Leggo «' + f.name + '»…');
    try {
      const r = await FILE.read(f);
      if (r.groups) { const t = TESTO.fromGroups(r.groups); S.orig = t.orig; S.tr = t.tr.trim() ? t.tr : ''; S.title = r.title || S.title; }
      else {
        if (!r.text.trim()) throw new Error('nel file non c\'è testo (forse è una scansione: serve un PDF con testo selezionabile)');
        S.orig = r.text; S.tr = ''; S.title = r.title || '';
      }
      save(); fill(); preview();
      if (!r.groups) translate(true); else KIT.toast(r.groups ? 'Presentazione aperta: puoi modificarla e riscaricarla' : 'Testo letto: controlla strofe e righe vuote');
    } catch (e) { console.error(e); KIT.toast('Non riesco a leggere il file: ' + e.message, true); }
    finally { KIT.busy(); }
  }
  function fill() { const o = $('#pc-o'), r = $('#pc-r'), t = $('#pc-t'); if (o) o.value = S.orig; if (r) r.value = S.tr; if (t) t.value = S.title; }

  // ---------- navigazione ----------
  let cur = 'conv';
  const order = ['conv', 'imp', 'guida'];
  function go(p, back) {
    const main = $('#app'); back = back ?? order.indexOf(p) < order.indexOf(cur); cur = p; lastHtml = '';
    $$('.nav-tab').forEach(t => t.classList.toggle('on', t.dataset.p === p));
    KIT.page(main, p, PAGES[p](), back); KIT.reveal(main);
    if (p === 'conv') preview();
    history.replaceState(null, '', p === 'conv' ? location.pathname : '#' + p);
  }

  // ---------- eventi ----------
  let tmr = 0;
  const later = () => { clearTimeout(tmr); tmr = setTimeout(() => { save(); preview(); }, 160); };
  document.addEventListener('input', e => {
    const id = e.target.id;
    if (id === 'pc-o') { S.orig = e.target.value; later(); }
    else if (id === 'pc-r') { S.tr = e.target.value; later(); }
    else if (id === 'pc-t') { S.title = e.target.value; save(); }
  });
  document.addEventListener('change', e => {
    const id = e.target.id;
    if (id === 'pc-tl') { I.tl = e.target.value; saveI(); }
    const k = e.target.dataset && e.target.dataset.set;
    if (k) { I[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; saveI(); KIT.toast('Impostazione salvata'); }
    if (id === 'pc-file') { openFiles(e.target.files); e.target.value = ''; }
  });
  document.addEventListener('click', async e => {
    const p = e.target.closest('[data-p]'); if (p) return go(p.dataset.p);
    const st = e.target.closest('button[data-set]'); if (st) { const k = st.dataset.set, v = st.dataset.v; I[k] = /^\d+$/.test(v) ? +v : v; $$(`button[data-set="${k}"]`).forEach(b => b.classList.toggle('on', b === st)); saveI(); KIT.toast('Impostazione salvata'); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    const wt = a.dataset.tr == null ? null : a.dataset.tr === '1';
    if (act === 'dl') download('bundle', wt);
    if (act === 'dlpro') download('pro', wt);
    if (act === 'open') $('#pc-file').click();
    if (act === 'translate') translate(false);
    if (act === 'reset') { if (!(await ask('Ripristinare le impostazioni?', 'Torno a 2 righe per diapositiva e alle altre scelte iniziali.', 'Ripristina'))) return; Object.assign(I, DEF); saveI(); go('imp'); KIT.toast('Impostazioni iniziali ripristinate'); }
    if (act === 'example') { Object.assign(S, EXAMPLE); save(); fill(); preview(); }
    if (act === 'clear') { if ((S.orig || S.tr) && !(await ask('Svuotare tutto?', 'Cancello testo, traduzione e titolo da questa pagina.', 'Svuota'))) return; S.orig = S.tr = S.title = ''; save(); fill(); preview(); }
    if (act === 'paste') {
      try { const t = await navigator.clipboard.readText(); if (!t.trim()) return KIT.toast('Gli appunti sono vuoti', true); S.orig = t; S.tr = ''; save(); fill(); preview(); translate(true); }
      catch { $('#pc-o').focus(); KIT.toast('Usa Ctrl+V (o tieni premuto e scegli Incolla) nel riquadro'); }
    }
  });
  // incollare testo «da sito» con troppe righe vuote: lo sistemo
  document.addEventListener('paste', e => {
    if (!e.target.matches || !e.target.matches('#pc-o, #pc-r')) return;
    const t = (e.clipboardData || window.clipboardData).getData('text'); if (!t) return;
    if (e.target.id === 'pc-o' && !S.tr.trim()) setTimeout(() => translate(true), 600);   // traduzione da sola se il riquadro è vuoto
    const c = t.replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    if (c === t) return; e.preventDefault(); document.execCommand('insertText', false, c);
  });
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); download('bundle'); } });
  addEventListener('resize', () => { const b = $('#pc-slides'); if (b) fit(b); });

  go(PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'conv');
  KIT.spotlight(); KIT.dropFiles(openFiles, 'Rilascia qui il PDF o il file di testo'); KIT.noZoom(); KIT.pwa({ name: 'ProTesti' }); KIT.autoUpdate('app.js');
  requestAnimationFrame(() => KIT.navSync());
})();
