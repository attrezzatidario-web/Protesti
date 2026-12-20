/* ProTesti: incolla un testo o trascina un PDF → presentazione ProPresenter (.probundle) con traduzione. */
(() => {
  'use strict';
  const { $, $$, esc, words } = KIT;
  const KEY = 'protesti_v1';
  const LANGS = [['it', 'Italiano'], ['ro', 'Rumeno'], ['en', 'Inglese'], ['es', 'Spagnolo'], ['fr', 'Francese'], ['de', 'Tedesco'], ['uk', 'Ucraino'], ['ru', 'Russo']];
  const S = Object.assign({ title: '', orig: '', tr: '', per: 2, chorusAfter: false, noTr: false, tl: 'it' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };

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
            <div class="pc-ta ${S.noTr ? 'off' : ''}" id="pc-trbox">
              <div class="pc-ta-h"><b>Traduzione</b><span class="pc-acts">
                <select id="pc-tl" title="Lingua della traduzione">${LANGS.map(([k, n]) => `<option value="${k}" ${k === S.tl ? 'selected' : ''}>${n}</option>`).join('')}</select>
                <button type="button" class="btn sm pc-ai" data-act="translate">${ICON.spark}<span>Traduci in automatico</span></button></span></div>
              <textarea id="pc-r" spellcheck="false" placeholder="Stessa forma del testo originale: una riga tradotta per ogni riga, righe vuote tra le strofe.&#10;Oppure tocca «Traduci in automatico».">${esc(S.tr)}</textarea>
            </div>
            <p class="pc-hint muted small">Una riga vuota separa le strofe. Etichette riconosciute: <b>Strofa 1</b>, <b>1.</b>, <b>Refren</b>, <b>R:</b>, <b>Ritornello</b>, <b>Bridge</b>, <b>Final</b>… Una riga con solo «Refren» ripete il ritornello.</p>
          </div>
          <div class="card rv">
            <div class="card-h"><h3>Opzioni</h3></div>
            <div class="pc-opts">
              <div class="pc-opt"><small>Righe per diapositiva</small><div class="pc-seg" id="pc-per">${[1, 2, 3, 4].map(n => `<button type="button" class="chip-f ${S.per === n ? 'on' : ''}" data-per="${n}">${n}</button>`).join('')}</div></div>
              <label class="pc-tg"><input type="checkbox" id="pc-ca" ${S.chorusAfter ? 'checked' : ''}><span></span><b>Ritornello dopo ogni strofa<small>lo aggiunge da solo se nel testo è scritto una volta</small></b></label>
              <label class="pc-tg"><input type="checkbox" id="pc-nt" ${S.noTr ? 'checked' : ''}><span></span><b>Senza traduzione<small>solo il testo originale sulle diapositive</small></b></label>
            </div>
          </div>
        </div>
        <div class="pc-col pc-right">
          <div class="card rv pc-pv">
            <div class="card-h"><h3>Anteprima</h3><span class="pc-sum" id="pc-sum"></span></div>
            <div id="pc-warn"></div>
            <div id="pc-slides" class="pc-slides"></div>
            <div class="pc-exp">
              <button type="button" class="btn primary pc-go" data-act="dl">${ICON.dl}<span>Scarica per ProPresenter</span><em>.probundle</em></button>
              <button type="button" class="btn sm" data-act="dlpro">solo .pro</button>
            </div>
          </div>
        </div>
      </div>`,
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

  // ---------- canto attuale ----------
  const song = () => TESTO.song(S.orig, S.noTr ? '' : S.tr, { perSlide: S.per, chorusAfterVerse: S.chorusAfter, noTr: S.noTr });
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
    if (n && !S.noTr) {
      const empty = s.groups.reduce((a, g) => a + g.slides.filter(x => !x.tr.trim()).length, 0);
      if (empty === n) warn.push(['info', 'Manca la traduzione', 'Incollala nel secondo riquadro o tocca «Traduci in automatico». Se non serve, attiva «Senza traduzione».']);
      else if (empty) warn.push(['warn', `${empty} ${empty === 1 ? 'diapositiva senza' : 'diapositive senza'} traduzione`, 'Controlla che la traduzione abbia le stesse strofe e lo stesso numero di righe.']);
    }
    $('#pc-warn').innerHTML = warn.map(w => `<div class="alert ${w[0]} pc-al"><i></i><span><b>${esc(w[1])}</b><br><small class="muted">${esc(w[2])}</small></span></div>`).join('');
    let html;
    if (!n) html = `<div class="pc-empty"><div class="pc-empty-sl"><i></i><i></i></div><b>Qui vedrai le diapositive</b><span class="muted small">Incolla un testo o trascina un PDF</span><button type="button" class="btn sm" data-act="example">Prova con un esempio</button></div>`;
    else {
      let k = 0;
      html = s.groups.map((g, gi) => `<section class="pc-g ${kindClass(g.kind)}" style="--n:${Math.min(gi, 12)}"><h4><i></i>${esc(g.name)}<small>${g.slides.length}</small></h4><div class="pc-gs">${g.slides.map(sl => `<figure class="pc-sl" style="--n:${Math.min(k++, 24)}"><div class="pc-sl-in"><p class="o">${esc(sl.text).replace(/\n/g, '<br>')}</p>${S.noTr ? '' : `<p class="t">${esc(sl.tr).replace(/\n/g, '<br>') || '<span class="pc-miss">traduzione mancante</span>'}</p>`}</div></figure>`).join('')}</div></section>`).join('');
    }
    if (html !== lastHtml) { box.innerHTML = html; lastHtml = html; fit(box); }
    $$('[data-act="dl"], [data-act="dlpro"]').forEach(b => b.disabled = !n);
  }
  // testo che si restringe per stare nella diapositiva, come in ProPresenter
  function fit(root) { requestAnimationFrame(() => $$('.pc-sl-in', root).forEach(el => { el.style.setProperty('--k', 1); const H = el.clientHeight; let k = 1; while (el.scrollHeight > H + 1 && k > .4) { k -= .06; el.style.setProperty('--k', k.toFixed(2)); } })); }

  // ---------- scaricamento ----------
  function download(kind) {
    const s = song(); if (!s.groups.length) return KIT.toast('Prima metti un testo', true);
    try {
      const title = titleOf(s) || 'Canto', pro = PRO.build({ title, groups: s.groups });
      const data = kind === 'pro' ? pro : PRO.bundle(title, pro), name = PRO.safeName(title).normalize('NFD').replace(/[\u0300-\u036f\u0326\u0327]/g, '') + (kind === 'pro' ? '.pro' : '.probundle');   // nome del file scaricato senza accenti (alcuni browser lo rifiutano); dentro resta il titolo vero
      const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      const b = $('.pc-go'); if (b) { b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1600); }
      KIT.toast(`Scaricato «${name}»: aprilo con ProPresenter`);
    } catch (e) { console.error(e); KIT.toast('Non riesco a creare il file: ' + e.message, true); }
  }

  // ---------- traduzione automatica (Google Traduttore, senza chiave) ----------
  async function gt(text, tl) {
    const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`);
    if (!r.ok) throw new Error(r.status === 429 ? 'troppe richieste, riprova tra poco' : 'servizio non raggiungibile');
    const j = await r.json(); return (j[0] || []).map(x => x[0]).join('');
  }
  async function translate() {
    if (!S.orig.trim()) return KIT.toast('Prima metti il testo originale', true);
    if (S.tr.trim() && !(await ask('Sostituire la traduzione?', 'La traduzione che hai scritto verrà sostituita da quella automatica.', 'Sostituisci'))) return;
    const parts = TESTO.lineParts(S.orig), todo = parts.map((p, i) => [i, p.txt]).filter(x => x[1]);
    const btn = $('.pc-ai'); btn && btn.classList.add('busy-b'); KIT.busy('Traduco ' + todo.length + ' righe…');
    try {
      const out = {}, batches = []; let cur = [], len = 0;
      todo.forEach(x => { if (len + x[1].length > 1400 && cur.length) { batches.push(cur); cur = []; len = 0; } cur.push(x); len += x[1].length + 1; }); if (cur.length) batches.push(cur);
      for (const b of batches) {
        const res = (await gt(b.map(x => x[1]).join('\n'), S.tl)).split('\n');
        if (res.length === b.length) b.forEach((x, k) => out[x[0]] = res[k].trim());
        else for (const x of b) out[x[0]] = (await gt(x[1], S.tl)).trim();   // righe unite dal traduttore: una alla volta
      }
      S.tr = parts.map((p, i) => p.skip ? null : (p.pre + (out[i] || '')).trimEnd()).filter(x => x !== null).join('\n');
      $('#pc-r').value = S.tr; save(); preview(); KIT.toast('Traduzione pronta: controllala e correggi dove serve');
    } catch (e) { KIT.toast('Traduzione non riuscita: ' + e.message, true); }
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
      if (r.groups) { const t = TESTO.fromGroups(r.groups); S.orig = t.orig; S.tr = t.tr.trim() ? t.tr : ''; S.title = r.title || S.title; S.chorusAfter = false; }
      else {
        if (!r.text.trim()) throw new Error('nel file non c\'è testo (forse è una scansione: serve un PDF con testo selezionabile)');
        S.orig = r.text; S.title = r.title || '';
      }
      save(); fill(); preview();
      KIT.toast(r.groups ? 'Presentazione aperta: puoi modificarla e riscaricarla' : 'Testo letto: controlla strofe e righe vuote');
    } catch (e) { console.error(e); KIT.toast('Non riesco a leggere il file: ' + e.message, true); }
    finally { KIT.busy(); }
  }
  function fill() { const o = $('#pc-o'), r = $('#pc-r'), t = $('#pc-t'); if (o) o.value = S.orig; if (r) r.value = S.tr; if (t) t.value = S.title; const ca = $('#pc-ca'); if (ca) ca.checked = S.chorusAfter; }

  // ---------- navigazione ----------
  let cur = 'conv';
  const order = ['conv', 'guida'];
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
    if (id === 'pc-ca') { S.chorusAfter = e.target.checked; save(); preview(); }
    if (id === 'pc-nt') { S.noTr = e.target.checked; $('#pc-trbox').classList.toggle('off', S.noTr); save(); preview(); }
    if (id === 'pc-tl') { S.tl = e.target.value; save(); }
    if (id === 'pc-file') { openFiles(e.target.files); e.target.value = ''; }
  });
  document.addEventListener('click', async e => {
    const p = e.target.closest('[data-p]'); if (p) return go(p.dataset.p);
    const per = e.target.closest('[data-per]'); if (per) { S.per = +per.dataset.per; $$('#pc-per .chip-f').forEach(b => b.classList.toggle('on', b === per)); save(); preview(); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'dl') download('bundle');
    if (act === 'dlpro') download('pro');
    if (act === 'open') $('#pc-file').click();
    if (act === 'translate') translate();
    if (act === 'example') { Object.assign(S, EXAMPLE); save(); fill(); preview(); }
    if (act === 'clear') { if ((S.orig || S.tr) && !(await ask('Svuotare tutto?', 'Cancello testo, traduzione e titolo da questa pagina.', 'Svuota'))) return; S.orig = S.tr = S.title = ''; save(); fill(); preview(); }
    if (act === 'paste') {
      try { const t = await navigator.clipboard.readText(); if (!t.trim()) return KIT.toast('Gli appunti sono vuoti', true); S.orig = t; save(); fill(); preview(); KIT.toast('Testo incollato'); }
      catch { $('#pc-o').focus(); KIT.toast('Usa Ctrl+V (o tieni premuto e scegli Incolla) nel riquadro'); }
    }
  });
  // incollare testo «da sito» con troppe righe vuote: lo sistemo
  document.addEventListener('paste', e => {
    if (!e.target.matches || !e.target.matches('#pc-o, #pc-r')) return;
    const t = (e.clipboardData || window.clipboardData).getData('text'); if (!t) return;
    const c = t.replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    if (c === t) return; e.preventDefault(); document.execCommand('insertText', false, c);
  });
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); download('bundle'); } });
  addEventListener('resize', () => { const b = $('#pc-slides'); if (b) fit(b); });

  go(location.hash === '#guida' ? 'guida' : 'conv');
  KIT.spotlight(); KIT.dropFiles(openFiles, 'Rilascia qui il PDF o il file di testo'); KIT.noZoom(); KIT.pwa({ name: 'ProTesti' }); KIT.autoUpdate('app.js');
  requestAnimationFrame(() => KIT.navSync());
})();
